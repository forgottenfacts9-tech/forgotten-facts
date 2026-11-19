#!/usr/bin/env python3
"""AI backgrounds for a stickman episode (V11.4).

  python tools/prepare_stickman_bgs.py story/stickman/ep02.json --list        # print the prompts only (use with any image tool)
  python tools/prepare_stickman_bgs.py story/stickman/ep02.json --prepare     # build the Kaggle kernel in build/kaggle_bg/
Options: --regen (ignore images that already exist)  --github-output (write need_kaggle=true|false for the workflow)

Existing story/stickman/<id>/bg/scene_NN.png files are kept, so re-running an episode never pays twice.
"""
import argparse, json, os, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from stickman import bg_prompts as BP  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("episode"); ap.add_argument("--list", action="store_true"); ap.add_argument("--prepare", action="store_true")
    ap.add_argument("--regen", action="store_true"); ap.add_argument("--github-output", action="store_true")
    ap.add_argument("--kaggle-user", default=os.getenv("KAGGLE_USERNAME", "KAGGLE_USER"))
    a = ap.parse_args()
    path = Path(a.episode); ep = json.loads(path.read_text(encoding="utf-8")); eid = path.stem
    bgdir = ROOT / "story" / "stickman" / eid / "bg"
    jobs = BP.plan(ep)
    if not a.regen:   # keep scenes that already have an image; regroup what is left
        todo = []
        for j in jobs:
            left = [i for i in j["idxs"] if not (bgdir / f"scene_{i:02d}.png").exists()]
            if left: todo.append({"prompt": j["prompt"], "idxs": left})
        jobs = todo
    if a.list or not a.prepare:
        for j in jobs:
            print(f"scenes {j['idxs']}: {j['prompt']}\n")
        print(f"NEGATIVE: {BP.NEGATIVE}")
        print(f"-> save as {bgdir.relative_to(ROOT)}/scene_NN.png (the build picks them up automatically)")
    need = bool(jobs)
    if a.github_output and os.getenv("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as f: f.write(f"need_kaggle={'true' if need else 'false'}\n")
    if not a.prepare:
        return
    if not need:
        print("Nothing to generate: every scene already has a background (use --regen to redo)."); return
    vertical = ep.get("format", "long") == "short"
    out = ROOT / "build" / "kaggle_bg"
    shutil.rmtree(out, ignore_errors=True); out.mkdir(parents=True)
    code = (ROOT / "story" / "kaggle_bg" / "make_stickman_bgs.py").read_text(encoding="utf-8")
    for k, v in {"__JOBS_JSON__": json.dumps(jobs, ensure_ascii=True), "__NEGATIVE__": BP.NEGATIVE, "__SEED__": str(ep.get("seed", 1)),
                 "__W__": "768" if vertical else "1344", "__H__": "1344" if vertical else "768"}.items():
        code = code.replace(k, v)
    if "__JOBS_JSON__" in code or "__W__" in code: raise SystemExit("Unresolved Kaggle placeholders")
    (out / "make_stickman_bgs.py").write_text(code, encoding="utf-8")
    meta = json.loads((ROOT / "story" / "kaggle_bg" / "kernel-metadata.json").read_text(encoding="utf-8"))
    meta["id"] = f"{a.kaggle_user}/stickman-backgrounds"
    (out / "kernel-metadata.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"Prepared {len(jobs)} background prompt(s) for {sum(len(j['idxs']) for j in jobs)} scene(s) in {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
