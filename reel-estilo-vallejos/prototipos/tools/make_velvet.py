"""Genera las texturas de terciopelo del telón (determinístico, semilla fija).
Uso: python3 tools/make_velvet.py  -> assets/src/telon/{panel-izq,panel-der,bambalina}.png"""
import os, numpy as np
from PIL import Image
from scipy import ndimage
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, "assets", "src", "telon"); os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(1950)

def velvet(w, h, seed_shift=0.0, mirror=False):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    v = y / h
    # los pliegues se abren hacia abajo: la tela cae y se ensancha
    xs = x * (1.0 - 0.10 * v) + 18 * np.sin(v * 2.3 + seed_shift)
    f = np.zeros_like(xs); d = np.zeros_like(xs)
    for k, (period, amp, ph) in enumerate([(170, 1.0, 0.3), (88, 0.40, 1.7), (47, 0.16, 2.9), (290, 0.6, 0.9)]):
        p = 2 * np.pi * xs / period + ph + seed_shift * (k + 1)
        f += amp * np.cos(p); d += -amp * np.sin(p) * (2 * np.pi / period)
    d /= np.abs(d).max(); f = (f - f.min()) / (f.max() - f.min())
    # terciopelo: el brillo vive en los flancos (pelo visto en ángulo), la cresta y el valle son profundos
    sheen = np.abs(d) ** 0.9
    light = 0.5 + 0.5 * np.clip(-d, -1, 1)          # luz de escena desde la izquierda-arriba
    lum = 0.05 + 0.50 * sheen ** 1.3 * (0.5 + 0.5 * light) + 0.20 * f ** 1.5
    lum *= 0.78 + 0.22 * (1 - v) ** 0.6              # cae la luz hacia el piso
    # textura de pelo: ruido fino estirado en vertical
    n = rng.normal(0, 1, (h, w)).astype(np.float32)
    n = ndimage.gaussian_filter(n, (6, 0.7)); n /= np.abs(n).max()
    lum *= 1 + 0.07 * n
    lum = np.clip(lum, 0, 1)
    # mapa de color: casi negro -> bordó sombra -> bordó -> rojo cálido
    stops = np.array([[0.00, 10, 3, 5], [0.28, 58, 13, 20], [0.55, 94, 22, 33], [0.80, 150, 40, 46], [1.0, 196, 78, 70]], np.float32)
    rgb = np.stack([np.interp(lum, stops[:, 0], stops[:, i]) for i in (1, 2, 3)], -1)
    # dobladillo con galón dorado
    hem = (y > h - 46) & (y < h - 30)
    rgb[hem] = rgb[hem] * 0.4 + np.array([190, 142, 62]) * 0.6 * (0.7 + 0.3 * sheen[hem, None])
    rgb[y >= h - 30] *= 0.55
    img = np.clip(rgb, 0, 255).astype(np.uint8)
    if mirror: img = img[:, ::-1]
    return img

W, H = 600, 1920
L = velvet(W, H, 0.0)
R = velvet(W, H, 1.3, mirror=True)
# borde interior: la tela se curva y se oscurece donde se juntan los paños
ramp = np.clip(np.linspace(1.0, 0.0, 70), 0, 1) ** 1.6
Lf = L.astype(np.float32); Rf = R.astype(np.float32)
Lf[:, -70:] *= (1 - 0.6 * ramp[::-1])[None, :, None]; Rf[:, :70] *= (1 - 0.6 * ramp)[None, :, None]
Image.fromarray(Lf.astype(np.uint8)).save(os.path.join(OUT, "panel-izq.png"))
Image.fromarray(Rf.astype(np.uint8)).save(os.path.join(OUT, "panel-der.png"))

# bambalina: festones con flecos dorados
bw, bh = 1080, 300
y, x = np.mgrid[0:bh, 0:bw].astype(np.float32)
sw = 270
u = (x % sw) / sw
edge = 175 + 70 * np.sin(np.pi * u)                  # borde inferior festoneado
inside = y < edge
fold = np.cos(2 * np.pi * u) * 0.5 + 0.5
drape = np.sin(np.pi * y / np.maximum(edge, 1) * 1.0)
lum = 0.18 + 0.38 * (np.abs(np.sin(np.pi * u * 2 + y / 90)) ** 0.9) * 0.8 + 0.18 * drape * (1 - fold * 0.5)
n = ndimage.gaussian_filter(rng.normal(0, 1, (bh, bw)).astype(np.float32), (0.7, 5)); n /= np.abs(n).max()
lum = np.clip(lum * (1 + 0.07 * n), 0, 1)
stops = np.array([[0.00, 10, 3, 5], [0.28, 58, 13, 20], [0.55, 94, 22, 33], [0.80, 150, 40, 46], [1.0, 196, 78, 70]], np.float32)
rgb = np.stack([np.interp(lum, stops[:, 0], stops[:, i]) for i in (1, 2, 3)], -1)
a = np.zeros((bh, bw), np.float32); a[inside] = 1
# galón y flecos
band = (y > edge - 16) & (y < edge)
fr = (y >= edge) & (y < edge + 26) & (np.sin(x * 1.9) > -0.2)
rgb[band] = np.array([200, 152, 70]) * (0.75 + 0.25 * np.abs(np.sin(x[band] / 7)))[:, None]
rgb[fr] = np.array([176, 128, 56]) * (0.6 + 0.4 * (1 - (y[fr] - edge[fr]) / 26))[:, None]
a[band] = 1; a[fr] = 1
a = ndimage.gaussian_filter(a, 0.8)
top = np.clip(1 - y / 60, 0, 1)[..., None] * 0.5   # sombra hacia la parrilla
rgb = rgb * (1 - top)
out = np.dstack([np.clip(rgb, 0, 255), a * 255]).astype(np.uint8)
Image.fromarray(out, "RGBA").save(os.path.join(OUT, "bambalina.png"))
print("ok", OUT)
