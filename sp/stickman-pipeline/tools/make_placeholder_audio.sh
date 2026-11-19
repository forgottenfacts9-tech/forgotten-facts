#!/usr/bin/env bash
# Generates original, license-free placeholder music and SFX with FFmpeg's built-in
# synthesizers (no downloads). Existing files are NEVER overwritten, so your own
# licensed audio placed in assets/ stays. Use FORCE=1 to regenerate everything.
set -euo pipefail
mkdir -p assets/music assets/sfx
ff() { ffmpeg -y -v error "$@"; }
need() { [ "${FORCE:-0}" = "1" ] || [ ! -f "$1" ]; }
# Music beds: slow low drone (mystery) and tense pulsing drone (tension)
if need assets/music/mystery.mp3; then
ff -f lavfi -i "sine=frequency=110:duration=60" -f lavfi -i "sine=frequency=165:duration=60" \
   -filter_complex "[0][1]amix=inputs=2,tremolo=f=0.15:d=0.4,lowpass=f=600,volume=0.5" -c:a libmp3lame -q:a 4 assets/music/mystery.mp3; fi
if need assets/music/tension.mp3; then
ff -f lavfi -i "sine=frequency=82:duration=60" -f lavfi -i "sine=frequency=87:duration=60" \
   -filter_complex "[0][1]amix=inputs=2,tremolo=f=2.5:d=0.6,lowpass=f=400,volume=0.5" -c:a libmp3lame -q:a 4 assets/music/tension.mp3; fi
if need assets/music.mp3; then cp assets/music/mystery.mp3 assets/music.mp3; fi
# SFX
if need assets/sfx/footstep.mp3; then ff -f lavfi -i "anoisesrc=d=0.12:c=brown:a=0.8" -af "highpass=f=80,lowpass=f=500,afade=t=out:st=0.05:d=0.07" -c:a libmp3lame assets/sfx/footstep.mp3; fi
if need assets/sfx/impact.mp3; then ff -f lavfi -i "anoisesrc=d=0.6:c=white:a=0.9" -af "lowpass=f=180,afade=t=out:st=0.1:d=0.5" -c:a libmp3lame assets/sfx/impact.mp3; fi
if need assets/sfx/whoosh.mp3; then ff -f lavfi -i "anoisesrc=d=1.2:c=pink:a=0.5" -af "bandpass=f=1200:width_type=h:w=800,afade=t=in:st=0:d=0.4,afade=t=out:st=0.6:d=0.6" -c:a libmp3lame assets/sfx/whoosh.mp3; fi
if need assets/sfx/wind.mp3; then ff -f lavfi -i "anoisesrc=d=8:c=pink:a=0.25" -af "lowpass=f=900,tremolo=f=0.2:d=0.3" -c:a libmp3lame assets/sfx/wind.mp3; fi
if need assets/sfx/rain.mp3; then ff -f lavfi -i "anoisesrc=d=8:c=white:a=0.18" -af "highpass=f=2000,lowpass=f=8000" -c:a libmp3lame assets/sfx/rain.mp3; fi
if need assets/sfx/fire.mp3; then ff -f lavfi -i "anoisesrc=d=8:c=brown:a=0.2" -af "bandpass=f=400,tremolo=f=6:d=0.5" -c:a libmp3lame assets/sfx/fire.mp3; fi
echo "Placeholder audio ready in assets/ (missing files generated; existing files kept)."
