"""Limpieza del recorte de figura (alfa de remove-background) para que el borde quede limpio.
Uso: python3 clean_matte.py <entrada_pngs> <salida_pngs> [area_minima=0.03]
1. Suaviza el alfa en el tiempo (5 cuadros) para que no titile.
2. Conserva solo figuras grandes (las bailarinas de adelante) y rellena huecos.
3. Calcula el contorno al doble de resolución: curvas suaves, sin escalones.
4. Contrae el borde 1 px y lo difumina apenas, para no arrastrar halo del fondo."""
import sys, glob, os, numpy as np
from PIL import Image
from scipy import ndimage
src, dst = sys.argv[1], sys.argv[2]
min_frac = float(sys.argv[3]) if len(sys.argv) > 3 else 0.03
files = sorted(glob.glob(src + "/*.png"))
rgb = [np.array(Image.open(f).convert("RGBA")) for f in files]
A = np.stack([im[..., 3].astype(np.float32) / 255 for im in rgb])
w = np.array([1, 2, 3, 2, 1], np.float32); w /= w.sum()
A = ndimage.convolve1d(A, w, axis=0, mode="nearest")
H, W = A.shape[1:]
for i, f in enumerate(files):
    m = A[i] > 0.5
    m = ndimage.binary_opening(m, iterations=2)
    lab, n = ndimage.label(m)
    if n:
        sizes = ndimage.sum(m, lab, range(1, n + 1))
        m = np.isin(lab, [k + 1 for k, s in enumerate(sizes) if s >= min_frac * m.size])
    m = ndimage.binary_fill_holes(m)
    m = ndimage.binary_erosion(m, iterations=1)
    big = Image.fromarray((m * 255).astype(np.uint8)).resize((W * 2, H * 2), Image.BICUBIC)
    b = ndimage.gaussian_filter(np.array(big).astype(np.float32) / 255, 3.0) > 0.5
    b = ndimage.gaussian_filter(b.astype(np.float32), 1.6)
    a = np.array(Image.fromarray((b * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS))
    out = rgb[i].copy(); out[..., 3] = a
    Image.fromarray(out).save(os.path.join(dst, os.path.basename(f)))
