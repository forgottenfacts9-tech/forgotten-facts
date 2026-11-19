# Lovely Loops V30 — Native 7 Seconds

- LTX generation increased from 97 frames (~4 seconds) to 169 frames (~7 seconds) at 24 FPS.
- Removed FFmpeg `-stream_loop 2`; the same 4-second clip is no longer repeated.
- Packaging now refuses inputs shorter than 6.8 seconds rather than silently looping them.
- Final MP4 target: 7 seconds, 1080×1920, 24 FPS.
- QC report explicitly records `repeated_source_clip: false`.
- This does not guarantee a seamless loop; longer generation may take more GPU time/VRAM.
