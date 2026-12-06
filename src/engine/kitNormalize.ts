/**
 * kitNormalize.ts — makes a film JSON safe for the renderer.
 *
 * Problem: renderKit() silently falls back to bedroom / stand / hero when a name is unknown
 * (a typo like "forrest"), and nothing stopped a pose from being drawn in a set where it makes
 * no sense (sleep in a street, lift outside a gym) or a pose that spins the whole character.
 * Result: wrong background, wrong character, wrong prop, rotating figure.
 *
 * normalizeProject():
 *  1. near-miss names are corrected      ("forrest" -> "forest")      [fix]
 *  2. names with no close match are errors (render must stop)          [error]
 *  3. pose / prop that do not fit the set are replaced using kitGuard  [warning]
 * Only pose, prop and cast poses are taken from kitGuard; the look (band, flip, scale) is left
 * exactly as the JSON says. Set KIT_AUTOFIX=off to turn every fix into an error instead.
 */
import type { FilmProject } from '../types/film.ts';
import { KIT_SETS, KIT_POSES, KIT_FACES, KIT_FX, KIT_PROPS, KIT_CHARACTERS } from './storyKit.ts';
import { guardKit } from './kitGuard.ts';
import { applyCinematicDirection } from './cinematicDirector.ts';

export interface NormalizeResult { fixes: string[]; errors: string[]; warnings: string[] }

const POOLS = {
  set: new Set<string>(KIT_SETS), pose: new Set<string>(KIT_POSES), face: new Set<string>(KIT_FACES),
  fx: new Set<string>(KIT_FX), prop: new Set<string>(KIT_PROPS), character: new Set<string>(KIT_CHARACTERS),
};
type Field = keyof typeof POOLS;

function distance(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return dp[a.length][b.length];
}

/** Closest name, only if it is clearly the one meant (distance <= 2 and no tie). */
function nearest(name: string, pool: Set<string>): { best: string; sure: boolean } {
  const key = name.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (pool.has(key)) return { best: key, sure: true };
  let best = '', bestD = 99, ties = 0;
  for (const cand of pool) {
    const d = distance(key, cand);
    if (d < bestD) { best = cand; bestD = d; ties = 0; } else if (d === bestD) ties++;
  }
  return { best, sure: bestD <= 2 && ties === 0 && key.length >= 3 };
}

function resolve(value: unknown, field: Field, where: string, r: NormalizeResult, autofix: boolean): string | undefined {
  if (typeof value !== 'string') { r.errors.push(`${where}: ${field} must be a text name, got ${JSON.stringify(value)}.`); return undefined; }
  if (POOLS[field].has(value)) return value;
  const { best, sure } = nearest(value, POOLS[field]);
  if (sure && autofix) { r.fixes.push(`${where}: ${field} "${value}" -> "${best}"`); return best; }
  r.errors.push(`${where}: unknown ${field} "${value}"${best ? ` (did you mean "${best}"?)` : ''}`);
  return undefined;
}

function normalizeKit(kit: any, where: string, r: NormalizeResult, autofix: boolean) {
  if (!kit || typeof kit !== 'object') { r.errors.push(`${where}: kit object is missing.`); return; }
  for (const f of ['set', 'pose'] as const) {
    const v = resolve(kit[f], f, where, r, autofix);
    if (v !== undefined) kit[f] = v;
  }
  for (const f of ['face', 'prop', 'character'] as const) {
    if (kit[f] === undefined) continue;
    const v = resolve(kit[f], f, where, r, autofix);
    if (v !== undefined) kit[f] = v;
  }
  if (kit.fx !== undefined) {
    if (!Array.isArray(kit.fx)) r.errors.push(`${where}: fx must be an array.`);
    else kit.fx = kit.fx.map((x: unknown) => resolve(x, 'fx', where, r, autofix) ?? x);
  }
  for (const [i, m] of (Array.isArray(kit.cast) ? kit.cast : []).entries()) {
    if (m?.character !== undefined) { const v = resolve(m.character, 'character', `${where} cast[${i}]`, r, autofix); if (v) m.character = v; }
    if (m?.pose !== undefined) { const v = resolve(m.pose, 'pose', `${where} cast[${i}]`, r, autofix); if (v) m.pose = v; }
  }
  if (POOLS.set.has(kit.set) && POOLS.pose.has(kit.pose)) {
    // kitGuard decides what fits; only its pose/prop answers are used.
    const probe = guardKit(JSON.parse(JSON.stringify(kit)));
    if (Array.isArray(kit.fx) && Array.isArray(probe.fx) && probe.fx.length !== kit.fx.length) {
      const removed = kit.fx.filter((fx: string) => !probe.fx.includes(fx));
      r.warnings.push(`${where}: incompatible FX ${removed.join(', ')} removed for set \"${kit.set}\"`);
      kit.fx = probe.fx;
    }
    if (probe.pose !== kit.pose) {
      r.warnings.push(`${where}: pose "${kit.pose}" does not fit set "${kit.set}" (or would spin the character) -> using "${probe.pose}"`);
      kit.pose = probe.pose;
    }
    if (kit.prop !== undefined && kit.prop !== 'none' && probe.prop === 'none') {
      r.warnings.push(`${where}: prop "${kit.prop}" does not fit set "${kit.set}" -> no prop`);
      kit.prop = 'none';
    }
    if (Array.isArray(kit.cast) && Array.isArray(probe.cast)) {
      kit.cast.forEach((m: any, i: number) => {
        if (m?.pose && probe.cast[i]?.pose !== m.pose) {
          r.warnings.push(`${where} cast[${i}]: pose "${m.pose}" does not fit set "${kit.set}" -> "${probe.cast[i].pose}"`);
          m.pose = probe.cast[i].pose;
        }
      });
    }
  }
}


/**
 * Auto clip length: every clip (or scene without clips) lasts as long as its on-screen text needs
 * to be read, instead of a fixed number typed in the JSON. Only text the viewer reads counts:
 * headline / subtext / highlightWord (first clip only, as the renderer shows them there),
 * kit.caption and kit.villain. Turn off with "autoClipDuration": false in the film JSON.
 */
const CLIP_MIN_SEC = 3;
const CLIP_MAX_SEC = 12;
const CLIP_BASE_SEC = 2.5;
const READ_WORDS_PER_SEC = 2.5;

function wordCount(...parts: unknown[]): number {
  return parts
    .map((p) => String(p ?? '').replace(/\|/g, ' ').trim())
    .filter(Boolean)
    .join(' ')
    .split(/\s+/)
    .filter(Boolean).length;
}

export function neededClipSec(words: number): number {
  const sec = CLIP_BASE_SEC + words / READ_WORDS_PER_SEC;
  return Math.round(Math.min(CLIP_MAX_SEC, Math.max(CLIP_MIN_SEC, sec)) * 10) / 10;
}

export function fitClipDurations(project: any, r: NormalizeResult): void {
  if (project?.autoClipDuration === false) return;
  project.scenes.forEach((s: any, i: number) => {
    const w = `scene ${i + 1}${s?.id ? ` (${s.id})` : ''}`;
    const clips: any[] = (Array.isArray(s?.clips) ? s.clips : []).filter((c: any) => c);
    if (!clips.length) {
      const before = Number(s.durationSec);
      const sec = neededClipSec(wordCount(s.headline, s.subtext, s.highlightWord, s.kit?.caption, s.kit?.villain));
      s.durationSec = sec;
      if (before !== sec) r.fixes.push(`${w}: duration ${before || '?'}s -> ${sec}s (fits its text)`);
      return;
    }
    clips.forEach((c: any, ci: number) => {
      const before = Number(c.durationSec);
      const text = wordCount(
        ci === 0 ? s.headline : '', ci === 0 ? s.subtext : '', ci === 0 ? s.highlightWord : '',
        c.kit?.caption ?? (ci === 0 ? s.kit?.caption : ''), c.kit?.villain ?? (ci === 0 ? s.kit?.villain : ''),
      );
      const sec = neededClipSec(text);
      c.durationSec = sec;
      if (before !== sec) r.fixes.push(`${w} clip ${ci + 1}: duration ${before || '?'}s -> ${sec}s (fits its text)`);
    });
    // Scene length = its clips, so the timeline matches what is actually shown.
    s.durationSec = Math.round(clips.reduce((sum: number, c: any) => sum + Number(c.durationSec), 0) * 10) / 10;
  });
}


/**
 * Smooth clip changes: inside a scene, every clip after the first melts into the previous one with a
 * cross-dissolve of about 0.6-0.9 s (never longer than 40% of either clip). Hard cuts and dips to black
 * between shots are what look jarring, so they are replaced. Turn off with "smoothClipTransitions": false.
 * The first clip keeps the scene's own transition (scene-to-scene).
 */
export function smoothClipTransitions(project: any, r: NormalizeResult): void {
  if (project?.smoothClipTransitions !== true) return; // channel style: hard cuts + dip to black by default
  project.scenes.forEach((s: any, i: number) => {
    const clips: any[] = (Array.isArray(s?.clips) ? s.clips : []).filter((c: any) => c && Number(c.durationSec) > 0);
    if (clips.length < 2) return;
    const w = `scene ${i + 1}${s?.id ? ` (${s.id})` : ''}`;
    clips.forEach((c: any, ci: number) => {
      if (ci === 0) return;
      const prev = clips[ci - 1];
      const before = c.transition || 'cross_dissolve';
      if (before !== 'cross_dissolve') {
        c.transition = 'cross_dissolve';
        r.fixes.push(`${w} clip ${ci + 1}: ${before} -> cross_dissolve (smooth change)`);
      }
      const cap = Math.min(Number(prev.durationSec), Number(c.durationSec)) * 0.4;
      const wanted = Math.min(0.9, Math.max(0.6, Number(c.transitionOverlapSec) || 0.7));
      c.transitionOverlapSec = Math.round(Math.min(wanted, cap) * 100) / 100;
    });
  });
}

/** Mutates `project` (fixes applied). Caller must stop the render when `errors` is not empty. */
export function normalizeProject(project: any, opts: { autofix?: boolean } = {}): NormalizeResult {
  const autofix = opts.autofix ?? (process.env.KIT_AUTOFIX ?? 'on').toLowerCase() !== 'off';
  const r: NormalizeResult = { fixes: [], errors: [], warnings: [] };
  if (!Array.isArray(project?.scenes) || !project.scenes.length) { r.errors.push('Project needs a non-empty "scenes" array.'); return r; }
  if (project.character !== undefined) { const v = resolve(project.character, 'character', 'project', r, autofix); if (v) project.character = v; }
  project.scenes.forEach((s: any, i: number) => {
    const w = `scene ${i + 1}${s?.id ? ` (${s.id})` : ''}`;
    normalizeKit(s?.kit, w, r, autofix);
    (Array.isArray(s?.clips) ? s.clips : []).forEach((c: any, ci: number) => { if (c?.kit) normalizeKit(c.kit, `${w} clip ${ci + 1}`, r, autofix); });
  });
  if (!r.errors.length) fitClipDurations(project, r);
  if (!r.errors.length) smoothClipTransitions(project, r);
  if (!r.errors.length && project.style === 'short_film') applyCinematicDirection(project as FilmProject);
  return r;
}

export function printNormalize(r: NormalizeResult, label: string) {
  for (const f of r.fixes) console.log(`[kit] fixed   ${f}`);
  for (const w of r.warnings) console.warn(`[kit] adjusted ${w}`);
  for (const e of r.errors) console.error(`[kit] ERROR  ${e}`);
  if (r.errors.length) console.error(`${label}: ${r.errors.length} kit error(s) - stopping before the picture/sound is built from wrong names.`);
}
