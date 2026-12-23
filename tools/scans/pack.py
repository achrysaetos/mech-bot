#!/usr/bin/env python3
"""Packs scanned surfaces into src/render/scans/*.avif.

    python3 tools/scans/pack.py            all layers
    python3 tools/scans/pack.py steel wear only these

Sources are CC0 and are downloaded once into checks/scans/ (see LICENSES.md beside the images).
Needs numpy, scipy, opencv-python-headless and pillow.

Each layer becomes two pictures. <name>.avif is grey, 2048 x 2048 (1024 for soft surfaces), and its quarters are the
four channels: R top left, G top right, B bottom left, A bottom right. <name>.tint.avif is 512 x 1024: the real colour
above, the height as grey below. Rows run from the top, as v = 1.
"""
import sys, os, io, zipfile, urllib.request
import numpy as np, cv2
from scipy import ndimage as nd
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
CACHE = os.environ.get('SCANS') or os.path.join(ROOT, 'checks', 'scans')
OUT = os.path.join(ROOT, 'src', 'render', 'scans')
N = 1024
AGENT = {'User-Agent': 'texture-packer'}

# ---- sources ----
def fetch(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=120) as r:
        return r.read()

def ambient(name, kind):
    """One map of an ambientCG material."""
    path = os.path.join(CACHE, f'{name}_2K-JPG_{kind}.jpg')
    if not os.path.exists(path):
        os.makedirs(CACHE, exist_ok=True)
        with zipfile.ZipFile(io.BytesIO(fetch(f'https://ambientcg.com/get?file={name}_2K-JPG.zip'))) as z:
            for n in z.namelist():
                n = os.path.basename(n)
                if n.startswith(name) and n.endswith('.jpg'):
                    with open(os.path.join(CACHE, n), 'wb') as f: f.write(z.read(n))
    return path

HAVEN = {'diff': 'diff', 'rough': 'rough', 'nor': 'nor_gl', 'disp': 'disp', 'ao': 'ao'}
def haven(name, kind):
    """One map of a Poly Haven texture."""
    path = os.path.join(CACHE, f'{name}_{kind}.jpg')
    if not os.path.exists(path):
        os.makedirs(CACHE, exist_ok=True)
        url = f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/{name}/{name}_{HAVEN[kind]}_2k.jpg'
        with open(path, 'wb') as f: f.write(fetch(url))
    return path

def grey(path):
    a = cv2.imread(path, cv2.IMREAD_GRAYSCALE)
    if a is None: raise SystemExit('cannot read ' + path)
    return a.astype(np.float32) / 255
def linear(a): return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
def light(path):
    """Linear luminance of a colour picture."""
    a = linear(cv2.imread(path, cv2.IMREAD_COLOR).astype(np.float32) / 255)
    return (a @ np.array([.0722, .7152, .2126], np.float32)).astype(np.float32)
def slope(path):
    """Slope of the surface in u and v from an OpenGL normal map."""
    n = cv2.imread(path, cv2.IMREAD_COLOR).astype(np.float32) / 127.5 - 1
    z = np.maximum(n[..., 0], .15)
    s = np.stack([-n[..., 2] / z, -n[..., 1] / z])
    return s - s.mean((1, 2), keepdims=True)

# ---- tools ----
def blur(a, sigma):
    """Gaussian blur that wraps at the borders. Wide ones run on a small copy."""
    if sigma < 6: return nd.gaussian_filter(a, sigma, mode='wrap')
    f = max(1, int(sigma // 3)); f = 2 ** int(np.log2(f)); h, w = a.shape
    small = cv2.resize(a, (w // f, h // f), interpolation=cv2.INTER_AREA)
    small = nd.gaussian_filter(small, sigma / f, mode='wrap')
    pad = np.pad(small, 2, mode='wrap')
    big = cv2.resize(pad, ((w // f + 4) * f, (h // f + 4) * f), interpolation=cv2.INTER_CUBIC)
    return big[2 * f:2 * f + h, 2 * f:2 * f + w]
def half(a):
    return a if a.shape[0] == N else cv2.resize(a, (N, N), interpolation=cv2.INTER_AREA)
def roll(a, x, y): return np.roll(a, (int(y * a.shape[0]), int(x * a.shape[1])), (0, 1))
def tone(a, wide=.06, keep=.25, gain=1.):
    """Brightness as a factor: .5 is the mean. Patches wider than `wide` of the tile are taken out, except `keep`."""
    a = np.maximum(a, 1e-4); a = a / a.mean()
    base = blur(a, wide * a.shape[0])
    a = a / base ** (1 - keep)
    a = (a / a.mean()) ** gain
    return a / a.mean() * .5
def even(a, wide=.06, keep=.3, spread=.13):
    """Roughness and masks: mean .5, a fixed spread, wide patches mostly taken out."""
    a = a - (1 - keep) * blur(a, wide * a.shape[0])
    a = a - a.mean()
    return .5 + a * (spread / max(a.std(), 1e-5))
def relief(s, top=.8):
    """Slopes scaled so that all but the steepest 1% stay inside `top` of the range."""
    peak = np.percentile(np.abs(s), 99)
    return .5 + .5 * s * (top / max(peak, 1e-5))
def rank(a):
    """Even spread of values: a share t of the tile lies below t."""
    flat = a.ravel(); order = np.argsort(flat, kind='stable')
    r = np.empty_like(flat); r[order] = np.linspace(0, 1, flat.size, dtype=np.float32)
    return r.reshape(a.shape)

# ---- layers ----
def wear():
    # Chips: the bare spots of two really chipped paints as one field. The deeper inside a chip, the higher.
    mask = np.maximum(half(grey(ambient('PaintedMetal004', 'Metalness'))),
                      roll(half(grey(ambient('PaintedMetal002', 'Metalness'))), .37, .21))
    solid = nd.binary_opening(mask > .5, iterations=1)
    pad = 128; tiled = np.pad(solid, pad, mode='wrap')
    inside = nd.distance_transform_edt(tiled)[pad:-pad, pad:-pad]
    outside = nd.distance_transform_edt(~tiled)[pad:-pad, pad:-pad]
    # Paint flakes along rough lines, so the distance is broken up by the height of the paint itself.
    crust = half(grey(ambient('PaintedMetal004', 'Displacement'))); crust = crust - blur(crust, 18); crust /= crust.std()
    grit = half(grey(ambient('SurfaceImperfections014', 'Opacity'))); grit = grit - blur(grit, 10); grit /= grit.std()
    wobble = blur((crust * .7 + grit).astype(np.float32), .8)
    d = inside * 1.0 - outside + wobble * 1.6 * np.clip(outside / 6, .35, 2.2)
    chips = 1 - np.sqrt(1 - rank(d.astype(np.float32)) * .99999)   # the top share a of the tile lies above 1-sqrt(a)
    scratch = np.clip(half(grey(ambient('Scratches003', 'Opacity'))) * 1.5 + roll(half(grey(ambient('Scratches005', 'Opacity'))), .5, .3) * .7, 0, 1)
    grime = even(half(grey(ambient('SurfaceImperfections014', 'Opacity'))), .12, .5, .17)
    streak = even(half(grey(ambient('SurfaceImperfections003', 'Opacity'))), .16, .45, .17)
    return {'map': (chips, scratch, grime, streak)}

def steel():
    a = ambient
    t = tone(half(light(a('Metal046B', 'Color'))), .05, .2) * .5 + tone(half(light(a('Metal038', 'Color'))), .05, .3) * .5
    r = even(half(grey(a('Metal046B', 'Roughness'))) + .5 * half(grey(a('Metal021', 'Roughness'))) + .35 * half(grey(a('Scratches005', 'Opacity'))), .06, .35)
    s = slope(a('Metal046B', 'NormalGL')); s = np.stack([half(c) for c in s]); s = relief(s)
    return {'map': (t, r, s[0], s[1]), 'tint': (colour([(ambient('Metal038', 'Color'), .5), (ambient('Metal046B', 'Color'), .5)]), height(ambient('Metal046B', 'Displacement')))}

def rust():
    t = tone(half(light(ambient('Metal025', 'Color'))), .08, .35)
    r = even(half(grey(ambient('Metal025', 'Roughness'))), .08, .35)
    s = relief(np.stack([half(c) for c in slope(ambient('Metal025', 'NormalGL'))]))
    return {'map': (t, r, s[0], s[1]), 'tint': (colour([(ambient('Metal025', 'Color'), 1)], 4), height(ambient('Metal025', 'Displacement')))}

def concrete():
    h = haven
    worn, old = half(light(h('concrete_floor_worn_001', 'diff'))), half(light(h('concrete_floor_damaged_01', 'diff')))
    t = tone(worn, .08, .4) + (tone(old, .07, .25) - .5) * .8
    r = even(even(half(grey(h('concrete_floor_worn_001', 'rough')))) + even(half(grey(h('concrete_floor_damaged_01', 'rough')))), .07, .3)
    a, b = (np.stack([half(c) for c in slope(h(n, 'nor'))]) for n in ('concrete_floor_worn_001', 'concrete_floor_damaged_01'))
    s = relief(a / a.std() + .6 * b / b.std())
    return {'map': (t, r, s[0], s[1]), 'tint': (colour([(haven('concrete_floor_worn_001', 'diff'), .7), (haven('concrete_floor_damaged_01', 'diff'), .5)]), height(haven('concrete_floor_damaged_01', 'disp')) * .5 + height(haven('concrete_floor_worn_001', 'disp')) * .5)}

def cracks():
    t = tone(half(light(haven('cracked_concrete', 'diff'))), .08, .3)
    r = even(half(grey(haven('cracked_concrete', 'rough'))), .1, .3)
    s = relief(np.stack([half(c) for c in slope(haven('cracked_concrete', 'nor'))]))
    return {'map': (t, r, s[0], s[1]), 'tint': (colour([(haven('cracked_concrete', 'diff'), 1)]), height(haven('cracked_concrete', 'disp')))}

def tread():
    t = tone(half(light(ambient('DiamondPlate008C', 'Color'))), .1, .3)
    r = even(half(grey(ambient('DiamondPlate008C', 'Roughness'))), .1, .3)
    s = relief(np.stack([half(c) for c in slope(ambient('DiamondPlate008C', 'NormalGL'))]))
    return {'map': (t, r, s[0], s[1]), 'tint': (colour([(ambient('DiamondPlate008C', 'Color'), 1)]), height(ambient('DiamondPlate008C', 'Displacement')))}

LAYERS = [wear, steel, rust, concrete, cracks, tread]


def colour(paths, wide=10):
    """The real colour without its fine brightness, which the tone carries, and without big patches of light and shade."""
    out = 0
    for path, share in paths:
        a = linear(cv2.resize(cv2.imread(path, cv2.IMREAD_COLOR), (512, 512), interpolation=cv2.INTER_AREA).astype(np.float32) / 255)
        y = np.maximum(a @ np.array([.0722, .7152, .2126], np.float32), 1e-3)
        a = a / y[..., None]
        a = np.stack([blur(a[..., i], wide * .15) for i in range(3)], -1) * y.mean()
        out = out + a * share
    a = np.clip(out, 0, 1)
    a = np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)
    return np.round(a[..., ::-1] * 255).astype(np.uint8)
def height(path):
    a = cv2.resize(grey(path), (512, 512), interpolation=cv2.INTER_AREA)
    a = a - blur(a, 90) * .8
    lo, hi = np.percentile(a, [.5, 99.5])
    return np.clip((a - lo) / max(hi - lo, 1e-5), 0, 1)

def save(picture, path, quality):
    Image.fromarray(picture).save(path, quality=quality, speed=5, subsampling='4:0:0' if picture.ndim == 2 else '4:2:0')
    return os.path.getsize(path) / 1024
def pack(make):
    made = make(); planes, tint, how = made['map'], made.get('tint'), {'quality': 50, 'size': 2048, **made.get('how', {})}
    sheet = np.block([[np.clip(planes[0], 0, 1), np.clip(planes[1], 0, 1)], [np.clip(planes[2], 0, 1), np.clip(planes[3], 0, 1)]]).astype(np.float32)
    if how['size'] < 2048: sheet = cv2.resize(sheet, (how['size'],) * 2, interpolation=cv2.INTER_AREA)
    kb = save(np.round(sheet * 255).astype(np.uint8), os.path.join(OUT, make.__name__ + '.avif'), how['quality'])
    more = 0
    if tint:
        rgb, h = tint; h = np.round(h * 255).astype(np.uint8)
        more = save(np.vstack([rgb, np.repeat(h[..., None], 3, 2)]), os.path.join(OUT, make.__name__ + '.tint.avif'), how.get('tint', 45))
    mean = linear(tint[0].reshape(-1, 3).mean(0) / 255).round(3) if tint else ''
    print(f'{make.__name__:9} {kb:5.0f} +{more:3.0f} KiB   mean', *(f'{p.mean():.2f}±{p.std():.2f}' for p in planes), '  colour', mean, flush=True)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    chosen = [m for m in LAYERS if len(sys.argv) < 2 or m.__name__ in sys.argv[1:]]
    if len(chosen) == 1: pack(chosen[0])
    else:
        # One process each, a few at a time: encoding is the slow part.
        import subprocess
        from concurrent.futures import ThreadPoolExecutor
        with ThreadPoolExecutor(os.cpu_count() or 2) as pool:
            codes = list(pool.map(lambda m: subprocess.run([sys.executable, __file__, m.__name__]).returncode, chosen))
        sys.exit(any(codes))
