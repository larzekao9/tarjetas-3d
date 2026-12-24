import { gsap } from "gsap";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { Datos } from "./datos.ts";
import { ESCENARIOS, type Pieza } from "./escenarios.ts";
import { cartita, cielo, encendido, enmarcar, letrero, portada, sobre, suelo } from "./papel.ts";

/** Tamaño de cada hoja. El pliegue está en el origen; la portada cae hacia el espectador y se vuelve el suelo. */
const W = 3.4, H = 3.9, G = 0.045;
export type Foto = HTMLImageElement | ImageBitmap | null;
export type Toque = { tipo: "carta" | "regalo" | "pieza"; n: number } | { tipo: "foto"; n: number };
type Item = { malla: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>; p: Pieza; pop: number; fase: number; brinco: number; toque: Toque; alfa?: ImageData };

const imagenes = new Map<string, Promise<HTMLImageElement>>();
export const imagen = (nombre: string): Promise<HTMLImageElement> => {
  let p = imagenes.get(nombre);
  if (!p) { p = new Promise((si, no) => { const i = new Image(); i.onload = () => si(i); i.onerror = no; i.src = `/arte/${nombre}.webp`; }); imagenes.set(nombre, p); }
  return p;
};
const suave = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export class Tarjeta {
  private r: THREE.WebGLRenderer;
  private s = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(32, 1, 0.1, 90);
  private orbita: OrbitControls;
  private raiz = new THREE.Group();
  private tapa = new THREE.Group();
  private matTapa: THREE.MeshStandardMaterial;
  private matSuelo = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  private matCielo = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  private matCanto = new THREE.MeshStandardMaterial({ color: "#f4ebdc", roughness: 0.9 });
  private items: Item[] = [];
  private guirnalda = new THREE.Group();
  private focosMat: THREE.MeshStandardMaterial[] = [];
  private halos: THREE.Sprite[] = [];
  private sol = new THREE.DirectionalLight("#fff3e2", 2.5);
  private cieloLuz = new THREE.HemisphereLight("#ffffff", "#d9b9a4", 1.15);
  private velas: THREE.PointLight[] = [];
  private nieve: THREE.Points;
  private vel: Float32Array;
  private confetis: { m: THREE.InstancedMesh; v: Float32Array; t: number } | null = null;
  private sobre3d: { g: THREE.Group; solapa: THREE.Group; sello: THREE.Group; mats: THREE.Material[] } | null = null;
  private e = { apertura: 0, noche: 0, viento: 0, flota: 1, guirnalda: 0 };
  private mira = new THREE.Vector3(0, H / 2, 0);
  private reloj = new THREE.Timer();
  private datos!: Datos;
  private vista: "sobre" | "cerrada" | "abierta" = "cerrada";
  private version = 0;
  private obs: ResizeObserver;
  private vivo = true;
  private tl: gsap.core.Timeline | null = null;
  private tactil = matchMedia("(pointer: coarse)").matches;
  private vuelta = 0;
  private nocheVista = -1;
  /** Nitidez actual. Baja sola si el teléfono no alcanza a dibujar con fluidez. */
  private nitidez = Math.min(devicePixelRatio, 2);
  private ritmo = { activo: false, n: 0, suma: 0, antes: 0, previa: 0, ultimo: 0 };
  private matConfeti = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.4, metalness: 0.35 });
  onToque: (t: Toque) => void = () => {};

  private caja: HTMLElement;
  constructor(caja: HTMLElement) {
    this.caja = caja;
    this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    this.r.setPixelRatio(this.nitidez); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.r.toneMapping = THREE.NeutralToneMapping; this.r.domElement.style.touchAction = "none";
    caja.append(this.r.domElement);
    const pm = new THREE.PMREMGenerator(this.r); this.s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.s.environmentIntensity = 0.4; pm.dispose();

    this.sol.position.set(-3.2, 7.5, 7.5); this.sol.target.position.set(0, 1, 1); this.sol.castShadow = true; this.sol.shadow.mapSize.setScalar(this.tactil ? 1024 : 2048);
    Object.assign(this.sol.shadow.camera, { left: -4.5, right: 4.5, top: 5, bottom: -4, near: 1, far: 22 }); this.sol.shadow.bias = -0.0006; this.sol.shadow.normalBias = 0.02; this.sol.shadow.radius = 5;
    this.s.add(this.sol, this.sol.target, this.cieloLuz, this.raiz);

    const mesa = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.32 })); mesa.rotation.x = -Math.PI / 2; mesa.position.y = -G - 0.01; mesa.receiveShadow = true; mesa.name = "mesa"; this.s.add(mesa);

    this.matTapa = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, envMapIntensity: 2.6 });
    const canto = this.matCanto, hoja = new THREE.BoxGeometry(W, H, G);
    const atras = new THREE.Mesh(hoja, [canto, canto, canto, canto, this.matCielo, canto]); atras.position.set(0, H / 2, -G / 2);
    const adelante = new THREE.Mesh(hoja, [canto, canto, canto, canto, this.matTapa, this.matSuelo]); adelante.position.set(0, H / 2, G / 2 + 0.004);
    for (const m of [atras, adelante]) m.castShadow = m.receiveShadow = true;
    this.tapa.add(adelante); this.raiz.add(atras, this.tapa, this.guirnalda);

    const n = 300, pos = new Float32Array(n * 3); this.vel = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 6; pos[i * 3 + 1] = Math.random() * 5.5; pos[i * 3 + 2] = Math.random() * 5 - 0.6; this.vel[i] = 0.16 + Math.random() * 0.3; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.nieve = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.075, map: this.mota(), transparent: true, depthWrite: false, opacity: 0 })); this.nieve.frustumCulled = false; this.s.add(this.nieve);

    this.orbita = new OrbitControls(this.cam, this.r.domElement);
    Object.assign(this.orbita, { enableDamping: true, dampingFactor: 0.07, enablePan: false, enabled: false, minAzimuthAngle: -0.75, maxAzimuthAngle: 0.75, minPolarAngle: 0.75, maxPolarAngle: 1.52, rotateSpeed: 0.6 });
    this.toques();
    this.obs = new ResizeObserver(() => this.medir()); this.obs.observe(caja); this.medir();
    this.reloj.connect(document);
    this.r.setAnimationLoop((t) => this.cuadro(t));
  }

  private tex(c: HTMLCanvasElement | HTMLImageElement, color = true): THREE.Texture {
    const t = c instanceof HTMLCanvasElement ? new THREE.CanvasTexture(c) : new THREE.Texture(c);
    if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t;
  }
  private mota(): THREE.Texture {
    const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d")!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "#fff"); g.addColorStop(0.45, "rgba(255,255,255,.85)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return this.tex(c);
  }

  /** Dentro de una página con más contenido: el dedo y la rueda siguen desplazando la página. */
  enPagina() { this.orbita.enableZoom = false; this.r.domElement.style.touchAction = "pan-y"; }

  // ───────── Contenido ─────────
  /** Aplica los datos. Solo se vuelve a imprimir lo que cambió. */
  async actualizar(d: Datos, fotos: Foto[], huecos = false): Promise<void> {
    const v = ++this.version, a = this.datos as Datos | undefined, cambia = (...k: (keyof Datos)[]) => !a || k.some((q) => a[q] !== d[q]);
    const esc = ESCENARIOS[d.escena], nueva = cambia("escena");
    const emblema = await imagen(esc.emblema);
    const arte = nueva ? await Promise.all([...esc.piezas, esc.regalo].map((p) => imagen(p.img))) : [];
    if (v !== this.version && nueva) return this.vivo && this.datos === a ? this.actualizar(d, fotos, huecos) : undefined;
    this.datos = { ...d };

    if (cambia("color", "patron", "titulo", "letra", "escena")) {
      const p = portada(d, emblema);
      this.matTapa.map?.dispose(); this.matTapa.metalnessMap?.dispose();
      this.matTapa.map = this.tex(p.color); this.matTapa.metalnessMap = this.matTapa.roughnessMap = this.tex(p.metal, false); this.matTapa.needsUpdate = true;
    }
    if (nueva) {
      this.matCielo.map?.dispose(); this.matSuelo.map?.dispose();
      this.matCielo.map = this.tex(cielo(d.escena)); this.matSuelo.map = this.tex(suelo(d.escena)); this.matCielo.needsUpdate = this.matSuelo.needsUpdate = true;
      this.quitar(() => true);
      esc.piezas.forEach((p, i) => this.poner(p, arte[i]!, { tipo: "pieza", n: i }));
      this.poner(esc.regalo, arte.at(-1)!, { tipo: "regalo", n: 0 });
      this.poner({ img: "", x: esc.carta.x, z: esc.carta.z, h: 0.42, giro: 0.12, gesto: "salto" }, cartita(), { tipo: "carta", n: 0 });
      this.ambiente();
    }
    if (nueva || cambia("titulo", "letra", "color")) {
      this.quitar((i) => i.toque.tipo === "pieza" && i.toque.n === 99);
      this.poner({ img: "", x: 0, z: 3.6, h: 0.52 }, letrero(d), { tipo: "pieza", n: 99 });
    }
    this.quitar((i) => i.toque.tipo === "foto");
    // Con una sola foto se agranda (o va al centro si cuelga) y con dos van a los lados: nunca queda un hueco raro.
    const hay = [0, 1, 2].filter((i) => huecos || fotos[i]), centro = esc.fotos.filter((f) => !f.x), lados = esc.fotos.filter((f) => f.x), sitios = hay.length === 1 ? (centro[0]!.y ? centro : [{ ...lados[0]!, x: lados[0]!.x * 0.9, h: lados[0]!.h * 1.25 }]) : hay.length === 2 ? lados : esc.fotos;
    hay.forEach((i, k) => { const f = sitios[k]!, foto = fotos[i] ?? null; if (foto || huecos) this.poner({ img: "", ...f, ...(f.alza ? { y: f.alza } : {}), gesto: f.y ? "vaiven" : "quieto" }, enmarcar(foto, d.marco, i + 1, d.encuadres[i]), { tipo: "foto", n: i }); });
    // La sorpresa solo existe si el comprador la escribió (en el editor siempre se ve).
    const regalo = this.items.find((i) => i.toque.tipo === "regalo"); if (regalo) regalo.malla.userData.oculto = !huecos && !d.sorpresa.trim();
  }

  /**
   * Sube las imágenes y prepara los efectos antes de abrir. Las piezas están ocultas con la tarjeta cerrada: sin esto,
   * el teléfono hacía ese trabajo en plena animación y se trababa.
   */
  async calentar(): Promise<void> {
    const respiro = () => new Promise<void>((si) => window.setTimeout(si, 0));
    for (const i of [...this.items]) for (const t of [i.malla.material.map, i.malla.material.emissiveMap]) if (t && this.vivo && this.items.includes(i)) { this.r.initTexture(t); await respiro(); }
    if (!this.vivo) return;
    const papelito = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.01, 0.01), this.matConfeti, 1); papelito.setMatrixAt(0, new THREE.Matrix4()); papelito.setColorAt(0, new THREE.Color()); papelito.frustumCulled = false; this.s.add(papelito);
    const mostrarTodo = () => { for (const o of [...this.items.map((i) => i.malla), this.guirnalda, this.s.getObjectByName("mesa")!]) o.visible = true; };
    mostrarTodo(); await this.r.compileAsync(this.s, this.cam).catch(() => {});
    if (this.vivo) {
      // Un dibujo completo, sombras incluidas, y enseguida el cuadro normal encima: no llega a verse.
      mostrarTodo(); this.r.shadowMap.needsUpdate = true; this.r.render(this.s, this.cam); this.s.remove(papelito); this.vuelta = 0; this.cuadro(performance.now());
      this.ritmo.activo = true;
    }
    papelito.geometry.dispose(); papelito.dispose();
  }
  /** Detiene el dibujo mientras otra cosa tapa la escena. */
  pausar(si: boolean) { this.ritmo.ultimo = 0; this.r.setAnimationLoop(si ? null : (t) => this.cuadro(t)); }

  /** Si va lento, baja la nitidez. Si bajarla no ayuda (ahorro de batería a 30 cuadros), la devuelve y no insiste. */
  private vigilar(ms: number) {
    const q = this.ritmo, d = ms - q.ultimo; q.ultimo = ms; if (!q.activo || d <= 0 || d > 120) return;
    q.suma += d; if (++q.n < 45) return;
    const medio = q.suma / q.n; q.n = q.suma = 0;
    const poner = (n: number) => { this.nitidez = n; this.r.setPixelRatio(n); };
    if (q.antes && medio > q.antes * 0.92) { poner(q.previa); q.activo = false; return; }
    if (medio > 22 && this.nitidez > 1) { q.antes = medio; q.previa = this.nitidez; poner(Math.max(1, this.nitidez * 0.75)); } else q.antes = 0;
  }

  private quitar(cual: (i: Item) => boolean) {
    this.items = this.items.filter((i) => { if (!cual(i)) return true; this.raiz.remove(i.malla); i.malla.geometry.dispose(); i.malla.material.map?.dispose(); i.malla.material.emissiveMap?.dispose(); i.malla.material.dispose(); return false; });
  }
  private poner(p: Pieza, img: HTMLImageElement | HTMLCanvasElement, toque: Toque) {
    const ancho = (p.h * img.width) / img.height, map = this.tex(img), geo = new THREE.PlaneGeometry(ancho, p.h); geo.translate(0, p.h / 2, 0);
    const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.9, emissiveMap: p.brillo ? this.tex(encendido(img)) : null, emissive: p.brillo ? "#ffffff" : "#000", emissiveIntensity: 0 });
    const malla = new THREE.Mesh(geo, mat); malla.castShadow = malla.receiveShadow = true; malla.rotation.y = p.giro ?? 0;
    // Segunda hoja pegada atrás: le da grosor de cartón al borde
    const dorso = new THREE.Mesh(geo, mat); dorso.position.z = -0.018; malla.add(dorso);
    const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(img, 0, 0, 64, 64);
    this.items.push({ malla, p, pop: this.vista === "abierta" ? 1 : 0, fase: this.items.length * 1.7, brinco: 0, toque, alfa: x.getImageData(0, 0, 64, 64) }); this.raiz.add(malla);
  }

  private ambiente() {
    const esc = ESCENARIOS[this.datos.escena];
    this.caja.style.setProperty("--fondo-a", esc.fondo[0]); this.caja.style.setProperty("--fondo-b", esc.fondo[1]);
    (this.nieve.material as THREE.PointsMaterial).color.set(esc.nieve);
    for (const v of this.velas) this.raiz.remove(v); for (const h of this.halos) this.raiz.remove(h);
    this.velas = esc.focos.map((f) => { const l = new THREE.PointLight(esc.luz, 0, 5, 1.6); l.position.set(f.x, f.y, f.z); this.raiz.add(l); return l; });
    this.halos = esc.focos.map((f) => { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.mota(), color: esc.luz, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })); h.position.set(f.x, f.y, f.z + 0.05); h.scale.setScalar(1.7); this.raiz.add(h); return h; });

    this.guirnalda.clear(); this.focosMat = [];
    const tonos = this.datos.escena === "pesebre" ? ["#ffd56b", "#fff0c4", "#ffb347", "#ffe28f"] : ["#ff5a4f", "#ffd05c", "#58c98b", "#7cc4ff"];
    this.focosMat = tonos.map((t) => new THREE.MeshStandardMaterial({ color: t, emissive: t, emissiveIntensity: 1, roughness: 0.25 }));
    const pts: THREE.Vector3[] = []; for (let i = 0; i <= 48; i++) { const u = i / 48, tramo = (u * 3) % 1; pts.push(new THREE.Vector3((u - 0.5) * (W - 0.1), H - 0.16 - Math.sin(tramo * Math.PI) * 0.3, 0.09)); }
    this.guirnalda.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.011, 5), new THREE.MeshStandardMaterial({ color: "#21423a", roughness: 0.8 })));
    const bola = new THREE.SphereGeometry(0.05, 14, 10);
    for (let i = 1; i < 48; i += 2) { const b = new THREE.Mesh(bola, this.focosMat[((i - 1) / 2) % 4]!); b.position.copy(pts[i]!).add(new THREE.Vector3(0, -0.055, 0.02)); b.scale.y = 1.35; this.guirnalda.add(b); }
  }

  // ───────── Sobre ─────────
  ponerSobre(para: string) {
    const g = new THREE.Group(), w = W + 0.24, h = H + 0.22, y0 = -0.11, mats: THREE.Material[] = [];
    const papel = new THREE.MeshStandardMaterial({ color: "#d2bd98", roughness: 0.95, side: THREE.DoubleSide }), forro = new THREE.MeshStandardMaterial({ color: "#a32633", roughness: 0.95, side: THREE.DoubleSide });
    const frente = new THREE.MeshStandardMaterial({ map: this.tex(sobre(para)), roughness: 0.95, side: THREE.DoubleSide }); mats.push(papel, forro, frente);
    const atras = new THREE.Mesh(new THREE.PlaneGeometry(w, h), forro); atras.position.set(0, y0 + h / 2, -0.14);
    const f = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h - 1.75], [-w / 2, h]].map(([a, b]) => new THREE.Vector2(a, b))), gf = new THREE.ShapeGeometry(f), uv = gf.attributes.uv!, po = gf.attributes.position!;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, po.getX(i) / w + 0.5, po.getY(i) / h);
    const bolsillo = new THREE.Mesh(gf, frente); bolsillo.position.set(0, y0, 0.12);
    const solapa = new THREE.Group(); solapa.position.set(0, y0 + h, 0.15);
    const tri = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(0, -2.15), new THREE.Vector2(w / 2, 0)])), papel); solapa.add(tri);
    for (const m of [atras, bolsillo, tri]) m.castShadow = m.receiveShadow = true;
    const cera = new THREE.MeshStandardMaterial({ color: "#a5121f", roughness: 0.28, metalness: 0.05, envMapIntensity: 2 }), sello = new THREE.Group(); mats.push(cera); sello.position.set(0, y0 + h - 1.98, 0.2);
    for (const k of [0, 1]) {
      const m = new THREE.Group(), pts: THREE.Vector2[] = [new THREE.Vector2(0, -0.36)];
      for (let i = 0; i <= 14; i++) { const a = -Math.PI / 2 + (i / 14) * Math.PI, q = 0.37 + Math.sin(i * 2.3) * 0.022; pts.push(new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q)); }
      for (const z of [0.12, -0.12, 0.05]) pts.push(new THREE.Vector2(Math.sin(z * 40) * 0.035, z));
      const media = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.045, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4 }), cera); media.castShadow = true;
      const est: THREE.Vector2[] = []; for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 0.1 : 0.22; est.push(new THREE.Vector2(Math.max(0, Math.cos(a) * q), Math.sin(a) * q)); }
      const oro = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(est), { depth: 0.015, bevelSize: 0.008, bevelThickness: 0.008 }), new THREE.MeshStandardMaterial({ color: "#e8bd64", metalness: 1, roughness: 0.3, envMapIntensity: 2.4 })); oro.position.z = 0.08;
      m.add(media, oro); if (k) m.scale.x = -1; sello.add(m);
    }
    g.add(atras, bolsillo, solapa, sello); this.raiz.add(g); this.sobre3d = { g, solapa, sello, mats }; this.vista = "sobre"; this.encuadrar(0);
  }

  /** Se rompe el lacre, se abre la solapa y la tarjeta queda al frente. */
  async abrirSobre(suena: { crujido(): void; papel(d?: number): void }) {
    const s = this.sobre3d; if (!s) return;
    const [a, b] = s.sello.children as [THREE.Object3D, THREE.Object3D], t = gsap.timeline();
    t.to(s.sello.scale, { x: 0.86, y: 0.86, duration: 0.14, ease: "power2.in" }).call(() => suena.crujido()).to(s.sello.scale, { x: 1, y: 1, duration: 0.1 })
      .to(a.position, { x: 1.5, y: -5, z: 1.8, duration: 1, ease: "power2.in" }, "cae").to(b.position, { x: -1.5, y: -5, z: 1.8, duration: 1, ease: "power2.in" }, "cae")
      .to(a.rotation, { z: -2.4, y: 1.6, duration: 1 }, "cae").to(b.rotation, { z: 2.4, y: -1.6, duration: 1 }, "cae").call(() => suena.papel(0.6), [], "cae+=0.25")
      .to(s.solapa.rotation, { x: -Math.PI * 0.985, duration: 0.95, ease: "power2.inOut" }, "cae+=0.25").to(s.solapa.position, { z: -0.16, duration: 0.3 }, "cae+=0.85").call(() => suena.papel(0.9), [], "cae+=1.15")
      .to(s.g.position, { y: -9, duration: 1.35, ease: "power2.in" }, "cae+=1.15").fromTo(this.raiz.position, { y: 0 }, { y: 0.16, duration: 0.7, yoyo: true, repeat: 1, ease: "sine.inOut" }, "cae+=1.15");
    if (suave()) t.timeScale(6);
    await t; this.raiz.remove(s.g); this.sobre3d = null; this.vista = "cerrada"; this.encuadrar(0.7);
  }

  // ───────── Abrir y cerrar ─────────
  get abierta() { return this.vista === "abierta"; }
  async abrir(alPapel: () => void = () => {}, alTerminar: () => void = () => {}) {
    if (this.vista === "abierta") return;
    this.vista = "abierta"; this.tl?.kill(); this.orbita.enabled = false; alPapel();
    const t = (this.tl = gsap.timeline()), orden = [...this.items].sort((a, b) => a.p.z - b.p.z);
    t.to(this.e, { apertura: 1, flota: 0, duration: 1.7, ease: "power2.inOut" }, 0).add(this.encuadrar(2.6, false), 0.1);
    orden.forEach((i, n) => t.to(i, { pop: 1, duration: 1.05, ease: "back.out(1.9)" }, 0.95 + n * 0.09));
    t.to(this.e, { guirnalda: 1, duration: 0.7, ease: "back.out(1.6)" }, 1.5).to(this.nieve.material, { opacity: 0.95, duration: 1.6 }, 1.6).call(alTerminar, [], 1.9);
    if (suave()) t.timeScale(8);
    await t; this.orbita.enabled = true;
  }
  async cerrar(alPapel: () => void = () => {}) {
    if (this.vista !== "abierta") return;
    this.vista = "cerrada"; this.tl?.kill(); this.orbita.enabled = false; alPapel();
    const t = (this.tl = gsap.timeline());
    t.to(this.nieve.material, { opacity: 0, duration: 0.5 }, 0).to(this.e, { guirnalda: 0, duration: 0.4 }, 0).to(this.items, { pop: 0, duration: 0.5, ease: "power2.in", stagger: { each: 0.03, from: "end" } }, 0)
      .to(this.e, { apertura: 0, flota: 1, duration: 1.3, ease: "power2.inOut" }, 0.45).add(this.encuadrar(1.6, false), 0.4);
    if (suave()) t.timeScale(8);
    await t;
  }
  /** Muestra el estado final sin animación (editor). */
  mostrar(abierta: boolean) {
    this.tl?.kill(); this.vista = abierta ? "abierta" : "cerrada"; const v = abierta ? 1 : 0;
    Object.assign(this.e, { apertura: v, guirnalda: v, flota: 1 - v }); this.items.forEach((i) => (i.pop = v)); (this.nieve.material as THREE.Material).opacity = v * 0.95; this.encuadrar(0); this.orbita.enabled = abierta;
  }

  noche(si: boolean) { gsap.to(this.e, { noche: si ? 1 : 0, duration: suave() ? 0 : 1.6, ease: "sine.inOut", overwrite: "auto" }); }
  agitar() { gsap.killTweensOf(this.e, "viento"); this.e.viento = 1; gsap.to(this.e, { viento: 0, duration: 4.5, ease: "power2.out" }); this.items.forEach((i) => this.brincar(i, 0.5)); }
  private brincar(i: Item, f = 1) { gsap.killTweensOf(i, "brinco"); gsap.fromTo(i, { brinco: 0 }, { keyframes: { brinco: [0, f, 0, f * 0.35, 0] }, duration: 0.85, ease: "sine.inOut" }); }

  confeti() {
    if (this.confetis || suave()) return;
    const n = 170, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.085, 0.13), this.matConfeti, n), v = new Float32Array(n * 7);
    const o = this.items.find((i) => i.toque.tipo === "regalo")!.p, c = new THREE.Color(), tonos = ["#d8313f", "#f2c14e", "#2f8f5b", "#ffffff", "#6db7e0"];
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, q = 0.5 + Math.random() * 1.7; v.set([o.x, o.h, o.z, Math.cos(a) * q, 4 + Math.random() * 3.2, Math.sin(a) * q * 0.7, Math.random() * 9], i * 7); m.setColorAt(i, c.set(tonos[i % 5]!)); }
    m.frustumCulled = false; this.s.add(m); this.confetis = { m, v, t: 0 };
  }

  // ───────── Cámara ─────────
  private distancia(w: number, h: number) { const t = Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)); return Math.max(h / 2 / t, w / 2 / (t * this.cam.aspect)); }
  private toma(): { pos: THREE.Vector3; mira: THREE.Vector3 } {
    if (this.vista !== "abierta") { const m = new THREE.Vector3(0, H / 2, 0), d = this.distancia(this.vista === "sobre" ? 4.3 : 4.2, 5.1); return { pos: new THREE.Vector3(0, H / 2 + 0.25, d), mira: m }; }
    const m = new THREE.Vector3(0, 1.42, 1.25), d = Math.max(this.distancia(3.95, 0) + 0.7, this.distancia(0, 5.7) + 1.7), a = 0.36; return { pos: new THREE.Vector3(0, m.y + Math.sin(a) * d, m.z + Math.cos(a) * d), mira: m };
  }
  private encuadrar(dur: number, sola = true): gsap.core.Timeline {
    const { pos, mira } = this.toma(), t = gsap.timeline();
    if (!dur) { this.cam.position.copy(pos); this.mira.copy(mira); }
    else {
      t.to(this.mira, { x: mira.x, y: mira.y, z: mira.z, duration: dur, ease: "power2.inOut" }, 0).to(this.cam.position, { x: pos.x, y: pos.y, z: pos.z, duration: dur, ease: "power2.inOut" }, 0);
      if (this.vista === "abierta" && !suave()) t.to(this.cam.position, { x: 1.9, duration: dur * 0.55, ease: "sine.inOut" }, 0).to(this.cam.position, { x: 0, duration: dur * 0.6, ease: "sine.inOut" }, dur * 0.55);
      if (sola && suave()) t.timeScale(8);
    }
    const d = pos.distanceTo(mira); this.orbita.minDistance = d * 0.45; this.orbita.maxDistance = d * 1.15; return t;
  }
  private medir() {
    const w = this.caja.clientWidth || 1, h = this.caja.clientHeight || 1; this.r.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    if (!this.tl?.isActive()) this.encuadrar(0);
  }

  private toques() {
    let x0 = 0, y0 = 0; const el = this.r.domElement, ray = new THREE.Raycaster(), p = new THREE.Vector2();
    const buscar = (e: PointerEvent): Item | undefined => {
      const b = el.getBoundingClientRect(); p.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2); ray.setFromCamera(p, this.cam);
      for (const h of ray.intersectObjects(this.items.filter((i) => i.malla.visible).map((i) => i.malla), false)) {
        const i = this.items.find((q) => q.malla === h.object)!, px = Math.min(63, Math.floor(h.uv!.x * 64)), py = Math.min(63, Math.floor((1 - h.uv!.y) * 64));
        if (i.alfa!.data[(py * 64 + px) * 4 + 3]! > 100) return i;
      }
      return undefined;
    };
    el.addEventListener("pointerdown", (e) => { x0 = e.clientX; y0 = e.clientY; });
    el.addEventListener("pointerup", (e) => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 8) return; const i = this.abierta ? buscar(e) : undefined; if (i) { this.brincar(i); this.onToque(i.toque); } });
    el.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" && !e.buttons) el.style.cursor = this.abierta && buscar(e) ? "pointer" : this.abierta ? "grab" : "pointer"; });
  }

  private cuadro(ms: number) {
    this.vigilar(ms);
    // En el teléfono las sombras se recalculan un cuadro sí y uno no: es lo más caro de la escena y no se nota.
    if (this.tactil) { this.r.shadowMap.autoUpdate = false; if (this.vuelta++ % 2 === 0) this.r.shadowMap.needsUpdate = true; }
    this.reloj.update(ms); const dt = Math.min(this.reloj.getDelta(), 0.05), t = this.reloj.getElapsed(), e = this.e, q = suave() ? 0 : 1;
    const ang = (e.apertura * Math.PI) / 2, sn = Math.sin(ang), cs = Math.cos(ang); this.tapa.rotation.x = ang;
    for (const i of this.items) {
      const { malla: m, p } = i, k = Math.max(0, i.pop); m.visible = k > 0.02 && !m.userData.oculto; if (!m.visible) continue;
      let y = p.z * cs * 0.98 + (p.y ?? 0) * Math.min(1, k), x = p.x, rz = 0, esc = 1; const f = i.fase;
      if (q) switch (p.gesto) {
        case "vaiven": rz = Math.sin(t * 1.15 + f) * 0.022; break;
        case "salto": { const s = Math.sin(t * 0.8 + f); if (s > 0.9) y += Math.sin(((s - 0.9) / 0.1) * Math.PI * 0.5) * 0.05; rz = Math.sin(t * 1.6 + f) * 0.03; break; }
        case "flota": y += Math.sin(t * 0.95 + f) * 0.06; rz = Math.sin(t * 0.7) * 0.035; break;
        case "vuelo": x += Math.sin(t * 0.38) * 0.26; y += Math.sin(t * 0.85) * 0.07; rz = Math.sin(t * 0.85 + 0.9) * 0.035; break;
        case "pulso": esc = 1 + Math.sin(t * 1.7 + f) * 0.022; break;
      }
      m.position.set(x, y + i.brinco * 0.2, Math.max(0.06, p.z * sn)); m.scale.set(esc * (1 - i.brinco * 0.07), k * esc * (1 + i.brinco * 0.09), 1); m.rotation.z = rz;
      m.material.emissiveIntensity = (p.brillo ?? 0) * e.noche * 1.5;
    }
    this.guirnalda.visible = e.guirnalda > 0.02; this.guirnalda.scale.y = 1; this.guirnalda.position.y = (1 - e.guirnalda) * 0.6;
    this.focosMat.forEach((m, i) => (m.emissiveIntensity = (0.45 + e.noche * 1.9) * (0.62 + 0.38 * Math.sin(t * 2.3 * q + i * 1.57))));
    this.velas.forEach((l, i) => (l.intensity = e.apertura * (0.8 + e.noche * 1.5) * (1 + Math.sin(t * 7 * q + i * 3) * 0.05)));
    this.halos.forEach((h, i) => (h.material.opacity = e.apertura * (0.04 + e.noche * 0.26) * (1 + Math.sin(t * 1.9 * q + i) * 0.12)));
    this.sol.intensity = 2.6 - e.noche * 2.35; this.cieloLuz.intensity = 1.2 - e.noche * 0.86; this.s.environmentIntensity = 0.42 - e.noche * 0.34; if (e.noche !== this.nocheVista) { this.nocheVista = e.noche; this.caja.style.setProperty("--noche", e.noche.toFixed(3)); }

    const pos = this.nieve.geometry.attributes.position as THREE.BufferAttribute, a = pos.array as Float32Array;
    if (q && (this.nieve.material as THREE.Material).opacity > 0) {
      for (let i = 0; i < this.vel.length; i++) {
        const j = i * 3, v = this.vel[i]!; a[j + 1]! -= v * dt * (1 - e.viento * 5); a[j]! += (Math.sin(t * 0.7 + i) * 0.1 + Math.sin(t * 5 + i * 2.1) * 2.2 * e.viento) * dt; a[j + 2]! += Math.cos(t * 4 + i) * 1.4 * e.viento * dt;
        if (a[j + 1]! < 0) a[j + 1] = 5.4; if (a[j + 1]! > 5.6) a[j + 1] = 0.1; if (Math.abs(a[j]!) > 3.2) a[j]! *= -0.98;
      }
      pos.needsUpdate = true;
    }
    if (this.confetis) {
      const c = this.confetis, d = new THREE.Object3D(); c.t += dt;
      for (let i = 0; i < c.m.count; i++) { const j = i * 7, v = c.v; v[j + 4]! -= 6.5 * dt; if (v[j + 4]! < -1.1) v[j + 4] = -1.1; for (let k = 0; k < 3; k++) v[j + k]! += v[j + 3 + k]! * dt; d.position.set(v[j]!, Math.max(0.02, v[j + 1]!), v[j + 2]!); d.rotation.set(v[j + 6]! + c.t * 6, v[j + 6]! * 2 + c.t * 4, 0); d.scale.setScalar(Math.max(0, Math.min(1, 5 - c.t))); d.updateMatrix(); c.m.setMatrixAt(i, d.matrix); }
      c.m.instanceMatrix.needsUpdate = true; if (c.t > 5) { this.s.remove(c.m); c.m.dispose(); this.confetis = null; }
    }
    // Cerrada, la tarjeta flota apenas y la lámina dorada reacciona a la luz
    this.raiz.rotation.set(Math.sin(t * 0.8) * 0.03 * e.flota * q, Math.sin(t * 0.55) * 0.16 * e.flota * q, 0);
    (this.s.getObjectByName("mesa") as THREE.Mesh).visible = e.apertura > 0.55;

    if (this.orbita.enabled) { this.orbita.target.copy(this.mira); this.orbita.update(); } else this.cam.lookAt(this.mira);
    this.r.render(this.s, this.cam);
  }

  /** Foto fija de la escena, para miniaturas y la vista previa de WhatsApp. */
  capturar(w: number, h: number, calidad = 0.88): Promise<Blob> {
    const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d")!, [a, b] = ESCENARIOS[this.datos.escena].fondo, g = x.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, Math.max(w, h) * 0.75);
    g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h);
    this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.encuadrar(0); this.orbita.enabled = false; this.cuadro(performance.now()); x.drawImage(this.r.domElement, 0, 0, w, h);
    this.r.setPixelRatio(this.nitidez); this.medir(); this.orbita.enabled = this.abierta;
    return new Promise((si) => c.toBlob((q) => si(q!), "image/jpeg", calidad));
  }

  destruir() { this.vivo = false; this.obs.disconnect(); this.r.setAnimationLoop(null); this.tl?.kill(); this.orbita.dispose(); this.r.dispose(); this.r.domElement.remove(); }
}
