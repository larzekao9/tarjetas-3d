import { $ } from "./comun.ts";
import { ZOOM, type Datos, type Encuadre } from "./datos.ts";
import { encuadrar, enmarcar, hueco, pintarFoto } from "./papel.ts";

type Imagen = HTMLImageElement;
const ficha = $<HTMLDialogElement>("d-encuadre"), lienzo = $<HTMLCanvasElement>("e-lienzo"), barra = $<HTMLInputElement>("e-zoom");
const limitar = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const fino = (n: number) => Math.round(n * 1e4) / 1e4;

/** Abre el encuadre con el marco real alrededor. Devuelve el encuadre elegido, o undefined si se canceló. */
export function pedirEncuadre(foto: Imagen, marco: Datos["marco"], actual: Encuadre | null): Promise<Encuadre | undefined> {
  const { W, H, fw, fh } = hueco(marco), fondo = enmarcar(null, marco, 1), x = lienzo.getContext("2d")!;
  lienzo.width = W; lienzo.height = H;
  const auto = encuadrar(foto, marco, null), minimo = Math.max(ZOOM.min, auto.entera), dedos = new Map<number, { x: number; y: number }>();
  let e: Encuadre = actual ? { ...actual } : { x: 0.5, y: (fh / 2 - auto.y) / auto.h, z: 1 }, pedido = 0, listo = false;

  const pintar = () => { pedido = 0; x.clearRect(0, 0, W, H); x.drawImage(fondo, 0, 0); pintarFoto(x, foto, marco, e); };
  /** Deja el centro donde de verdad quedó, para que arrastrar contra un borde no acumule recorrido. */
  const poner = (n: Encuadre) => {
    const z = limitar(n.z, minimo, ZOOM.max), p = encuadrar(foto, marco, { ...n, z });
    e = { x: limitar((fw / 2 - p.x) / p.w, 0, 1), y: limitar((fh / 2 - p.y) / p.h, 0, 1), z };
    barra.value = String(Math.log(e.z)); pedido ||= requestAnimationFrame(pintar);
  };
  const mover = (dx: number, dy: number) => { const p = encuadrar(foto, marco, e), k = W / lienzo.getBoundingClientRect().width; poner({ x: e.x - (dx * k) / p.w, y: e.y - (dy * k) / p.h, z: e.z }); };
  const abertura = () => { const [a, b] = [...dedos.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };

  barra.min = String(Math.log(minimo)); barra.max = String(Math.log(ZOOM.max)); barra.step = "0.01"; poner(e);
  barra.oninput = () => poner({ ...e, z: Math.exp(Number(barra.value)) });
  $("e-entera").onclick = () => poner({ x: 0.5, y: 0.5, z: minimo });
  $("e-llenar").onclick = () => poner({ ...e, z: 1 });
  lienzo.onpointerdown = (ev) => { lienzo.setPointerCapture(ev.pointerId); dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); };
  lienzo.onpointermove = (ev) => {
    const antes = dedos.get(ev.pointerId); if (!antes) return;
    const previa = abertura(), n = dedos.size; dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    mover((ev.clientX - antes.x) / n, (ev.clientY - antes.y) / n);
    if (n === 2 && previa) poner({ ...e, z: (e.z * abertura()) / previa });
  };
  lienzo.onpointerup = lienzo.onpointercancel = (ev) => { dedos.delete(ev.pointerId); };
  lienzo.onwheel = (ev) => { ev.preventDefault(); poner({ ...e, z: e.z * Math.exp(-ev.deltaY * 0.002) }); };
  lienzo.onkeydown = (ev) => {
    const paso = 12, flechas: Record<string, [number, number]> = { ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] }, f = flechas[ev.key];
    if (f) { ev.preventDefault(); mover(...f); } else if (ev.key === "+" || ev.key === "-") poner({ ...e, z: e.z * (ev.key === "+" ? 1.1 : 1 / 1.1) });
  };
  $("e-listo").onclick = () => { listo = true; ficha.close(); };
  pintar(); ficha.showModal();
  return new Promise((si) => ficha.addEventListener("close", () => { cancelAnimationFrame(pedido); dedos.clear(); si(listo ? { x: fino(e.x), y: fino(e.y), z: fino(e.z) } : undefined); }, { once: true }));
}
