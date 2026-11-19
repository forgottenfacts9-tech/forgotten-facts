"""Pick the next episode from story/queue.json (used by the weekly workflow).

  python tools/next_episode.py --kind short            -> prints the id (or nothing) and exit 0
  python tools/next_episode.py --kind short --mark ID  -> records ID as dispatched
Nothing is picked when queue.enabled is false, when the episode file is missing, or when preflight fails.
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
QUEUE = ROOT / "story" / "queue.json"


def load():
    return json.loads(QUEUE.read_text(encoding="utf-8"))


def pick(kind, run_preflight=True):
    q = load()
    if not q.get("enabled", False):
        print("queue disabled (story/queue.json enabled=false)", file=sys.stderr)
        return None
    sec = q.get(kind, {})
    for ep in sec.get("episodes", []):
        if ep in sec.get("dispatched", []):
            continue
        f = ROOT / "story" / kind / f"{ep}.json"
        if not f.exists():
            print(f"skip {ep}: {f} not found", file=sys.stderr)
            continue
        if run_preflight:
            r = subprocess.run([sys.executable, str(ROOT / "tools" / "preflight_full.py"), "--kind", kind,
                                "--episode", str(f)], capture_output=True, text=True)
            if r.returncode != 0:
                print(f"PREFLIGHT FAILED for {ep}:\n{r.stdout[-800:]}{r.stderr[-800:]}", file=sys.stderr)
                sys.exit(2)
        return ep
    print(f"no {kind} episode waiting in the queue", file=sys.stderr)
    return None


def mark(kind, ep):
    q = load()
    q[kind].setdefault("dispatched", []).append(ep)
    QUEUE.write_text(json.dumps(q, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--kind", required=True, choices=["short", "long"])
    ap.add_argument("--mark")
    ap.add_argument("--no-preflight", action="store_true")
    a = ap.parse_args()
    if a.mark:
        mark(a.kind, a.mark)
    else:
        ep = pick(a.kind, not a.no_preflight)
        if ep:
            print(ep)
        q = load()
        print(f"upload={'true' if q.get('upload') else 'false'}", file=sys.stderr)
