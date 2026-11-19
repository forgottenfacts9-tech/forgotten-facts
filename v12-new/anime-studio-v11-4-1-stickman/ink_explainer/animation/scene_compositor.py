"""Adapter contract for compositing layered assets; no fake final render is produced."""
def validate_scene_assets(scene: dict, asset_root) -> list[str]:
    from pathlib import Path
    root = Path(asset_root)
    errors = []
    for key in ("background_asset", "character_asset"):
        value = scene.get(key)
        if value and not (root / value).is_file():
            errors.append(f"{scene.get('scene_id')}: missing {key}: {value}")
    return errors


def composite_fixed_character(background_path, character_path, output_path, *, x=0.5, y=0.92, height_ratio=0.72):
    """Place an approved transparent character sprite over a generated background.

    x/y are normalized anchor coordinates; the character image is never regenerated.
    """
    from PIL import Image
    from pathlib import Path
    bg=Image.open(background_path).convert('RGBA')
    char=Image.open(character_path).convert('RGBA')
    target_h=max(1,int(bg.height*height_ratio)); scale=target_h/char.height
    char=char.resize((max(1,int(char.width*scale)),target_h),Image.Resampling.LANCZOS)
    left=int(bg.width*x-char.width/2); top=int(bg.height*y-char.height)
    bg.alpha_composite(char,(left,top))
    out=Path(output_path); out.parent.mkdir(parents=True,exist_ok=True); bg.save(out); return out
