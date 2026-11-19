#!/usr/bin/env python3
"""Print a ready-to-use prompt from the JSON video-prompt catalog."""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = ROOT / "prompts" / "video_prompt_catalog.json"


def main():
    parser = argparse.ArgumentParser(description="Print an assembled short/long video generation prompt.")
    parser.add_argument("kind", choices=("short", "long"), help="Prompt category")
    parser.add_argument("prompt_id", nargs="?", help="Prompt ID; omit to list available IDs")
    args = parser.parse_args()

    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    key = "short_prompts" if args.kind == "short" else "long_prompts"
    entries = catalog[key]
    if not args.prompt_id:
        for item in entries:
            print(f"{item['id']}\t{item['title']}")
        return

    item = next((entry for entry in entries if entry["id"] == args.prompt_id), None)
    if item is None:
        parser.error(f"Unknown {args.kind} prompt ID: {args.prompt_id}")

    output = [
        *catalog["shared_instructions"],
        "OUTPUT CONTRACT (follow exactly):",
        json.dumps(catalog["output_contract"], ensure_ascii=False, indent=2),
        "SELECTED VIDEO BRIEF:",
        json.dumps(item, ensure_ascii=False, indent=2),
        "Return only the completed story JSON object. Do not return this brief or its instructions.",
    ]
    print("\n\n".join(output))


if __name__ == "__main__":
    main()
