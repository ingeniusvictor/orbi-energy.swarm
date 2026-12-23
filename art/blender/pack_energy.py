"""energy.png (from energy.py) -> the small sprite shown while the GLB loads or if WebGL is missing."""
import sys
from PIL import Image, ImageEnhance

src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGBA")
x0, y0, x1, y1 = im.getbbox()
side = max(x1 - x0, y1 - y0) + 12
cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
im = im.crop((cx - side // 2, cy - side // 2, cx - side // 2 + side, cy - side // 2 + side))
im = im.resize((256, 256), Image.LANCZOS)
rgb = ImageEnhance.Color(ImageEnhance.Brightness(im.convert("RGB")).enhance(1.35)).enhance(1.25)
rgb.putalpha(im.getchannel("A"))
rgb.save(out, "WEBP", quality=88, method=6)
