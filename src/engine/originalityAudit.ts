import type { FilmProject } from '../types/film';
import { SFX_LIBRARY } from './sfxSelector';

export interface OriginalityCheck {
  id: string;
  label: string;
  status: 'pass' | 'warning' | 'info';
  detail: string;
  score: number;
}
export interface OriginalityAudit {
  score: number;
  checks: OriginalityCheck[];
  warnings: string[];
  disclaimer: string;
}
const norm = (value: unknown) => String(value ?? '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const words = (value: string) => new Set(norm(value).split(' ').filter((w) => w.length > 3));
const overlap = (a: string, b: string) => {
  const aa = words(a); const bb = words(b);
  if (!aa.size || !bb.size) return 0;
  let common = 0; for (const word of aa) if (bb.has(word)) common++;
  return common / (aa.size + bb.size - common);
};
function hasVoiceKey(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some(hasVoiceKey);
  return Object.entries(value as Record<string, unknown>).some(([key, child]) =>
    /(voice|narrat|dialog|spoken|tts|speech)/i.test(key) || hasVoiceKey(child));
}

/** Editorial/production self-check only; it cannot predict YouTube's private review decision. */
export function auditProjectOriginality(project: FilmProject): OriginalityAudit {
  const scenes = project.scenes || [];
  const sceneTexts = scenes.map((s) => [s.storyBeat, s.visualDescription, s.locationDetail, s.atmosphere, s.kit?.caption, s.headline, s.subtext].join(' '));
  const meaningful = sceneTexts.filter((text) => norm(text).split(' ').filter(Boolean).length >= 18).length;
  const detailRatio = scenes.length ? meaningful / scenes.length : 0;
  const beatTexts = scenes.map((s) => norm(s.storyBeat || s.visualDescription)).filter(Boolean);
  let repeatedPairs = 0;
  for (let i = 0; i < beatTexts.length; i++) for (let j = i + 1; j < beatTexts.length; j++) if (overlap(beatTexts[i], beatTexts[j]) >= 0.62) repeatedPairs++;
  const uniqueBeats = new Set(beatTexts).size;
  const clipActions = scenes.flatMap((s) => (s.clips || []).map((c) => norm(c.action || c.visualDescription))).filter(Boolean);
  const actionRatio = clipActions.length ? new Set(clipActions).size / clipActions.length : 0;
  const headlines = scenes.map((s) => norm(s.headline)).filter(Boolean);
  const headlineUnique = headlines.length ? new Set(headlines).size / headlines.length : 0;
  const metaphorCount = scenes.filter((s) => /symbol|metaphor|allegory|represents|transforms into|shadow becomes|reflection/i.test(`${s.visualDescription} ${s.storyBeat} ${s.clips?.map((c) => c.visualDescription).join(' ')}`)).length;
  const creatorPerspective = norm(project.creatorPerspective || project.personalAngle);
  const editorialPerspective = norm(project.editorialPerspective);
  const viewerValue = norm(project.viewerValue);
  const arc = project.storyArc || {};
  const arcComplete = [arc.beginning, arc.escalation, arc.turningPoint, arc.consequence, arc.ending].every((part) => norm(part).length >= 12);
  const nearestMatch = project.originalityReport?.nearestPreviousFilms?.[0];
  const archiveChecked = Number(project.originalityReport?.checkedAgainst || 0);
  const factual = project.storyFormat === 'historical_case';
  const sources = project.sourceNotes || [];
  const validSources = sources.filter((s) => /^https:\/\//i.test(String(s?.sourceUrl || '')) && String(s?.sourceTitle || '').trim() && String(s?.claim || '').trim()).length;
  const allEvents = scenes.flatMap((s) => [...(s.audioEvents || []), ...(s.clips || []).flatMap((c) => c.audioEvents || [])]);
  const unknownSounds = [...new Set(allEvents.map((e) => e.soundId).filter((id) => !SFX_LIBRARY.some((item) => item.id === id)))];
  const unlicensedRecorded = [...new Set(allEvents.map((e) => SFX_LIBRARY.find((item) => item.id === e.soundId)).filter((entry) => !!entry?.file && (!entry.license || !entry.licenseUrl || !entry.sourceUrl)).map((entry) => entry!.id))];
  const voiceKeys = hasVoiceKey(project);
  const clipCount = scenes.reduce((n, s) => n + (s.clips?.length || 0), 0);

  const checks: OriginalityCheck[] = [
    { id: 'channel-identity', label: 'Locked character and art identity', score: project.character === 'hero' && project.visualTheme === 'cinema_noir' ? 100 : 40, status: project.character === 'hero' && project.visualTheme === 'cinema_noir' ? 'pass' : 'warning', detail: `Main character: ${project.character || 'unset'}; base visual theme: ${project.visualTheme || 'unset'}. StoryKit's default channel identity is hero + cinema_noir.` },
    { id: 'specificity', label: 'Specific story detail', score: Math.round(detailRatio * 100), status: detailRatio >= .7 ? 'pass' : 'warning', detail: `${meaningful}/${scenes.length} scenes contain substantive scene direction.` },
    { id: 'story-beats', label: 'Distinct story progression', score: Math.max(0, Math.round((1 - repeatedPairs / Math.max(1, scenes.length * (scenes.length - 1) / 2)) * 100)), status: repeatedPairs === 0 && uniqueBeats >= Math.min(4, scenes.length) ? 'pass' : 'warning', detail: `${uniqueBeats} distinct story beats; ${repeatedPairs} highly similar scene pairs detected.` },
    { id: 'clip-actions', label: 'Clip action variety', score: Math.round(actionRatio * 100), status: clipActions.length && actionRatio >= .75 ? 'pass' : 'warning', detail: `${new Set(clipActions).size}/${clipActions.length} clip actions are distinct across ${clipCount} clips.` },
    { id: 'headlines', label: 'On-screen text variety', score: Math.round(headlineUnique * 100), status: headlineUnique >= .8 ? 'pass' : 'warning', detail: `${Math.round(headlineUnique * 100)}% of scene headlines are unique.` },
    { id: 'editorial-perspective', label: 'Distinct editorial interpretation', score: editorialPerspective.length >= 40 ? 100 : editorialPerspective.length ? 50 : 0, status: editorialPerspective.length >= 40 ? 'pass' : 'warning', detail: editorialPerspective.length >= 40 ? 'A topic-specific analytical perspective is recorded; this is not represented as lived creator experience.' : 'A specific analytical interpretation is missing or too short.' },
    { id: 'creator-input', label: 'Creator-supplied perspective', score: creatorPerspective.length >= 20 ? 100 : 0, status: creatorPerspective.length >= 20 ? 'pass' : 'info', detail: creatorPerspective.length >= 20 ? 'Creator-supplied personal angle is included.' : 'No personal angle supplied. Do not fabricate a personal story; an original analysis is acceptable.' },
    { id: 'viewer-value', label: 'Clear viewer value', score: viewerValue.length >= 30 ? 100 : viewerValue.length ? 50 : 0, status: viewerValue.length >= 30 ? 'pass' : 'warning', detail: viewerValue.length >= 30 ? 'A concrete viewer takeaway is recorded.' : 'Explain what viewers can understand, reconsider, or apply.' },
    { id: 'story-arc', label: 'Meaningful story arc', score: arcComplete ? 100 : 35, status: arcComplete ? 'pass' : 'warning', detail: arcComplete ? 'Beginning, escalation, turning point, consequence and ending are present.' : 'One or more story-arc stages are missing or too brief.' },
    { id: 'visual-storytelling', label: 'Visual storytelling / metaphor', score: scenes.length ? Math.round(metaphorCount / scenes.length * 100) : 0, status: metaphorCount >= Math.min(2, scenes.length) ? 'pass' : 'info', detail: `${metaphorCount} scenes explicitly describe a metaphor or symbolic visual action. This is guidance, not a mandatory quota.` },
    { id: 'cross-video', label: 'Previous approved-film comparison', score: nearestMatch ? Math.round((1 - nearestMatch.similarity) * 100) : 100, status: nearestMatch && nearestMatch.similarity >= .32 ? 'warning' : 'info', detail: archiveChecked ? (nearestMatch ? `Compared with ${archiveChecked} approved archive film(s); closest text overlap ${Math.round(nearestMatch.similarity * 100)}%.` : `Compared with ${archiveChecked} approved archive film(s); no notable text overlap.`) : 'No approved-film archive available. Add only creator-approved/published project JSON to films/archive.' },
    { id: 'research-sources', label: 'Research and source notes', score: factual ? Math.round(validSources / Math.max(1, sources.length) * 100) : 100, status: factual && validSources === 0 ? 'warning' : factual && validSources < sources.length ? 'warning' : 'pass', detail: factual ? `${validSources}/${sources.length} source notes contain a claim, title and HTTPS URL. Verify every source manually.` : 'No factual-source requirement triggered by the selected fictional/conceptual format.' },
    { id: 'silent-audio', label: 'Silent audio specification', score: voiceKeys ? 0 : 100, status: voiceKeys ? 'warning' : 'pass', detail: voiceKeys ? 'Voice/dialogue/narration/TTS fields detected in the project JSON.' : 'No voice, dialogue, narration or TTS tracks are present; music, ambience and SFX only.' },
    { id: 'sfx-library', label: 'Sound asset mapping', score: unknownSounds.length ? 40 : 100, status: unknownSounds.length ? 'warning' : 'pass', detail: unknownSounds.length ? `Unknown sound IDs: ${unknownSounds.join(', ')}.` : `${allEvents.length} audio events use known StoryKit sound IDs.` },
    { id: 'sfx-license', label: 'Recorded SFX licence metadata', score: unlicensedRecorded.length ? 35 : 100, status: unlicensedRecorded.length ? 'warning' : 'pass', detail: unlicensedRecorded.length ? `Missing licence/source metadata: ${unlicensedRecorded.join(', ')}.` : 'Recorded SFX entries include provider, licence and source metadata. Check each provider licence before publishing.' },
  ];
  const score = Math.round(checks.reduce((sum, c) => sum + c.score, 0) / checks.length);
  const warnings = checks.filter((c) => c.status === 'warning').map((c) => c.detail);
  checks.push({ id: 'human-policy-review', label: 'Human policy review', score: 100, status: 'info', detail: 'Advertiser suitability, reused-content context, real-world synthetic-media disclosure, factual accuracy and non-SFX asset rights still require creator review.' });
  return { score, checks, warnings, disclaimer: 'This is an editorial and technical self-check, not a YouTube policy detector or monetization guarantee. A consistent recurring character, art style, animation quality and editing identity are acceptable branding choices; the substance, value and originality of each video must still be genuinely distinct. Human review, source verification, asset-rights checks and any required AI disclosure remain necessary.' };
}
