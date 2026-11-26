# StoryKit Scene Templates

StoryKit now includes 32 reusable scene-composition templates. In the Scene Inspector, open **Story Kit → Scene Template** and choose a preset. It fills the scene's set, pose, face, effects, and optional prop/position. You can then edit any field manually.

The AI script prompt also receives the template IDs through `kitPrompt.ts`. It may choose a matching template for a scene; explicit `kitSet`, `kitPose`, `kitFace`, `kitFx`, `kitProp`, and `kitPos` values take priority over template defaults.

Available templates:

- Cinematic Opening, Wide Establishing Shot, Dramatic Close-up
- Documentary Interview, Historical Reenactment, Mystery Reveal, Investigation
- Success Moment, Failure / Low Point, Training Montage, Running Action, Fight Scene
- Suspense at Night, Storm Scene, Nature Exploration, Animal Encounter, Ocean Discovery
- Space / Science, Technology Lab, City Life, Travel Journey
- Conversation, Argument, Quiet Reflection, Emotional Moment, Celebration
- Flashback, Dream Sequence, Danger / Escape, Heroic Reveal, Final Lesson, Ending Silhouette

Templates are composition presets, not new character artwork or new animation rigs. They use the existing StoryKit sets, poses, faces, props, and FX.
