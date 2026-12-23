"""Packs the renders of laws.py into one atlas. usage: pack_laws.py RAW_DIR OUT.webp"""
import sys
from PIL import Image, ImageEnhance, ImageFilter, ImageChops

RAW, OUT = sys.argv[1:3]
atlas = Image.new("RGBA", (1024, 1056))


def load(name, gain, sat=1.12):
    im = Image.open(f"{RAW}/{name}.png").convert("RGBA")
    a = im.getchannel("A")
    rgb = ImageEnhance.Color(ImageEnhance.Brightness(im.convert("RGB")).enhance(gain)).enhance(sat)
    # soft light around everything that glows
    hot = rgb.point(lambda v: max(0, v - 190) * 3).filter(ImageFilter.GaussianBlur(7))
    rgb = ImageChops.add(rgb, hot.point(lambda v: int(v * .5)))
    rgb.putalpha(a)
    return rgb


belt = load("belt", 1.05)
x0, y0, x1, y1 = belt.getbbox()
atlas.paste(belt.crop((0, y0, 512, y1)).resize((512, 332), Image.LANCZOS), (0, 0))
rail = load("rail", 1.1)
_, y0, _, y1 = rail.getbbox()
atlas.paste(rail.crop((0, y0, 512, y1)).resize((512, 64), Image.LANCZOS), (512, 0))
press = load("press", 1.45)
atlas.paste(press.crop(press.getbbox()).resize((448, 350), Image.LANCZOS), (0, 340))
atlas.paste(load("disc", 1.1), (512, 80))
vent = load("vent", 1.5)
b = vent.getbbox()
vent = vent.crop(b)
vent.thumbnail((448, 330), Image.LANCZOS)
atlas.paste(vent, (0, 700))
print("vent", vent.size)
atlas.paste(load("core", 1.15), (512, 600))
atlas.paste(load("portal", 1.25).resize((248, 248), Image.LANCZOS), (772, 600))
atlas.save(OUT, "WEBP", quality=86, method=6)
