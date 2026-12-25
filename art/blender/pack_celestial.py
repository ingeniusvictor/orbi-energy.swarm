"""Packs celestial.py + cosmos2d.py + ferrum_orbital.py into what the game loads.

usage: pack_celestial.py RAW_CELESTIAL RAW_ORBITAL public/assets/forged
Writes missions.webp, laws.webp, relics.webp (upgrades) and every layer of FERRUM and PYRA.
"""
import sys
import cv2
import numpy as np

RAW, ORB, OUT = sys.argv[1:4]


def load(name, folder=RAW):
    im = cv2.imread(f"{folder}/{name}.png", cv2.IMREAD_UNCHANGED)
    if im is None:
        raise SystemExit(f"missing {folder}/{name}.png")
    return im.astype(np.float32) / 255


def blur(a, r):
    return cv2.GaussianBlur(a, (0, 0), r)


def lit(im, halo=.55, gain=1.08, sat=1.08, near=.018, far=.06, edge=True):
    """Whatever shines spills light around itself, and fades before the cell ends."""
    n = im.shape[1]
    a = im[..., 3:]
    c = im[..., :3] * a
    g = c.mean(2, keepdims=True)
    c = np.clip(g + (c - g) * sat, 0, 1)
    # Never past white: clipping one channel would turn orange into yellow.
    c = c * np.minimum(gain, 1 / np.maximum(c.max(2, keepdims=True), 1e-3))
    hot = np.clip(c.max(2, keepdims=True) - .55, 0, 1) / .45 * c
    light = (blur(hot, n * near) * .8 + blur(hot, n * far) * .7) * halo
    # The halo belongs to the space around: over the body it would only wash it out.
    rgb = np.clip(c + light * (1 - a * .88), 0, 1)
    al = np.maximum(a, np.clip(light.max(2, keepdims=True) * 1.6, 0, 1))
    if edge:
        t = np.abs(np.linspace(-1, 1, im.shape[0], dtype=np.float32))
        u = np.abs(np.linspace(-1, 1, n, dtype=np.float32))
        k = np.outer(np.clip((1 - t) / .10, 0, 1), np.clip((1 - u) / .10, 0, 1))[..., None]
        al = al * np.maximum(k, (a > .5) * np.clip(k * 6, 0, 1))
    return np.dstack([np.where(al > 1e-3, np.minimum(rgb / np.maximum(al, 1e-3), 1), 0), np.clip(al, 0, 1)])


def fit(im, w, h):
    # Average in premultiplied space, or the edges turn dark.
    p = np.dstack([im[..., :3] * im[..., 3:], im[..., 3]])
    p = cv2.resize(p, (w, h), interpolation=cv2.INTER_AREA)
    return np.dstack([np.where(p[..., 3:] > 1e-3, p[..., :3] / np.maximum(p[..., 3:], 1e-3), 0), p[..., 3]])


def crop(im, pad=.0):
    ys, xs = np.where(im[..., 3] > .03)
    k = int(pad * im.shape[0])
    return im[max(0, ys.min() - k):ys.max() + 1 + k, max(0, xs.min() - k):xs.max() + 1 + k]


def save(name, im, q):
    out = (np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)
    cv2.imwrite(f"{OUT}/{name}.webp", out, [cv2.IMWRITE_WEBP_QUALITY, q])


def corona(n=512):
    """Rays that turn slowly behind a lit star."""
    y, x = np.mgrid[-1:1:n * 1j, -1:1:n * 1j]
    r, a = np.hypot(x, y), np.arctan2(y, x)
    rng = np.random.default_rng(3)
    ray = sum(w * np.maximum(0, np.cos(a * k + p)) ** e for k, p, e, w in
              [(7, rng.random() * 6, 9, .5), (11, rng.random() * 6, 14, .4), (17, rng.random() * 6, 18, .35), (4, rng.random() * 6, 30, .5)])
    f = (np.exp(-r * 4.2) * 1.2 + ray * np.exp(-r * 3.1)) * np.clip((1 - r) / .5, 0, 1) ** 1.4
    f = np.clip(f, 0, 1).astype(np.float32)
    col = np.stack([.55 + .45 * f, .85 + .15 * f, np.ones_like(f)], -1)  # BGR
    return np.dstack([col, f]).astype(np.float32)


# ------------------------------------------------------------------ missions
MISSIONS = [("star_off", .5), ("star_on", 1.0), ("sun", .9), ("ark", .6), ("prison", .8), ("fragment", .7), ("wormhole", 0), ("corona", 0)]
sheet = np.zeros((512, 1024, 4), np.float32)
for i, (name, halo) in enumerate(MISSIONS):
    im = corona() if name == "corona" else load(name)
    if halo:
        im = lit(im, halo)
    y, x = i // 4 * 256, i % 4 * 256
    sheet[y:y + 256, x:x + 256] = fit(im, 256, 256)
save("missions", sheet, 88)

# ---------------------------------------------------------------------- laws
sheet = np.zeros((1056, 1024, 4), np.float32)


def place(im, x, y, w, h):
    sheet[y:y + h, x:x + w] = fit(im, w, h)


place(load("plasma"), 0, 0, 1024, 256)
place(load("disc"), 0, 256, 512, 512)
place(load("hole_cold"), 512, 256, 384, 384)
g = lit(load("gate"), .7)
place(g[:, int(512 * .29):int(512 * .29) + 215], 896, 256, 128, 305)
place(lit(load("meteor"), .7), 512, 640, 256, 256)
r = lit(load("rift"), .8)
place(r[int(512 * .09):int(512 * .09) + 416], 768, 640, 256, 208)
place(load("streak"), 768, 848, 256, 64)
place(load("wormhole"), 0, 768, 288, 288)
place(lit(load("magma"), .8), 288, 768, 224, 224)
save("laws", sheet, 87)

# -------------------------------------------------------------------- relics
RELICS = ["solar_overcharge", "hydro_regenesis", "wind_acceleration", "thermal_expansion", "nuclear_density", "quantum_fracture", "foton_integrity",
          "swarm_cohesion", "formation_synchronizer", "hole_hot", "fusion_resonance", "command_velocity", "mitotic_mitosis", "galaxy"]
sheet = np.zeros((5 * 320, 3 * 320, 4), np.float32)
for i, name in enumerate(RELICS):
    im = load(name)
    if name not in ("hole_hot", "galaxy"):
        im = lit(im, .75)
    y, x = i // 3 * 320, i % 3 * 320
    sheet[y:y + 320, x:x + 320] = fit(im, 320, 320)
save("relics", sheet, 86)


# -------------------------------------------------------------------- worlds
def octave(w, h, cx, cy, seed):
    g = np.random.default_rng(seed).random((cy, cx)).astype(np.float32)
    big = np.block([[g, g, g], [g, g, g], [g, g, g]])
    return cv2.resize(big, (w * 3, h * 3), interpolation=cv2.INTER_CUBIC)[h:2 * h, w:2 * w]


def fbm(w, h, seed, base=(5, 2), n=7, gain=.55):
    out, amp, tot = np.zeros((h, w), np.float32), 1.0, 0.0
    for i in range(n):
        out += amp * octave(w, h, base[0] * 2 ** i, base[1] * 2 ** i, seed + i)
        tot += amp
        amp *= gain
    return out / tot


def bgr(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (5, 3, 1)], np.float32)


SKIES = {  # ink, cloud, light, shade, seed
    "ferrum": ("#080a1c", "#6b2c22", "#ff8a3c", "#2a3f86", 210),
    "pyra": ("#12060f", "#7a1c2c", "#ff5a2a", "#4a1f6e", 410),
}


def sky(w, h, name):
    """Nebula with stars. It closes on itself sideways."""
    ink, cloud, light, shade, seed = SKIES[name]
    a, b, c = fbm(w, h, seed), fbm(w, h, seed + 30), fbm(w, h, seed + 60, (4, 2))
    x, y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    wrapped = np.hstack([a, a, a])
    clouds = cv2.remap(wrapped, w + (x + (b - .5) * 520), np.clip(y + (c - .5) * 520, 0, h - 1), cv2.INTER_LINEAR)
    fil = 1 - np.abs(cv2.remap(np.hstack([b] * 3), w + (x + (a - .5) * 380), np.clip(y + (c - .5) * 380, 0, h - 1), cv2.INTER_LINEAR) * 2 - 1)
    clouds = (clouds - clouds.mean()) / clouds.std() * .085 + .5
    m = np.clip((clouds - .45) * 4.4, 0, 1)[..., None] ** 1.3
    g = (np.clip((clouds - .53) * 5.5, 0, 1) * np.clip((fil - .60) * 2.7, 0, 1))[..., None]
    img = bgr(ink) + bgr(cloud) * m * .60 + bgr(light) * g * .40 + bgr(shade) * np.clip((.50 - clouds) * 4, 0, 1)[..., None] * .22
    rng = np.random.default_rng(seed)
    for count, lo, hi, rad in ((2600, .10, .42, 0), (380, .35, .9, 1), (36, .8, 1.0, 2)):
        xs, ys = rng.integers(0, w, count), rng.integers(0, h, count)
        layer = np.zeros((h, w, 3), np.float32)
        layer[ys, xs] = rng.uniform(.78, 1, (count, 3)) * rng.uniform(lo, hi, count)[:, None]
        if rad:
            wide = np.hstack([layer] * 3)
            soft = np.maximum(wide, blur(wide, rad * .9) * 4.5)
            if rad == 2:
                soft = soft + blur(soft, 7) * 5
            layer = soft[:, w:2 * w]
        img = 1 - (1 - np.clip(img, 0, 1)) * (1 - np.clip(layer, 0, 1))
    return img


def wide_lit(im, halo, gain, sat):
    n = im.shape[1]
    big = np.hstack([im[:, -n // 8:], im, im[:, :n // 8]])
    out = lit(big, halo, gain, sat, .0016, .008, edge=False)
    return out[:, n // 8:n // 8 + n]


for world, prefix in (("ferrum", "orbital"), ("pyra", "pyra")):
    far = load(f"{prefix}_far", ORB)
    h, w = far.shape[:2]
    back = sky(w, h, world)
    body = wide_lit(far, .5, .62, .92)
    img = back * (1 - body[..., 3:]) + body[..., :3] * body[..., 3:]
    # Distance blur: what is far must not compete with what shoots.
    img = blur(np.hstack([img[:, -24:], img, img[:, :24]]), .9)[:, 24:-24]
    save(f"{world}-far", img * .92, 90)
    # Lava is as bright as an attack: behind the fight it has to burn lower.
    mid, near, sat = (.66, .70, .94) if world == "ferrum" else (.50, .58, .86)
    save(f"{world}-mid", wide_lit(load(f"{prefix}_mid", ORB), .5, mid, sat), 88)
    save(f"{world}-near", wide_lit(load(f"{prefix}_near", ORB), .55, near, sat), 88)
SCENES = ["OBSIDIAN_GATE", "EMBER_ESCARPMENT", "LAVA_CAUSEWAY", "PRESSURE_FISSURE", "MAGMA_SANCTUM", "CORE_CALDERA"]
sheet = np.zeros((1008, 2268, 4), np.float32)
for i, name in enumerate(SCENES):
    y, x = i // 3 * 504, i % 3 * 756
    sheet[y:y + 504, x:x + 756] = fit(lit(load(f"pyra_{name}", ORB), .45, .48, .84, .006, .025), 756, 504)
save("pyra-landmarks", sheet, 86)
