import type { FilmProject, FilmScene, MusicMood } from '../types/film';

/**
 * Deterministic, JSON-to-video cinematic direction.
 * Explicit scene direction always wins; missing fields are filled from the scene's
 * set, pose, face, action and story position. This is a renderer directive, not AI imagery.
 */
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function moodFor(scene: FilmScene, index: number, count: number): MusicMood {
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
  const isWide = ['hill', 'mountain', 'rooftop', 'skyline', 'beach', 'field', 'forest', 'canyon', 'savanna', 'rice_terrace', 'harbor', 'pier', 'moon_surface', 'volcano'].includes(set);
  const isClose = ['mirror_room', 'bedroom', 'sofa', 'desk', 'clock_room', 'rainy_window', 'bookshop'].includes(set) && !isWide;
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

export function applyCinematicDirection(project: FilmProject): FilmProject {
  const scenes = project.scenes || [];
  scenes.forEach((scene, index) => {
    const d = directionFor(scene, index, scenes.length);
    // Camera moves give the film its life: a slow push, track, pan or crane, chosen per scene.
    // A move already written in the JSON wins ("locked_off" is still allowed for a static shot).
    scene.cameraMove ||= d.cameraMove;
    scene.cameraAngle ||= d.cameraAngle;
    scene.shotType ||= d.shotType;
    scene.lighting ||= d.lighting;
    scene.composition ||= d.composition;
    scene.focus ||= d.focus;
    scene.layout ||= d.layout as FilmScene['layout'];
    scene.musicMood ||= moodFor(scene, index, scenes.length);
    // Keep the user's existing zoom choice; only provide a gentle default if absent.
    scene.cameraZoom ||= (d.shotType === 'wide_establishing' ? 'out' : d.shotType === 'close_up' || d.shotType === 'medium_close_up' ? 'in' : 'static');
    // Clip-level manual directions are preserved; missing directions inherit the scene.
    for (const clip of scene.clips || []) {
      clip.cameraMove ||= scene.cameraMove;
      clip.cameraAngle ||= scene.cameraAngle;
      clip.cameraZoom ||= scene.cameraZoom;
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
