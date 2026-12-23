"""Packs the renders of missions.py into one 1024x512 atlas. usage: pack_missions.py RAW_DIR OUT.webp"""
import sys
from PIL import Image, ImageChops, ImageEnhance, ImageFilter

RAW, OUT = sys.argv[1:3]
CELLS = ["tower_off", "tower_on", "reactor", "capsule", "cage", "crystal", "pad"]
GAIN = {"tower_off": 1.25, "cage": 1.35, "pad": 1.2}
atlas = Image.new("RGBA", (1024, 512))
for index, name in enumerate(CELLS):
    im = Image.open(f"{RAW}/{name}.png").convert("RGBA")
    alpha = im.getchannel("A")
    rgb = ImageEnhance.Brightness(im.convert("RGB")).enhance(GAIN.get(name, 1.12))
    rgb = ImageEnhance.Color(rgb).enhance(1.12)
    hot = rgb.point(lambda v: max(0, v - 190) * 3).filter(ImageFilter.GaussianBlur(8))
    rgb = ImageChops.add(rgb, hot.point(lambda v: int(v * .5)))
    rgb.putalpha(alpha)
    atlas.paste(rgb.resize((256, 256), Image.LANCZOS), (index % 4 * 256, index // 4 * 256))
atlas.save(OUT, "WEBP", quality=88, method=6)
