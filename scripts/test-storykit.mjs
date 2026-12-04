#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
assert.equal(pkg.scripts['audit:film'], 'node scripts/ci-policy-audit.mjs');
const film = JSON.parse(fs.readFileSync(path.join(root, 'films/sample-film.json'), 'utf8'));
assert.ok(Array.isArray(film.scenes) && film.scenes.length > 0, 'sample film must contain scenes');
const code = fs.readFileSync(path.join(root, 'src/engine/codeGenerator.ts'), 'utf8');
for (const token of ["cameraZoom: 'static'", "cameraAngle: 'eye_level'", "cameraMove: 'locked_off'", 'clip.lighting', 'clip.composition', 'clip.focus', 'cross_dissolve', 'transitionOverlapSec']) assert.ok(code.includes(token), `renderer must enforce/preserve ${token}`);
const ai = fs.readFileSync(path.join(root, 'scripts/ci-ai-script.ts'), 'utf8');
assert.ok(ai.includes("style: 'short_film'"), 'AI generator must output silent short-film style');
assert.ok(ai.includes('.slice(0, 100)'), 'clip limit should allow a large story-driven clip count');
assert.ok(ai.includes("const resolvedChar = resolveKitCharacter('hero')"), 'Gemini generation must keep the same locked main character');
assert.ok(ai.includes("const resolvedTheme = 'cinema_noir'"), 'Gemini generation must keep the same locked art theme');
const server = fs.readFileSync(path.join(root, 'server.ts'), 'utf8');
assert.ok(server.includes("style: 'short_film'"), 'interactive Gemini endpoint must emit silent short-film projects');
assert.ok(server.includes('compareApprovedArchiveProject'), 'interactive generation must compare only against approved archive');
assert.ok(!server.includes('writeFileSync(path.join(archiveDir'), 'Gemini drafts must not auto-enter the approved archive');
const director = fs.readFileSync(path.join(root, 'src/components/AiDirectorModal.tsx'), 'utf8');
assert.ok(!director.includes('rotateStyles') && !director.includes('defaultCharacter'), 'UI must keep character/art identity locked');
assert.ok(fs.existsSync(path.join(root, 'docs/youtube/YOUTUBE-MONETIZATION-FULL-GUIDE-BN.md')), 'complete monetization guideline must ship with the project');
assert.ok(fs.existsSync(path.join(root, 'docs/youtube/YOUTUBE-PREUPLOAD-CHECKLIST-BN.md')), 'pre-upload compliance checklist must ship with the project');
const audio = fs.readFileSync(path.join(root, 'scripts/ci-audio.ts'), 'utf8');
assert.ok(audio.includes('event.loop && event.durationSec'), 'audio renderer must support ambience loops');
const auditSrc = fs.readFileSync(path.join(root, 'scripts/ci-policy-audit.mjs'), 'utf8');
for (const token of ['100 characters', 'ORIGINALITY_ARCHIVE_DIR', 'sensitiveTerms', 'AI-use disclosure checklist']) assert.ok(auditSrc.includes(token), `audit must enforce: ${token}`);
const ytWorkflow = fs.readFileSync(path.join(root, '.github/workflows/youtube-ready-production.yml'), 'utf8');
assert.ok(ytWorkflow.includes('human_review_confirmed'), 'YouTube-ready workflow must require human review');
assert.ok(ytWorkflow.includes('ci-policy-audit.mjs "$FILM" --strict'), 'YouTube-ready workflow must run the strict audit');
assert.ok(!server.includes('@gradio/client') && !pkg.dependencies['@gradio/client'], 'unused voice-capable gradio client must stay removed');
assert.ok(fs.existsSync(path.join(root, 'docs/youtube/YPP-COMPLIANCE-MATRIX-BN.md')), 'compliance matrix must ship with the project');
console.log('StoryKit structural tests passed.');

// JSON -> kit -> kit sound -> video workflow
for (const f of ['.github/workflows/json-kit-video.yml', 'src/engine/kitSfx.ts', 'scripts/kit-foley.ts', 'scripts/ci-kit-validate.ts']) assert.ok(fs.existsSync(path.join(root, f)), `${f} must ship with the project`);
const audioScript = fs.readFileSync(path.join(root, 'scripts/ci-audio.ts'), 'utf8');
assert.ok(audioScript.includes('kitSfxPlan'), 'ci-audio must take sound effects from the kit plan');
const kitSfxSrc = fs.readFileSync(path.join(root, 'src/engine/kitSfx.ts'), 'utf8');
const kitSrc = fs.readFileSync(path.join(root, 'src/engine/storyKit.ts'), 'utf8');
const kitNames = (name) => [...kitSrc.match(new RegExp(`export const ${name} = \\[([\\s\\S]*?)\\] as const`))[1].matchAll(/'([a-z_0-9]+)'/g)].map((m) => m[1]);
const poseSet = new Set(kitNames('KIT_POSES')), fxSet = new Set(kitNames('KIT_FX')), faceSet = new Set(kitNames('KIT_FACES')), setSet = new Set(kitNames('KIT_SETS')), propSet = new Set(kitNames('KIT_PROPS'));
const tableKeys = (tbl) => [...kitSfxSrc.match(new RegExp(`const ${tbl}[^=]*= \\{([\\s\\S]*?)\\n\\};`))[1].matchAll(/^\\s{2}([a-z_0-9]+):/gm)].map((m) => m[1]);
for (const [tbl, pool] of [['GAIT_RATE', poseSet], ['HITS', poseSet], ['LOOP_POSES', poseSet], ['ONE_SHOT_POSES', poseSet], ['FX_SOUND', fxSet], ['FACE_SOUND', faceSet], ['SET_AMBIENCE', setSet], ['PROP_ONE_SHOT', propSet]]) {
  for (const key of tableKeys(tbl)) assert.ok(pool.has(key), `kitSfx.ts ${tbl} uses "${key}" which is not in the story kit`);
}

// Regression checks for JSON-to-video plausibility, audio fallbacks and JSON-driven clip timing.
const guard = fs.readFileSync(path.join(root, 'src/engine/kitGuard.ts'), 'utf8');
assert.ok(guard.includes("fx === 'rain' && !OUTDOOR_SETS.includes(set)"), 'indoor rain must be removed');
assert.ok(guard.includes('SEATED_POSES.includes(pose) && !SEATED_SETS.includes(set)'), 'sitting poses must be location-appropriate');
assert.ok(audioScript.includes('ambienceFallback'), 'missing recorded ambience must get a procedural fallback');
assert.ok(audioScript.includes('renderSceneMusic') && audioScript.includes('scene.musicMood'), 'short-film audio must support per-scene music moods and crossfades');
assert.ok(fs.readFileSync(path.join(root, 'src/engine/canvasRenderer.ts'), 'utf8').includes("const move = 'locked_off'"), 'canvas preview must enforce a locked-off camera');
assert.ok(fs.existsSync(path.join(root, 'src/engine/cinematicDirector.ts')), 'cinematic director must be included in JSON-to-video');
assert.ok(fs.readFileSync(path.join(root, 'src/engine/kitNormalize.ts'), 'utf8').includes('applyCinematicDirection'), 'JSON normalization must apply automatic cinematic direction');
assert.ok(audioScript.includes('mulberry32(seed)'), 'music variation must use a per-project seed');
assert.ok(code.includes('transitionOverlapSec') && code.includes('actualFrom'), 'JSON cross-dissolve overlap must change clip start times');
