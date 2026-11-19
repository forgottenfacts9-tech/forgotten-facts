#!/usr/bin/env python3
"""Bundle the project into the render notebook, push it to Kaggle for one profile,
wait for it, then download the output. No git clone happens on Kaggle, so the
GitHub repo can stay private (same idea as the old make_stickman_bgs.py flow).

Usage: python tools/kaggle_run.py --profile short|long
Env:   KAGGLE_USERNAME and KAGGLE_TOKEN (a KGAT_... API token, or the legacy key)
"""
import argparse, base64, fnmatch, io, json, os, re, shutil, subprocess, sys, time, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEMPLATE = os.path.join(ROOT, 'kaggle', 'stickman-render.ipynb')
EXCLUDE_DIRS = {'.git', '.github', 'node_modules', 'work', 'output', 'kaggle_build', 'kaggle_output', '__pycache__'}
EXCLUDE_FILES = ('*.zip', '*.mp4', '*.m4a', '*.pyc')
MAX_PAYLOAD_MB = 40


def kernel_slug(profile):
    return f'stickman-render-{profile}'


def clean(value):
    return re.sub(r'[\s"\']', '', value or '')


def build_bundle(root=ROOT):
    """Zip the project (as top-level folder 'project') -> bytes."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for base, dirs, files in os.walk(root):
            dirs[:] = sorted(d for d in dirs if d not in EXCLUDE_DIRS)
            for name in sorted(files):
                if any(fnmatch.fnmatch(name, pat) for pat in EXCLUDE_FILES): continue
                path = os.path.join(base, name)
                z.write(path, os.path.join('project', os.path.relpath(path, root)))
    return buf.getvalue()


def render_notebook(template_text, payload_b64, profile):
    if profile not in ('short', 'long'): raise ValueError(f'Unsafe profile: {profile!r}')
    if not re.fullmatch(r'[A-Za-z0-9+/=]+', payload_b64): raise ValueError('payload is not base64')
    nb = json.loads(template_text); hit = 0
    for cell in nb['cells']:
        text = ''.join(cell['source'])
        if '__PAYLOAD_B64__' in text:
            cell['source'] = text.replace('__PROFILE__', profile).replace('__PAYLOAD_B64__', payload_b64).splitlines(True); hit += 1
    if hit != 1: raise ValueError('notebook template must contain exactly one payload cell')
    return json.dumps(nb, ensure_ascii=False, indent=1)


def kernel_metadata(username, profile):
    return {
        'id': f'{username}/{kernel_slug(profile)}',
        'title': f'Stickman Render {profile.capitalize()}',   # Kaggle derives the slug from the title
        'code_file': 'stickman-render.ipynb',
        'language': 'python', 'kernel_type': 'notebook',
        'is_private': True, 'enable_gpu': True, 'enable_internet': True,
        'dataset_sources': [], 'competition_sources': [], 'kernel_sources': [],
    }


def setup_auth(user, token):
    """New KGAT_ tokens go to ~/.kaggle/access_token; old keys to kaggle.json."""
    user, token = clean(user), clean(token)
    if not user or not token: raise SystemExit('Set KAGGLE_USERNAME and KAGGLE_TOKEN (GitHub secrets KAGGLE_USERNAME + KAGGLE_API_TOKEN or KAGGLE_KEY).')
    home = os.path.join(os.path.expanduser('~'), '.kaggle'); os.makedirs(home, exist_ok=True)
    if token.startswith('KGAT_'):
        path = os.path.join(home, 'access_token')
        with open(path, 'w') as f: f.write(token)
        os.environ['KAGGLE_API_TOKEN'] = token
    else:
        path = os.path.join(home, 'kaggle.json')
        with open(path, 'w') as f: json.dump({'username': user, 'key': token}, f)
    os.chmod(path, 0o600); os.environ['KAGGLE_USERNAME'] = user
    return user


def parse_status(text):
    """-> 'active' | 'done' | 'failed' | 'unknown'. Handles old and new CLI wording."""
    m = re.search(r'has status "([^"]+)"', text or '')
    s = (m.group(1) if m else (text or '')).lower()
    if 'complete' in s: return 'done'
    if 'error' in s or 'cancel' in s or 'fail' in s: return 'failed'
    if 'running' in s or 'queued' in s: return 'active'
    return 'unknown'


def kaggle(*args, check=True):
    r = subprocess.run(['kaggle', *args], capture_output=True, text=True)
    out = (r.stdout or '') + (r.stderr or '')
    if check and r.returncode: raise SystemExit(f'kaggle {" ".join(args)} failed:\n{out}')
    return out


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--profile', required=True, choices=('short', 'long'))
    p.add_argument('--poll-seconds', type=int, default=30)
    p.add_argument('--max-minutes', type=int, default=60)
    p.add_argument('--out', default='kaggle_output')
    a = p.parse_args()
    user = setup_auth(os.environ.get('KAGGLE_USERNAME'), os.environ.get('KAGGLE_TOKEN') or os.environ.get('KAGGLE_KEY'))

    payload = base64.b64encode(build_bundle()).decode('ascii')
    mb = len(payload) / 1048576; print(f'Project bundle: {mb:.2f} MB (base64)')
    if mb > MAX_PAYLOAD_MB: raise SystemExit(f'Bundle is {mb:.1f} MB (> {MAX_PAYLOAD_MB}). Remove large files from the repo.')
    build = os.path.join(ROOT, 'kaggle_build', a.profile); shutil.rmtree(build, ignore_errors=True); os.makedirs(build)
    with open(TEMPLATE, encoding='utf-8') as f: nb = render_notebook(f.read(), payload, a.profile)
    with open(os.path.join(build, 'stickman-render.ipynb'), 'w', encoding='utf-8') as f: f.write(nb)
    with open(os.path.join(build, 'kernel-metadata.json'), 'w', encoding='utf-8') as f: json.dump(kernel_metadata(user, a.profile), f, indent=2)
    ref = f'{user}/{kernel_slug(a.profile)}'
    outdir = os.path.join(a.out, a.profile); os.makedirs(outdir, exist_ok=True)

    print(kaggle('kernels', 'push', '-p', build))
    started = time.time(); seen_active = False; polls = 0; result = 'timeout'
    while time.time() - started < a.max_minutes * 60:
        time.sleep(a.poll_seconds); polls += 1
        state = parse_status(kaggle('kernels', 'status', ref, check=False))
        print(f'[{int(time.time()-started)//60:3d} min] {ref}: {state}', flush=True)
        if state == 'active': seen_active = True
        # Right after a push the CLI may still report the PREVIOUS run's status; only
        # trust a terminal state once we saw this run active (or after ~5 minutes).
        if state in ('done', 'failed') and (seen_active or polls * a.poll_seconds >= 300):
            result = state; break
    print(kaggle('kernels', 'output', ref, '-p', outdir, check=False))   # also fetches the log on failure
    if result != 'done': raise SystemExit(f'Kaggle run ended with: {result}. See the log in {outdir}.')
    if not os.path.isfile(os.path.join(outdir, 'final_stickman_video.mp4')): raise SystemExit('Run finished but final_stickman_video.mp4 is missing.')
    print(f'OK: {outdir}/final_stickman_video.mp4')


if __name__ == '__main__': main()
