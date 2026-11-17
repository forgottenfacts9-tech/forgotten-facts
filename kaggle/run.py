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

if UNCONFIGURED in REPO_URL:
    sys.exit("Configure REPO_URL in kaggle/run.py with the actual repository URL.")
if WORK.exists(): shutil.rmtree(WORK)
clone_env = os.environ.copy()
if REPO_URL.startswith("https://"):
    token = github_token()
    if token:
        basic = base64.b64encode(f"x-access-token:{token}".encode()).decode()
        clone_env["GIT_CONFIG_COUNT"] = "1"
        clone_env["GIT_CONFIG_KEY_0"] = "http.https://github.com/.extraheader"
        clone_env["GIT_CONFIG_VALUE_0"] = f"AUTHORIZATION: basic {basic}"
    else:
        print("No GitHub token supplied; public repositories only.")
sh(["git", "clone", "--depth", "1", REPO_URL, str(WORK)], env=clone_env)
sh(["pip", "install", "-q", "-r", str(WORK / "requirements.txt")])
sh(["pip", "install", "-q", "-r", str(WORK / "requirements-kaggle.txt")])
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
