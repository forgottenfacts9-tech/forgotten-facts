#!/usr/bin/env node
/** Pre-render StoryKit technical/publishing audit. It does not emulate YouTube review. */
import fs from 'node:fs';
import path from 'node:path';

const file = process.argv[2] || 'films/ai-generated.json';
const reportPath = process.env.POLICY_AUDIT_OUT || 'out/policy-audit.json';
const strict = process.argv.includes('--strict');
const fail = [];
const warnings = [];
const info = [];
const check = (ok, message, severity = 'fail') => { if (!ok) (severity === 'warning' ? warnings : fail).push(message); };
const isText = (v) => typeof v === 'string' && v.trim().length > 0;

if (!fs.existsSync(file)) throw new Error(`Film JSON not found: ${file}`);
const project = JSON.parse(fs.readFileSync(file, 'utf8'));
check(project && typeof project === 'object', 'Project root must be a JSON object.');
check(Array.isArray(project.scenes) && project.scenes.length > 0, 'Project must contain at least one scene.');
check(isText(project.title), 'Film title is missing.');
check(isText(project.storyPremise), 'Specific storyPremise is missing.', strict ? 'fail' : 'warning');
check(isText(project.centralInsight), 'centralInsight is missing.', strict ? 'fail' : 'warning');
check(isText(project.editorialPerspective), 'editorialPerspective is missing.', strict ? 'fail' : 'warning');
check(isText(project.viewerValue), 'viewerValue is missing.', strict ? 'fail' : 'warning');
const arc = project.storyArc || {};
for (const key of ['beginning', 'escalation', 'turningPoint', 'consequence', 'ending']) check(isText(arc[key]), `storyArc.${key} is missing.`, strict ? 'fail' : 'warning');
check(project.style === 'short_film', 'AI-generated StoryKit projects should use style="short_film".', strict ? 'fail' : 'warning');
check(project.character === 'hero', 'Main character identity must remain the locked hero character.', strict ? 'fail' : 'warning');
check(project.visualTheme === 'cinema_noir', 'Base visual theme must remain the locked cinema_noir identity.', strict ? 'fail' : 'warning');
check(['16:9','9:16'].includes(project.aspectRatio), 'aspectRatio must be 16:9 or 9:16.');
check(project.cinemaBars === false && project.showProgressBar === false, 'Silent short-film output should disable legacy bars/progress overlays.', strict ? 'fail' : 'warning');

const proof = project.uniquenessProof || {};
check(project.uniquenessProof && typeof project.uniquenessProof === 'object', 'uniquenessProof (anti-mass-production self-audit) is missing.', strict ? 'fail' : 'warning');
check(proof.couldBeReusedForAnyTopic === false, 'uniquenessProof.couldBeReusedForAnyTopic must be false (story must be topic-specific, not a swappable template).', strict ? 'fail' : 'warning');
check(Array.isArray(proof.topicSpecificElements) && proof.topicSpecificElements.length >= 3, 'uniquenessProof.topicSpecificElements needs at least 3 entries.', strict ? 'fail' : 'warning');
check(Array.isArray(proof.humanEditorialActionsRequired) && proof.humanEditorialActionsRequired.length >= 2, 'uniquenessProof.humanEditorialActionsRequired needs at least 2 entries (a human must review before publishing).', strict ? 'fail' : 'warning');
check(project.strictValidation && project.strictValidation.passed === true, 'strictValidation.passed is missing: JSON did not go through the strict Gemini gate.', strict ? 'fail' : 'warning');

const forbiddenKeys = /(voice|narrat|dialog|spoken|tts|speech)/i;
function inspectKeys(value, at = '$') {
  if (!value || typeof value !== 'object') return;
  if (Array.isArray(value)) return value.forEach((v, i) => inspectKeys(v, `${at}[${i}]`));
  for (const [key, child] of Object.entries(value)) {
    if (forbiddenKeys.test(key)) fail.push(`Forbidden spoken-audio field ${at}.${key} found; StoryKit is music/ambience/SFX only.`);
    inspectKeys(child, `${at}.${key}`);
  }
}
inspectKeys(project);

let clipCount = 0;
const knownSounds = new Set(['cinematic_impact','explosion','punch','door_slam','whoosh_transition','footsteps','rain','forest_birds','night_crickets','tech_ambience','clock_tick','typing','heartbeat','notification','success','magic','ending','mechanism_tick','paper_reveal','scary_sting','footstep','machine','animal_roar','night_insects','rain_ambience','thunder','water','vehicle_pass','fire','gunshot']);
const soundManifestPath = path.join('public','audio','sfx','library.json');
const soundManifest = fs.existsSync(soundManifestPath) ? JSON.parse(fs.readFileSync(soundManifestPath, 'utf8')) : {};
const licensedRecordedIds = new Set(Object.keys(soundManifest.assetLicenseMap || {}));
for (const [i, scene] of (project.scenes || []).entries()) {
  check(Number(scene.durationSec) > 0, `Scene ${i + 1} has invalid duration.`);
  check(scene.kit && typeof scene.kit === 'object', `Scene ${i + 1} has no StoryKit kit selection.`);
  if (scene.kit?.character) check(scene.kit.character === 'hero', `Scene ${i + 1} changes the locked main character.`, strict ? 'fail' : 'warning');
  check(isText(scene.storyBeat) && isText(scene.visualDescription), `Scene ${i + 1} needs a storyBeat and visualDescription.`, strict ? 'fail' : 'warning');
  check(Array.isArray(scene.clips) && scene.clips.length > 0, `Scene ${i + 1} has no clip timeline.`, strict ? 'fail' : 'warning');
  for (const [j, clip] of (scene.clips || []).entries()) {
    clipCount++;
    check(Number(clip.durationSec) > 0, `Scene ${i + 1}, clip ${j + 1} has invalid duration.`);
    check(clip.kit && typeof clip.kit === 'object', `Scene ${i + 1}, clip ${j + 1} has no StoryKit kit selection.`, strict ? 'fail' : 'warning');
    if (clip.kit?.character) check(clip.kit.character === 'hero', `Scene ${i + 1}, clip ${j + 1} changes the locked main character.`, strict ? 'fail' : 'warning');
    for (const field of ['visualDescription','action','cameraAngle','cameraMove','lighting','composition','focus']) check(isText(clip[field]), `Scene ${i + 1}, clip ${j + 1} is missing ${field}.`, strict ? 'fail' : 'warning');
  }
  const events = [...(scene.audioEvents || []), ...(scene.clips || []).flatMap((c) => c.audioEvents || [])];
  for (const event of events) {
    if (!knownSounds.has(event.soundId)) check(false, `Scene ${i + 1} uses unknown sound ID: ${event.soundId}`, strict ? 'fail' : 'warning');
    if (['footsteps','rain','forest_birds','night_crickets','tech_ambience','footstep','machine','animal_roar','night_insects','rain_ambience'].includes(event.soundId) && !licensedRecordedIds.has(event.soundId)) check(false, `Scene ${i + 1} uses recorded asset ${event.soundId} without a licence record in the sound manifest.`, strict ? 'fail' : 'warning');
    if (event.loop && !(Number(event.durationSec) > 0)) check(false, `Scene ${i + 1} has a looping ambience event without durationSec.`, strict ? 'fail' : 'warning');
  }
}
check(clipCount > 0, 'No visual clips found.', strict ? 'fail' : 'warning');
const totalDuration = (project.scenes || []).reduce((sum, scene) => sum + (Number(scene.durationSec) || 0), 0);
const maxDuration = Number(process.env.MAX_DURATION_SEC || 0);
if (maxDuration > 0) check(totalDuration <= maxDuration + 0.25, `Total film duration ${totalDuration.toFixed(2)}s exceeds configured maximum ${maxDuration}s.`, strict ? 'fail' : 'warning');


// ---- YPP rule checks added from docs/youtube/YOUTUBE-MONETIZATION-FULL-GUIDE-BN.md ----
// 1) Title limit (YouTube allows max 100 characters).
check(!isText(project.title) || project.title.length <= 100, `Title is ${String(project.title).length} characters; YouTube titles must be 100 characters or fewer.`);

// 2) Repetitive / mass-produced content: compare against creator-approved archive.
const normText = (v) => String(v ?? '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const wordSet = (v) => new Set(normText(v).split(' ').filter((w) => w.length > 3));
const jaccard = (a, b) => { const A = wordSet(a), B = wordSet(b); if (!A.size || !B.size) return 0; let c = 0; for (const w of A) if (B.has(w)) c++; return c / (A.size + B.size - c); };
const storyText = (p) => [p.title, p.storyPremise, p.centralInsight, ...(p.scenes || []).flatMap((s) => [s.storyBeat, s.visualDescription, s.headline, s.subtext, s.kit?.caption, s.kit?.villain])].join(' ');
const archiveDir = process.env.ORIGINALITY_ARCHIVE_DIR || 'films/archive';
let archiveChecked = 0; let nearest = { file: '', score: 0 };
if (fs.existsSync(archiveDir)) {
  for (const name of fs.readdirSync(archiveDir).filter((n) => n.endsWith('.json'))) {
    const full = path.join(archiveDir, name);
    if (path.resolve(full) === path.resolve(file)) continue;
    try { const other = JSON.parse(fs.readFileSync(full, 'utf8')); archiveChecked++; const score = jaccard(storyText(project), storyText(other)); if (score > nearest.score) nearest = { file: name, score }; } catch { /* ignore invalid archive file */ }
  }
}
if (nearest.score >= 0.7) check(false, `Story text overlaps ${Math.round(nearest.score * 100)}% with approved film ${nearest.file}. Templated/near-duplicate videos risk YouTube's repetitive/inauthentic-content policy; write a genuinely different story.`, strict ? 'fail' : 'warning');
else if (nearest.score >= 0.45) check(false, `Story text overlaps ${Math.round(nearest.score * 100)}% with approved film ${nearest.file}. Review premise, insight, conflict and ending for real differences.`, 'warning');
info.push(`Archive comparison: ${archiveChecked} approved film(s) checked${archiveChecked ? `; nearest ${nearest.file || 'none'} (${Math.round(nearest.score * 100)}%)` : ' (archive is empty, so no repetition check was possible)'}. This is a private approximate check, not a YouTube-wide scan.`);

// 3) Advertiser-friendly review: title/thumbnail/description/video context needs a human look for these topics.
const sensitiveTerms = /\b(kill(?:ed|ing)?|murder|blood(?:y)?|gore|corpse|suicide|self[- ]harm|rape|sexual|nude|porn|terror(?:ist|ism)?|bomb|massacre|genocide|gun|rifle|weapon|shoot(?:ing)?|cocaine|heroin|meth|overdose|drug(?:s)?|hate|slur|racist)\b/i;
const sensitiveHits = new Set();
const scanText = (label, value) => { if (isText(value)) { const m = value.match(sensitiveTerms); if (m) sensitiveHits.add(`${label}: "${m[0]}"`); } };
scanText('title', project.title);
(project.scenes || []).forEach((scene, i) => {
  for (const key of ['headline', 'subtext', 'storyBeat', 'visualDescription']) scanText(`scene ${i + 1} ${key}`, scene[key]);
  scanText(`scene ${i + 1} kit.caption`, scene.kit?.caption); scanText(`scene ${i + 1} kit.villain`, scene.kit?.villain);
  (scene.clips || []).forEach((clip, j) => { scanText(`scene ${i + 1} clip ${j + 1} action`, clip.action); scanText(`scene ${i + 1} clip ${j + 1} visualDescription`, clip.visualDescription); });
});
if (sensitiveHits.size) check(false, `Possible advertiser-sensitive wording needs human context review (violence/adult/drugs/weapons/hate/sensitive events): ${[...sensitiveHits].slice(0, 8).join('; ')}${sensitiveHits.size > 8 ? ` … +${sensitiveHits.size - 8} more` : ''}. Also review the thumbnail, description and tags for the same topics.`, 'warning');
const violentSfx = new Set(['gunshot', 'explosion', 'punch', 'scary_sting', 'animal_roar']);
const violentUsed = [...new Set((project.scenes || []).flatMap((s) => [...(s.audioEvents || []), ...(s.clips || []).flatMap((c) => c.audioEvents || [])]).map((e) => e.soundId).filter((id) => violentSfx.has(id)))];
if (violentUsed.length) check(false, `Violent/shock-style sound effects used (${violentUsed.join(', ')}); confirm the scene context is advertiser-friendly.`, 'warning');

// 4) Realistic AI / altered-content disclosure (decision stays with the uploader).
info.push('AI-use disclosure checklist (YouTube Studio upload): disclose if the video shows a real person saying/doing something they did not, alters real footage/places/events, or shows realistic scenes that did not happen. StoryKit output is stylized vector animation, which is normally not a realistic depiction, but confirm against these criteria. Repeatedly skipping a required disclosure can lead to labels, removal or YPP suspension.');
if (project.storyFormat === 'historical_case') info.push('historical_case format: real people/events appear. Keep depictions clearly stylized, do not invent quotes or acts for real people, and re-check the disclosure criteria.');

const factual = project.storyFormat === 'historical_case';
const sources = Array.isArray(project.sourceNotes) ? project.sourceNotes : [];
const validSources = sources.filter((s) => s && isText(s.claim) && isText(s.sourceTitle) && /^https:\/\//i.test(s.sourceUrl || '')).length;
if (factual && validSources === 0) check(false, 'Historical/case-study format has no source notes. Add and manually verify reliable sources before publishing.', strict ? 'fail' : 'warning');
if (sources.length && validSources < sources.length) check(false, `${sources.length - validSources} source note(s) are incomplete or do not contain an HTTPS URL.`, strict ? 'fail' : 'warning');
if (!isText(project.creatorPerspective || project.personalAngle)) info.push('No creator-supplied personal angle was provided. Do not invent personal experience; use the editorial perspective as analysis, not as the creator speaking.');
info.push('AI-generated or altered media disclosure must be decided by the uploader based on YouTube’s realistic/synthetic-content criteria. This audit cannot determine it automatically.');
info.push('Advertiser-friendliness and reused-content decisions require human/contextual review; this script is not a YouTube policy detector.');

const report = { file, title: project.title, scenes: project.scenes?.length || 0, clips: clipCount, durationSec: Number(totalDuration.toFixed(2)), voiceFields: fail.filter((x) => x.includes('Forbidden spoken-audio')).length, errors: fail, warnings, info, archiveChecked, nearestPreviousFilm: nearest.file || null, nearestOverlap: Number(nearest.score.toFixed(3)), sensitiveHits: [...sensitiveHits], passed: fail.length === 0, disclaimer: 'Technical and editorial preflight only; not a monetization guarantee or YouTube review result.' };
fs.mkdirSync(path.dirname(reportPath), { recursive: true });
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (fail.length) process.exit(1);
