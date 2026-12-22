"""Recorta las láminas de arte-original/ en piezas sueltas (public/arte/*.webp). Uso: python3 herramientas/recortar.py"""
import json
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
# Nombres en orden de lectura: fila por fila, de izquierda a derecha.
NOMBRES = {
    "jengibre": [["casa", "pino", "pino-menta"], ["galleta", "galleta-moño", "bastones"], ["paletas", "farol-dulce", "taza"]],
    "noche": [["trineo"], ["pueblo", "capilla", "muneco"], ["pino-luces", "farol", "chimenea", "regalos"]],
    "pesebre": [["establo", "estrella", "angel"], ["maria", "jose", "nino", "reyes"], ["buey-burro", "llama"]],
}
F = 8  # reducción para buscar componentes

def componentes(m):
    visto = np.zeros_like(m); cajas = []
    for y, x in zip(*np.nonzero(m)):
        if visto[y, x]: continue
        q = deque([(y, x)]); visto[y, x] = 1; pts = []
        while q:
            a, b = q.popleft(); pts.append((a, b))
            for c, d in ((a+1, b), (a-1, b), (a, b+1), (a, b-1)):
                if 0 <= c < m.shape[0] and 0 <= d < m.shape[1] and m[c, d] and not visto[c, d]:
                    visto[c, d] = 1; q.append((c, d))
        if len(pts) > 150:
            p = np.array(pts); cajas.append((p[:, 1].min(), p[:, 0].min(), p[:, 1].max()+1, p[:, 0].max()+1))
    return cajas

medidas = {}
for hoja, filas in NOMBRES.items():
    im = Image.open(RAIZ / f"arte-original/{hoja}.png").convert("RGBA")
    a = np.array(im); al = a[..., 3]
    h, w = al.shape[0] // F, al.shape[1] // F
    m = (al[:h*F, :w*F].reshape(h, F, w, F).max(axis=(1, 3)) > 60).astype(np.uint8)
    cajas = componentes(m)
    total = sum(map(len, filas)); assert len(cajas) == total, (hoja, len(cajas), total)
    cajas.sort(key=lambda c: (c[1] + c[3]) / 2)
    i = 0
    for fila in filas:
        grupo = sorted(cajas[i:i+len(fila)], key=lambda c: c[0]); i += len(fila)
        for nombre, (x0, y0, x1, y1) in zip(fila, grupo):
            nombre = nombre.replace("ñ", "n")
            p = im.crop((max(0, x0*F-4), max(0, y0*F-4), x1*F+4, y1*F+4))
            if nombre == "establo":  # el hueco salió blanco: se vacía desde el centro
                d = np.array(p); claro = (d[..., :3].min(axis=2) > 205) & (d[..., 3] > 200)
                H, W = claro.shape; q = deque([(int(H*.6), W//2)]); v = np.zeros((H, W), bool); v[q[0]] = True
                while q:
                    r, c = q.popleft()
                    for s, t in ((r+1, c), (r-1, c), (r, c+1), (r, c-1)):
                        if 0 <= s < H and 0 <= t < W and claro[s, t] and not v[s, t]: v[s, t] = True; q.append((s, t))
                d[v, 3] = 0; p = Image.fromarray(d)
            p = p.crop(p.getchannel("A").point(lambda z: 255 if z > 40 else 0).getbbox())
            p.save(RAIZ / f"public/arte/{nombre}.webp", quality=88, method=6)
            medidas[nombre] = [p.width, p.height]
(RAIZ / "src/medidas.json").write_text(json.dumps(medidas, indent=1) + "\n")
print(medidas)
