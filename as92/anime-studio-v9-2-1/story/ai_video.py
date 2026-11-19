"""Provider-neutral AI video + lip-sync adapter.

Configure AI_VIDEO_API_URL to a service implementing the documented REST contract.
No provider is silently assumed and no paid API is called unless explicitly configured.
"""
from __future__ import annotations
import json, os, time
from pathlib import Path
from urllib.parse import urljoin


def _request(method, url, **kwargs):
    import requests
    headers = kwargs.pop("headers", {})
    token = os.getenv("AI_VIDEO_API_TOKEN", "").strip()
    if token:
        headers["Authorization"] = f"Bearer {token}"
    headers.setdefault("Accept", "application/json")
    return requests.request(method, url, headers=headers, timeout=(30, 900), **kwargs)


def _wait_job(base: str, payload: dict, output: Path) -> bool:
    """POST /generate; accept immediate video_url or poll /jobs/{job_id}."""
    response = _request("POST", urljoin(base.rstrip("/") + "/", "generate"), json=payload)
    response.raise_for_status()
    data = response.json()
    deadline = time.time() + int(os.getenv("AI_VIDEO_TIMEOUT", "1800"))
    while True:
        video_url = data.get("video_url") or data.get("output_url")
        if video_url:
            r = _request("GET", video_url, stream=True)
            r.raise_for_status()
            output.parent.mkdir(parents=True, exist_ok=True)
            with output.open("wb") as f:
                for chunk in r.iter_content(1024 * 1024):
                    if chunk: f.write(chunk)
            return output.exists() and output.stat().st_size > 100_000
        job_id = data.get("job_id") or data.get("id")
        if not job_id:
            raise RuntimeError("AI video API response must include video_url or job_id")
        if time.time() >= deadline:
            raise TimeoutError(f"AI video job {job_id} timed out")
        time.sleep(int(os.getenv("AI_VIDEO_POLL_SECONDS", "15")))
        r = _request("GET", urljoin(base.rstrip("/") + "/", f"jobs/{job_id}"))
        r.raise_for_status(); data = r.json()
        status = str(data.get("status", "")).lower()
        if status in {"failed", "error", "cancelled"}:
            raise RuntimeError(f"AI video job failed: {data.get('error', data)}")


def generate_scene(image: Path, scene: dict, characters: list[str], output: Path, episode_seed: int) -> bool:
    base = os.getenv("AI_VIDEO_API_URL", "").strip()
    if not base:
        return False
    seconds = float(scene.get("video_seconds", os.getenv("AI_VIDEO_SECONDS", "6")))
    payload = {
        "image_path": str(image),
        "image_base64": __import__("base64").b64encode(image.read_bytes()).decode("ascii"),
        "prompt": scene.get("motion_prompt") or scene.get("motion") or scene.get("image_prompt", ""),
        "negative_prompt": scene.get("negative_prompt", "bad anatomy, extra limbs, identity drift, flicker, jitter, deformed hands, mouth artifacts"),
        "duration_seconds": max(2, min(15, seconds)),
        "aspect_ratio": "16:9" if os.getenv("MOVIE_LANDSCAPE", "0") == "1" else "9:16",
        "seed": int(episode_seed),
        "characters": characters,
        "acting": scene.get("acting", {}),
        "camera": scene.get("camera", {}),
        "quality": os.getenv("AI_VIDEO_QUALITY", "high"),
        "preserve_reference_identity": True,
        "full_body_motion": True,
    }
    return _wait_job(base, payload, output)


def lip_sync(video: Path, audio: Path, output: Path, speaker: str) -> bool:
    """POST /lipsync multipart video/audio; returns False if not configured."""
    base = os.getenv("LIP_SYNC_API_URL", os.getenv("AI_VIDEO_API_URL", "")).strip()
    if not base or os.getenv("ENABLE_LIP_SYNC", "true").lower() != "true":
        return False
    import requests
    headers = {}
    token = os.getenv("AI_VIDEO_API_TOKEN", "").strip()
    if token: headers["Authorization"] = f"Bearer {token}"
    url = urljoin(base.rstrip("/") + "/", "lipsync")
    with video.open("rb") as vf, audio.open("rb") as af:
        r = requests.post(url, headers=headers,
                          files={"video": (video.name, vf, "video/mp4"), "audio": (audio.name, af, "audio/mpeg")},
                          data={"speaker": speaker, "sync_mode": "phoneme", "preserve_identity": "true"}, timeout=(30, 900))
    r.raise_for_status()
    data = r.json()
    if data.get("video_url"):
        got = _request("GET", data["video_url"], stream=True); got.raise_for_status()
        with output.open("wb") as f:
            for chunk in got.iter_content(1024 * 1024):
                if chunk: f.write(chunk)
        return output.exists() and output.stat().st_size > 100_000
    raise RuntimeError("Lip-sync API must return video_url")
