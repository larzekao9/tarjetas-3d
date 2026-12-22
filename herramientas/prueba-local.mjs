// Levanta plataforma-accesos, las tarjetas y agente-ventas en esta computadora con bases NUEVAS y aisladas (.prueba/).
// No usa la base real ni los .env.local de la plataforma ni de otros proyectos: todas las variables se pasan aquí.
// Uso: node herramientas/prueba-local.mjs      Ctrl+C lo apaga. Para empezar de cero, apágalo y borra la carpeta .prueba
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";

const RAIZ = join(import.meta.dirname, ".."), P = join(RAIZ, "..", "plataforma-accesos"), A = join(RAIZ, "..", "agente-ventas");
const D = join(RAIZ, ".prueba"), PG = join(D, "pg"), PUERTO = process.env.PRUEBA_PG_PUERTO || "54340", BD = "prueba", BD_AGENTE = "agente_prueba";
const LANG = { ...process.env, LC_ALL: "C", LANG: "C" }, sh = (c, a, o = {}) => execFileSync(c, a, { env: LANG, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", ...o });
const sql = (db, ...a) => sh("psql", ["-h", "127.0.0.1", "-p", PUERTO, "-U", "postgres", "-d", db, "-v", "ON_ERROR_STOP=1", "-qtA", ...a]);
const viva = () => spawnSync("pg_isready", ["-h", "127.0.0.1", "-p", PUERTO], { env: LANG }).status === 0;
mkdirSync(D, { recursive: true, mode: 0o700 });

const archivo = join(D, "secretos.json"), azar = (n) => randomBytes(n).toString("base64");
const nueva = !existsSync(archivo);
const s = nueva
  ? {
      gestion: randomBytes(18).toString("base64url"), validador: randomBytes(18).toString("base64url"),
      agenteDb: randomBytes(18).toString("base64url"), agenteApiKey: randomBytes(24).toString("base64url"), agenteSecreto: azar(40),
      sesion: azar(40), datos: azar(32), indice: azar(32), eventos: azar(40), pin: azar(40), cron: azar(40), maestra: azar(32),
      admin: randomBytes(9).toString("base64url"),
    }
  : JSON.parse(readFileSync(archivo, "utf8"));

let secretosCambiaron = false;
if (!s.agenteDb) { s.agenteDb = randomBytes(18).toString("base64url"); secretosCambiaron = true; }
if (!s.agenteApiKey) { s.agenteApiKey = randomBytes(24).toString("base64url"); secretosCambiaron = true; }
if (!s.agenteSecreto) { s.agenteSecreto = azar(40); secretosCambiaron = true; }

if (!existsSync(join(PG, "PG_VERSION"))) sh("initdb", ["-D", PG, "-U", "postgres", "--auth=trust", "--locale=C", "-E", "UTF8"]);
const propioVivo = () => spawnSync("pg_ctl", ["-D", PG, "status"], { env: LANG }).status === 0;
if (!propioVivo()) {
  if (viva()) {
    console.error(`El puerto ${PUERTO} ya está ocupado por otro PostgreSQL (no es ${PG}). Apágalo o define PRUEBA_PG_PUERTO.`);
    process.exit(1);
  }
  mkdirSync("/tmp/tn-pg", { recursive: true });
  execFileSync("pg_ctl", ["-D", PG, "-w", "-l", join(D, "pg.log"), "-o", `-p ${PUERTO} -c listen_addresses=127.0.0.1 -k /tmp/tn-pg`, "start"], { env: LANG, stdio: "ignore" });
}

const detenerPg = () => spawnSync("pg_ctl", ["-D", PG, "-m", "fast", "stop"], { env: LANG });
const tienePgvector = sql("postgres", "-c", "SELECT 1 FROM pg_available_extensions WHERE name = 'vector'").trim() === "1";
if (!tienePgvector) {
  console.error("Falta la extensión pgvector en PostgreSQL. Instálala con: brew install pgvector");
  detenerPg();
  process.exit(1);
}

const url = (rol) => `postgres://${rol}_app:${s[rol]}@127.0.0.1:${PUERTO}/${BD}`;
const urlAgente = `postgresql://agente_app:${s.agenteDb}@127.0.0.1:${PUERTO}/${BD_AGENTE}`;
const comun = { PATH: process.env.PATH, HOME: process.env.HOME, NEXT_TELEMETRY_DISABLED: "1" };
const agenteApiKeySha256 = createHash("sha256").update(s.agenteApiKey).digest("hex");
const G = {
  ...comun, GESTION_DATABASE_URL: url("gestion"), GESTION_DB_POOL_MAX: "5", GESTION_SESION_SECRETO: s.sesion,
  GESTION_CLAVE_DATOS: s.datos, GESTION_CLAVE_INDICE: s.indice, EVENTOS_HMAC_SECRETO: s.eventos, PIN_HMAC_SECRETO: s.pin,
  CRON_SECRET: s.cron, VALIDADOR_URL: "http://localhost:3001", VALIDADOR_URL_PUBLICA: "",
  AGENTE_API_KEY_SHA256: agenteApiKeySha256, AGENTE_URL: "http://127.0.0.1:8100", AGENTE_SECRETO: s.agenteSecreto,
  VENTAS_TENANT: "kaxor", VENTAS_ARCHIVOS_DIR: join(D, "ventas-archivos"), URL_PUBLICA_GESTION: "http://127.0.0.1:3100",
};
const V = { ...comun, VALIDADOR_DATABASE_URL: url("validador"), VALIDADOR_DB_POOL_MAX: "5", PIN_HMAC_SECRETO: s.pin, EVENTOS_HMAC_SECRETO: s.eventos, VALIDADOR_CLAVE_MAESTRA: s.maestra, VALIDADOR_ISSUER: "http://localhost:3001", GESTION_URL: "http://localhost:3100", METRICAS_TOKEN: "", PORT: "3001" };
// Única clave real que se usa aquí: la de Claude, para conversar en el simulador. Está en agente-ventas/.env.claude (nunca se sube).
const archivoClaude = join(A, ".env.claude"), claude = existsSync(archivoClaude) ? parseEnv(readFileSync(archivoClaude, "utf8")) : {};
// Todo sale del mismo lugar: mezclar la clave del archivo con la dirección de la terminal da «401».
const deClaude = (k) => (claude.ANTHROPIC_API_KEY ? claude[k] : process.env[k]) || "";
const AG = {
  ...comun, NOVA_ENV: "development", NOVA_LOG_LEVEL: "INFO", NOVA_DEFAULT_TENANT_ID: "kaxor",
  DATABASE_URL: urlAgente, DATABASE_TEST_URL: urlAgente,
  MODEL_PROVIDER: "anthropic", AGENT_MODE: "herramientas",
  ANTHROPIC_API_KEY: deClaude("ANTHROPIC_API_KEY"), ANTHROPIC_BASE_URL: deClaude("ANTHROPIC_BASE_URL"),
  ...(deClaude("ANTHROPIC_MODEL") ? { ANTHROPIC_MODEL: deClaude("ANTHROPIC_MODEL") } : {}),
  // Kapso es el propio simulador: todo lo que se envía vuelve a /sim y nada sale a WhatsApp.
  KAPSO_API_BASE_URL: "http://127.0.0.1:8100/sim/kapso", KAPSO_API_KEY: "simulador", KAPSO_WEBHOOK_SECRET: s.agenteSecreto, KAPSO_PHONE_NUMBER_ID: "simulador",
  ARM_API_BASE_URL: "http://127.0.0.1:3100", ARM_API_KEY: s.agenteApiKey, ARM_EVENTS_SECRET: s.agenteSecreto,
  STORAGE_BACKEND: "local", STORAGE_LOCAL_DIR: join(D, "agente-storage"), OUTBOX_WORKER_SECONDS: "5",
};

if (nueva) {
  sql("postgres", "-c", `CREATE DATABASE ${BD}`);
  for (const f of ["gestion/migraciones/0000_roles", "gestion/migraciones/0001_gestion", "gestion/migraciones/0002_staff_e_idempotencia", "gestion/migraciones/0003_producto_pin", "gestion/migraciones/0004_limites_ritmo", "gestion/migraciones/0005_ventas", "gestion/migraciones/0006_en_vivo", "validador/migraciones/0001_validacion", "validador/migraciones/0002_validador_fase3", "validador/migraciones/0003_limites_ritmo", "gestion/migraciones/9999_grants"]) sql(BD, "-f", join(P, `${f}.sql`));
  for (const r of ["gestion", "validador"]) sql("postgres", "-c", `CREATE ROLE ${r}_app LOGIN PASSWORD '${s[r]}' IN ROLE rol_${r}`);
  sh(process.execPath, ["--import", "tsx", "scripts/crear-administrador.ts", "admin", "Administrador de prueba"], { cwd: P, env: { ...G, ADMIN_CLAVE: s.admin } });
  writeFileSync(archivo, JSON.stringify(s, null, 1), { mode: 0o600 });
  writeFileSync(join(D, "ENTRAR.txt"), `Panel de prueba: http://localhost:3100\nUsuario: admin\nContraseña: ${s.admin}\n`, { mode: 0o600 });
} else if (secretosCambiaron) {
  writeFileSync(archivo, JSON.stringify(s, null, 1), { mode: 0o600 });
}

if (sql("postgres", "-c", "SELECT 1 FROM pg_roles WHERE rolname='agente_app'").trim() !== "1") {
  sql("postgres", "-c", `CREATE ROLE agente_app LOGIN PASSWORD '${s.agenteDb}'`);
}
if (sql("postgres", "-c", `SELECT 1 FROM pg_database WHERE datname='${BD_AGENTE}'`).trim() !== "1") {
  sql("postgres", "-c", `CREATE DATABASE ${BD_AGENTE} OWNER agente_app`);
}
sql(BD_AGENTE, "-c", "CREATE EXTENSION IF NOT EXISTS vector");

const pyAgente = join(A, ".venv", "bin", "python");
const cmdAgente = existsSync(pyAgente) ? pyAgente : "uv";
const argsAgente = (a) => (existsSync(pyAgente) ? a : ["run", "python", ...a]);
sh(cmdAgente, argsAgente(["-m", "alembic", "upgrade", "head"]), { cwd: A, env: AG });
sql(BD_AGENTE, "-c", "INSERT INTO tenants (tenant_id, name) VALUES ('kaxor', 'Kaxor') ON CONFLICT (tenant_id) DO NOTHING");

const llave = join(D, "llave.txt"), hijos = new Map();
const lanzarBin = (nombre, bin, args, cwd, env) => {
  const h = spawn(bin, args, { cwd, env, stdio: ["ignore", "pipe", "pipe"] }); hijos.set(nombre, h);
  for (const f of [h.stdout, h.stderr]) f.on("data", (b) => { for (const l of String(b).split("\n")) if (l.trim() && !l.includes('"nivel":"info"')) console.log(`[${nombre}] ${l}`); });
  h.on("exit", (c) => { if (!apagando) console.log(`[${nombre}] terminó (${c})`); });
};
const lanzar = (nombre, args, cwd, env) => lanzarBin(nombre, process.execPath, args, cwd, env);
let apagando = false;
const apagar = () => { if (apagando) return; apagando = true; for (const h of hijos.values()) h.kill("SIGTERM"); setTimeout(() => { detenerPg(); process.exit(0); }, 1500); };
process.on("SIGINT", apagar); process.on("SIGTERM", apagar);

lanzar("validador", ["--import", "tsx", "src/servidor.ts"], join(P, "validador"), V);
lanzar("panel", [join(P, "gestion/node_modules/next/dist/bin/next"), "start", "-H", "127.0.0.1", "-p", "3100"], join(P, "gestion"), G);
lanzar("outbox", ["--import", "tsx", "scripts/outbox-local.ts"], P, G);
lanzarBin("agente", cmdAgente, argsAgente(["-m", "uvicorn", "nova.main:app", "--host", "127.0.0.1", "--port", "8100"]), A, AG);
if (!AG.ANTHROPIC_API_KEY) console.log("[agente] Aviso: falta la clave de Claude (agente-ventas/.env.claude); el agente arranca igual pero no podrá responder con Claude.");

const tarjetas = () => { console.log("[tarjetas] llave encontrada"); lanzar("tarjetas", ["--disable-warning=ExperimentalWarning", "servidor/index.ts"], RAIZ, { ...comun, PORT: "3200", URL_PUBLICA: "http://localhost:3200", DATOS_DIR: join(D, "datos"), VALIDADOR_URL: "http://localhost:3001", VALIDADOR_ISSUER: "http://localhost:3001", PRODUCTO_SLUG: "tarjetas-navidenas", PRODUCTO_API_KEY: readFileSync(llave, "utf8").trim() }); };
if (existsSync(llave)) tarjetas();
else { console.log("Falta la llave del producto: regístralo en el panel y guarda la llave en .prueba/llave.txt"); const r = setInterval(() => { if (existsSync(llave) && readFileSync(llave, "utf8").startsWith("pak_")) { clearInterval(r); tarjetas(); } }, 1000); }
console.log("El producto se registra con: PIN dentro del producto, URL base del enlace http://localhost:3200/acceso");
console.log("Usuario y contraseña del panel: .prueba/ENTRAR.txt");
console.log("Agente de prueba (sin Kapso): http://127.0.0.1:8100/sim (salud: http://127.0.0.1:8100/health)");
