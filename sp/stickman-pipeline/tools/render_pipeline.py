#!/usr/bin/env python3
"""End-to-end renderer. `--profile short|long` picks the script and the
duration window from config/profiles.json. A QC failure blocks publish-ready status."""
import argparse, json, os, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import profiles

p = argparse.ArgumentParser()
p.add_argument('--profile', required=True, choices=sorted(profiles.all_profiles()))
a = p.parse_args()
prof = profiles.get(a.profile)
os.environ['PROFILE'] = a.profile
os.environ['SCRIPT_FILE'] = prof['script']
LO, HI, LABEL = prof['min_seconds'], prof['max_seconds'], prof['label']
print(f'PROFILE {a.profile}: supplied scene file={prof["script"]} target={LO}-{HI}s', flush=True)
print('MODE: user-authored story + user-authored scenes only; no story generation or scene splitting.', flush=True)

TIMINGS = []
def run(cmd, retries=0):
    for attempt in range(retries + 1):
        print('RUN:', ' '.join(cmd), flush=True)
        t0 = time.time()
        r = subprocess.run(cmd)
        if r.returncode == 0:
            name = os.path.basename(cmd[1]) if cmd[0] in (sys.executable, 'node') else ' '.join(cmd[:3])
            TIMINGS.append((name, time.time() - t0)); return
        if attempt < retries: print(f'Attempt {attempt+1} failed; retrying...', flush=True); time.sleep(3)
        else: raise SystemExit(r.returncode)

def probe(path):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', path], text=True).strip())

os.makedirs('work', exist_ok=True); os.makedirs('output', exist_ok=True)
# HyperFrames needs Node >= 22: fail in seconds, not after the TTS step.
try: node_major = int(subprocess.check_output(['node', '--version'], text=True).strip().lstrip('v').split('.')[0])
except Exception: raise SystemExit('Node.js is not installed (need >= 22).')
if node_major < 22: raise SystemExit(f'HyperFrames needs Node.js >= 22, found {node_major}. Use actions/setup-node@v4 with node-version 22.')
# The user supplies a finished scene-by-scene JSON. This renderer does NOT write stories
# and does NOT split stories into scenes. It validates the supplied scenes and builds
# only a timing/continuity report for the existing scene list.
run([sys.executable, 'tools/quality_check.py', '--preflight'])
run([sys.executable, 'tools/build_storyboard.py'])
sb = json.load(open('work/storyboard.json', encoding='utf-8'))
est = float(sb.get('total_estimated_seconds', 0))
if not LO <= est <= HI:
    raise SystemExit(f'{LABEL} gate: storyboard estimates {est:.0f}s; target is {LO}-{HI}s. Edit {prof["script"]}.')
# Optional GPU art stages are part of this one render path, not a disconnected demo.
if os.environ.get('ENABLE_AI_BACKGROUNDS', '0') == '1':
    run([sys.executable, 'tools/generate_ai_backgrounds.py', '--script', prof['script']])
    scenes = json.load(open(prof['script'], encoding='utf-8')).get('scenes', [])
    missing = [i for i in range(len(scenes)) if not os.path.isfile(f'assets/generated/scene_{i:03}.png')]
    if missing:
        print(f'WARNING: {len(missing)}/{len(scenes)} scene background plates are missing; those scenes will use vector fallback, which does not render visual_prompt text. Missing indices: {missing}', flush=True)
else:
    print('WARNING: ENABLE_AI_BACKGROUNDS is off. Scene visual_prompt text will not become a background image; vector fallback uses only renderer props and generic scenery.', flush=True)
if os.environ.get('ENABLE_AI_VIDEO', '0') == '1':
    run([sys.executable, 'tools/generate_ai_motion.py', '--script', prof['script']])
FONT = 'composition/ink-theater/assets/NotoSansDevanagari-Regular.ttf'
if not os.path.isfile(FONT): raise SystemExit(f'Missing {FONT}. Run: bash tools/setup_hindi_font.sh')

run([sys.executable, 'tools/render_audio.py'], retries=1)
# Early gate on the REAL narration length, before the expensive browser render.
voice = probe('work/voiceover.mp3')
print(f'Narration length: {voice:.1f}s (target {LO}-{HI}s)', flush=True)
if not LO <= voice <= HI:
    raise SystemExit(f'{LABEL} gate: narration is {voice:.1f}s, outside {LO}-{HI}s. '
                     f'Adjust the script, or tune TTS_RATE (now {os.getenv("TTS_RATE", "-8%")}). Render skipped.')
run([sys.executable, 'tools/phoneme_lipsync.py'])
run(['node', 'tools/build-composition.js'])
run([sys.executable, 'tools/make_thumbnail.py'])
# Browser render: retry once for transient Chromium/browser startup errors.
run(['npx', 'hyperframes', 'render', 'composition/', '--quality', 'high', '--output', 'work/visual.mp4'], retries=1)
# Mux using explicit stream maps; subtitles are burned in when available.
sub = 'work/subtitles.srt'
cmd = ['ffmpeg', '-y', '-i', 'work/visual.mp4', '-i', 'work/final_audio.m4a']
if os.path.isfile(sub): cmd += ['-vf', f"subtitles={sub}:force_style='FontName=Noto Sans Devanagari,Fontsize=26,Outline=2,Shadow=0,MarginV=70'"]
cmd += ['-map', '0:v:0', '-map', '1:a:0', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '24', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', 'output/final_stickman_video.mp4']
run(cmd, retries=1)
run([sys.executable, 'tools/quality_check.py', '--final', 'output/final_stickman_video.mp4'])
with open('output/TECHNICAL_QC_PASS.txt', 'w', encoding='utf-8') as f:
    f.write(f'Technical media QC passed (profile={a.profile}, {LO}-{HI}s). This does not certify visual/editorial/audio quality or asset licensing; watch the full video and verify media rights before publishing.\n')
print('\nTIMING')
for name, sec in TIMINGS: print(f'  {sec/60:6.1f} min  {name}')
render_sec = next((s for n, s in TIMINGS if n.startswith('npx hyperframes')), 0)
if render_sec: print(f'  render speed: {voice*24/render_sec:.1f} frames/s  ({voice*24:.0f} frames)')
print(f'  total: {sum(s for _, s in TIMINGS)/60:.1f} min')
print(f'COMPLETE ({a.profile}): technical QC passed. Watch the full video and verify audio balance, story accuracy, visuals and media rights before publishing.')
