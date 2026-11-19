# V32 Changelog
- Cyclic smoothstep head-tail overlap replaces the basic linear transition.
- Adds seam-vs-motion QC using wrap MAE and median adjacent-frame MAE.
- Adds explicit periodic full-cycle LTX motion prompts and locked camera.
- Keeps a single AI clip; does not repeat shorter clips.
- 7s / 168 frames / 24 FPS / 1080x1920.
- QC failure blocks YouTube upload.
- Adds Bengali setup and unbenchmarked runtime estimates.

- Final audit: disable legacy daily schedules so only V32 can run daily.
- Limit Kaggle daily generation to one randomly selected source image.
- Replace nearest-frame duplication with temporal frame blending when resampling to 168 frames.
- Save GitHub video/artifact backup even when YouTube upload fails.
- Correct upload report filename and add an offline V32 loop self-test.
- Pin compatible Diffusers/Transformers major versions and fail fast if Kaggle GPU is unavailable.
