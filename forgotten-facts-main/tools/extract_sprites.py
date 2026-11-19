"""
Extracts individual sprites from a character sheet as transparent PNGs.
Background = pixels connected to the image border whose color is close to the background color.
White faces enclosed by black outlines are not removed.
Usage: extract_sprites.py SRC OUT_DIR BG_COLOR(r,g,b|alpha) TOL MIN_AREA CLOSE PREFIX
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

def bg_mask_from_border(rgb, bg_color, tol):
    dist = np.sqrt(((rgb.astype(int) - np.array(bg_color)) ** 2).sum(-1))
    candidate = dist <= tol
    lab, _ = ndimage.label(candidate)
    border_labels = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(border_labels))
    return bg  # True = background

def sprites_from_sheet(path, out_dir, bg_color, tol, min_area, close_px, prefix):
    im = Image.open(path).convert("RGBA")
    arr = np.array(im)
    rgb = arr[..., :3]
    if bg_color is None:  # sheet already has real transparency
        fg = arr[..., 3] > 10
    else:
        bg = bg_mask_from_border(rgb, bg_color, tol)
        fg = ~bg
    # Closing joins small gaps inside one character
    fg_closed = ndimage.binary_closing(fg, structure=np.ones((close_px, close_px)))
    fg_closed &= fg | ndimage.binary_dilation(fg, iterations=close_px // 2)
    lab, n = ndimage.label(fg_closed)
    out_dir.mkdir(parents=True, exist_ok=True)
    kept = []
    for i, sl in enumerate(ndimage.find_objects(lab), start=1):
        if sl is None:
            continue
        mask = (lab[sl] == i)
        if mask.sum() < min_area:
            continue
        # Alpha comes from the real (not removed) pixels
        real = fg[sl] & mask
        y0, x0 = sl[0].start, sl[1].start
        crop = np.array(im.crop((x0, y0, x0 + mask.shape[1], y0 + mask.shape[0])))
        crop[..., 3] = (real * 255).astype(np.uint8)
        name = f"{prefix}_{len(kept)+1:02d}.png"
        Image.fromarray(crop, "RGBA").save(out_dir / name)
        kept.append((name, x0, y0, mask.shape[1], mask.shape[0]))
    return kept

if __name__ == "__main__":
    src, out, color, tol, min_area, close, prefix = sys.argv[1:8]
    color = None if color == "alpha" else tuple(int(c) for c in color.split(","))
    res = sprites_from_sheet(Path(src), Path(out), color, int(tol), int(min_area), int(close), prefix)
    for r in res:
        print(*r)
    print("Total:", len(res))
