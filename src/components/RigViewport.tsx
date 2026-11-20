import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bone,
  Crosshair,
  Eye,
  Grid,
  Loader2,
  Maximize2,
  Move,
} from 'lucide-react';
import { BONE_ORDER, IK_CHAINS } from '../rig/defaultRig';
import {
  applyTwoBoneIK,
  clamp,
  normalizeAngle,
  solveFK,
  solvePinnedChains,
  syncIKTargetsFromPose,
} from '../rig/kinematics';
import {
  BackdropMode,
  BoneDef,
  BoneId,
  CharacterAssets,
  IKChainId,
  LayerId,
  LayerMesh,
  PoseState,
  StudioMode,
  Vec2,
  WorldBoneTransform,
} from '../rig/types';
import { getOrderedLayerIds, RigWebGLRenderer } from '../rig/webglRenderer';

interface RigViewportProps {
  assets: CharacterAssets | null;
  meshes: Record<LayerId, LayerMesh> | null;
  bones: BoneDef[];
  pose: PoseState;
  prevOnionPose?: PoseState | null;
  nextOnionPose?: PoseState | null;
  mode: StudioMode;
  selectedBone: BoneId;
  pinFeet: boolean;
  showBones: boolean;
  showIK: boolean;
  showMesh: boolean;
  showOnionSkin: boolean;
  backdrop: BackdropMode;
  onToggleBones: () => void;
  onToggleIK: () => void;
  onToggleMesh: () => void;
  onToggleOnionSkin: () => void;
  onChangeBackdrop: (b: BackdropMode) => void;
  onSelectBone: (id: BoneId) => void;
  onUpdatePose: (next: PoseState, commit?: boolean) => void;
  onUpdateBoneJoint: (
    boneId: BoneId,
    endpoint: 'head' | 'tail',
    pos: Vec2,
    commit?: boolean
  ) => void;
  webglCanvasRef?: React.RefObject<HTMLCanvasElement | null>;
}

type DragState =
  | null
  | {
      kind: 'pan';
      startScreen: Vec2;
      startPan: Vec2;
    }
  | {
      kind: 'root';
      startWorld: Vec2;
      startRootOffset: Vec2;
      startPose: PoseState;
    }
  | {
      kind: 'ik';
      chainId: IKChainId;
      startPose: PoseState;
    }
  | {
      kind: 'fk';
      boneId: BoneId;
      pivotWorld: Vec2;
      startPointerAngle: number;
      startBoneAngle: number;
    }
  | {
      kind: 'edit_joint';
      boneId: BoneId;
      endpoint: 'head' | 'tail';
    };

function distPointToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq, 0, 1);
  return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t));
}

export const RigViewport: React.FC<RigViewportProps> = ({
  assets,
  meshes,
  bones,
  pose,
  prevOnionPose,
  nextOnionPose,
  mode,
  selectedBone,
  pinFeet,
  showBones,
  showIK,
  showMesh,
  showOnionSkin,
  backdrop,
  onToggleBones,
  onToggleIK,
  onToggleMesh,
  onToggleOnionSkin,
  onChangeBackdrop,
  onSelectBone,
  onUpdatePose,
  onUpdateBoneJoint,
  webglCanvasRef: externalGlRef,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const internalGlRef = useRef<HTMLCanvasElement>(null);
  const glCanvasRef = externalGlRef ?? internalGlRef;
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<RigWebGLRenderer | null>(null);
  const skinnedVertsRef = useRef<Partial<Record<LayerId, Float32Array>>>({});

  const [viewSize, setViewSize] = useState({ width: 800, height: 600 });
  const [zoom, setZoom] = useState(0.42);
  const [pan, setPan] = useState<Vec2>({ x: 180, y: 20 });
  const [hoveredBone, setHoveredBone] = useState<BoneId | null>(null);
  const [hoveredIK, setHoveredIK] = useState<IKChainId | null>(null);
  const [spacePressed, setSpacePressed] = useState(false);

  const dragRef = useRef<DragState>(null);
  const latestPoseRef = useRef(pose);
  latestPoseRef.current = pose;

  const fitView = useCallback(() => {
    const el = containerRef.current;
    if (!el || !assets) return;
    const cw = el.clientWidth;
    const ch = el.clientHeight;
    if (cw < 10 || ch < 10) return;

    const paddingY = 64;
    const paddingX = 80;
    const fitZoom = Math.min(
      (cw - paddingX) / assets.width,
      (ch - paddingY) / assets.height
    );
    const z = clamp(fitZoom, 0.15, 2.0);
    setZoom(z);
    setPan({
      x: (cw - assets.width * z) * 0.5,
      y: (ch - assets.height * z) * 0.5,
    });
  }, [assets]);

  // Fit on initial asset load and first real viewport measurement
  const didInitialFitRef = useRef(false);
  useEffect(() => {
    if (assets && viewSize.width > 0 && viewSize.height > 0 && !didInitialFitRef.current) {
      const el = containerRef.current;
      if (el && el.clientWidth > 0 && el.clientHeight > 0) {
        didInitialFitRef.current = true;
        fitView();
      }
    }
  }, [assets, fitView, viewSize.height, viewSize.width]);

  // Track container resize
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.floor(entry.contentRect.width);
        const h = Math.floor(entry.contentRect.height);
        if (w > 0 && h > 0) {
          setViewSize({ width: w, height: h });
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keyboard spacebar pan & F to fit
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.code === 'Space' && e.shiftKey) {
        setSpacePressed(true);
      }
      if (e.key === 'f' || e.key === 'F') {
        fitView();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [fitView]);

  // Init WebGL2 renderer
  useEffect(() => {
    const canvas = glCanvasRef.current;
    if (!canvas) return;
    const renderer = new RigWebGLRenderer(canvas);
    rendererRef.current = renderer;
    return () => {
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [glCanvasRef]);

  // Upload textures when assets change
  useEffect(() => {
    if (assets && rendererRef.current) {
      rendererRef.current.uploadAssets(assets);
    }
  }, [assets]);

  // Upload meshes when meshes rebuild
  useEffect(() => {
    if (meshes && rendererRef.current) {
      rendererRef.current.uploadMeshes(meshes);
    }
  }, [meshes]);

  const toScreen = useCallback(
    (p: Vec2): Vec2 => ({
      x: p.x * zoom + pan.x,
      y: p.y * zoom + pan.y,
    }),
    [pan, zoom]
  );

  const toWorld = useCallback(
    (screen: Vec2): Vec2 => ({
      x: (screen.x - pan.x) / zoom,
      y: (screen.y - pan.y) / zoom,
    }),
    [pan, zoom]
  );

  // Render WebGL2 + Canvas2D overlay on state change
  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    const overlay = overlayCanvasRef.current;
    const renderer = rendererRef.current;
    if (!glCanvas || !overlay || !renderer || !meshes || !assets) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = viewSize;
    if (width <= 0 || height <= 0) return;

    const targetW = Math.floor(width * dpr);
    const targetH = Math.floor(height * dpr);

    if (glCanvas.width !== targetW || glCanvas.height !== targetH) {
      glCanvas.width = targetW;
      glCanvas.height = targetH;
    }
    if (overlay.width !== targetW || overlay.height !== targetH) {
      overlay.width = targetW;
      overlay.height = targetH;
    }

    const activePose =
      mode === 'edit_rig'
        ? {
            ...pose,
            rootOffset: { x: 0, y: 0 },
            angles: Object.fromEntries(BONE_ORDER.map((id) => [id, 0])) as Record<BoneId, number>,
            scaleX: Object.fromEntries(BONE_ORDER.map((id) => [id, 1])) as Record<BoneId, number>,
            scaleY: Object.fromEntries(BONE_ORDER.map((id) => [id, 1])) as Record<BoneId, number>,
          }
        : pose;

    const worldBones = solveFK(bones, activePose);

    renderer.clear(targetW, targetH);

    // Onion skinning passes
    if (showOnionSkin && mode === 'animate') {
      if (prevOnionPose) {
        const prevWorld = solveFK(bones, prevOnionPose);
        renderer.renderPass(
          meshes,
          prevWorld,
          prevOnionPose.layerZ,
          width,
          height,
          pan.x,
          pan.y,
          zoom,
          [0.35, 0.72, 1.0],
          0.26
        );
      }
      if (nextOnionPose) {
        const nextWorld = solveFK(bones, nextOnionPose);
        renderer.renderPass(
          meshes,
          nextWorld,
          nextOnionPose.layerZ,
          width,
          height,
          pan.x,
          pan.y,
          zoom,
          [1.0, 0.62, 0.3],
          0.26
        );
      }
    }

    skinnedVertsRef.current = renderer.renderPass(
      meshes,
      worldBones,
      activePose.layerZ,
      width,
      height,
      pan.x,
      pan.y,
      zoom,
      [1, 1, 1],
      1,
      activePose,
      assets.variant
    );

    // Draw Canvas 2D Overlay
    const ctx = overlay.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Subtle ground reference line
    if (showBones || showIK) {
      const groundY = (assets.height * 0.973) * zoom + pan.y;
      const gLeft = Math.max(24, pan.x - 100 * zoom);
      const gRight = Math.min(width - 24, pan.x + (assets.width + 100) * zoom);
      ctx.save();
      ctx.strokeStyle =
        backdrop === 'light' ? 'rgba(15, 23, 42, 0.16)' : 'rgba(148, 163, 184, 0.2)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(gLeft, groundY);
      ctx.lineTo(gRight, groundY);
      ctx.stroke();
      ctx.restore();
    }

    // Wireframe Mesh Overlay
    if (showMesh) {
      const orderedIds = getOrderedLayerIds(activePose.layerZ);
      ctx.save();
      ctx.strokeStyle =
        backdrop === 'light'
          ? 'rgba(37, 99, 235, 0.28)'
          : 'rgba(96, 165, 250, 0.26)';
      ctx.lineWidth = 0.75;
      for (const lid of orderedIds) {
        const mesh = meshes[lid];
        const buf = skinnedVertsRef.current[lid];
        if (!mesh || !buf) continue;
        const idx = mesh.indices;
        ctx.beginPath();
        for (let i = 0; i < idx.length; i += 3) {
          const i0 = idx[i] * 5;
          const i1 = idx[i + 1] * 5;
          const i2 = idx[i + 2] * 5;
          const x0 = buf[i0] * zoom + pan.x;
          const y0 = buf[i0 + 1] * zoom + pan.y;
          const x1 = buf[i1] * zoom + pan.x;
          const y1 = buf[i1 + 1] * zoom + pan.y;
          const x2 = buf[i2] * zoom + pan.x;
          const y2 = buf[i2 + 1] * zoom + pan.y;
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.closePath();
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Bone Gizmos
    if (showBones || mode === 'edit_rig') {
      for (const bone of bones) {
        const wt = worldBones[bone.id];
        const hPt = toScreen(wt.worldHead);
        const tPt = toScreen(wt.worldTail);
        const dx = tPt.x - hPt.x;
        const dy = tPt.y - hPt.y;
        const len = Math.hypot(dx, dy);
        if (len < 1) continue;

        const isSel = selectedBone === bone.id;
        const isHover = hoveredBone === bone.id;

        if (bone.id === 'root') {
          // Draw Root pelvis crosshair
          ctx.save();
          ctx.strokeStyle = isSel ? '#3B82F6' : isHover ? '#FBBF24' : '#F59E0B';
          ctx.fillStyle = isSel ? 'rgba(59, 130, 246, 0.28)' : 'rgba(245, 158, 11, 0.22)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(hPt.x, hPt.y, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(hPt.x - 16, hPt.y);
          ctx.lineTo(hPt.x + 16, hPt.y);
          ctx.moveTo(hPt.x, hPt.y - 16);
          ctx.lineTo(hPt.x, hPt.y + 16);
          ctx.stroke();
          ctx.restore();
        }

        // Tapered kite bone shape
        const ux = dx / len;
        const uy = dy / len;
        const nx = -uy;
        const ny = ux;
        const halfW = clamp(len * 0.085, 4.5, 9.5);
        const shoulderOffset = Math.min(len * 0.22, 18);

        const p1 = {
          x: hPt.x + ux * shoulderOffset + nx * halfW,
          y: hPt.y + uy * shoulderOffset + ny * halfW,
        };
        const p2 = {
          x: hPt.x + ux * shoulderOffset - nx * halfW,
          y: hPt.y + uy * shoulderOffset - ny * halfW,
        };

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(hPt.x, hPt.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(tPt.x, tPt.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.closePath();

        ctx.fillStyle = isSel
          ? 'rgba(59, 130, 246, 0.34)'
          : isHover
          ? 'rgba(255, 255, 255, 0.22)'
          : 'rgba(15, 23, 42, 0.32)';
        ctx.fill();

        ctx.strokeStyle = isSel
          ? '#60A5FA'
          : isHover
          ? '#F8FAFC'
          : bone.color;
        ctx.lineWidth = isSel ? 2 : 1.4;
        ctx.stroke();

        // Head pivot circle
        ctx.beginPath();
        ctx.arc(hPt.x, hPt.y, mode === 'edit_rig' ? 5.5 : isSel ? 5 : 3.8, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? '#3B82F6' : '#0F1116';
        ctx.fill();
        ctx.strokeStyle = isSel ? '#FFFFFF' : bone.color;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Tail joint circle in edit_rig mode
        if (mode === 'edit_rig') {
          ctx.beginPath();
          ctx.arc(tPt.x, tPt.y, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = '#F59E0B';
          ctx.fill();
          ctx.strokeStyle = '#0F1116';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // IK Target Handles
    if (showIK && mode !== 'edit_rig') {
      const chainIds: IKChainId[] = ['arm_l', 'arm_r', 'leg_l', 'leg_r'];
      for (const cid of chainIds) {
        if (!activePose.ikEnabled[cid]) continue;
        const chain = IK_CHAINS[cid];
        const upperWorld = worldBones[chain.upperBone];
        const lowerWorld = worldBones[chain.lowerBone];
        const targetPos = toScreen(lowerWorld.worldTail);
        const originPos = toScreen(upperWorld.worldHead);
        const isHov = hoveredIK === cid;

        ctx.save();
        // Subtle dashed IK line
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.moveTo(originPos.x, originPos.y);
        ctx.lineTo(targetPos.x, targetPos.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Diamond handle
        const r = isHov ? 10 : 8;
        ctx.beginPath();
        ctx.moveTo(targetPos.x, targetPos.y - r);
        ctx.lineTo(targetPos.x + r, targetPos.y);
        ctx.lineTo(targetPos.x, targetPos.y + r);
        ctx.lineTo(targetPos.x - r, targetPos.y);
        ctx.closePath();

        ctx.fillStyle = isHov ? '#FBBF24' : 'rgba(245, 158, 11, 0.9)';
        ctx.fill();
        ctx.strokeStyle = '#0F1116';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Crisp center dot
        ctx.beginPath();
        ctx.arc(targetPos.x, targetPos.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = '#0F1116';
        ctx.fill();
        ctx.restore();
      }
    }
  }, [
    assets,
    backdrop,
    bones,
    glCanvasRef,
    hoveredBone,
    hoveredIK,
    meshes,
    mode,
    nextOnionPose,
    pan,
    pose,
    prevOnionPose,
    selectedBone,
    showBones,
    showIK,
    showMesh,
    showOnionSkin,
    toScreen,
    viewSize,
    zoom,
  ]);

  const getPointerScreen = (e: React.PointerEvent): Vec2 => {
    const rect = overlayCanvasRef.current!.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const hitTest = (
    screenPt: Vec2,
    worldBones: Record<BoneId, WorldBoneTransform>
  ): {
    ik?: IKChainId;
    root?: boolean;
    bone?: BoneId;
    editJoint?: { boneId: BoneId; endpoint: 'head' | 'tail' };
  } => {
    if (mode === 'edit_rig') {
      let bestDist = 16;
      let best: { boneId: BoneId; endpoint: 'head' | 'tail' } | undefined;
      for (const b of bones) {
        const hScr = toScreen(b.restHead);
        const tScr = toScreen(b.restTail);
        const dh = Math.hypot(screenPt.x - hScr.x, screenPt.y - hScr.y);
        const dt = Math.hypot(screenPt.x - tScr.x, screenPt.y - tScr.y);
        if (dh < bestDist) {
          bestDist = dh;
          best = { boneId: b.id, endpoint: 'head' };
        }
        if (dt < bestDist) {
          bestDist = dt;
          best = { boneId: b.id, endpoint: 'tail' };
        }
      }
      if (best) return { editJoint: best };
      return {};
    }

    // 1. Check IK targets first
    if (showIK) {
      const chainIds: IKChainId[] = ['arm_l', 'arm_r', 'leg_l', 'leg_r'];
      let bestIk: IKChainId | undefined;
      let bestIkDist = 18;
      for (const cid of chainIds) {
        if (!pose.ikEnabled[cid]) continue;
        const lowerWorld = worldBones[IK_CHAINS[cid].lowerBone];
        const pt = toScreen(lowerWorld.worldTail);
        const d = Math.hypot(screenPt.x - pt.x, screenPt.y - pt.y);
        if (d < bestIkDist) {
          bestIkDist = d;
          bestIk = cid;
        }
      }
      if (bestIk) return { ik: bestIk };
    }

    // 2. Check Root crosshair
    if (showBones) {
      const rootScreen = toScreen(worldBones.root.worldHead);
      if (Math.hypot(screenPt.x - rootScreen.x, screenPt.y - rootScreen.y) < 16) {
        return { root: true };
      }

      // 3. Check bone shafts (reverse order so extremities win over torso)
      let bestBone: BoneId | undefined;
      let bestDist = 14;
      for (let i = bones.length - 1; i >= 0; i--) {
        const b = bones[i];
        const wt = worldBones[b.id];
        const d = distPointToSegment(
          screenPt,
          toScreen(wt.worldHead),
          toScreen(wt.worldTail)
        );
        if (d < bestDist) {
          bestDist = d;
          bestBone = b.id;
        }
      }
      if (bestBone) return { bone: bestBone };
    }

    return {};
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const screenPt = getPointerScreen(e);
    e.currentTarget.setPointerCapture(e.pointerId);

    // Middle mouse or Shift+Space pan
    if (e.button === 1 || spacePressed) {
      dragRef.current = {
        kind: 'pan',
        startScreen: screenPt,
        startPan: { ...pan },
      };
      return;
    }

    const worldBones = solveFK(bones, pose);
    const hit = hitTest(screenPt, worldBones);

    if (hit.editJoint) {
      onSelectBone(hit.editJoint.boneId);
      dragRef.current = {
        kind: 'edit_joint',
        boneId: hit.editJoint.boneId,
        endpoint: hit.editJoint.endpoint,
      };
      return;
    }

    if (hit.ik) {
      const chain = IK_CHAINS[hit.ik];
      onSelectBone(chain.lowerBone);
      dragRef.current = {
        kind: 'ik',
        chainId: hit.ik,
        startPose: pose,
      };
      return;
    }

    if (hit.root) {
      onSelectBone('root');
      dragRef.current = {
        kind: 'root',
        startWorld: toWorld(screenPt),
        startRootOffset: { ...pose.rootOffset },
        startPose: pose,
      };
      return;
    }

    if (hit.bone) {
      onSelectBone(hit.bone);
      const wt = worldBones[hit.bone];
      const worldPt = toWorld(screenPt);
      const startPointerAngle = Math.atan2(
        worldPt.y - wt.worldHead.y,
        worldPt.x - wt.worldHead.x
      );
      dragRef.current = {
        kind: 'fk',
        boneId: hit.bone,
        pivotWorld: { ...wt.worldHead },
        startPointerAngle,
        startBoneAngle: pose.angles[hit.bone] ?? 0,
      };
      return;
    }

    // Empty area drag -> pan
    dragRef.current = {
      kind: 'pan',
      startScreen: screenPt,
      startPan: { ...pan },
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const screenPt = getPointerScreen(e);
    const drag = dragRef.current;

    if (!drag) {
      const worldBones = solveFK(bones, pose);
      const hit = hitTest(screenPt, worldBones);
      setHoveredIK(hit.ik ?? null);
      setHoveredBone(hit.root ? 'root' : hit.bone ?? hit.editJoint?.boneId ?? null);
      return;
    }

    if (drag.kind === 'pan') {
      setPan({
        x: drag.startPan.x + (screenPt.x - drag.startScreen.x),
        y: drag.startPan.y + (screenPt.y - drag.startScreen.y),
      });
      return;
    }

    const worldPt = toWorld(screenPt);

    if (drag.kind === 'edit_joint') {
      onUpdateBoneJoint(drag.boneId, drag.endpoint, worldPt, false);
      return;
    }

    if (drag.kind === 'ik') {
      const next = applyTwoBoneIK(bones, latestPoseRef.current, drag.chainId, worldPt);
      onUpdatePose(next, false);
      return;
    }

    if (drag.kind === 'root') {
      const dx = worldPt.x - drag.startWorld.x;
      const dy = worldPt.y - drag.startWorld.y;
      let next: PoseState = {
        ...drag.startPose,
        rootOffset: {
          x: drag.startRootOffset.x + dx,
          y: drag.startRootOffset.y + dy,
        },
      };
      if (pinFeet) {
        next = solvePinnedChains(bones, next, ['leg_l', 'leg_r']);
      } else {
        next = syncIKTargetsFromPose(bones, next);
      }
      onUpdatePose(next, false);
      return;
    }

    if (drag.kind === 'fk') {
      const currAngle = Math.atan2(
        worldPt.y - drag.pivotWorld.y,
        worldPt.x - drag.pivotWorld.x
      );
      let delta = normalizeAngle(currAngle - drag.startPointerAngle);
      let nextAngle = normalizeAngle(drag.startBoneAngle + delta);
      if (e.shiftKey) {
        const step = (15 * Math.PI) / 180;
        nextAngle = Math.round(nextAngle / step) * step;
      }
      const next: PoseState = {
        ...latestPoseRef.current,
        angles: {
          ...latestPoseRef.current.angles,
          [drag.boneId]: nextAngle,
        },
      };
      onUpdatePose(syncIKTargetsFromPose(bones, next), false);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    if (!drag) return;

    if (drag.kind === 'edit_joint') {
      const worldPt = toWorld(getPointerScreen(e));
      onUpdateBoneJoint(drag.boneId, drag.endpoint, worldPt, true);
    } else if (drag.kind !== 'pan') {
      onUpdatePose(latestPoseRef.current, true);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = overlayCanvasRef.current!.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const nextZoom = clamp(zoom * factor, 0.14, 3.5);
    const ratio = nextZoom / zoom;
    setPan({
      x: mx - (mx - pan.x) * ratio,
      y: my - (my - pan.y) * ratio,
    });
    setZoom(nextZoom);
  };

  const backdropStyle = (): React.CSSProperties => {
    if (backdrop === 'light') {
      return {
        backgroundColor: '#E8ECF2',
        backgroundImage:
          'linear-gradient(to right, rgba(15,23,42,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.05) 1px, transparent 1px)',
        backgroundSize: '28px 28px',
      };
    }
    if (backdrop === 'dark') {
      return {
        backgroundColor: '#12151C',
        backgroundImage:
          'linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)',
        backgroundSize: '28px 28px',
      };
    }
    if (backdrop === 'checker') {
      return {
        backgroundColor: '#252932',
        backgroundImage:
          'linear-gradient(45deg, #2D323E 25%, transparent 25%), linear-gradient(-45deg, #2D323E 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #2D323E 75%), linear-gradient(-45deg, transparent 75%, #2D323E 75%)',
        backgroundSize: '24px 24px',
        backgroundPosition: '0 0, 0 12px, 12px -12px, -12px 0',
      };
    }
    return {
      backgroundColor: '#262B36',
      backgroundImage:
        'radial-gradient(circle at 50% 45%, rgba(56, 68, 92, 0.45), rgba(24, 28, 36, 0.65)), linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)',
      backgroundSize: '100% 100%, 28px 28px, 28px 28px',
    };
  };

  const cursorClass = spacePressed
    ? 'cursor-grab'
    : hoveredIK || hoveredBone
    ? 'cursor-pointer'
    : 'cursor-default';

  const selectedLabel =
    bones.find((b) => b.id === selectedBone)?.label ?? selectedBone;
  const selectedAngleDeg = Math.round(
    ((pose.angles[selectedBone] ?? 0) * 180) / Math.PI
  );

  return (
    <main
      ref={containerRef}
      style={backdropStyle()}
      className="relative flex-1 min-w-0 min-h-0 overflow-hidden select-none"
    >
      {/* WebGL2 Skinned Mesh Layer */}
      <canvas
        ref={glCanvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {/* Interactive Bone & IK Overlay Layer */}
      <canvas
        ref={overlayCanvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className={`absolute inset-0 w-full h-full touch-none ${cursorClass}`}
      />

      {/* Top-Left Viewport Overlay Controls */}
      <div className="absolute top-3 left-3 flex items-center gap-1 p-1 bg-[#141720]/90 backdrop-blur-sm border border-[#272D3D] rounded-lg">
        <button
          type="button"
          onClick={onToggleBones}
          className={`flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
            showBones
              ? 'bg-[#252C3D] text-slate-100 font-medium'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Bone className="w-3.5 h-3.5" />
          <span>Bones</span>
        </button>

        <button
          type="button"
          onClick={onToggleIK}
          className={`flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
            showIK
              ? 'bg-[#252C3D] text-amber-300 font-medium'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span>IK Handles</span>
        </button>

        <button
          type="button"
          onClick={onToggleMesh}
          className={`flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
            showMesh
              ? 'bg-[#252C3D] text-blue-300 font-medium'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Grid className="w-3.5 h-3.5" />
          <span>Mesh</span>
        </button>

        {mode === 'animate' && (
          <button
            type="button"
            onClick={onToggleOnionSkin}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
              showOnionSkin
                ? 'bg-[#252C3D] text-sky-300 font-medium'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Onion</span>
          </button>
        )}

        <button
          type="button"
          onClick={fitView}
          title="Fit Character to Viewport (F)"
          className="flex items-center gap-1 px-2 py-1 text-xs text-slate-400 hover:text-slate-100 rounded-md transition-colors whitespace-nowrap"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>Fit</span>
        </button>
      </div>

      {/* Top-Right Backdrop Switcher & Zoom Readout */}
      <div className="absolute top-3 right-3 flex items-center gap-2 p-1 bg-[#141720]/90 backdrop-blur-sm border border-[#272D3D] rounded-lg">
        <div className="flex items-center gap-0.5">
          {(
            [
              { id: 'slate', label: 'Slate' },
              { id: 'checker', label: 'Grid' },
              { id: 'light', label: 'Light' },
              { id: 'dark', label: 'Dark' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeBackdrop(item.id)}
              className={`px-2 py-1 text-[11px] rounded-md transition-colors whitespace-nowrap ${
                backdrop === item.id
                  ? 'bg-[#252C3D] text-slate-100 font-medium'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <span className="h-3.5 w-px bg-[#272D3D]" />
        <span className="px-2 text-[11px] font-mono tabular-nums text-slate-300">
          {Math.round(zoom * 100)}%
        </span>
      </div>

      {/* Bottom Viewport Status Info (Clean unboxed text) */}
      <div
        className={`absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] pointer-events-none ${
          backdrop === 'light' ? 'text-slate-700' : 'text-slate-300/80'
        }`}
      >
        <div className="flex items-center gap-2 font-mono tabular-nums">
          <span>{selectedLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{selectedAngleDeg}°</span>
          {mode === 'edit_rig' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-sans">Drag joints to realign rest skeleton</span>
            </>
          )}
        </div>
        <div className="hidden md:flex items-center gap-2">
          <Move className="w-3 h-3 opacity-70" />
          <span>
            {mode === 'edit_rig'
              ? 'Drag joint dots to adjust bind pose'
              : 'Drag amber IK diamonds or bone shafts · Shift snaps 15° · Scroll to zoom'}
          </span>
        </div>
      </div>

      {!assets && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#141720]/70">
          <div className="flex items-center gap-2.5 text-sm text-slate-200">
            <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />
            <span>Building character rig & skin mesh…</span>
          </div>
        </div>
      )}
    </main>
  );
};
