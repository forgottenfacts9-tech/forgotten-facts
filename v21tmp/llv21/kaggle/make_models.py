"""
Runs on Kaggle (GPU + Internet). Turns every image in the attached dataset
into a .glb 3D mesh with TripoSR (open source). Output: /kaggle/working/models/*.glb

Kaggle now uses Python 3.13, so TripoSR's old pinned requirements and the
torchmcubes package often fail to build. This script:
  1) installs only the small packages that are really missing (no old pins),
  2) tries to build torchmcubes, and if that fails uses a small drop-in
     replacement (scikit-image marching cubes) instead.
"""
import glob
import os
import shutil
import subprocess
import sys
from pathlib import Path

OUT = Path("/kaggle/working/models")
OUT.mkdir(parents=True, exist_ok=True)
TMP = Path("/tmp")          # outside /kaggle/working so it is NOT downloaded as output
SHIM = TMP / "shim"


def sh(cmd, check=True, env=None):
    print("$", cmd, flush=True)
    rc = subprocess.run(cmd, shell=True, env=env).returncode
    if check and rc != 0:
        print(f"COMMAND FAILED (exit {rc})", flush=True)
        sys.exit(rc)
    return rc


print("python", sys.version, flush=True)
sh("nvidia-smi -L", check=False)
sh("python -c \"import torch;print('torch',torch.__version__,'cuda',torch.cuda.is_available())\"", check=False)

sh(f"git clone --depth 1 https://github.com/VAST-AI-Research/TripoSR.git {TMP}/TripoSR")
os.chdir(TMP / "TripoSR")


# ---- compatibility patch: new transformers renamed the ViT layers, the TripoSR checkpoint uses old names
REMAP_SRC = r'''
import re

_RULES = [
    (r"\.encoder\.layer\.(\d+)\.", r".layers.\1."),
    (r"\.attention\.attention\.query\.", ".attention.q_proj."),
    (r"\.attention\.attention\.key\.", ".attention.k_proj."),
    (r"\.attention\.attention\.value\.", ".attention.v_proj."),
    (r"\.attention\.output\.dense\.", ".attention.o_proj."),
    (r"\.intermediate\.dense\.", ".mlp.fc1."),
    (r"\.layers\.(\d+)\.output\.dense\.", r".layers.\1.mlp.fc2."),
]


def remap_vit_keys(ckpt, model):
    want = set(model.state_dict().keys())
    if set(ckpt.keys()) == want:
        return ckpt
    out, n = {}, 0
    for k, v in ckpt.items():
        nk = k
        if k not in want:
            for pat, rep in _RULES:
                nk = re.sub(pat, rep, nk)
            if nk in want:
                n += 1
            else:
                nk = k
        out[nk] = v
    miss = sorted(want - set(out))
    unexp = sorted(set(out) - want)
    print("[remap] renamed", n, "keys; still missing:", len(miss), miss[:6],
          "; unexpected:", len(unexp), unexp[:6], flush=True)
    return out
'''
Path("tsr/_remap.py").write_text(REMAP_SRC)
sysfile = Path("tsr/system.py")
src = sysfile.read_text()
import re as _re
new_src, cnt = _re.subn(r"^([ \t]*)model\.load_state_dict\(ckpt\)[ \t]*$",
                        r"\1from tsr._remap import remap_vit_keys\n\1ckpt = remap_vit_keys(ckpt, model)\n\1model.load_state_dict(ckpt)",
                        src, flags=_re.M)
print("patched system.py:", cnt, "place(s)", flush=True)
sysfile.write_text(new_src)
sh("python -c \"import transformers;print('transformers',transformers.__version__)\"", check=False)

# 1) only the small helper packages (transformers, torch, Pillow ... are preinstalled on Kaggle)
sh("pip install -q omegaconf einops trimesh rembg onnxruntime 'imageio[ffmpeg]' scikit-image")
sh("pip install -q xatlas moderngl", check=False)      # only needed for texture baking, optional

# 2) torchmcubes: try the real one, otherwise use a replacement
have_real = False
sh("pip install -q setuptools wheel cmake ninja", check=False)
rc = sh("timeout 900 pip install -q --no-build-isolation git+https://github.com/tatsy/torchmcubes.git", check=False)
if rc == 0 and sh('python -c "import torchmcubes"', check=False) == 0:
    have_real = True
print("USING REAL torchmcubes" if have_real else "USING SKIMAGE REPLACEMENT for torchmcubes", flush=True)

env = dict(os.environ)
if not have_real:
    SHIM.mkdir(exist_ok=True)
    (SHIM / "torchmcubes.py").write_text('''
import numpy as np
import torch
from skimage import measure


def marching_cubes(vol, thresh):
    v = vol.detach().cpu().numpy().astype(np.float32)
    verts, faces, _, _ = measure.marching_cubes(v, level=float(thresh))
    # torchmcubes returns coordinates in reversed axis order; TripoSR flips them back with [2, 1, 0]
    verts = np.ascontiguousarray(verts[:, ::-1])
    faces = np.ascontiguousarray(faces[:, ::-1])
    return torch.from_numpy(verts).float(), torch.from_numpy(faces.astype(np.int64))
''')
    env["PYTHONPATH"] = str(SHIM) + os.pathsep + env.get("PYTHONPATH", "")

images = sorted({p for ext in ("png", "jpg", "jpeg", "webp")
                 for p in glob.glob(f"/kaggle/input/**/*.{ext}", recursive=True)})
print(f"found {len(images)} image(s): {images}", flush=True)
if not images:
    print("NO IMAGES FOUND - attach your image dataset to the kernel")
    sys.exit(1)

ok = 0
for img in images:
    name = Path(img).stem
    outdir = TMP / "out" / name
    rc = sh(f'python run.py "{img}" --output-dir "{outdir}" --model-save-format glb', check=False, env=env)
    meshes = sorted(outdir.rglob("*.glb"))
    if rc == 0 and meshes:
        target = OUT / f"{name}.glb"
        shutil.copy(meshes[0], target)
        try:                                   # make sure the surface faces point outward
            import trimesh
            m = trimesh.load(str(target), force="mesh")
            trimesh.repair.fix_normals(m)
            m.export(str(target))
        except Exception as e:
            print("normal fix skipped:", e, flush=True)
        ok += 1
        print(f"OK  {name}.glb", flush=True)
    else:
        print(f"FAIL {name} (exit {rc})", flush=True)

print(f"done: {ok}/{len(images)} models created", flush=True)
sys.exit(0 if ok else 1)
