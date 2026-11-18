"""Run the oldest queued job on Kaggle and export only its final MP4."""
import os, shutil, subprocess, sys, base64
from pathlib import Path

# The workflow replaces the placeholder below with "owner/repo" (sed). It must appear ONLY on this line;
# the unconfigured check is built from two string pieces so sed cannot rewrite it.
REPO_URL = os.environ.get("REPO_URL", "https://github.com/__GITHUB_REPOSITORY__.git")
UNCONFIGURED = "__GITHUB_" + "REPOSITORY__"
WORK = Path("/kaggle/temp/discipline-factory")
RESULT = Path("/kaggle/working/output")

def github_token():
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        return token
    try:
        from kaggle_secrets import UserSecretsClient
        return UserSecretsClient().get_secret("GITHUB_TOKEN")
    except Exception:
        return None

def sh(cmd, **kw):
    print("$", " ".join(map(str, cmd)), flush=True)
    subprocess.run(cmd, check=True, **kw)

if WORK.exists(): shutil.rmtree(WORK)
zips = list(Path("/kaggle/input").rglob("project.zip"))
if zips:
    WORK.mkdir(parents=True)
    sh(["unzip", "-q", str(zips[0]), "-d", str(WORK)])
else:
    makes = list(Path("/kaggle/input").rglob("make.py"))
    if not makes: sys.exit("Project dataset not found under /kaggle/input")
    shutil.copytree(makes[0].parent, WORK)
import importlib.util
need = [pkg for mod, pkg in [("diffusers", "diffusers"), ("transformers", "transformers"),
        ("accelerate", "accelerate"), ("gtts", "gTTS")] if importlib.util.find_spec(mod) is None]
print("Missing packages:", need, flush=True)
if need:
    sh(["pip", "install", "-q", "--only-binary=:all:"] + need)
queue = sorted((WORK / "queue").glob("*.json"))
if not queue: sys.exit("queue/ is empty. Add a script first; refusing to start GPU generation.")
job = queue[0]
print("Job:", job.name, flush=True)
env = os.environ.copy()
env["ALLOW_NONCOMMERCIAL_MUSICGEN"] = "0"
try:
    sh(["python", str(WORK / "gen_assets.py"), str(job)], cwd=WORK, env=env)
except subprocess.CalledProcessError as e:
    print("Asset generation failed:", e, flush=True)
    # Background/music may be optional; gen_assets fails for voice errors, which must stop the job.
    sys.exit(e.returncode)
sh(["python", str(WORK / "make.py"), str(job)], cwd=WORK)
RESULT.mkdir(parents=True, exist_ok=True)
for old in RESULT.glob("*.mp4"): old.unlink()
source = WORK / "output" / job.stem / f"{job.stem}.mp4"
if not source.is_file(): sys.exit(f"Expected rendered video not found: {source}")
target = RESULT / source.name
shutil.copy2(source, target)
print("Output:", target, flush=True)
