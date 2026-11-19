"""WARNING (V11.2.1): this generator is OUTDATED. Do NOT run it - it would overwrite the fixed workflows. Edit .github/workflows/*.yml directly."""
"""Regenerates the two pipeline workflows (short / long) from one template.  python tools/make_workflows.py"""
from pathlib import Path

TEMPLATE = r'''name: __TITLE__

on:
  workflow_dispatch:
    inputs:
      episode:
        description: "episode id = file story/__KIND__/<id>.json"
        default: "__DEFAULT__"
      skip_images:
        description: "true = reuse the images/clips already in the repo (build only)"
        default: "false"
      animate_all:
        description: "V10 requires AI animation for every scene"
        default: "true"
      clip_minutes:
        description: "max minutes for the AI-animation stage"
        default: "__CLIPMIN__"
      interpolate:
        description: "true = RIFE frame interpolation at 2x output FPS (smoother motion without doubling clip duration)"
        default: "true"
      upscale:
        description: "true = anime upscaler (Real-ESRGAN) on the AI clips (sharper lines and colours)"
        default: "true"
      use_lora:
        description: "true = draw characters with their trained LoRA (run 'Train Character LoRA' first)"
        default: "false"
      dry_run:
        description: "true = only make the video (download from Artifacts); false = also upload to YouTube"
        default: "true"
      privacy:
        description: "private / unlisted / public"
        default: "private"

permissions:
  contents: write

concurrency:
  group: kaggle-story
  cancel-in-progress: false

jobs:
  pipeline:
    runs-on: ubuntu-24.04
    timeout-minutes: 360
    env:
      KIND: __KIND__
      EPISODE: ${{ github.event.inputs.episode || '__DEFAULT__' }}
      SKIP_IMAGES: ${{ github.event.inputs.skip_images || 'false' }}
      ANIMATE_ALL: ${{ github.event.inputs.animate_all || 'true' }}
      CLIP_MINUTES: ${{ github.event.inputs.clip_minutes || '__CLIPMIN__' }}
      INTERPOLATE: ${{ github.event.inputs.interpolate || 'true' }}
      UPSCALE: ${{ github.event.inputs.upscale || 'true' }}
      USE_LORA: ${{ github.event.inputs.use_lora || 'false' }}
      KAGGLE_USERNAME: ${{ secrets.KAGGLE_USERNAME }}
      KAGGLE_TOKEN: ${{ secrets.KAGGLE_API_TOKEN || secrets.KAGGLE_KEY }}
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"

      # ------------------------------------------------ stage 1: images + AI animation on Kaggle GPU
      - name: Check the episode file
        run: |
          test -f "story/$KIND/$EPISODE.json" || { echo "story/$KIND/$EPISODE.json not found"; exit 1; }

      - name: Install Kaggle CLI
        if: env.SKIP_IMAGES != 'true'
        run: python -m pip install --upgrade kaggle six

      - name: Configure Kaggle API
        if: env.SKIP_IMAGES != 'true'
        shell: bash
        run: |
          set -euo pipefail
          USERNAME=$(printf '%s' "$KAGGLE_USERNAME" | tr -d ' \r\n"')
          TOKEN=$(printf '%s' "$KAGGLE_TOKEN" | tr -d ' \r\n"')
          [[ -n "$USERNAME" && -n "$TOKEN" ]] || { echo 'Kaggle username/token empty'; exit 1; }
          mkdir -p "$HOME/.kaggle"
          echo "KAGGLE_USERNAME=$USERNAME" >> "$GITHUB_ENV"
          if [[ "$TOKEN" == KGAT_* ]]; then
            printf '%s' "$TOKEN" > "$HOME/.kaggle/access_token"; chmod 600 "$HOME/.kaggle/access_token"
            echo "KAGGLE_API_TOKEN=$TOKEN" >> "$GITHUB_ENV"
          else
            printf '{"username":"%s","key":"%s"}' "$USERNAME" "$TOKEN" > "$HOME/.kaggle/kaggle.json"; chmod 600 "$HOME/.kaggle/kaggle.json"
            echo "KAGGLE_KEY=$TOKEN" >> "$GITHUB_ENV"
          fi

      - name: Put this episode's prompts into the Kaggle script
        if: env.SKIP_IMAGES != 'true'
        run: |
          python - <<'PY'
          import json, os
          bible = json.load(open("story/series_bible.json", encoding="utf-8"))
          ep = json.load(open(f"story/{os.environ['KIND']}/{os.environ['EPISODE']}.json", encoding="utf-8"))
          import sys
          sys.path.insert(0, "story")
          from shots import shot_tags
          from tools.v10_hybrid_prompt import compose_prompt
          land = os.environ["KIND"] == "long"
          use_lora = os.environ.get("USE_LORA") == "true"
          lora_cfg = bible.get("lora", {})
          scenes = []
          for i, sc in enumerate(ep["scenes"], 1):
              chars, loras = [], []
              for c in sc.get("characters", []):
                  if c not in bible["characters"]:
                      continue
                  desc = bible["characters"][c]
                  cfg = lora_cfg.get(c)
                  if use_lora and isinstance(cfg, dict) and cfg.get("file"):
                      desc = cfg["trigger"] + ", " + desc
                      loras.append({"name": c, "file": cfg["file"], "weight": cfg.get("weight", 0.8)})
                  chars.append(desc)
              tail = shot_tags(sc.get("shot"), land)
              scenes.append({"idx": i, "prompt": compose_prompt(bible["style"], chars, sc, tail), "loras": loras, "has_character": bool(chars)})
          anim = [{"idx": i, "motion": sc.get("motion") or sc["image_prompt"], "chain": bool(sc.get("continue_from_prev"))}
                  for i, sc in enumerate(ep["scenes"], 1)
                  if sc.get("animate") or sc.get("continue_from_prev") or os.environ.get("ANIMATE_ALL") == "true"]
          p = "story/kaggle/make_story_images.py"
          code = open(p, encoding="utf-8").read()
          code = code.replace("__SCENES_JSON__", json.dumps(scenes, ensure_ascii=True))
          code = code.replace("__NEGATIVE__", bible["negative"])
          code = code.replace("__SEED__", str(ep.get("seed", 1)))
          code = code.replace("__W__", "1216" if land else "832").replace("__H__", "832" if land else "1216")
          code = code.replace("__ANIMATE_JSON__", json.dumps(anim, ensure_ascii=True))
          code = code.replace("__CLIP_MINUTES__", os.environ.get("CLIP_MINUTES", "__CLIPMIN__"))
          code = code.replace("__INTERP__", "2" if os.environ.get("INTERPOLATE") == "true" else "1")
          code = code.replace("__UPSCALE__", "1" if os.environ.get("UPSCALE") == "true" else "0")
          open(p, "w", encoding="utf-8").write(code)
          if use_lora:                                   # the trained LoRAs live in a private Kaggle dataset
              mp = "story/kaggle/kernel-metadata.json"
              meta = json.load(open(mp, encoding="utf-8"))
              meta["dataset_sources"] = ["KAGGLE_USER/story-characters-lora"]
              json.dump(meta, open(mp, "w", encoding="utf-8"), indent=2)
          print(len(scenes), "scene prompts,", len(anim), "animated scenes")
          PY
          sed -i "s/KAGGLE_USER/${KAGGLE_USERNAME}/g" story/kaggle/kernel-metadata.json

      - name: Bundle real Blender 3D environment renderer
        if: env.SKIP_IMAGES != 'true'
        run: cp blender/render_anime_environment.py story/kaggle/render_anime_environment.py

      - name: Push notebook to Kaggle
        if: env.SKIP_IMAGES != 'true'
        run: kaggle kernels push -p story/kaggle

      - name: Wait for Kaggle to finish
        if: env.SKIP_IMAGES != 'true'
        run: |
          SLUG="${KAGGLE_USERNAME}/lovely-loops-story-images"
          for i in $(seq 1 340); do
            out=$(kaggle kernels status "$SLUG" 2>&1 || true)
            echo "[$i] $out"
            st=$(echo "$out" | grep -oi 'status "[^"]*"' | tr 'A-Z' 'a-z' || true)
            case "$st" in
              *complete*) echo "Kaggle finished"; exit 0 ;;
              *error*|*cancel*) echo "Kaggle run failed"; exit 1 ;;
            esac
            sleep 60
          done
          echo "Timed out waiting for Kaggle"; exit 1

      - name: Download Kaggle output and log
        if: always() && env.SKIP_IMAGES != 'true'
        run: |
          SLUG="${KAGGLE_USERNAME}/lovely-loops-story-images"
          kaggle kernels output "$SLUG" -p kaggle_out_story || true
          ls -R kaggle_out_story | head -60 || true
          echo "===== LAST LINES OF KAGGLE LOG ====="
          tail -n 60 kaggle_out_story/*.log 2>/dev/null || true

      - name: Save images and clips to the repo
        if: env.SKIP_IMAGES != 'true'
        run: |
          DEST="story/$KIND/$EPISODE/images"
          mkdir -p "$DEST"
          find kaggle_out_story \( -name "scene_*.png" -o -name "scene_*.mp4" \) -exec cp {} "$DEST/" \; 2>/dev/null || true
          ls -la "$DEST"
          EXPECTED=$(python -c "import json,os; print(len(json.load(open(f'story/{os.environ[\"KIND\"]}/{os.environ[\"EPISODE\"]}.json'))['scenes']))")
          ACTUAL=$(find "$DEST" -maxdepth 1 -name 'scene_*.mp4' | wc -l)
          echo "AI animated scene clips: $ACTUAL/$EXPECTED"
          test "$ACTUAL" -eq "$EXPECTED" || { echo "ERROR: every scene must have an LTX AI animation clip."; exit 1; }
          git checkout -- story/kaggle 2>/dev/null || true
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add "$DEST"
          git diff --staged --quiet || (git commit -m "Add images for $KIND/$EPISODE" && git push) || echo "push skipped"

      # ------------------------------------------------ stage 2: voice + motion + captions + (optional) upload
      - name: Install FFmpeg and Hindi fonts
        run: |
          sudo apt-get update
          sudo apt-get install -y ffmpeg fonts-noto-core

      - name: Install Python packages
        run: |
          pip install torch --index-url https://download.pytorch.org/whl/cpu
          pip install transformers opencv-python-headless numpy pillow edge-tts gTTS \
            google-api-python-client google-auth google-auth-httplib2

      - name: Build the video
        env:
          DRY_RUN: ${{ github.event.inputs.dry_run || 'true' }}
          PRIVACY: ${{ github.event.inputs.privacy || 'private' }}
          CLIENT_ID: ${{ secrets.CLIENT_ID }}
          CLIENT_SECRET: ${{ secrets.CLIENT_SECRET }}
          REFRESH_TOKEN: ${{ secrets.REFRESH_TOKEN }}
          REQUIRE_AI_ANIMATION: "true"
        run: python story/episode_builder.py --episode "story/$KIND/$EPISODE.json"

      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: __KIND__-video
          path: |
            work/final.mp4
            work/thumbnail.jpg
'''
LORA_TEMPLATE = r'''name: Train Character LoRA

on:
  workflow_dispatch:
    inputs:
      character:
        description: "character key in story/series_bible.json (mira / baba / jugnu / chhaya)"
        default: "mira"
      steps:
        description: "training steps (400 = about 1 hour on Kaggle's free GPU)"
        default: "400"

permissions:
  contents: read

concurrency:
  group: kaggle-story
  cancel-in-progress: false

jobs:
  train:
    runs-on: ubuntu-24.04
    timeout-minutes: 360
    env:
      CHARACTER: ${{ github.event.inputs.character || 'mira' }}
      STEPS: ${{ github.event.inputs.steps || '400' }}
      KAGGLE_USERNAME: ${{ secrets.KAGGLE_USERNAME }}
      KAGGLE_TOKEN: ${{ secrets.KAGGLE_API_TOKEN || secrets.KAGGLE_KEY }}
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"

      - name: Install Kaggle CLI
        run: python -m pip install --upgrade kaggle six

      - name: Configure Kaggle API
        shell: bash
        run: |
          set -euo pipefail
          USERNAME=$(printf '%s' "$KAGGLE_USERNAME" | tr -d ' \r\n"')
          TOKEN=$(printf '%s' "$KAGGLE_TOKEN" | tr -d ' \r\n"')
          [[ -n "$USERNAME" && -n "$TOKEN" ]] || { echo 'Kaggle username/token empty'; exit 1; }
          mkdir -p "$HOME/.kaggle"
          echo "KAGGLE_USERNAME=$USERNAME" >> "$GITHUB_ENV"
          if [[ "$TOKEN" == KGAT_* ]]; then
            printf '%s' "$TOKEN" > "$HOME/.kaggle/access_token"; chmod 600 "$HOME/.kaggle/access_token"
            echo "KAGGLE_API_TOKEN=$TOKEN" >> "$GITHUB_ENV"
          else
            printf '{"username":"%s","key":"%s"}' "$USERNAME" "$TOKEN" > "$HOME/.kaggle/kaggle.json"; chmod 600 "$HOME/.kaggle/kaggle.json"
            echo "KAGGLE_KEY=$TOKEN" >> "$GITHUB_ENV"
          fi

      - name: Upload the reference pictures as a private Kaggle dataset
        shell: bash
        run: |
          REFS="story/lora_refs/$CHARACTER"
          mkdir -p ds_refs
          n=0
          for f in "$REFS"/*.png "$REFS"/*.jpg "$REFS"/*.jpeg; do
            if [ -f "$f" ]; then cp "$f" ds_refs/; n=$((n+1)); fi
          done
          echo "$n reference pictures for $CHARACTER"
          if [ "$n" -gt 0 ]; then
            bash tools/kaggle_push_dataset.sh ds_refs "lora-refs-$CHARACTER" "LoRA refs $CHARACTER"
            echo "HAVE_REFS=true" >> "$GITHUB_ENV"
          else
            echo "::warning::No pictures in $REFS - the LoRA will be trained on pictures the model draws itself (weaker consistency). Copy 8-20 of your best scene images into $REFS and run again."
          fi

      - name: Put the character into the training script
        run: |
          python - <<'PY'
          import json, os
          bible = json.load(open("story/series_bible.json", encoding="utf-8"))
          ch = os.environ["CHARACTER"]
          cfg = bible.get("lora", {}).get(ch)
          assert ch in bible["characters"] and cfg, f"{ch} is not in series_bible.json (characters + lora)"
          p = "story/kaggle_lora/train_character_lora.py"
          code = open(p, encoding="utf-8").read()
          for key, val in (("__CHAR_KEY__", ch), ("__CHAR_DESC__", bible["characters"][ch]), ("__STYLE__", bible["style"]),
                           ("__NEGATIVE__", bible["negative"]), ("__TRIGGER__", cfg["trigger"]),
                           ("__STEPS__", os.environ["STEPS"]), ("__HAVE_REFS__", "1" if os.environ.get("HAVE_REFS") == "true" else "0")):
              code = code.replace(key, val)
          open(p, "w", encoding="utf-8").write(code)
          meta = json.load(open("story/kaggle_lora/kernel-metadata.json", encoding="utf-8"))
          if os.environ.get("HAVE_REFS") == "true":
              meta["dataset_sources"] = ["KAGGLE_USER/lora-refs-" + ch]
          json.dump(meta, open("story/kaggle_lora/kernel-metadata.json", "w", encoding="utf-8"), indent=2)
          PY
          sed -i "s/KAGGLE_USER/${KAGGLE_USERNAME}/g" story/kaggle_lora/kernel-metadata.json

      - name: Push training notebook to Kaggle
        run: kaggle kernels push -p story/kaggle_lora

      - name: Wait for Kaggle to finish
        run: |
          SLUG="${KAGGLE_USERNAME}/lovely-loops-character-lora"
          for i in $(seq 1 340); do
            out=$(kaggle kernels status "$SLUG" 2>&1 || true)
            echo "[$i] $out"
            st=$(echo "$out" | grep -oi 'status "[^"]*"' | tr 'A-Z' 'a-z' || true)
            case "$st" in
              *complete*) echo "Kaggle finished"; exit 0 ;;
              *error*|*cancel*) echo "Kaggle run failed"; exit 1 ;;
            esac
            sleep 60
          done
          echo "Timed out waiting for Kaggle"; exit 1

      - name: Download Kaggle output and log
        if: always()
        run: |
          SLUG="${KAGGLE_USERNAME}/lovely-loops-character-lora"
          kaggle kernels output "$SLUG" -p lora_out || true
          ls -la lora_out | head -30 || true
          echo "===== LAST LINES OF KAGGLE LOG ====="
          tail -n 60 lora_out/*.log 2>/dev/null || true

      - name: Add the LoRA to the characters dataset
        run: |
          test -f "lora_out/$CHARACTER.safetensors" || { echo "No $CHARACTER.safetensors in the Kaggle output"; exit 1; }
          mkdir -p lora_ds
          kaggle datasets download -d "${KAGGLE_USERNAME}/story-characters-lora" -p lora_ds --unzip || echo "no earlier dataset (first LoRA)"
          cp "lora_out/$CHARACTER.safetensors" lora_ds/
          ls -la lora_ds
          bash tools/kaggle_push_dataset.sh lora_ds story-characters-lora "Story Characters LoRA"

      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: lora-${{ env.CHARACTER }}
          path: |
            lora_out/*.safetensors
            lora_out/test_*.png
'''

for kind, title, default, clipmin in (("short", "Short Pipeline (30-60 sec, vertical)", "s01", "120"),
                                      ("long", "Long Pipeline (up to 7 min, widescreen)", "l01", "300")):
    out = (TEMPLATE.replace("__TITLE__", title).replace("__KIND__", kind)
           .replace("__DEFAULT__", default).replace("__CLIPMIN__", clipmin))
    Path(f".github/workflows/{kind}_pipeline.yml").write_text(out, encoding="utf-8")
    print("wrote", kind)
Path(".github/workflows/train_lora.yml").write_text(LORA_TEMPLATE, encoding="utf-8")
print("wrote lora")
