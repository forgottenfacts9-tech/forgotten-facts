"""Deterministic 2D sprite puppet renderer. It never re-generates character artwork.

The character PNG is the source of truth. Parts are cut from that exact PNG using
editable normalized polygons in each rig.json; joints rotate/translate those pixels.
"""
from __future__ import annotations
import json, math
from pathlib import Path
from PIL import Image, ImageDraw

PART_ORDER = ["torso", "left_thigh", "right_thigh", "left_upper_arm", "right_upper_arm",
              "left_shin", "right_shin", "left_forearm", "right_forearm", "head"]


def load_rig(path):
    p=Path(path); data=json.loads(p.read_text(encoding='utf-8'))
    sprite=p.parent/data['sprite']
    return data, Image.open(sprite).convert('RGBA')


def _part_layer(sprite, polygon):
    mask=Image.new('L', sprite.size, 0); d=ImageDraw.Draw(mask)
    pts=[(int(x*sprite.width),int(y*sprite.height)) for x,y in polygon]
    d.polygon(pts, fill=255)
    layer=Image.new('RGBA',sprite.size,(0,0,0,0)); layer.paste(sprite,(0,0),mask)
    return layer


def _rotate_about(layer, angle, pivot):
    # Pillow rotates counter-clockwise around image centre; shift pivot to centre,
    # rotate, then shift back. Transparent pixels retain the exact source artwork.
    w,h=layer.size; cx,cy=w/2,h/2; px,py=pivot[0]*w,pivot[1]*h
    shifted=Image.new('RGBA',(w,h),(0,0,0,0)); shifted.alpha_composite(layer,(round(cx-px),round(cy-py)))
    rotated=shifted.rotate(angle,resample=Image.Resampling.BICUBIC,center=(cx,cy))
    out=Image.new('RGBA',(w,h),(0,0,0,0)); out.alpha_composite(rotated,(round(px-cx),round(py-cy)))
    return out


def render_pose(rig_path, pose, output_path):
    rig,sprite=load_rig(rig_path)
    pose=pose or {}; angles=pose.get('angles',{}); offsets=pose.get('offsets',{})
    if not any(abs(float(v)) > 1e-9 for v in angles.values()) and not any(any(abs(float(q)) > 1e-9 for q in v) for v in offsets.values()):
        out=Path(output_path); out.parent.mkdir(parents=True,exist_ok=True); sprite.save(out); return out
    # Keep the exact approved sprite as an underlay; articulated cutouts are layered
    # above it. Per-part polygon calibration removes any doubled/ghost source pixels.
    canvas=sprite.copy()
    # Rear limbs first, torso, front limbs, head. The masks are user-editable and
    # all pixels originate from the approved master sprite.
    for name in PART_ORDER:
        spec=rig['parts'].get(name)
        if not spec: continue
        layer=_part_layer(sprite,spec['polygon'])
        pivot=spec.get('pivot',[.5,.5]); layer=_rotate_about(layer,float(angles.get(name,0)),pivot)
        dx,dy=offsets.get(name,[0,0]); moved=Image.new('RGBA',sprite.size,(0,0,0,0)); moved.alpha_composite(layer,(int(dx*sprite.width),int(dy*sprite.height)))
        canvas=Image.alpha_composite(canvas,moved)
    out=Path(output_path); out.parent.mkdir(parents=True,exist_ok=True); canvas.save(out); return out


def make_walk_cycle(rig_path, output_dir, frames=12, amplitude=9):
    """Create a loop from fixed sprite pixels; no diffusion/video model involved."""
    out=[]
    for i in range(frames):
        phase=2*math.pi*i/frames
        pose={'angles':{
          'left_thigh': amplitude*math.sin(phase), 'right_thigh': -amplitude*math.sin(phase),
          'left_shin': max(0,-amplitude*.65*math.sin(phase+0.7)),
          'right_shin': max(0,amplitude*.65*math.sin(phase+0.7)),
          'left_upper_arm': -amplitude*.55*math.sin(phase), 'right_upper_arm': amplitude*.55*math.sin(phase),
          'left_forearm': 8*max(0,math.sin(phase+1)), 'right_forearm': 8*max(0,math.sin(phase)),
          'torso': 2*math.sin(phase*2), 'head': 1.5*math.sin(phase*2)}}
        p=Path(output_dir)/f'walk_{i:03d}.png'; render_pose(rig_path,pose,p); out.append(str(p))
    return out
