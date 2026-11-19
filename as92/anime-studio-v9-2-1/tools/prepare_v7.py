#!/usr/bin/env python3
"""Run V7 preflight and export LTX + acting plans for an episode."""
import argparse, json, subprocess, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from story.v7.ltx_plan import export_plan
from story.acting_manifest import main as acting_main

def main():
    p=argparse.ArgumentParser(); p.add_argument("episode"); p.add_argument("--out",default="work/v7"); a=p.parse_args()
    ep=Path(a.episode); out=Path(a.out); out.mkdir(parents=True,exist_ok=True)
    for script in (ROOT/"tools/film_doctor.py",ROOT/"tools/check_storyboard.py"):
        subprocess.run([sys.executable,str(script),str(ep)],check=True)
    export_plan(ep,out/"ltx_plan.json")
    acting_main(str(ep),str(out/"acting_manifest.json"))
    print("V7 preflight and exports complete:",out)
if __name__=="__main__": main()
