import os, shutil, subprocess, sys
from pathlib import Path
WORK=Path("/kaggle/temp/forgotten-facts-rigforge")
RESULT=Path("/kaggle/working/output")
def sh(cmd,cwd=None):
    print("$"," ".join(map(str,cmd)),flush=True); subprocess.run(cmd,cwd=cwd,check=True)
if WORK.exists(): shutil.rmtree(WORK)
zips=list(Path("/kaggle/input").rglob("project.zip"))
if not zips: sys.exit("project.zip dataset not found")
WORK.mkdir(parents=True,exist_ok=True)
sh(["unzip","-q",str(zips[0]),"-d",str(WORK)])
jobs=sorted((WORK/"queue").glob("*.json"))
if not jobs: sys.exit("queue/ is empty")
job=jobs[0]
sh(["apt-get","update","-qq"])
sh(["apt-get","install","-y","-qq","curl","ffmpeg"])
sh(["bash","-lc","curl -fsSL https://deb.nodesource.com/setup_22.x | bash -"])
sh(["apt-get","install","-y","-qq","nodejs"])
sh(["npm","install","--no-audit","--no-fund"],cwd=WORK)
sh(["pip","install","-q","diffusers","transformers","accelerate","safetensors","gTTS","scipy"],cwd=WORK)
sh(["python",str(WORK/"gen_assets.py"),str(job)],cwd=WORK)
sh(["npx","tsx","--version"],cwd=WORK)
sh(["python",str(WORK/"integrated_render.py"),str(job)],cwd=WORK)
RESULT.mkdir(parents=True,exist_ok=True)
for f in (WORK/"output"/job.stem).glob("*.mp4"):
    shutil.copy2(f,RESULT/f.name)
if not list(RESULT.glob("*.mp4")): sys.exit("No final MP4 generated")
print("Kaggle output:",[str(x) for x in RESULT.glob("*.mp4")],flush=True)
