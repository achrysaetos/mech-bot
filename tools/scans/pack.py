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
    return a if a.shape == (N, N) else cv2.resize(a, (N, N), interpolation=cv2.INTER_AREA)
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
A, H = ambient, haven
def slopes(path): return np.stack([half(c) for c in slope(path)])
def from_height(h, scale=1.):
    """Slopes of a drawn height field that wraps. Row 0 is the top, so v falls with the rows."""
    return np.stack([np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, 1, 0) - np.roll(h, -1, 0)]) * scale
def noise(seed, sigma):
    a = blur(np.random.default_rng(seed).standard_normal((N, N)).astype(np.float32), sigma)
    return a / a.std()
def bright(path, *how): return tone(half(light(path)), *how)
def matt(path): return half(grey(path))

def wear():
    # Chips: the bare spots of two really chipped paints as one field. The deeper inside a chip, the higher.
    mask = np.maximum(matt(A('PaintedMetal004', 'Metalness')), roll(matt(A('PaintedMetal002', 'Metalness')), .37, .21))
    solid = nd.binary_opening(mask > .5, iterations=1)
    pad = 128; tiled = np.pad(solid, pad, mode='wrap')
    inside = nd.distance_transform_edt(tiled)[pad:-pad, pad:-pad]
    outside = nd.distance_transform_edt(~tiled)[pad:-pad, pad:-pad]
    # Paint flakes along rough lines, so the distance is broken up by the height of the paint itself.
    crust = matt(A('PaintedMetal004', 'Displacement')); crust = crust - blur(crust, 18); crust /= crust.std()
    grit = matt(A('SurfaceImperfections014', 'Opacity')); grit = grit - blur(grit, 10); grit /= grit.std()
    wobble = blur((crust * .7 + grit).astype(np.float32), .8)
    d = inside - outside + wobble * 1.6 * np.clip(outside / 6, .35, 2.2)
    chips = 1 - np.sqrt(1 - rank(d.astype(np.float32)) * .99999)   # a share a of the tile lies above 1-sqrt(a)
    scratch = np.clip(matt(A('Scratches003', 'Opacity')) * 1.5 + roll(matt(A('Scratches005', 'Opacity')), .5, .3) * .7, 0, 1)
    grime = even(matt(A('SurfaceImperfections014', 'Opacity')), .12, .5, .17)
    streak = even(matt(A('SurfaceImperfections003', 'Opacity')), .16, .45, .17)
    return {'map': (chips, scratch, grime, streak), 'how': {'quality': 44}}

def steel():
    # Rolled plate that has been handled and dragged: smooth, stained, with two directions of scratches.
    lines = matt(A('Scratches005', 'Opacity')); cuts = matt(A('Scratches003', 'Opacity'))
    marks = np.clip(lines * .9 + cuts * 1.1, 0, 1)
    t = bright(A('Metal024', 'Color'), .05, .15) * .45 + bright(A('Metal061B', 'Color'), .05, .3, 2.) * .55 + marks * .22
    r = even(matt(A('Metal024', 'Roughness')), .05, .25) * .5 + even(matt(A('Metal061B', 'Roughness')), .05, .4) * .5
    dents = matt(A('Metal061B', 'Displacement')); dents = dents - blur(dents, 40)
    s = from_height(blur((dents / dents.std() * .8 + noise(3, 14) * 1.6).astype(np.float32), 1.5) * .05 - blur(marks.astype(np.float32), .6) * .3)
    s += slopes(A('Metal038', 'NormalGL')) * .25
    return {'map': (tone(t, .1, .5), even(r + marks * .25, .1, .6), *relief(s)),
            'tint': (colour([(A('Metal061B', 'Color'), 1)], albedo=.45, grey=.6), height(A('Metal061B', 'Displacement'))), 'how': {'quality': 42}}

def rust():
    r = even(matt(A('Metal025', 'Roughness')), .08, .35)
    return {'map': (bright(A('Metal025', 'Color'), .08, .35), r, *relief(slopes(A('Metal025', 'NormalGL')))),
            'tint': (colour([(A('Metal025', 'Color'), 1)], 4, albedo=.08, grey=.12), height(A('Metal025', 'Displacement'))), 'how': {'quality': 40}}

def concrete():
    worn, old = 'concrete_floor_worn_001', 'concrete_floor_damaged_01'
    t = bright(H(worn, 'diff'), .08, .4) + (bright(H(old, 'diff'), .04, .12) - .5) * .7
    r = even(even(matt(H(worn, 'rough'))) + even(matt(H(old, 'rough')), .04, .2), .07, .3)
    a, b = slopes(H(worn, 'nor')), slopes(H(old, 'nor'))
    return {'map': (tone(t, .05, .4), r, *relief(a / a.std() + .6 * b / b.std())),
            'tint': (colour([(H(worn, 'diff'), .7), (H(old, 'diff'), .5)], albedo=.2, grey=.65),
                     height(H(old, 'disp')) * .5 + height(H(worn, 'disp')) * .5), 'how': {'quality': 40}}

def cracks():
    n = 'cracked_concrete'
    return {'map': (bright(H(n, 'diff'), .08, .3), even(matt(H(n, 'rough')), .1, .3), *relief(slopes(H(n, 'nor')))),
            'tint': (colour([(H(n, 'diff'), 1)], albedo=.19, grey=.72), height(H(n, 'disp'))), 'how': {'quality': 44}}

def tread():
    n = 'DiamondPlate008C'
    return {'map': (bright(A(n, 'Color'), .1, .3), even(matt(A(n, 'Roughness')), .1, .3), *relief(slopes(A(n, 'NormalGL')))),
            'tint': (colour([(A(n, 'Color'), 1)], albedo=.32, grey=.4), height(A(n, 'Displacement')))}

def rubble():
    # Concrete that has just been broken: stones of many sizes in a pale, dusty bed. The bricks among them lose their red.
    n, fine = 'concrete_debris', 'gravel_embedded_concrete'
    t = (bright(H(n, 'diff'), .08, .3) - .5) * 1.25 + (bright(H(fine, 'diff'), .05, .2) - .5) * .5 + .5
    deep = height(H(n, 'disp')); t = tone(np.clip(t, .05, 1) * (.72 + .5 * cv2.resize(deep, (N, N))), .1, .4)
    a, b = slopes(H(n, 'nor')), slopes(H(fine, 'nor'))
    return {'map': (t, even(matt(H(n, 'rough')), .1, .4), *relief(a / a.std() + .35 * b / b.std())),
            'tint': (colour([(H(n, 'diff'), 1)], albedo=.27, grey=.8), deep), 'how': {'quality': 40}}

def cast():
    n = 'Metal046B'
    t = bright(A(n, 'Color'), .05, .25, 1.4)
    r = even(matt(A(n, 'Roughness')), .06, .35)
    return {'map': (t, r, *relief(slopes(A(n, 'NormalGL')))),
            'tint': (colour([(A(n, 'Color'), 1)], albedo=.3, grey=.3), height(A(n, 'Displacement'))), 'how': {'quality': 38}}

def rubber():
    # Moulded rubber with a pale bloom, rubbed shiny where things have dragged over it.
    rub = matt(A('SurfaceImperfections013', 'Opacity')); bloom = matt(A('SurfaceImperfections015', 'Opacity'))
    t = tone(np.clip(bright(A('Rubber004', 'Color'), .05, .3) + (even(bloom, .1, .5, .12) - .5) * .8 + rub * .35, .05, 1), .12, .5)
    r = even(even(matt(A('Rubber004', 'Roughness'))) - rub * .5 + even(bloom) * .5, .1, .5)
    s = slopes(A('Rubber004', 'NormalGL')); s = s / s.std() + from_height(blur(rub, 1.5)) * -6
    return {'map': (t, r, *relief(s)), 'tint': (colour([(A('Rubber004', 'Color'), 1)], albedo=.028, grey=.7), height(A('SurfaceImperfections015', 'Opacity'))),
            'how': {'size': 1024, 'quality': 55}}

def paint():
    # Paint sprayed on steel plate: orange peel, a few runs of dust in it, dull handling marks and hairline scratches.
    hair = matt(A('Scratches003', 'Opacity')); dull = matt(A('SurfaceImperfections014', 'Opacity')); soft = matt(A('SurfaceImperfections015', 'Opacity'))
    t = tone(np.clip(.5 + (even(soft, .12, .4, .05) - .5) + (even(dull, .1, .4, .04) - .5) + hair * .18, 0, 1), .2, .6)
    r = even(even(dull, .1, .45) + (even(soft, .1, .4) - .5) * .8 - hair * .3, .2, .7)
    peel = noise(11, 5) + noise(12, 9) * 1.3
    s = from_height(peel); s = s / s.std() + from_height(blur(hair, .7)) * -14
    specks = np.random.default_rng(5).random((N, N)) > .9997
    s += from_height(blur(specks.astype(np.float32), 1.6)) * 60
    return {'map': (t, r, *relief(s)), 'how': {'size': 1024, 'quality': 55}}

def glass():
    # Four masks, like WEAR: film of dust and wiped smears, hairline scratches, dried drops and specks, streaks that run down.
    wiped = matt(A('Smear002', 'Roughness')); film = matt(A('SurfaceImperfections015', 'Opacity')); hands = matt(A('Fingerprints009', 'Opacity'))
    smear = even(even(wiped, .15, .5) + even(film, .15, .5) * .7 + even(hands, .2, .5) * .5, .2, .7, .17)
    fine = np.clip(matt(A('Scratches005', 'Opacity')) * .9 + roll(matt(A('Scratches003', 'Opacity')), .3, .6) * .9, 0, 1)
    spots = np.clip((matt(A('SurfaceImperfections013', 'Opacity')) - .08) * 1.5, 0, 1)
    streak = even(matt(A('Leaking003', 'Opacity')) + matt(A('SurfaceImperfections003', 'Opacity')), .2, .5, .17)
    return {'map': (smear, fine, spots, streak), 'how': {'size': 1024, 'quality': 50}}

def wall():
    # Concrete cast against rough boards, lying ones, with the lips where one pour met the next.
    n, m = 'concrete_layers', 'concrete_wall_006'
    t = (bright(H(n, 'diff'), .07, .35) - .5) + (bright(H(m, 'diff'), .07, .35) - .5) * .7 + .5
    a, b = slopes(H(n, 'nor')), slopes(H(m, 'nor'))
    return {'map': (tone(np.clip(t, .05, 1), .2, .6), even(matt(H(n, 'rough')) + .5 * matt(H(m, 'rough')), .1, .4), *relief(a / a.std() + .4 * b / b.std())),
            'tint': (colour([(H(n, 'diff'), .5), (H(m, 'diff'), .5)], albedo=.22, grey=.72), height(H(n, 'disp'))), 'how': {'quality': 42}}

def asphalt():
    n, fine = 'asphalt_02', 'worn_asphalt'
    t = (bright(H(n, 'diff'), .05, .25) - .5) + (bright(H(fine, 'diff'), .05, .2) - .5) * .5 + .5
    a, b = slopes(H(n, 'nor')), slopes(H(fine, 'nor'))
    return {'map': (tone(np.clip(t, .05, 1), .2, .7), even(matt(H(n, 'rough')), .06, .3), *relief(a / a.std() * .8 + b / b.std())),
            'tint': (colour([(H(n, 'diff'), 1)], albedo=.07, grey=.8), height(H(n, 'disp'))), 'how': {'size': 1024, 'quality': 50}}

def grate():
    # Drawn, not scanned: bar grating with 16 flat bars and 8 twisted rods in a repeat. The height is 0 in the holes.
    x, y = np.meshgrid((np.arange(N) + .5) / N, (np.arange(N) + .5) / N)
    bar = np.abs((x * 16) % 1 - .5) * 2; rod = np.abs((y * 8) % 1 - .5) * 2
    teeth = .5 + .5 * np.cos(y * 64 * 2 * np.pi)
    b = np.clip((.26 - bar) / .05, 0, 1); q = np.clip((.17 - rod) / .06, 0, 1) * .85
    q *= .85 + .15 * np.sin((x * 32 + y * 64) * 2 * np.pi)
    h = np.maximum(b * (.92 + .08 * teeth), q).astype(np.float32)
    worn = steel()['map']; hole = np.clip(h * 3, 0, 1)
    t = hole * (worn[0] * .8 + .25 * h) + .04; s = from_height(blur(h, 1.2)) * 3 + (np.stack(worn[2:]) - .5) * .4 * hole
    r = np.clip(worn[1] * hole + .8 * (1 - hole), 0, 1); small = cv2.resize(h, (512, 512), interpolation=cv2.INTER_AREA)
    rgb = np.full((512, 512, 3), 158, np.uint8)
    return {'map': (np.clip(t, 0, 1), r, *relief(s, .9)), 'tint': (rgb, np.clip(small * 1.2, 0, 1)), 'how': {'size': 1024, 'quality': 50, 'tint': 40}}

def clad():
    # Steel sheet with deep ribs that run up, galvanised and stained.
    n, dirt = 'box_profile_metal_sheet', 'CorrugatedSteel005'
    t = (bright(H(n, 'diff'), .1, .4) - .5) * .8 + (bright(A(dirt, 'Color'), .1, .4) - .5) * 1.4 + .5
    r = even(matt(H(n, 'rough'))) * .4 + even(matt(A(dirt, 'Roughness')), .1, .4) * .6
    return {'map': (tone(np.clip(t, .05, 1), .3, .8), even(r, .2, .7), *relief(slopes(H(n, 'nor')), .9)),
            'tint': (colour([(A(dirt, 'Color'), 1)], albedo=.4, grey=.5), height(H(n, 'disp'))), 'how': {'size': 1024, 'quality': 52}}

def hose():
    # Drawn, not scanned: rubber hose with the print of the cloth it was cured in, and scuffed high spots.
    x, y = np.meshgrid(np.arange(N) / N, np.arange(N) / N)
    a, b = (x + y) * 24, (x - y) * 24
    over = np.sin(a * np.pi) ** 2 * (.5 + .5 * np.sign(np.sin(a * np.pi) * np.sin(b * np.pi))) + np.sin(b * np.pi) ** 2 * (.5 - .5 * np.sign(np.sin(a * np.pi) * np.sin(b * np.pi)))
    h = blur(over.astype(np.float32), 2.); rub = rubber()['map']
    t = tone(np.clip(rub[0] * (.72 + .5 * h), .02, 1), .2, .7); r = even(rub[1] - .25 * h, .2, .7)
    small = cv2.resize(h, (512, 512), interpolation=cv2.INTER_AREA)
    return {'map': (t, r, *relief(from_height(h) * 9 + (np.stack(rub[2:]) - .5) * .2)), 'tint': (np.full((512, 512, 3), 47, np.uint8), np.clip(small, 0, 1)),
            'how': {'size': 1024, 'quality': 50, 'tint': 40}}

def marks():
    # Painted marks from tools/scans/marks.mjs. Each channel holds the distance to the edge of the paint, .5 on the edge
    # and 0 or 1 at 6 pixels from it, so that a letter keeps a sharp edge close up.
    out = []
    for i in range(4):
        a = cv2.imread(os.path.join(CACHE, f'marks-{i}.png'), cv2.IMREAD_GRAYSCALE)
        if a is None: raise SystemExit('Run node tools/scans/marks.mjs first')
        a = cv2.resize(a, (N * 2, N * 2), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
        on = a > .5; d = nd.distance_transform_edt(on) - nd.distance_transform_edt(~on)
        d = np.where(np.abs(d) <= 1, (a - .5) * 2, d) / 2
        out.append(half((.5 + d / 12).clip(0, 1).astype(np.float32)))
    return {'map': out, 'how': {'quality': 62}}

LAYERS = [wear, steel, rust, concrete, cracks, tread, rubble, cast, rubber, paint, glass, wall, asphalt, grate, clad, hose, marks]


def colour(paths, wide=10, albedo=None, grey=0.):
    """The real colour without its fine brightness, which the tone carries, and without big patches of light and shade.
    `albedo` is the share of light that the real material gives back, `grey` takes out that share of the colour."""
    out = 0
    for path, share in paths:
        a = linear(cv2.resize(cv2.imread(path, cv2.IMREAD_COLOR), (512, 512), interpolation=cv2.INTER_AREA).astype(np.float32) / 255)
        y = np.maximum(a @ np.array([.0722, .7152, .2126], np.float32), 1e-3)
        a = a / y[..., None]
        a = np.stack([blur(a[..., i], wide * .15) for i in range(3)], -1) * y.mean()
        out = out + a * share
    a = out * (1 - grey) + (out @ np.array([.0722, .7152, .2126], np.float32))[..., None] * grey
    if albedo: a = a * (albedo / (a.mean((0, 1)) @ np.array([.0722, .7152, .2126])))
    a = np.clip(a, 0, 1)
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
    # Noise finer than the eye can follow costs most of the bytes, so the slopes lose the last bit of it.
    if how['size'] == 2048 and tint: sheet[N:, :N], sheet[N:, N:] = blur(sheet[N:, :N], .55), blur(sheet[N:, N:], .55)
    if how['size'] < 2048: sheet = cv2.resize(sheet, (how['size'],) * 2, interpolation=cv2.INTER_AREA)
    kb = save(np.round(sheet * 255).astype(np.uint8), os.path.join(OUT, make.__name__ + '.avif'), how['quality'])
    more = 0
    if tint:
        rgb, h = tint; h = np.round(h * 255).astype(np.uint8)
        more = save(np.vstack([rgb, np.repeat(h[..., None], 3, 2)]), os.path.join(OUT, make.__name__ + '.tint.avif'), how.get('tint', 45))
    mean = linear(tint[0].reshape(-1, 3).mean(0) / 255).round(3) if tint else ''
    print(f'{make.__name__:9} {kb:5.0f} +{more:3.0f} KiB   mean', *(f'{p.mean():.2f}±{p.std():.2f}' for p in planes), '  colour', mean, flush=True)

def sheets():
    """The list of imports for the page."""
    lines, items = [], []
    for name in (m.__name__ for m in LAYERS):
        lines.append(f"import {name} from './{name}.avif'"); item = f'map:{name}'
        if os.path.exists(os.path.join(OUT, name + '.tint.avif')):
            lines.append(f"import {name}Tint from './{name}.tint.avif'"); item += f',tint:{name}Tint'
        items.append(f'  {name}:{{{item}}}')
    with open(os.path.join(OUT, 'sheets.js'), 'w') as f:
        f.write("// Written by tools/scans/pack.py. The pictures themselves: only the page imports this file, and esbuild turns each\n"
                "// picture into bytes (see tools/build.mjs).\nimport {loadScans} from '../scans.js'\n" + '\n'.join(lines)
                + '\n\nexport const loaded=loadScans({\n' + ',\n'.join(items)
                + "\n})\n// Tools that take pictures wait for this.\nloaded.then(()=>document.body.dataset.scans='ready')\n")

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
        if any(codes): sys.exit(1)
    sheets()
