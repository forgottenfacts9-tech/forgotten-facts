from __future__ import annotations
import argparse, json
from pathlib import Path
from .characters.character_bible import load_profile
from .research.topic_research import make_research_brief
from .research.title_generator import generate_title_ideas
from .script.documentary_writer import create_script_draft
from .storyboard.storyboard_generator import generate_storyboard
from .editing.documentary_editor import edit_manifest
from .thumbnail.thumbnail_generator import thumbnail_brief
from .quality.visual_quality import validate_project

ROOT = Path(__file__).resolve().parent

def load_format(name: str) -> dict:
    path = ROOT / "profiles" / f"{name}.json"
    if not path.exists():
        raise ValueError(f"Unknown format {name!r}; choose short or long")
    return json.loads(path.read_text(encoding="utf-8"))

def main():
    parser = argparse.ArgumentParser(description="Anime Studio V12.1 dual-style, short/long explainer planner")
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("plan", help="Create a short or long production package")
    p.add_argument("--topic", required=True)
    p.add_argument("--workflow", choices=["stickman", "detailed_cartoon"], required=True)
    p.add_argument("--format", choices=["short", "long"], required=True, help="short=9:16, 30-60s; long=16:9, 8-12min")
    p.add_argument("--scenes", type=int, default=None)
    p.add_argument("--duration", type=int, default=None, help="Target duration in seconds")
    p.add_argument("--out", default=None)
    v = sub.add_parser("validate", help="Validate a generated project JSON")
    v.add_argument("project_json")
    args = parser.parse_args()
    if args.command == "plan":
        profile, fmt = load_profile(args.workflow), load_format(args.format)
        duration = args.duration or fmt["default_duration_sec"]
        if not fmt["target_duration_sec"][0] <= duration <= fmt["target_duration_sec"][1]:
            parser.error(f"--duration for {args.format} must be between {fmt['target_duration_sec'][0]} and {fmt['target_duration_sec'][1]} seconds")
        scenes = args.scenes or fmt["default_scene_count"]
        script = create_script_draft(args.topic)
        storyboard = generate_storyboard(script, profile, scenes, {**fmt, "default_duration_sec": duration})
        out = Path(args.out or f"projects/v12_{args.workflow}_{args.format}"); out.mkdir(parents=True, exist_ok=True)
        project = {"version": "12.1.0", "topic": args.topic, "workflow_id": profile["workflow_id"],
                   "format_id": args.format, "format_profile": fmt, "target_duration_sec": duration,
                   "style_lock": True, "profile": profile, "research": make_research_brief(args.topic),
                   "title_ideas": generate_title_ideas(args.topic), "script": script, "storyboard": storyboard,
                   "edit_manifest": {**edit_manifest(storyboard), "width": fmt["resolution"][0],
                                     "height": fmt["resolution"][1], "fps": fmt["fps"],
                                     "aspect_ratio": fmt["aspect_ratio"], "target_duration_sec": duration},
                   "thumbnail": thumbnail_brief(args.topic, profile["workflow_id"]),
                   "generation_backend": {"image_generation_api": "use_existing_configured_provider", "kaggle": "use_existing_kaggle_secrets_or_notebook", "credentials_in_project": False},
                   "production_status": "planning_only_generation_and_render_adapters_required"}
        errors = validate_project({"workflow_id": project["workflow_id"], "style_lock": True, "scenes": storyboard["scenes"]})
        project["validation"] = {"passed": not errors, "errors": errors}
        for filename, data in [("project.json", project), ("SCRIPT_DRAFT.json", script), ("STORYBOARD.json", storyboard)]:
            (out / filename).write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Created {args.format} package: {out.resolve()} | {profile['workflow_id']} | {duration}s | {len(storyboard['scenes'])} scenes")
        print("Planning package only: configured image API/Kaggle credentials are not tested or invoked by this command.")
    else:
        data = json.loads(Path(args.project_json).read_text(encoding="utf-8"))
        errors = validate_project(data)
        print(json.dumps({"passed": not errors, "errors": errors}, indent=2))
        raise SystemExit(0 if not errors else 1)

if __name__ == "__main__":
    main()
