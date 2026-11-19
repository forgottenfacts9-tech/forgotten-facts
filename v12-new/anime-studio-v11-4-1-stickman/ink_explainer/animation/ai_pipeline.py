"""Kaggle-friendly AI asset pipeline for the two locked visual workflows.

This module deliberately keeps image generation provider-agnostic. Put API credentials
in Kaggle Secrets; never commit tokens to the repository.
"""
from __future__ import annotations
import base64, json, os, time
from pathlib import Path
from typing import Any
import requests

ROOT = Path(__file__).resolve().parents[2]
PROFILE_DIR = ROOT / "ink_explainer" / "profiles"

PROFILES = {
    "stickman": PROFILE_DIR / "stickman.json",
    "detailed_cartoon": PROFILE_DIR / "detailed_cartoon.json",
}


def load_profile(style: str, format_name: str) -> dict[str, Any]:
    if style not in PROFILES:
        raise ValueError(f"Unknown style {style!r}; choose {', '.join(PROFILES)}")
    if format_name not in {"short", "long"}:
        raise ValueError("format_name must be 'short' or 'long'")
    profile = json.loads(PROFILES[style].read_text(encoding="utf-8"))
    profile["format"] = format_name
    profile["canvas"] = {"short": [1080, 1920], "long": [1920, 1080]}[format_name]
    profile["fps"] = 24
    profile["style"] = style
    return profile


def build_locked_prompt(profile: dict[str, Any], scene_prompt: str, character: str = "main_human") -> str:
    """Compose a prompt that prioritizes the selected master style and identity invariants."""
    if character not in profile["characters"]:
        raise ValueError(f"Character {character!r} is not in the {profile['style']} character bible")
    style = profile["visual_style"]
    palette = ", ".join(style.get("palette", []))
    return (
        f"{style.get('render', '')}. Background plate for the {profile['workflow_id']} style. "
        f"Palette: {palette}. The selected character id ({character}) is composited later from its approved transparent PNG; "
        f"do NOT draw, redraw, invent, or include any people, animals, silhouettes, faces, limbs, or character shadows. "
        f"Create environment and scene props only. Scene context: {scene_prompt}. "
        f"Clean 2D illustrated background plate, no text, no watermark."
    )


class ImageGenerationAPI:
    """Generic JSON image API adapter. Configure endpoint + key via env/Kaggle Secrets.

    Expected request: POST JSON {prompt, width, height, style, reference_image?}
    Accepted response: {image_base64: ...}, {image_url: ...}, or {data:[{b64_json:...}]}.
    Adapt payload/response here if the connected provider uses another schema.
    """
    def __init__(self, endpoint: str | None = None, api_key: str | None = None, timeout: int = 180):
        self.endpoint = endpoint or os.getenv("IMAGE_API_URL")
        self.api_key = api_key or os.getenv("IMAGE_API_KEY")
        self.timeout = timeout
        if not self.endpoint:
            raise RuntimeError("Set IMAGE_API_URL in Kaggle Secrets/environment")

    def generate(self, prompt: str, output: str | Path, width: int, height: int,
                 style: str, reference_image: str | Path | None = None) -> Path:
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        payload: dict[str, Any] = {"prompt": prompt, "width": width, "height": height, "style": style}
        if reference_image:
            ref = Path(reference_image)
            payload["reference_image_base64"] = base64.b64encode(ref.read_bytes()).decode("ascii")
        response = requests.post(self.endpoint, json=payload, headers=headers, timeout=self.timeout)
        response.raise_for_status()
        data = response.json()
        if data.get("image_base64"):
            raw = base64.b64decode(data["image_base64"])
        elif data.get("data") and data["data"][0].get("b64_json"):
            raw = base64.b64decode(data["data"][0]["b64_json"])
        elif data.get("image_url"):
            img = requests.get(data["image_url"], timeout=self.timeout)
            img.raise_for_status(); raw = img.content
        else:
            raise ValueError("Unsupported image API response; expected image_base64, data[0].b64_json, or image_url")
        output = Path(output); output.parent.mkdir(parents=True, exist_ok=True)
        output.write_bytes(raw)
        return output


def get_locked_character_asset(style: str, character: str) -> Path:
    """Return the approved transparent sprite extracted from the supplied master sheet."""
    if style not in PROFILES:
        raise ValueError(f"Unknown style: {style}")
    profile=json.loads(PROFILES[style].read_text(encoding="utf-8"))
    if character not in profile["characters"]:
        raise ValueError(f"Unknown {style} character: {character}")
    asset=ROOT/"ink_explainer"/"references"/"characters"/style/f"{character}.png"
    if not asset.is_file():
        raise FileNotFoundError(f"Locked sprite missing: {asset}. Run tools/extract_master_characters.py")
    return asset


def make_scene_assets(manifest_path: str | Path, output_dir: str | Path) -> list[dict[str, str]]:
    """Generate scene keyframes from JSON manifest using the connected image API.

    Manifest schema: {style, format, scenes:[{id,prompt,character?}]}
    """
    manifest_path, output_dir = Path(manifest_path), Path(output_dir)
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    profile = load_profile(manifest["style"], manifest["format"])
    api = ImageGenerationAPI()
    reference = ROOT / "ink_explainer" / "references" / (
        "workflow_01_stickman_master.png" if manifest["style"] == "stickman" else "workflow_02_detailed_cartoon_master.png")
    width, height = profile["canvas"]
    results = []
    for index, scene in enumerate(manifest["scenes"], 1):
        sid = str(scene.get("id", f"scene_{index:03d}"))
        target = output_dir / "keyframes" / f"{sid}.png"
        if target.exists() and target.stat().st_size > 0:
            results.append({"scene_id": sid, "keyframe": str(target), "status": "cached"}); continue
        prompt = build_locked_prompt(profile, scene["prompt"], scene.get("character", profile["characters"][0]))
        api.generate(prompt, target, width, height, manifest["style"], reference_image=None)
        results.append({"scene_id": sid, "keyframe": str(target), "status": "generated"})
        time.sleep(float(manifest.get("request_delay_seconds", 1)))
    output_dir.mkdir(parents=True, exist_ok=True)
    (output_dir / "asset_manifest.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
    return results
