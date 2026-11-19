# Character rig preparation (V12)

The supplied contact sheet has been split into individual reference crops under `assets/characters/`. Each character has a rig manifest under `config/characters/`.

## Important status
These are reference crops, not finished layered puppets. A flattened illustration cannot reliably reveal hidden pixels behind arms, joints, hair or clothing. Therefore this package does not pretend that independent transparent limb layers have been extracted.

## Prepare transparent full-character cutouts on Kaggle
```bash
pip install rembg
python tools/prepare_character_cutout.py --input assets/characters/ancient_human_reference_crop.png --output assets/characters/cutouts/ancient_human.png
```
This produces one transparent whole-character image only. It is useful for compositing, but it is not yet an independently articulated rig.

## To finish a true full-body rig
For each character, create aligned transparent PNGs on the 2048x2048 canvas for every layer listed in its `.rig.json`: head, torso, pelvis, upper/lower arms, hands/fingers, thighs, shins, feet, eyes, brows and mouth shapes. Hidden joint areas must be reconstructed/inpainted behind overlapping parts. Then populate `layer_files` and bind pivots at neck, shoulders, elbows, wrists, hips, knees and ankles.

Run existing tests from repository root: `python -m unittest discover -s tests -v`.
