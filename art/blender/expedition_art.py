"""ES-16D: menu art for the Expedition, composed from art the game already ships.

usage (repo root): python3 art/blender/expedition_art.py
Everything that matters stays inside the middle 45 %, which is all a narrow
mode card shows.
"""
from PIL import Image, ImageDraw, ImageFilter

SRC, W, H, S = "public/assets/forged", 760, 560, 2


def art(name):
    return Image.open(f"{SRC}/{name}.webp").convert("RGBA")


def paste(base, im, cx, cy, size, glow=None, dim=1.0):
    im = im.crop(im.getbbox())
    k = size * S / max(im.size)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    x, y = round(cx * S - im.width / 2), round(cy * S - im.height / 2)
    alpha = Image.new("L", base.size)
    alpha.paste(im.getchannel("A"), (x, y))
    halo = Image.new("RGBA", base.size, (*(glow or (0, 0, 8)), 255))
    halo.putalpha(alpha.filter(ImageFilter.GaussianBlur(size * S * .09)).point(
        lambda v: min(255, int(v * (.95 if glow else .8)))))
    base.alpha_composite(halo)
    if dim < 1:
        rgb = im.convert("RGB").point(lambda v: int(v * dim))
        im = Image.merge("RGBA", (*rgb.split(), im.getchannel("A")))
    layer = Image.new("RGBA", base.size)
    layer.paste(im, (x, y))
    base.alpha_composite(layer)


sky = art("space-quantum-nexus").resize((round(1440 * H * S / 864), H * S), Image.LANCZOS)
sky = sky.crop(((sky.width - W * S) // 2, 0, (sky.width + W * S) // 2, H * S))
base = Image.alpha_composite(sky, Image.new("RGBA", sky.size, (4, 8, 34, 70)))

# The way: five stops climbing around ORBI.
stops = [(258, 478), (522, 422), (242, 268), (508, 190), (392, 74)]


def bend(a, b, t, push):
    mx, my = (a[0] + b[0]) / 2 + push, (a[1] + b[1]) / 2 + 26
    u = 1 - t
    return (u * u * a[0] + 2 * u * t * mx + t * t * b[0], u * u * a[1] + 2 * u * t * my + t * t * b[1])


path = Image.new("RGBA", base.size)
pen = ImageDraw.Draw(path)
for index, (a, b) in enumerate(zip(stops, stops[1:])):
    for step in range(1, 15):
        x, y = bend(a, b, step / 15, 0)
        r = (5.2 if index < 2 else 4.2) * S
        pen.ellipse((x * S - r, y * S - r, x * S + r, y * S + r),
                    fill=(253, 224, 71, 255) if index < 2 else (226, 232, 240, 170))
base.alpha_composite(path.filter(ImageFilter.GaussianBlur(9 * S)))
base.alpha_composite(path)

planets = art("planets")
cell = lambda column, row: planets.crop((column * 480, row * 480, column * 480 + 480, row * 480 + 480))
paste(base, cell(0, 0), *stops[0], 118, (74, 222, 128))
paste(base, cell(1, 0), *stops[1], 152, (74, 222, 128))
paste(base, cell(2, 1), *stops[2], 104)
paste(base, cell(0, 1), *stops[3], 116)
boss = art("menu/world-pyra").crop((420, 0, 620, 200))
mask = Image.new("L", (800, 800))
ImageDraw.Draw(mask).ellipse((8, 8, 792, 792), fill=255)
boss.putalpha(mask.resize((200, 200), Image.LANCZOS))
paste(base, boss, *stops[4], 128, (251, 146, 60))

paste(base, art("energy"), 384, 318, 212, (96, 165, 250))
cargo = art("missions").crop((256, 256, 512, 512))
paste(base, cargo, 384, 446, 96, (253, 224, 71))
base.convert("RGB").resize((W, H), Image.LANCZOS).save(f"{SRC}/menu/mode-expedition.webp", quality=84, method=6)
