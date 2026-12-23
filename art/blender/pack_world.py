"""Turns raw renders into the WebP files the game loads.

usage: pack_world.py RAW_WORLDS RAW_ENEMIES RAW_SPACE RAW_ORBIS OUT
"""
import sys
import cv2
import numpy as np
from pack_orbis import bloom, KINDS

WORLDS, FOES, SPACE, ORBIS, OUT = sys.argv[1:6]
FOE_ORDER = ["CRAWLER", "PARASITE", "DRONE", "SPLITTER", "SIEGE_PRISM", "RAILCUTTER", "SKY_SPECTER", "BEACON_PRISM", "ION_SAIL", "SPAN_WARDEN",
             "SHADE_GEAR", "M9_WELDER", "FOUNDRY_CLAW", "OXIDE_MODULATOR", "FERRITE_FOREMAN", "EMBER_SKATER", "SLAG_SPEAR", "LAVA_DREDGER", "CINDERLING", "CALDERA_SERAPH",
             "RIFT_HUNTER", "SWARM_REAVER", "VOID_ANCHOR", "MINE_WEAVER", "MIRROR_WARDEN",
             "ENERGY_THIEF", "FORMATION_CARTOGRAPHER", "CORRUPTION_SHELL", "RUN_ECHO"]
BOSS_ORDER = ["BOSS_WORM", "BOSS_TITAN", "BOSS_ARCHON", "BOSS_OMEGA", "BOSS_SOLFERNAX", "SOLFERNAX_RING_OUTER", "SOLFERNAX_RING_INNER", "BOSS_DEVOURER"]
SCENES = ["OBSIDIAN_GATE", "EMBER_ESCARPMENT", "LAVA_CAUSEWAY", "PRESSURE_FISSURE", "MAGMA_SANCTUM", "CORE_CALDERA"]
PLANETS = ["ocean", "gas", "moon", "ember", "violet", "ice"]
BIOMES = ["solar-plains", "deep-water", "cyber-void", "acid-swamp", "magma-chamber", "quantum-nexus"]


def load(path):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    if im is None:
        raise SystemExit(f"missing {path}")
    return im


def save(name, im, q):
    cv2.imwrite(f"{OUT}/{name}.webp", im, [cv2.IMWRITE_WEBP_QUALITY, q])


def lifted(im, k):
    """Dark contact halo under the body: keeps foes readable on any world."""
    a = im[..., 3].astype(np.float32) / 255
    sh = np.clip(cv2.GaussianBlur(a, (0, 0), 9 * k) * 1.25, 0, 1) * .62
    al = a + sh * (1 - a)
    rgb = np.where(al[..., None] > 1e-3, im[..., :3] * (a / np.maximum(al, 1e-3))[..., None], 0)
    return np.dstack([rgb, al * 255]).clip(0, 255).astype(np.uint8)


def grade(im, gain, sat, gamma=1.0):
    out = im.copy()
    c = im[..., :3].astype(np.float32) / 255
    g = c.mean(2, keepdims=True)
    c = np.clip(g + (c - g) * sat, 0, 1) ** gamma
    # Never past white: clipping one channel would turn orange into yellow.
    c *= np.minimum(gain, 1 / np.maximum(c.max(2, keepdims=True), 1e-3))
    out[..., :3] = (np.clip(c, 0, 1) * 255).astype(np.uint8)
    return out


def sheet(names, cols, cell, folder, k, strength):
    rows = -(-len(names) // cols)
    out = np.zeros((rows * cell, cols * cell, 4), np.uint8)
    for i, n in enumerate(names):
        im = grade(load(f"{folder}/{n}.png"), 1.22, 1.08, .92)
        body = im[..., 3].astype(np.float32)
        im = lifted(bloom(im, strength), k)
        # Glow must die before the cell border or it draws a faint square.
        t = np.abs(np.linspace(-1, 1, im.shape[0], dtype=np.float32))
        w = np.clip((1 - t) / .16, 0, 1)
        im[..., 3] = np.maximum(body, im[..., 3] * np.outer(w, w)).astype(np.uint8)
        y, x = i // cols * cell, i % cols * cell
        out[y:y + cell, x:x + cell] = cv2.resize(im, (cell, cell), interpolation=cv2.INTER_AREA)
    return out


if "foes" in sys.argv[6:] or len(sys.argv) == 6:
    save("foes", sheet(FOE_ORDER, 5, 224, FOES, 1, .75), 88)
    save("bosses", sheet(BOSS_ORDER, 4, 512, FOES, 2, .75), 86)
if "worlds" in sys.argv[6:] or len(sys.argv) == 6:
    for w in ("ferrum", "pyra"):
        far = load(f"{WORLDS}/{w}_far.png")[..., :3]
        # Distance blur: what is far must not compete with what shoots.
        # Darkness is baked here so the game does not repaint the whole screen.
        far = (far.astype(np.float32) * .78).astype(np.uint8)
        save(f"{w}-far", cv2.GaussianBlur(cv2.copyMakeBorder(far, 0, 0, 16, 16, cv2.BORDER_WRAP), (0, 0), 1.3)[:, 16:-16], 90)
        save(f"{w}-mid", grade(load(f"{WORLDS}/{w}_mid.png"), .64, .92), 88)
        save(f"{w}-near", grade(load(f"{WORLDS}/{w}_near.png"), .68, .95), 88)
    marks = np.zeros((1008, 2268, 4), np.uint8)
    for i, n in enumerate(SCENES):
        marks[i // 3 * 504:i // 3 * 504 + 504, i % 3 * 756:i % 3 * 756 + 756] = cv2.resize(
            grade(load(f"{WORLDS}/pyra_{n}.png"), .62, .9), (756, 504), interpolation=cv2.INTER_AREA)
    save("pyra-landmarks", marks, 86)
if "space" in sys.argv[6:] or len(sys.argv) == 6:
    for b in BIOMES:
        save(f"space-{b}", cv2.resize(load(f"{SPACE}/space-{b.replace('-', '_')}.png")[..., :3], (1440, 864), interpolation=cv2.INTER_AREA), 88)
    planets = np.zeros((960, 1440, 4), np.uint8)
    for i, n in enumerate(PLANETS):
        planets[i // 3 * 480:i // 3 * 480 + 480, i % 3 * 480:i % 3 * 480 + 480] = cv2.resize(grade(load(f"{SPACE}/{n}.png"), .70, .92), (480, 480), interpolation=cv2.INTER_AREA)
    save("planets", planets, 84)
