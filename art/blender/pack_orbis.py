"""Adds bloom and packs the ORBI renders in one atlas (bodies + cores)."""
import sys
import cv2
import numpy as np

SRC, OUT = (sys.argv + ["", ""])[1:3]
KINDS = ["FOTON", "HYDRO", "AERO", "TERMO", "MAGNE", "ATON", "KINETRIX", "H2NOVA", "QUANTUM", "GAIA"]
CELL = 160


def bloom(img, amount):
    a = img[..., 3:4].astype(np.float32) / 255
    pre = img[..., :3].astype(np.float32) / 255 * a
    sat = pre.max(2, keepdims=True) - pre.min(2, keepdims=True)
    lum = pre.max(2, keepdims=True)
    hot = pre * np.clip((sat - .25) * 2.2, 0, 1) + pre * np.clip((lum - .9) * 4, 0, 1) * .3
    g = sum(cv2.GaussianBlur(hot, (0, 0), s) * w for s, w in ((5, .55), (16, .75), (34, .8)))
    g *= amount
    rgb = 1 - (1 - np.clip(pre, 0, 1)) * (1 - np.clip(g, 0, 1))
    al = np.clip(np.maximum(a, 1 - (1 - a) * (1 - g.max(2, keepdims=True))), 0, 1)
    out = np.where(al > 1e-3, rgb / np.maximum(al, 1e-3), 0)
    return (np.dstack([np.clip(out, 0, 1), al]) * 255 + .5).astype(np.uint8)


if __name__ == "__main__":
    atlas = np.zeros((CELL * len(KINDS), CELL * 5, 4), np.uint8)
    for row, kind in enumerate(KINDS):
        for col, layer in enumerate(("1", "2", "3", "4", "core")):
            im = cv2.imread(f"{SRC}/{kind}_{layer}.png", cv2.IMREAD_UNCHANGED)
            if im is None:
                raise SystemExit(f"missing {kind}_{layer}")
            im = bloom(im, .55 if layer == "core" else .7 + .18 * int(layer))
            im = cv2.resize(im, (CELL, CELL), interpolation=cv2.INTER_AREA)
            atlas[row * CELL:(row + 1) * CELL, col * CELL:(col + 1) * CELL] = im
    cv2.imwrite(OUT, atlas, [cv2.IMWRITE_WEBP_QUALITY, 88])
