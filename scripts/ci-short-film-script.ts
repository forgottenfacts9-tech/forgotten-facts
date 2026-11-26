/**
 * Backward-compatible entry point.
 * The old short-film generator archived every Gemini draft and did not share the full
 * detailed JSON contract. All callers now use the canonical silent StoryKit generator.
 */
process.env.OUT_JSON ||= 'films/ai-short-film.json';
process.env.SCENE_COUNT ||= '10';
process.env.MAX_DURATION_SEC ||= '60';
process.env.ASPECT_RATIO ||= '16:9';
process.env.STORY_FORMAT ||= 'story_parable';
process.env.CHARACTER = 'hero';
process.env.VISUAL_THEME = 'cinema_noir';
await import('./ci-ai-script.ts');
