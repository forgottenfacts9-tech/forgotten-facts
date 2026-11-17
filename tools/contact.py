import sys, glob
from pathlib import Path
from PIL import Image, ImageDraw
src_dir, out, cols = sys.argv[1], sys.argv[2], int(sys.argv[3])
files = sorted(glob.glob(f"{src_dir}/*.png"))
T = 160
rows = (len(files) + cols - 1) // cols
sheet = Image.new("RGB", (cols * (T + 10), rows * (T + 30)), (200, 200, 200))
d = ImageDraw.Draw(sheet)
for i, f in enumerate(files):
    im = Image.open(f).convert("RGBA")
    im.thumbnail((T, T))
    x, y = (i % cols) * (T + 10) + 5, (i // cols) * (T + 30) + 5
    bg = Image.new("RGBA", im.size, (240, 240, 240, 255))
    bg.alpha_composite(im)
    sheet.paste(bg.convert("RGB"), (x, y))
    d.text((x, y + T + 2), f"{i+1}:{Path(f).name}", fill=(0, 0, 0))
sheet.save(out)
print(out, len(files))
