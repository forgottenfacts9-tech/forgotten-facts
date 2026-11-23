import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FilmProject } from '../src/types/film.ts';

function readKaggleUsernameFallback(): string {
  const envUser = (process.env.KAGGLE_USERNAME || '').trim();
  if (envUser) return envUser;

  const kaggleJsonPath = path.join(os.homedir(), '.kaggle', 'kaggle.json');
  if (fs.existsSync(kaggleJsonPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(kaggleJsonPath, 'utf8')) as { username?: string };
      if (parsed.username) return String(parsed.username).trim();
    } catch {
      // ignore invalid kaggle.json
    }
  }
  return '';
}

function findRepoReferenceAudio(): { base64: string; ext: string } | null {
  const explicitPath = (process.env.REF_AUDIO_FILE || '').trim();
  const candidates = explicitPath
    ? [explicitPath]
    : [
        'voice-samples/reference.wav',
        'voice-samples/reference.mp3',
        'voice-samples/reference.m4a',
      ];

  for (const rel of candidates) {
    const abs = path.resolve(process.cwd(), rel);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      const buf = fs.readFileSync(abs);
      return {
        base64: buf.toString('base64'),
        ext: path.extname(abs) || '.wav',
      };
    }
  }
  return null;
}

const username = readKaggleUsernameFallback();
if (!username) {
  console.error(
    'Missing Kaggle username. Set KAGGLE_USERNAME + KAGGLE_KEY or KAGGLE_API_TOKEN in GitHub Secrets.'
  );
  process.exit(1);
}

const rawSlug = (process.env.KERNEL_SLUG || 'dayone-f5-tts-voice-clone').trim();
const kernelSlug = rawSlug
  .toLowerCase()
  .replace(/[^a-z0-9-]+/g, '-')
  .replace(/(^-|-$)/g, '') || 'dayone-f5-tts-voice-clone';

const filmFile = (process.env.FILM_FILE || 'films/sample-film.json').trim();
const filmPath = path.resolve(process.cwd(), filmFile);
if (!fs.existsSync(filmPath)) {
  console.error(`Film JSON not found: ${filmPath}`);
  process.exit(1);
}

const project = JSON.parse(fs.readFileSync(filmPath, 'utf8')) as FilmProject;
const scenes = (project.scenes || []).map((s, index) => ({
  index,
  text: (s.narration || s.headline || '').trim(),
}));

const runMode =
  (process.env.RUN_MODE || 'batch_synthesize_film').trim() === 'start_gradio_share'
    ? 'start_gradio_share'
    : 'batch_synthesize_film';

const refAudioUrl = (process.env.REF_AUDIO_URL || '').trim();
const refText = (process.env.REF_TEXT || '').trim();
const kaggleDataset = (process.env.KAGGLE_DATASET || '').trim();
const speed = Math.max(0.6, Math.min(1.5, Number(process.env.SPEED || '1.0') || 1.0));
const removeSilence = String(process.env.REMOVE_SILENCE || 'false').toLowerCase() === 'true';
const embeddedAudio = findRepoReferenceAudio();

const outDir = path.resolve(process.cwd(), 'kaggle', 'f5-tts-kernel');
fs.mkdirSync(outDir, { recursive: true });

const metadata = {
  id: `${username}/${kernelSlug}`,
  title: kernelSlug,
  code_file: 'f5_tts_runner.py',
  language: 'python',
  kernel_type: 'script',
  is_private: true,
  enable_gpu: true,
  enable_internet: true,
  dataset_sources: kaggleDataset ? [kaggleDataset] : [],
  competition_sources: [],
  kernel_sources: [],
};

fs.writeFileSync(path.join(outDir, 'kernel-metadata.json'), JSON.stringify(metadata, null, 2), 'utf8');

const pyConfig = {
  filmTitle: project.title || 'DayOne Film',
  runMode,
  refAudioUrl,
  refText,
  speed,
  removeSilence,
  embeddedAudioExt: embeddedAudio?.ext || '.wav',
  embeddedAudioBase64: embeddedAudio?.base64 || '',
  scenes,
};

const runnerPy = `import base64
import json
import os
import subprocess
import sys
import urllib.request
from pathlib import Path

CONFIG = json.loads(${JSON.stringify(JSON.stringify(pyConfig))})

print("[DayOne] Installing F5-TTS inside Kaggle GPU kernel...")
subprocess.check_call([
    sys.executable, "-m", "pip", "install", "-q",
    "git+https://github.com/SWivid/F5-TTS.git"
])

if CONFIG["runMode"] == "start_gradio_share":
    print("[DayOne] Launching F5-TTS Gradio server with --share...")
    subprocess.check_call(["f5-tts_infer-gradio", "--share"])
    sys.exit(0)

work_dir = Path("/kaggle/working")
work_dir.mkdir(parents=True, exist_ok=True)

def resolve_reference_audio() -> str:
    if CONFIG["embeddedAudioBase64"]:
        target = work_dir / f"ref_embedded{CONFIG['embeddedAudioExt']}"
        target.write_bytes(base64.b64decode(CONFIG["embeddedAudioBase64"]))
        print(f"[DayOne] Using embedded repo reference audio: {target}")
        return str(target)

    if CONFIG["refAudioUrl"]:
        target = work_dir / "ref_downloaded.audio"
        print(f"[DayOne] Downloading reference audio from URL...")
        req = urllib.request.Request(
            CONFIG["refAudioUrl"],
            headers={"User-Agent": "DayOne-Kaggle-Runner/1.0"}
        )
        with urllib.request.urlopen(req, timeout=60) as resp:
            target.write_bytes(resp.read())
        return str(target)

    kaggle_input = Path("/kaggle/input")
    if kaggle_input.exists():
        for ext in ("*.wav", "*.mp3", "*.m4a", "*.flac", "*.ogg"):
            matches = sorted(kaggle_input.rglob(ext))
            if matches:
                print(f"[DayOne] Using Kaggle Dataset audio: {matches[0]}")
                return str(matches[0])

    raise RuntimeError(
        "No reference voice sample found. Provide reference_audio_url, kaggle_dataset_source, or commit voice-samples/reference.wav."
    )

raw_ref_path = resolve_reference_audio()
clean_ref_wav = str(work_dir / "ref_clean_24k.wav")
subprocess.check_call([
    "ffmpeg", "-y", "-i", raw_ref_path,
    "-t", "15", "-ac", "1", "-ar", "24000", clean_ref_wav
])

from f5_tts.api import F5TTS

print("[DayOne] Loading F5TTS_v1_Base model on Kaggle GPU...")
f5tts = F5TTS(model="F5TTS_v1_Base")

clips_b64 = []
scene_files = []

for scene in CONFIG["scenes"]:
    idx = scene["index"]
    text = (scene["text"] or "").strip()
    if not text:
        clips_b64.append(None)
        scene_files.append(None)
        continue

    out_wav = str(work_dir / f"scene_{idx:02d}.wav")
    print(f"[DayOne] Cloning scene {idx + 1}/{len(CONFIG['scenes'])}...")
    f5tts.infer(
        ref_file=clean_ref_wav,
        ref_text=CONFIG["refText"],
        gen_text=text,
        file_wave=out_wav,
        speed=float(CONFIG["speed"]),
        remove_silence=bool(CONFIG["removeSilence"]),
        cross_fade_duration=0.15,
    )

    wav_bytes = Path(out_wav).read_bytes()
    clips_b64.append(base64.b64encode(wav_bytes).decode("ascii"))
    scene_files.append(Path(out_wav).name)

manifest = {
    "title": CONFIG["filmTitle"],
    "source": "kaggle-f5-tts",
    "sceneFiles": scene_files,
    "clips": clips_b64,
}
manifest_path = work_dir / "cloned_voice_pack.json"
manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
print(f"[DayOne] Complete! Generated {len([c for c in clips_b64 if c])} cloned clips -> {manifest_path}")
`;

fs.writeFileSync(path.join(outDir, 'f5_tts_runner.py'), runnerPy, 'utf8');
console.log(`Prepared Kaggle F5-TTS kernel at ${outDir} for ${metadata.id} (${scenes.length} scenes, mode=${runMode})`);
