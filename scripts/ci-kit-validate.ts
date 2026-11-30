/**
 * Checks a film JSON against storyKit.ts before rendering (uses src/engine/kitNormalize.ts,
 * the same logic ci-audio.ts and ci-render.ts apply).
 *
 * Usage: tsx scripts/ci-kit-validate.ts films/x.json [--report out/kit-validation.json] [--write]
 *   --write  save the auto-corrected JSON back to the file
 * Exit code 1 when a name has no close match in the kit or the JSON structure is unusable.
 */
import fs from 'node:fs';
import path from 'node:path';
import { normalizeProject } from '../src/engine/kitNormalize.ts';
import { kitSfxPlan } from '../src/engine/kitSfx.ts';

const file = process.argv[2];
if (!file || file.startsWith('--')) { console.error('Usage: tsx scripts/ci-kit-validate.ts <film.json> [--report out.json] [--write]'); process.exit(1); }
const ri = process.argv.indexOf('--report');
const reportPath = ri !== -1 ? process.argv[ri + 1] : 'out/kit-validation.json';

let project: any;
try { project = JSON.parse(fs.readFileSync(file, 'utf8')); }
catch (e) { console.error(`Invalid JSON in ${file}: ${(e as Error).message}`); process.exit(1); }

const r = normalizeProject(project);
if (project?.aspectRatio && !['16:9', '9:16'].includes(project.aspectRatio)) r.errors.push(`aspectRatio must be 16:9 or 9:16, got "${project.aspectRatio}".`);

let totalSec = 0, soundScenes = 0;
for (const [i, s] of (project?.scenes || []).entries()) {
  if (!(Number(s?.durationSec) > 0)) r.errors.push(`scene ${i + 1}${s?.id ? ` (${s.id})` : ''}: durationSec must be > 0.`);
  totalSec += Number(s?.durationSec) || 0;
  if (kitSfxPlan(s?.kit, Number(s?.durationSec) || 0).length) soundScenes++;
}

if (process.argv.includes('--write') && !r.errors.length) fs.writeFileSync(file, JSON.stringify(project, null, 2), 'utf8');

const report = {
  file,
  scenes: project?.scenes?.length || 0,
  totalSec,
  scenesWithKitSound: soundScenes,
  cinematicDirectedScenes: (project?.scenes || []).filter((s: any) => s.cameraMove && s.cameraAngle && s.shotType && s.lighting && s.composition && s.focus).length,
  sceneMusicMoods: Object.fromEntries([...new Set((project?.scenes || []).map((s: any) => s.musicMood).filter(Boolean))].map((m: string) => [m, (project.scenes || []).filter((s: any) => s.musicMood === m).length])),
  ...r
};
fs.mkdirSync(path.dirname(reportPath), { recursive: true });
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');

const lines = [
  '## Kit check', '',
  `${report.scenes} scenes · ${totalSec}s · ${soundScenes} scenes get kit-driven sound`,
  `Cinematic direction: ${report.cinematicDirectedScenes}/${report.scenes} scenes · scene-wise music: ${Object.keys(report.sceneMusicMoods).join(', ') || 'global fallback'}`,
  '',
  ...(r.errors.length ? ['**Errors (render stops)**', ...r.errors.map((e) => `- ❌ ${e}`)] : ['✅ every set / pose / face / prop / fx name exists in the kit']),
  ...(r.fixes.length ? ['', '**Auto-corrected typos**', ...r.fixes.map((f) => `- 🔧 ${f}`)] : []),
  ...(r.warnings.length ? ['', '**Adjusted (did not fit the set)**', ...r.warnings.map((w) => `- ⚠️ ${w}`)] : []),
];
console.log(lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n\n');
process.exit(r.errors.length ? 1 : 0);
