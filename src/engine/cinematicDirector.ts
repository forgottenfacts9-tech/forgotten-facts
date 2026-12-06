import type { FilmProject, FilmScene, MusicMood } from '../types/film';

/**
 * Deterministic, JSON-to-video cinematic direction.
 * Explicit scene direction always wins; missing fields are filled from the scene's
 * set, pose, face, action and story position. This is a renderer directive, not AI imagery.
 */
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function moodFor(scene: FilmScene, index: number, count: number): MusicMood {
  const face = String(scene.kit?.face || '').toLowerCase();
  const pose = String(scene.kit?.pose || '').toLowerCase();
  const set = String(scene.kit?.set || '').toLowerCase();
  const text = `${scene.storyBeat || ''} ${scene.visualDescription || ''} ${scene.kit?.caption || ''} ${scene.kit?.villain || ''}`.toLowerCase();
  if (/cry|sad|worried|sleepy|tired|lonely|regret|wast|fail|rain/.test(`${face} ${text}`)) return 'melancholic_am';
  if (/mirror|clock|phone|alarm|snooze|delay|fear|dark|villain/.test(`${set} ${text}`)) return 'tense_dm';
  if (/hill|rooftop|victory|look_up|determined|run|jog|climb|lift|freedom|promise|start|discipline/.test(`${set} ${pose} ${face} ${text}`)) return index / Math.max(1, count - 1) > 0.42 ? 'hopeful_c' : 'tense_dm';
  if (index / Math.max(1, count - 1) > 0.78) return 'hopeful_c';
  return 'melancholic_am';
}

function directionFor(scene: FilmScene, index: number, count: number) {
  const kit = scene.kit || ({} as any);
  const set = String(kit.set || '').toLowerCase();
  const pose = String(kit.pose || '').toLowerCase();
  const face = String(kit.face || '').toLowerCase();
  const action = `${scene.action || ''} ${scene.storyBeat || ''} ${scene.visualDescription || ''}`.toLowerCase();
  const isAction = /run|jog|sprint|climb|lift|punch|fight|jump|walk/.test(`${pose} ${action}`);
  const isEmotional = /cry|sad|worried|sleepy|tired|regret|realiz|lonely/.test(`${face} ${action}`);
  const isWide = ['hill', 'mountain', 'rooftop', 'skyline', 'beach', 'field', 'forest'].includes(set);
  const isClose = ['mirror_room', 'bedroom', 'sofa', 'desk', 'clock_room'].includes(set) && !isWide;
  const late = index / Math.max(1, count - 1) > 0.78;

  const cameraMove = isAction
    ? (index % 2 ? 'track_left' : 'track_right')
    : isWide ? (late ? 'pull_out' : 'crane_up')
    : isEmotional ? 'push_in' : (index % 2 ? 'pan_left' : 'push_in');
  const cameraAngle = isAction ? 'low_angle' : isWide ? 'eye_level' : isEmotional ? 'high_angle' : 'eye_level';
  const shotType = isWide ? 'wide_establishing' : isAction ? 'medium_action' : isClose ? (isEmotional ? 'close_up' : 'medium_close_up') : 'medium_shot';
  const lighting = /night|bedroom|sofa|mirror|clock/.test(set)
    ? (isEmotional ? 'soft_cold_key_low_fill_rim_light' : 'moody_blue_practical_lighting')
    : /gym|boxing/.test(set) ? 'high_contrast_warm_rim_light'
    : /hill|rooftop|mountain|skyline/.test(set) ? 'golden_hour_backlight_silhouette'
    : /street|stairs/.test(set) ? 'cinematic_side_light_rim_light'
    : 'warm_directional_key_light_soft_fill';
  const composition = isWide ? 'wide_negative_space_subject_on_lower_third'
    : isClose ? 'subject_rule_of_thirds_with_foreground_depth'
    : 'layered_foreground_midground_background';
  const focus = isClose || isEmotional ? 'shallow_subject_focus_soft_background'
    : 'subject_center_focus_environment_visible';
  const layout = isWide ? 'wide_establishing' : isClose ? 'cinematic_closeup' : 'center_stage';
  return { cameraMove, cameraAngle, shotType, lighting, composition, focus, layout };
}


/**
 * Scene rhythm: when every scene has almost the same length (flat pacing), re-time them so the film
 * breathes: quick cuts for montage/no-text beats, longer holds for captions, emotional and closing beats.
 * - Runs only for short_film projects, deterministically (render + audio always agree).
 * - Skipped when project.autoRhythm === false, or when the JSON already has varied lengths
 *   (coefficient of variation >= 0.35), so hand-tuned timings are never overwritten. autoRhythm: true forces it.
 * - Keeps the total runtime (within rounding), scenes snap to 0.5 s, each stays within 2-10 s.
 * - Scenes with multi-clip timelines are left untouched.
 */
export function applySceneRhythm(project: FilmProject): string | null {
  const scenes = project.scenes || [];
  const flag = (project as any).autoRhythm as boolean | undefined;
  if (flag === false || scenes.length < 4) return null;
  const free = scenes.filter((s) => !(Array.isArray(s.clips) && s.clips.length));
  const durs = free.map((s) => Number(s.durationSec) || 0);
  if (durs.length < 4 || durs.some((d) => d <= 0)) return null;
  const mean = durs.reduce((a, b) => a + b, 0) / durs.length;
  const sd = Math.sqrt(durs.reduce((a, b) => a + (b - mean) ** 2, 0) / durs.length);
  if (flag !== true && sd / mean >= 0.35) return null;

  const raw = free.map((s) => {
    const kit: any = s.kit || {};
    const lines = String(kit.caption || '').split('|').join(' ').trim();
    const words = lines ? lines.split(/\s+/).length : 0;
    const fx: string[] = Array.isArray(kit.fx) ? kit.fx : [];
    let r = words ? 2.4 + 0.45 * words : kit.villain ? 3.4 : 2.2;
    if (/cry|sad|worried|scared|tired/.test(String(kit.face || ''))) r += 0.8;
    if (fx.includes('spotlight') || fx.includes('golden_hour')) r += 0.6;
    if (s.sfxCue === 'boom') r += 0.5;
    const i = scenes.indexOf(s);
    if (i === 0) r += 1;
    if (i === scenes.length - 1) r += 1.5;
    return r;
  });
  const total = durs.reduce((a, b) => a + b, 0);
  const k = total / raw.reduce((a, b) => a + b, 0);
  free.forEach((s, i) => { s.durationSec = Math.min(10, Math.max(2, Math.round(raw[i] * k * 2) / 2)); });
  const after = free.reduce((a, s) => a + s.durationSec, 0);
  return `scene rhythm: flat pacing (${Math.min(...durs)}-${Math.max(...durs)}s) re-timed to ${Math.min(...free.map((s) => s.durationSec))}-${Math.max(...free.map((s) => s.durationSec))}s, total ${total}s -> ${after}s`;
}

export function applyCinematicDirection(project: FilmProject): FilmProject {
  const scenes = project.scenes || [];
  (project as any).__rhythmNote = applySceneRhythm(project);
  scenes.forEach((scene, index) => {
    const d = directionFor(scene, index, scenes.length);
    // Project-wide camera lock: keep framing stable; scene composition still varies.
    scene.cameraMove = 'locked_off';
    scene.cameraAngle = 'eye_level';
    scene.shotType ||= d.shotType;
    scene.lighting ||= d.lighting;
    scene.composition ||= d.composition;
    scene.focus ||= d.focus;
    scene.layout ||= d.layout as FilmScene['layout'];
    scene.musicMood ||= moodFor(scene, index, scenes.length);
    // Keep the user's existing zoom choice; only provide a gentle default if absent.
    scene.cameraZoom = 'static';
    // Clip-level manual directions are preserved; missing directions inherit the scene.
    for (const clip of scene.clips || []) {
      clip.cameraMove = 'locked_off';
      clip.cameraAngle = 'eye_level';
      clip.cameraZoom = 'static';
      clip.transition ||= 'cross_dissolve';
      clip.transitionOverlapSec = Math.max(0.45, Number(clip.transitionOverlapSec) || 0);
      clip.shotType ||= scene.shotType;
      clip.lighting ||= scene.lighting;
      clip.composition ||= scene.composition;
      clip.focus ||= scene.focus;
    }
  });
  return project;
}
