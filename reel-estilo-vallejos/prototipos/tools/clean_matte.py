import sys, glob, os, numpy as np
from PIL import Image
from scipy import ndimage
src, dst, min_frac = sys.argv[1], sys.argv[2], float(sys.argv[3])
for f in sorted(glob.glob(src + "/*.png")):
    im = np.array(Image.open(f).convert("RGBA"))
    a = im[..., 3].astype(np.float32) / 255
    m = a > 0.5
    m = ndimage.binary_opening(m, iterations=1)
    lab, n = ndimage.label(m)
    if n:
        sizes = ndimage.sum(m, lab, range(1, n + 1))
        keep = [i + 1 for i, s in enumerate(sizes) if s >= min_frac * m.size]
        m = np.isin(lab, keep)
    m = ndimage.binary_fill_holes(m)
    soft = ndimage.gaussian_filter(m.astype(np.float32), 1.2)
    im[..., 3] = (np.clip(soft, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(im).save(os.path.join(dst, os.path.basename(f)))
