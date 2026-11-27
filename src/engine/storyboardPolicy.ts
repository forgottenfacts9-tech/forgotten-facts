/**
 * Storyboard quality gate for AI-written short films.
 * Goal: every shot looks different (place, pose, mood) and the story is readable from the picture alone,
 * like films/short-film-sample.json. Used by scripts/ci-ai-script.ts (validate -> repair).
 */

export const STORYBOARD_PROMPT_BLOCK = `
VISUAL STORYBOARD RULES (MANDATORY — a viewer must understand the story from the pictures, with the sound off):
A. TIME PROGRESSION: use kitDay on every scene as a rising timeline (e.g. "DAY 1", "DAY 18", "DAY 40", "DAY 365"). Jumps in time are what make the change visible.
B. NEW PLACE FOR NEW BEAT: each scene must use a DIFFERENT kitSet from the previous scene. Use at least 6 different kitSet values across the film. No single kitSet may fill more than a quarter of the film. A desk is allowed at most twice.
C. NEW BODY LANGUAGE: kitPose must change every scene and the film must use at least 6 different kitPose values. kitFace must follow the emotion of the beat (tired, sad, determined, focused, calm, smile...), never the same face three scenes in a row.
D. SHOW THE CHANGE: before the turning point the character is without the headband (kitBand false); from the turning point on, kitBand is true. Props, kitFx and light must change with mood: cold/rain/night/red_tint for struggle, warm_tint/spotlight/golden_hour/godrays for progress.
E. ON-SCREEN TEXT IS SPARSE: at most 3 scenes may have kitCaption, and each must be a short punchy pair "line one.|line two." (max 6 words per line, no long sentences). kitVillain is a 1-5 word inner doubt (lowercase, e.g. "later.", "same as yesterday.") used on 2-3 low-point scenes only; a scene never has both a kitCaption and a kitVillain. Everything else is pure picture. Do not repeat the headline as a caption.
F. STRUCTURE: scene 1 = the ordinary start (the problem, "DAY 1"). Middle = escalation and a low point (villain doubt). Then ONE turning point scene. Then proof of change in new places. Final scene = a quiet earned ending, optionally with the film's one-line lesson as kitCaption.
G. CONTINUITY: same recurring hero in every scene; do not change art style. Variety comes from place, pose, face, light and day — not from new characters.
H. CLIPS: when a scene has several clips, each clip shows a different action or angle of the SAME beat; never repeat the previous clip's kitSet + kitPose pair.
`;

type Rec = Record<string, any>;

const sceneKit = (s: Rec) => ({
  set: String(s.kitSet || ''),
  pose: String(s.kitPose || ''),
  face: String(s.kitFace || ''),
  day: String(s.kitDay || ''),
  caption: String(s.kitCaption || ''),
  villain: String(s.kitVillain || ''),
});

const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

export function validateStoryboard(film: Rec, opts: { sceneCount: number }): string[] {
  const problems: string[] = [];
  const scenes: Rec[] = Array.isArray(film?.scenes) ? film.scenes : [];
  if (scenes.length === 0) return problems; // strict validator already reports this
  const n = scenes.length;
  const kits = scenes.map(sceneKit);

  // B. places
  const sets = kits.map((k) => k.set);
  const distinctSets = new Set(sets.filter(Boolean));
  const minSets = Math.min(6, Math.max(3, Math.ceil(n * 0.6)));
  if (distinctSets.size < minSets) {
    problems.push(`Storyboard: only ${distinctSets.size} different kitSet values; need at least ${minSets}. Move the story through new places.`);
  }
  for (let i = 1; i < n; i++) {
    if (sets[i] && sets[i] === sets[i - 1]) {
      problems.push(`Storyboard: scene ${i + 1} reuses kitSet "${sets[i]}" from scene ${i}; every scene must change place.`);
    }
  }
  const maxPerSet = Math.max(2, Math.ceil(n * 0.25));
  const counts: Record<string, number> = {};
  sets.forEach((s) => { if (s) counts[s] = (counts[s] || 0) + 1; });
  for (const [s, c] of Object.entries(counts)) {
    if (c > maxPerSet) problems.push(`Storyboard: kitSet "${s}" used in ${c} scenes; limit is ${maxPerSet}.`);
  }
  if ((counts['desk'] || 0) > 2) problems.push('Storyboard: "desk" may be used at most twice.');

  // C. poses / faces
  const poses = kits.map((k) => k.pose);
  const distinctPoses = new Set(poses.filter(Boolean));
  const minPoses = Math.min(6, Math.max(3, Math.ceil(n * 0.6)));
  if (distinctPoses.size < minPoses) problems.push(`Storyboard: only ${distinctPoses.size} different kitPose values; need at least ${minPoses}.`);
  for (let i = 1; i < n; i++) {
    if (poses[i] && poses[i] === poses[i - 1]) problems.push(`Storyboard: scene ${i + 1} repeats kitPose "${poses[i]}" from the previous scene.`);
  }
  for (let i = 2; i < n; i++) {
    const f = kits[i].face;
    if (f && f === kits[i - 1].face && f === kits[i - 2].face) problems.push(`Storyboard: kitFace "${f}" repeated in scenes ${i - 1}-${i + 1}.`);
  }

  // A. timeline
  const missingDay = kits.filter((k) => !k.day.trim()).length;
  if (missingDay > 0) problems.push(`Storyboard: ${missingDay} scene(s) have an empty kitDay; give every scene a rising "DAY N" label.`);
  const dayNums = kits.map((k) => Number((k.day.match(/\d+/) || [])[0])).filter((x) => Number.isFinite(x));
  for (let i = 1; i < dayNums.length; i++) {
    if (dayNums[i] < dayNums[i - 1]) { problems.push('Storyboard: kitDay numbers must never go backwards.'); break; }
  }

  // E. text
  const captioned = kits.filter((k) => k.caption.trim());
  if (captioned.length > 3) problems.push(`Storyboard: ${captioned.length} scenes have kitCaption; maximum is 3.`);
  kits.forEach((k, i) => {
    if (k.caption.trim()) {
      for (const part of k.caption.split('|')) {
        if (words(part) > 6) problems.push(`Storyboard: scene ${i + 1} kitCaption line is too long (max 6 words): "${part.trim()}"`);
      }
    }
    if (k.villain.trim() && words(k.villain) > 5) problems.push(`Storyboard: scene ${i + 1} kitVillain is too long (max 5 words).`);
    if (k.villain.trim() && k.caption.trim()) problems.push(`Storyboard: scene ${i + 1} has both kitCaption and kitVillain; use only one.`);
  });
  const villains = kits.filter((k) => k.villain.trim()).length;
  if (villains > 3) problems.push(`Storyboard: ${villains} scenes have kitVillain; maximum is 3.`);

  // D. change must be visible
  const bands = scenes.map((s) => s.kitBand === true);
  if (n >= 4 && !bands.some(Boolean)) problems.push('Storyboard: kitBand is never true; show the turning point with the headband.');
  const firstBand = bands.indexOf(true);
  if (firstBand >= 0 && bands.slice(firstBand).some((b) => !b)) problems.push('Storyboard: once kitBand turns true at the turning point it must stay true until the end.');

  // H. clips
  scenes.forEach((s, i) => {
    const clips: Rec[] = Array.isArray(s.clips) ? s.clips : [];
    for (let c = 1; c < clips.length; c++) {
      if (clips[c].kitSet && clips[c].kitSet === clips[c - 1].kitSet && clips[c].kitPose && clips[c].kitPose === clips[c - 1].kitPose) {
        problems.push(`Storyboard: scene ${i + 1} clip ${c + 1} repeats the same kitSet + kitPose as the clip before it.`);
        break;
      }
    }
  });

  return problems;
}
