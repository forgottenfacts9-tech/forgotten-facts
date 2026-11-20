import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExportModal, ImportedRigPayload } from './components/ExportModal';
import { HierarchyPanel } from './components/HierarchyPanel';
import { InspectorPanel } from './components/InspectorPanel';
import { RigViewport } from './components/RigViewport';
import { TimelineBar } from './components/TimelineBar';
import { TopBar } from './components/TopBar';
import {
  clonePose,
  createDefaultBones,
  createRestPose,
} from './rig/defaultRig';
import { syncIKTargetsFromPose } from './rig/kinematics';
import { buildLayerMeshes, segmentCharacterImage } from './rig/meshBuilder';
import { createPresetClips, evaluateAnimationClip } from './rig/presets';
import { loadVariantSpriteCanvas } from './rig/spriteLoader';
import {
  AnimationClip,
  BackdropMode,
  BoneDef,
  BoneId,
  CharacterAssets,
  CharacterVariant,
  LayerId,
  LayerMesh,
  PoseState,
  StudioMode,
  Vec2,
} from './rig/types';

export default function App() {
  const [variant, setVariant] = useState<CharacterVariant>('tpose');
  const [bones, setBones] = useState<BoneDef[]>(() =>
    createDefaultBones(1024, 1536, 'tpose')
  );
  const [assets, setAssets] = useState<CharacterAssets | null>(null);
  const [blendRadius, setBlendRadius] = useState<number>(46);
  const [meshes, setMeshes] = useState<Record<LayerId, LayerMesh> | null>(null);

  const [mode, setMode] = useState<StudioMode>('pose');
  const [selectedBone, setSelectedBone] = useState<BoneId>('head');
  const [pose, setPose] = useState<PoseState>(() =>
    createRestPose(createDefaultBones(1024, 1536, 'tpose'))
  );

  const [presets, setPresets] = useState<AnimationClip[]>(() =>
    createPresetClips(createDefaultBones(1024, 1536, 'tpose'), 'tpose')
  );
  const [activeClip, setActiveClip] = useState<AnimationClip>(
    () => createPresetClips(createDefaultBones(1024, 1536, 'tpose'), 'tpose')[0]
  );
  const [currentFrame, setCurrentFrame] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);

  const [pinFeet, setPinFeet] = useState<boolean>(true);
  const [showBones, setShowBones] = useState<boolean>(true);
  const [showIK, setShowIK] = useState<boolean>(true);
  const [showMesh, setShowMesh] = useState<boolean>(false);
  const [showOnionSkin, setShowOnionSkin] = useState<boolean>(false);
  const [secondaryBounce, setSecondaryBounce] = useState<boolean>(true);
  const [backdrop, setBackdrop] = useState<BackdropMode>('slate');
  const [clipboardPose, setClipboardPose] = useState<PoseState | null>(null);
  const [exportOpen, setExportOpen] = useState<boolean>(false);

  const bounceRef = useRef({ prevRootY: 0, velY: 0, headSpring: 0 });
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const pendingImportRef = useRef<ImportedRigPayload | null>(null);

  // Load normalized character sprite for the selected built-in view ('tpose' | 'apose' | 'side' | 'back')
  useEffect(() => {
    if (variant === 'custom') return;
    let cancelled = false;
    setAssets(null);
    setMeshes(null);

    loadVariantSpriteCanvas(variant)
      .then((spriteCanvas) => {
        if (cancelled) return;
        const imported = pendingImportRef.current;
        pendingImportRef.current = null;

        const initialBones =
          imported?.bones ??
          createDefaultBones(spriteCanvas.width, spriteCanvas.height, variant);
        const charAssets = segmentCharacterImage(
          spriteCanvas,
          initialBones,
          variant
        );
        const builtMeshes = buildLayerMeshes(
          charAssets,
          initialBones,
          46,
          variant === 'tpose'
        );
        const clips = imported?.presets?.length
          ? imported.presets
          : createPresetClips(initialBones, variant);
        setIsPlaying(false);
        setCurrentFrame(0);
        setBones(initialBones);
        setAssets(charAssets);
        setMeshes(builtMeshes);
        setPose(imported?.pose ?? createRestPose(initialBones, variant));
        setPresets(clips);
        setActiveClip(imported?.clip ?? clips[0]);
      })
      .catch((err) => {
        console.error('Failed to load character view:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [variant]);

  // Rebuild meshes when blendRadius changes
  const handleChangeBlendRadius = useCallback(
    (nextRadius: number) => {
      setBlendRadius(nextRadius);
      if (assets) {
        setMeshes(
          buildLayerMeshes(assets, bones, nextRadius, variant === 'tpose')
        );
      }
    },
    [assets, bones, variant]
  );

  // Upload custom sprite PNG
  const handleUploadImage = useCallback(
    (file: File) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || 1024;
        const h = img.naturalHeight || 1536;
        const nextBones = createDefaultBones(w, h, 'tpose');
        const charAssets = segmentCharacterImage(img, nextBones, 'custom');
        const builtMeshes = buildLayerMeshes(
          charAssets,
          nextBones,
          blendRadius,
          false
        );
        const clips = createPresetClips(nextBones, 'tpose');
        setIsPlaying(false);
        setVariant('custom');
        setBones(nextBones);
        setAssets(charAssets);
        setMeshes(builtMeshes);
        setPose(createRestPose(nextBones));
        setPresets(clips);
        setActiveClip(clips[0]);
        setMode('edit_rig');
        URL.revokeObjectURL(url);
      };
      img.src = url;
    },
    [blendRadius]
  );

  // Playback RAF loop
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      setCurrentFrame((prev) => {
        const advance = dt * activeClip.fps * playbackSpeed;
        let nextFrame = prev + advance;
        if (nextFrame >= activeClip.totalFrames) {
          if (activeClip.loop) {
            nextFrame = nextFrame % activeClip.totalFrames;
          } else {
            nextFrame = activeClip.totalFrames;
            setIsPlaying(false);
          }
        }

        const evalPose = evaluateAnimationClip(activeClip, nextFrame, bones);

        if (secondaryBounce) {
          const b = bounceRef.current;
          const dy = evalPose.rootOffset.y - b.prevRootY;
          b.prevRootY = evalPose.rootOffset.y;
          const targetSpring = Math.max(-0.12, Math.min(0.12, dy * 0.007));
          b.headSpring += (targetSpring - b.headSpring) * 0.25;
          evalPose.angles.head = (evalPose.angles.head ?? 0) + b.headSpring;
          evalPose.angles.hand_l = (evalPose.angles.hand_l ?? 0) - b.headSpring * 0.7;
          evalPose.angles.hand_r = (evalPose.angles.hand_r ?? 0) + b.headSpring * 0.7;
        }

        setPose(evalPose);
        return nextFrame;
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeClip, bones, isPlaying, playbackSpeed, secondaryBounce]);

  const handleUpdatePose = useCallback(
    (next: PoseState, commit = false) => {
      if (isPlayingRef.current) setIsPlaying(false);
      setPose(next);

      if (commit && mode === 'animate') {
        const rf = Math.round(currentFrame);
        setActiveClip((prev) => {
          const idx = prev.keyframes.findIndex((k) => k.frame === rf);
          if (idx === -1) return prev;
          const nextKfs = [...prev.keyframes];
          nextKfs[idx] = { frame: rf, pose: clonePose(next) };
          return { ...prev, keyframes: nextKfs };
        });
      }
    },
    [currentFrame, mode]
  );

  const handleUpdateBoneJoint = useCallback(
    (boneId: BoneId, endpoint: 'head' | 'tail', pos: Vec2, commit = false) => {
      setBones((prevBones) => {
        const target = prevBones.find((b) => b.id === boneId);
        if (!target) return prevBones;
        const oldPt = endpoint === 'head' ? target.restHead : target.restTail;

        const updated = prevBones.map((b) => {
          let nextHead = b.restHead;
          let nextTail = b.restTail;
          if (Math.hypot(b.restHead.x - oldPt.x, b.restHead.y - oldPt.y) < 3) {
            nextHead = { ...pos };
          }
          if (Math.hypot(b.restTail.x - oldPt.x, b.restTail.y - oldPt.y) < 3) {
            nextTail = { ...pos };
          }
          if (b.id === boneId) {
            if (endpoint === 'head') nextHead = { ...pos };
            else nextTail = { ...pos };
          }
          return { ...b, restHead: nextHead, restTail: nextTail };
        });

        if (commit && assets) {
          setMeshes(
            buildLayerMeshes(assets, updated, blendRadius, variant === 'tpose')
          );
        }
        return updated;
      });
    },
    [assets, blendRadius, variant]
  );

  const handleResetPose = useCallback(() => {
    setIsPlaying(false);
    setPose(createRestPose(bones, variant));
  }, [bones, variant]);

  const handleResetDefaultRig = useCallback(() => {
    if (!assets) return;
    const defVariant = variant === 'custom' ? 'tpose' : variant;
    const defBones = createDefaultBones(assets.width, assets.height, defVariant);
    setBones(defBones);
    setMeshes(
      buildLayerMeshes(assets, defBones, blendRadius, defVariant === 'tpose')
    );
    setPose(createRestPose(defBones, defVariant));
  }, [assets, blendRadius, variant]);

  const handleSelectPreset = useCallback(
    (preset: AnimationClip) => {
      setActiveClip({
        ...preset,
        keyframes: preset.keyframes.map((k) => ({
          frame: k.frame,
          pose: clonePose(k.pose),
        })),
      });
      setMode('animate');
      setCurrentFrame(0);
      setPose(evaluateAnimationClip(preset, 0, bones));
      setIsPlaying(true);
    },
    [bones]
  );

  const handleSeekFrame = useCallback(
    (frame: number) => {
      setIsPlaying(false);
      setCurrentFrame(frame);
      setPose(evaluateAnimationClip(activeClip, frame, bones));
    },
    [activeClip, bones]
  );

  const handleAddKeyframe = useCallback(() => {
    const rf = Math.round(currentFrame);
    setActiveClip((prev) => {
      const existingIdx = prev.keyframes.findIndex((k) => k.frame === rf);
      const nextKfs = [...prev.keyframes];
      if (existingIdx >= 0) {
        nextKfs[existingIdx] = { frame: rf, pose: clonePose(pose) };
      } else {
        nextKfs.push({ frame: rf, pose: clonePose(pose) });
        nextKfs.sort((a, b) => a.frame - b.frame);
      }
      return { ...prev, keyframes: nextKfs };
    });
  }, [currentFrame, pose]);

  const handleDeleteKeyframe = useCallback(() => {
    const rf = Math.round(currentFrame);
    setActiveClip((prev) => {
      if (prev.keyframes.length <= 1) return prev;
      return {
        ...prev,
        keyframes: prev.keyframes.filter((k) => k.frame !== rf),
      };
    });
  }, [currentFrame]);

  const handleStepKeyframe = useCallback(
    (dir: -1 | 1) => {
      const sorted = [...activeClip.keyframes].sort((a, b) => a.frame - b.frame);
      const rf = Math.round(currentFrame);
      let target: number | undefined;
      if (dir === 1) {
        target = sorted.find((k) => k.frame > rf)?.frame ?? sorted[0]?.frame;
      } else {
        const prevs = sorted.filter((k) => k.frame < rf);
        target = prevs.length
          ? prevs[prevs.length - 1].frame
          : sorted[sorted.length - 1]?.frame;
      }
      if (typeof target === 'number') {
        handleSeekFrame(target);
      }
    },
    [activeClip.keyframes, currentFrame, handleSeekFrame]
  );

  const handleMirrorPose = useCallback(() => {
    const next = clonePose(pose);
    next.rootOffset.x = -next.rootOffset.x;

    const pairs: Array<[BoneId, BoneId]> = [
      ['upper_arm_l', 'upper_arm_r'],
      ['forearm_l', 'forearm_r'],
      ['hand_l', 'hand_r'],
      ['thigh_l', 'thigh_r'],
      ['shin_l', 'shin_r'],
      ['foot_l', 'foot_r'],
    ];
    const centerBones: BoneId[] = ['root', 'spine', 'chest', 'neck', 'head'];

    for (const id of centerBones) {
      next.angles[id] = -(next.angles[id] ?? 0);
    }

    for (const [lId, rId] of pairs) {
      const aL = pose.angles[lId] ?? 0;
      const aR = pose.angles[rId] ?? 0;
      next.angles[lId] = -aR;
      next.angles[rId] = -aL;

      const sxL = pose.scaleX[lId] ?? 1;
      const sxR = pose.scaleX[rId] ?? 1;
      next.scaleX[lId] = sxR;
      next.scaleX[rId] = sxL;
    }

    next.layerZ = {
      armLInFront: pose.layerZ.armRInFront,
      armRInFront: pose.layerZ.armLInFront,
    };

    handleUpdatePose(syncIKTargetsFromPose(bones, next), true);
  }, [bones, handleUpdatePose, pose]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.code === 'Space' && !e.shiftKey) {
        e.preventDefault();
        if (mode !== 'animate') setMode('animate');
        setIsPlaying((p) => !p);
      } else if (e.key === 'k' || e.key === 'K') {
        handleAddKeyframe();
      } else if (e.key === 'r' || e.key === 'R') {
        handleResetPose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleAddKeyframe, handleResetPose, mode]);

  // Onion skinning neighbor poses
  const { prevOnionPose, nextOnionPose } = useMemo(() => {
    if (!showOnionSkin || mode !== 'animate') {
      return { prevOnionPose: null, nextOnionPose: null };
    }
    const sorted = [...activeClip.keyframes].sort((a, b) => a.frame - b.frame);
    const rf = Math.round(currentFrame);
    const prevKfs = sorted.filter((k) => k.frame < rf);
    const nextKfs = sorted.filter((k) => k.frame > rf);
    return {
      prevOnionPose: prevKfs.length ? prevKfs[prevKfs.length - 1].pose : null,
      nextOnionPose: nextKfs.length ? nextKfs[0].pose : null,
    };
  }, [activeClip.keyframes, currentFrame, mode, showOnionSkin]);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0F1116] text-slate-100 overflow-hidden">
      <TopBar
        mode={mode}
        onModeChange={(nextMode) => {
          setMode(nextMode);
          if (nextMode !== 'animate') setIsPlaying(false);
        }}
        onResetPose={handleResetPose}
        onUploadImage={handleUploadImage}
        onOpenExport={() => setExportOpen(true)}
      />

      <div className="flex-1 flex min-h-0">
        <HierarchyPanel
          bones={bones}
          selectedBone={selectedBone}
          onSelectBone={setSelectedBone}
          layerZ={pose.layerZ}
          onChangeLayerZ={(layerZ) =>
            handleUpdatePose({ ...pose, layerZ }, true)
          }
          variant={variant}
          onSelectVariant={(nextVar) => setVariant(nextVar)}
        />

        <RigViewport
          assets={assets}
          meshes={meshes}
          bones={bones}
          pose={pose}
          prevOnionPose={prevOnionPose}
          nextOnionPose={nextOnionPose}
          mode={mode}
          selectedBone={selectedBone}
          pinFeet={pinFeet}
          showBones={showBones}
          showIK={showIK}
          showMesh={showMesh}
          showOnionSkin={showOnionSkin}
          backdrop={backdrop}
          onToggleBones={() => setShowBones((v) => !v)}
          onToggleIK={() => setShowIK((v) => !v)}
          onToggleMesh={() => setShowMesh((v) => !v)}
          onToggleOnionSkin={() => setShowOnionSkin((v) => !v)}
          onChangeBackdrop={setBackdrop}
          onSelectBone={setSelectedBone}
          onUpdatePose={handleUpdatePose}
          onUpdateBoneJoint={handleUpdateBoneJoint}
        />

        <InspectorPanel
          mode={mode}
          bones={bones}
          selectedBone={selectedBone}
          pose={pose}
          pinFeet={pinFeet}
          blendRadius={blendRadius}
          secondaryBounce={secondaryBounce}
          presets={presets}
          activeClipId={activeClip.id}
          onUpdatePose={handleUpdatePose}
          onTogglePinFeet={() => setPinFeet((v) => !v)}
          onChangeBlendRadius={handleChangeBlendRadius}
          onToggleSecondaryBounce={() => setSecondaryBounce((v) => !v)}
          onSelectPreset={handleSelectPreset}
          onResetDefaultRig={handleResetDefaultRig}
        />
      </div>

      <TimelineBar
        clip={activeClip}
        currentFrame={currentFrame}
        isPlaying={isPlaying}
        playbackSpeed={playbackSpeed}
        hasClipboardPose={clipboardPose !== null}
        onTogglePlay={() => {
          if (mode !== 'animate') setMode('animate');
          setIsPlaying((p) => !p);
        }}
        onSeekFrame={handleSeekFrame}
        onAddKeyframe={handleAddKeyframe}
        onDeleteKeyframe={handleDeleteKeyframe}
        onToggleLoop={() =>
          setActiveClip((prev) => ({ ...prev, loop: !prev.loop }))
        }
        onChangeSpeed={setPlaybackSpeed}
        onCopyPose={() => setClipboardPose(clonePose(pose))}
        onPastePose={() => {
          if (clipboardPose) handleUpdatePose(clonePose(clipboardPose), true);
        }}
        onMirrorPose={handleMirrorPose}
        onStepKeyframe={handleStepKeyframe}
      />

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        variant={variant}
        assets={assets}
        meshes={meshes}
        bones={bones}
        blendRadius={blendRadius}
        pose={pose}
        clip={activeClip}
        presets={presets}
        onImportJson={(data) => {
          if (
            data.variant &&
            data.variant !== 'custom' &&
            data.variant !== variant
          ) {
            pendingImportRef.current = data;
            setVariant(data.variant);
            return;
          }

          if (data.bones && assets) {
            setBones(data.bones);
            setMeshes(
              buildLayerMeshes(
                assets,
                data.bones,
                blendRadius,
                variant === 'tpose'
              )
            );
          }
          if (data.presets?.length) setPresets(data.presets);
          if (data.clip) {
            setActiveClip(data.clip);
            setCurrentFrame(0);
          }
          if (data.pose) setPose(data.pose);
        }}
      />
    </div>
  );
}
