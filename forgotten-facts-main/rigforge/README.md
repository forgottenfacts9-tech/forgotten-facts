# RigForge 2D

Character rigging and animation studio for the Discipline character (browser app; Vite + React).

## Run
```bash
cd rigforge
npm install
npm run dev        # http://localhost:3000
```

## Use with the video factory
1. Pose or animate the character in RigForge.
2. Export from the Export dialog: transparent PNG pose, sprite sheet, WebM, or skeleton JSON.
3. Put exported PNGs in `../assets/poses/` (name them `pose_<name>.png`) and refer to them in a `queue/*.json` script.

The default character art is in `public/assets/character/`.
