import { ARTWORK_PART_ORDER, ArtworkPartId, ArtworkPartInfo } from './artworkParts';
import {
  BONE_ORDER,
  BONE_ROTATION_LIMITS,
  createRestPose,
  IK_CHAINS,
} from './defaultRig';
import { invertMat2D, solveFK } from './kinematics';
import { QCReport, runRigQualityControl } from './qualityControl';
import {
  AnimationClip,
  BoneDef,
  BoneId,
  CharacterAssets,
  CharacterVariant,
  HandGesture,
  LayerId,
  LayerMesh,
  Mat2D,
  MouthViseme,
  PoseState,
  Vec2,
} from './types';

interface HierarchyNode {
  id: BoneId;
  label: string;
  children: HierarchyNode[];
}

function buildBoneHierarchy(bones: BoneDef[]): HierarchyNode[] {
  const map = new Map<BoneId, HierarchyNode>();
  for (const b of bones) {
    map.set(b.id, { id: b.id, label: b.label, children: [] });
  }
  const roots: HierarchyNode[] = [];
  for (const b of bones) {
    const node = map.get(b.id)!;
    if (b.parentId && map.has(b.parentId)) {
      map.get(b.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

function computeBoneDepth(id: BoneId, byId: Record<BoneId, BoneDef>): number {
  let depth = 0;
  let cur: BoneDef | undefined = byId[id];
  while (cur?.parentId) {
    depth++;
    cur = byId[cur.parentId];
  }
  return depth;
}

function computeMeshTopology(mesh: LayerMesh) {
  const edgeCounts = new Map<string, number>();
  let degenerateTriangles = 0;

  for (let i = 0; i < mesh.indices.length; i += 3) {
    const a = mesh.indices[i];
    const b = mesh.indices[i + 1];
    const c = mesh.indices[i + 2];
    const va = mesh.vertices[a];
    const vb = mesh.vertices[b];
    const vc = mesh.vertices[c];
    const area = Math.abs((vb.x - va.x) * (vc.y - va.y) - (vb.y - va.y) * (vc.x - va.x)) * 0.5;
    if (area < 1e-4) degenerateTriangles++;

    const pairs: Array<[number, number]> = [
      [a, b],
      [b, c],
      [c, a],
    ];
    for (const [u, v] of pairs) {
      const key = u < v ? `${u}:${v}` : `${v}:${u}`;
      edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + 1);
    }
  }

  let boundaryEdges = 0;
  let nonManifoldEdges = 0;
  for (const count of edgeCounts.values()) {
    if (count === 1) boundaryEdges++;
    else if (count > 2) nonManifoldEdges++;
  }

  return {
    vertexCount: mesh.vertices.length,
    triangleCount: Math.floor(mesh.indices.length / 3),
    edgeCount: edgeCounts.size,
    boundaryEdges,
    nonManifoldEdges,
    degenerateTriangles,
    isValidTopology: nonManifoldEdges === 0 && degenerateTriangles === 0,
  };
}

function buildFingerRigData() {
  const fingerSpecs = [
    { name: 'thumb', joints: 2, baseOffset: { x: 18, y: -18 }, length: 24, minAngle: -0.95, maxAngle: 0.75 },
    { name: 'index', joints: 3, baseOffset: { x: 42, y: -14 }, length: 34, minAngle: -0.25, maxAngle: 1.55 },
    { name: 'middle', joints: 3, baseOffset: { x: 46, y: -2 }, length: 36, minAngle: -0.25, maxAngle: 1.55 },
    { name: 'ring', joints: 3, baseOffset: { x: 44, y: 9 }, length: 33, minAngle: -0.25, maxAngle: 1.55 },
    { name: 'pinky', joints: 3, baseOffset: { x: 40, y: 18 }, length: 28, minAngle: -0.25, maxAngle: 1.55 },
  ];

  const fingerBones: Array<{
    id: string;
    side: 'left' | 'right';
    parentBone: string;
    finger: string;
    jointIndex: number;
    pivotOffsetLocalPx: Vec2;
    lengthPx: number;
    minAngleRad: number;
    maxAngleRad: number;
  }> = [];

  for (const side of ['left', 'right'] as const) {
    const handId = side === 'left' ? 'hand_l' : 'hand_r';
    for (const spec of fingerSpecs) {
      const segLen = Number((spec.length / spec.joints).toFixed(2));
      for (let j = 1; j <= spec.joints; j++) {
        fingerBones.push({
          id: `${side}_${spec.name}_${j}`,
          side,
          parentBone: j === 1 ? handId : `${side}_${spec.name}_${j - 1}`,
          finger: spec.name,
          jointIndex: j,
          pivotOffsetLocalPx:
            j === 1
              ? { ...spec.baseOffset }
              : { x: segLen, y: 0 },
          lengthPx: segLen,
          minAngleRad: spec.minAngle,
          maxAngleRad: spec.maxAngle,
        });
      }
    }
  }

  const handPosePresets: Record<
    HandGesture,
    {
      label: string;
      thumbCurl: number;
      indexCurl: number;
      middleCurl: number;
      ringCurl: number;
      pinkyCurl: number;
    }
  > = {
    default: { label: 'Relaxed Default', thumbCurl: 0.15, indexCurl: 0.2, middleCurl: 0.25, ringCurl: 0.3, pinkyCurl: 0.35 },
    open: { label: 'Open Hand', thumbCurl: 0, indexCurl: 0, middleCurl: 0, ringCurl: 0, pinkyCurl: 0 },
    fist: { label: 'Closed Fist', thumbCurl: 0.85, indexCurl: 1, middleCurl: 1, ringCurl: 1, pinkyCurl: 1 },
    point: { label: 'Pointing Finger', thumbCurl: 0.65, indexCurl: 0, middleCurl: 0.95, ringCurl: 0.95, pinkyCurl: 0.95 },
    thumb_up: { label: 'Thumb Up', thumbCurl: -0.35, indexCurl: 0.95, middleCurl: 0.95, ringCurl: 0.95, pinkyCurl: 0.95 },
    peace: { label: 'Peace Sign', thumbCurl: 0.7, indexCurl: 0, middleCurl: 0, ringCurl: 0.95, pinkyCurl: 0.95 },
    count_1: { label: 'Count 1', thumbCurl: 0.7, indexCurl: 0, middleCurl: 0.95, ringCurl: 0.95, pinkyCurl: 0.95 },
    count_2: { label: 'Count 2', thumbCurl: 0.7, indexCurl: 0, middleCurl: 0, ringCurl: 0.95, pinkyCurl: 0.95 },
    count_3: { label: 'Count 3', thumbCurl: 0.7, indexCurl: 0, middleCurl: 0, ringCurl: 0, pinkyCurl: 0.95 },
    count_4: { label: 'Count 4', thumbCurl: 0.7, indexCurl: 0, middleCurl: 0, ringCurl: 0, pinkyCurl: 0 },
    count_5: { label: 'Count 5', thumbCurl: 0, indexCurl: 0, middleCurl: 0, ringCurl: 0, pinkyCurl: 0 },
    grab: { label: 'Grabbing Object', thumbCurl: 0.6, indexCurl: 0.75, middleCurl: 0.78, ringCurl: 0.8, pinkyCurl: 0.82 },
  };

  return {
    fingerBones,
    fingerPivotCoordinates: Object.fromEntries(
      fingerBones.map((fb) => [fb.id, fb.pivotOffsetLocalPx])
    ),
    fingerRotationLimits: Object.fromEntries(
      fingerBones.map((fb) => [
        fb.id,
        { minAngleRad: fb.minAngleRad, maxAngleRad: fb.maxAngleRad },
      ])
    ),
    handPosePresets,
    gripAndReleaseAnimation: {
      fps: 24,
      totalFrames: 36,
      loop: true,
      keyframes: [
        { frame: 0, gesture: 'open', gripStrength: 0 },
        { frame: 12, gesture: 'grab', gripStrength: 0.78 },
        { frame: 20, gesture: 'fist', gripStrength: 1.0 },
        { frame: 28, gesture: 'grab', gripStrength: 0.6 },
        { frame: 36, gesture: 'open', gripStrength: 0 },
      ],
    },
  };
}

function buildFacialAnimationData(clips: AnimationClip[]) {
  const mouthShapes: Record<MouthViseme, { label: string; jawOpen: number; widthRatio: number }> = {
    closed: { label: 'Mouth Closed', jawOpen: 0, widthRatio: 1 },
    open: { label: 'Mouth Open', jawOpen: 0.75, widthRatio: 0.9 },
    A: { label: 'Viseme A (aa)', jawOpen: 0.85, widthRatio: 0.95 },
    E: { label: 'Viseme E (eh/ee)', jawOpen: 0.42, widthRatio: 1.2 },
    O: { label: 'Viseme O (oh)', jawOpen: 0.65, widthRatio: 0.62 },
    U: { label: 'Viseme U (oo)', jawOpen: 0.48, widthRatio: 0.45 },
    M: { label: 'Viseme M/B/P', jawOpen: 0, widthRatio: 0.95 },
    F: { label: 'Viseme F/V', jawOpen: 0.22, widthRatio: 1.05 },
    L: { label: 'Viseme L', jawOpen: 0.45, widthRatio: 0.78 },
    smile: { label: 'Smile Mouth', jawOpen: 0.12, widthRatio: 1.15 },
    grin: { label: 'Wide Laughing Grin', jawOpen: 0.72, widthRatio: 1.25 },
    frown: { label: 'Sad Frown', jawOpen: 0.08, widthRatio: 1.0 },
    wavy: { label: 'Confused/Scared Wavy', jawOpen: 0.18, widthRatio: 1.05 },
    shout: { label: 'Wide Shout', jawOpen: 1.0, widthRatio: 1.15 },
    disgust: { label: 'Disgusted Grimace', jawOpen: 0.32, widthRatio: 1.1 },
  };

  const facialExpressionPresets = clips
    .filter(
      (c) =>
        c.category === 'facial' ||
        c.category === 'eye_brow' ||
        c.category === 'mouth_lip'
    )
    .map((c) => ({
      id: c.id,
      name: c.name,
      subtitle: c.subtitle,
      category: c.category,
      keyframes: c.keyframes.map((kf) => ({
        frame: kf.frame,
        face: kf.pose.face ?? null,
      })),
    }));

  return {
    eyeBlink: {
      range: { minOpen: 0, normalOpen: 1, wideOpen: 1.38 },
      defaultBlinkClip: clips.find((c) => c.id === 'eye_blinking') ?? null,
    },
    eyeMovement: {
      gazeXRange: [-1, 1],
      gazeYRange: [-1, 1],
      pupilOffsetScalePx: { x: 6.12, y: 6.08 },
    },
    eyebrowMovement: {
      browAngleRange: [-1, 1],
      browLiftRange: [-1, 1],
      verticalOffsetScalePx: 12,
    },
    mouthShapes,
    lipSyncVisemes: ['closed', 'open', 'A', 'E', 'O', 'U', 'M', 'F', 'L', 'smile'],
    facialExpressionPresets,
  };
}

export function buildCompleteRigPackage(
  variant: CharacterVariant,
  assets: CharacterAssets,
  meshes: Record<LayerId, LayerMesh>,
  bones: BoneDef[],
  blendRadius: number,
  clips: AnimationClip[],
  partsManifest: Record<ArtworkPartId, ArtworkPartInfo>,
  qcReport?: QCReport
) {
  const byId = Object.fromEntries(bones.map((b) => [b.id, b])) as Record<BoneId, BoneDef>;
  const restPose = createRestPose(bones, variant);
  const restFk = solveFK(bones, restPose);

  // Section 2: Mesh & Skinning Data
  const layerIds: LayerId[] = ['head', 'torso', 'arm_l', 'arm_r', 'leg_l', 'leg_r'];
  const meshLayers = {} as Record<
    LayerId,
    {
      id: LayerId;
      label: string;
      textureFile: string;
      meshTopology: ReturnType<typeof computeMeshTopology>;
      meshVertices: Array<{ index: number; x: number; y: number; mask: number }>;
      uvCoordinates: Array<[number, number]>;
      triangleIndices: number[];
      boneIndices: Array<[number, number]>;
      weightData: Array<{
        vertexIndex: number;
        b0: number;
        bone0: BoneId;
        w0: number;
        b1: number;
        bone1: BoneId;
        w1: number;
      }>;
      vertexGroups: Partial<Record<BoneId, number[]>>;
    }
  >;

  for (const lid of layerIds) {
    const m = meshes[lid];
    const vertexGroups: Partial<Record<BoneId, number[]>> = {};
    const meshVertices: Array<{ index: number; x: number; y: number; mask: number }> = [];
    const uvCoordinates: Array<[number, number]> = [];
    const boneIndices: Array<[number, number]> = [];
    const weightData: Array<{
      vertexIndex: number;
      b0: number;
      bone0: BoneId;
      w0: number;
      b1: number;
      bone1: BoneId;
      w1: number;
    }> = [];

    for (let i = 0; i < m.vertices.length; i++) {
      const v = m.vertices[i];
      const bone0 = BONE_ORDER[v.b0] ?? 'root';
      const bone1 = BONE_ORDER[v.b1] ?? 'root';
      meshVertices.push({
        index: i,
        x: Number(v.x.toFixed(3)),
        y: Number(v.y.toFixed(3)),
        mask: Number(v.mask.toFixed(4)),
      });
      uvCoordinates.push([Number(v.u.toFixed(6)), Number(v.v.toFixed(6))]);
      boneIndices.push([v.b0, v.b1]);
      weightData.push({
        vertexIndex: i,
        b0: v.b0,
        bone0,
        w0: Number(v.w0.toFixed(5)),
        b1: v.b1,
        bone1,
        w1: Number(v.w1.toFixed(5)),
      });

      if (v.w0 > 0.01) {
        if (!vertexGroups[bone0]) vertexGroups[bone0] = [];
        vertexGroups[bone0]!.push(i);
      }
      if (v.w1 > 0.01 && bone1 !== bone0) {
        if (!vertexGroups[bone1]) vertexGroups[bone1] = [];
        vertexGroups[bone1]!.push(i);
      }
    }

    meshLayers[lid] = {
      id: lid,
      label: m.label,
      textureFile: `${lid}.png`,
      meshTopology: computeMeshTopology(m),
      meshVertices,
      uvCoordinates,
      triangleIndices: Array.from(m.indices),
      boneIndices,
      weightData,
      vertexGroups,
    };
  }

  // Section 3: Skeleton & Rig Data
  const bindPose: Record<
    BoneId,
    {
      worldHead: Vec2;
      worldTail: Vec2;
      worldAngleRad: number;
      bindMat: Mat2D;
      invBindMat: Mat2D;
    }
  > = {} as never;

  const bonePivotCoordinates: Record<
    BoneId,
    {
      restHead: Vec2;
      restTail: Vec2;
      length: number;
      restAngleRad: number;
      restAngleDeg: number;
    }
  > = {} as never;

  const boneRotationLimits: Record<
    BoneId,
    {
      minAngleRad: number;
      maxAngleRad: number;
      minAngleDeg: number;
      maxAngleDeg: number;
    }
  > = {} as never;

  for (const b of bones) {
    const wb = restFk[b.id];
    const dx = b.restTail.x - b.restHead.x;
    const dy = b.restTail.y - b.restHead.y;
    const angle = Math.atan2(dy, dx);
    const lim = BONE_ROTATION_LIMITS[b.id];

    bindPose[b.id] = {
      worldHead: wb.worldHead,
      worldTail: wb.worldTail,
      worldAngleRad: Number(wb.worldAngle.toFixed(6)),
      bindMat: wb.bindMat,
      invBindMat: invertMat2D(wb.bindMat),
    };

    bonePivotCoordinates[b.id] = {
      restHead: b.restHead,
      restTail: b.restTail,
      length: Number(Math.hypot(dx, dy).toFixed(3)),
      restAngleRad: Number(angle.toFixed(6)),
      restAngleDeg: Number(((angle * 180) / Math.PI).toFixed(2)),
    };

    boneRotationLimits[b.id] = {
      minAngleRad: lim.minAngle,
      maxAngleRad: lim.maxAngle,
      minAngleDeg: Number(((lim.minAngle * 180) / Math.PI).toFixed(1)),
      maxAngleDeg: Number(((lim.maxAngle * 180) / Math.PI).toFixed(1)),
    };
  }

  const parentChildRelationship = bones
    .filter((b) => b.parentId !== null)
    .map((b) => ({
      parent: b.parentId as BoneId,
      child: b.id,
      depth: computeBoneDepth(b.id, byId),
    }));

  // Elbow & Knee Pole Targets
  const elbowAndKneePoleTargets = {
    elbow_l: {
      chainId: 'arm_l',
      jointBone: 'forearm_l',
      flipBend: restPose.ikFlip.arm_l,
      poleOffset: { x: variant === 'side' ? -140 : -90, y: 120 },
      poleWorld: {
        x: byId.upper_arm_l.restTail.x + (variant === 'side' ? -140 : -90),
        y: byId.upper_arm_l.restTail.y + 120,
      },
    },
    elbow_r: {
      chainId: 'arm_r',
      jointBone: 'forearm_r',
      flipBend: restPose.ikFlip.arm_r,
      poleOffset: { x: variant === 'side' ? -140 : 90, y: 120 },
      poleWorld: {
        x: byId.upper_arm_r.restTail.x + (variant === 'side' ? -140 : 90),
        y: byId.upper_arm_r.restTail.y + 120,
      },
    },
    knee_l: {
      chainId: 'leg_l',
      jointBone: 'shin_l',
      flipBend: restPose.ikFlip.leg_l,
      poleOffset: { x: variant === 'side' ? 140 : -55, y: 0 },
      poleWorld: {
        x: byId.thigh_l.restTail.x + (variant === 'side' ? 140 : -55),
        y: byId.thigh_l.restTail.y,
      },
    },
    knee_r: {
      chainId: 'leg_r',
      jointBone: 'shin_r',
      flipBend: restPose.ikFlip.leg_r,
      poleOffset: { x: variant === 'side' ? 140 : 55, y: 0 },
      poleWorld: {
        x: byId.thigh_r.restTail.x + (variant === 'side' ? 140 : 55),
        y: byId.thigh_r.restTail.y,
      },
    },
  };

  // Section 6: All 128 Animations with Timeline, Duration, and Bone Transforms
  const animationsData = clips.map((clip) => ({
    id: clip.id,
    name: clip.name,
    subtitle: clip.subtitle,
    category: clip.category,
    fps: clip.fps,
    totalFrames: clip.totalFrames,
    durationSeconds: Number((clip.totalFrames / clip.fps).toFixed(4)),
    interpolation: clip.interpolation ?? 'ease',
    loop: clip.loop,
    loopMode: clip.loop ? 'cycle' : 'once',
    timeline: {
      startFrame: 0,
      endFrame: clip.totalFrames,
      keyframeFrames: clip.keyframes.map((k) => k.frame),
      keyframeTimesSec: clip.keyframes.map((k) =>
        Number((k.frame / clip.fps).toFixed(4))
      ),
    },
    keyframes: clip.keyframes.map((kf) => {
      const fk = solveFK(bones, kf.pose);
      const boneTransform = Object.fromEntries(
        BONE_ORDER.map((bid) => [
          bid,
          {
            localAngleRad: kf.pose.angles[bid] ?? 0,
            scaleX: kf.pose.scaleX[bid] ?? 1,
            scaleY: kf.pose.scaleY[bid] ?? 1,
            worldHead: fk[bid].worldHead,
            worldTail: fk[bid].worldTail,
            worldAngleRad: Number(fk[bid].worldAngle.toFixed(5)),
          },
        ])
      );
      return {
        frame: kf.frame,
        timeSec: Number((kf.frame / clip.fps).toFixed(4)),
        pose: kf.pose,
        boneTransform,
      };
    }),
  }));

  const finalQC =
    qcReport ?? runRigQualityControl(variant, assets, meshes, bones, clips);

  return {
    format: 'rigforge-complete-package',
    version: '2.0.0',
    exportedAt: new Date().toISOString(),
    variant,
    characterArtworkData: {
      totalParts: ARTWORK_PART_ORDER.length,
      partOrder: ARTWORK_PART_ORDER,
      overlapAndHiddenArtworkPolicy:
        'Joint sockets (neck-chin, neck-collar, shoulder, elbow, wrist, hip, ankle) include 12–34px rounded interior bleeds tucked behind adjacent layers so joint bending never exposes empty gaps.',
      parts: partsManifest,
    },
    meshAndSkinningData: {
      skinningMethod: 'dual_quaternion_2d',
      maxBonesPerVertex: 2,
      blendRadiusPx: blendRadius,
      boneOrder: [...BONE_ORDER],
      jointDeformationData: {
        neckBlendPx: blendRadius,
        elbowBlendPx: blendRadius * 1.1,
        wristBlendPx: blendRadius * 0.52,
        kneeBlendPx: blendRadius * 1.1,
        ankleBlendPx: blendRadius * 0.65,
        shoulderSocketAnchoring: variant === 'tpose',
      },
      layers: meshLayers,
    },
    skeletonAndRigData: {
      boneCount: bones.length,
      bones,
      boneHierarchy: buildBoneHierarchy(bones),
      parentChildRelationship,
      bonePivotCoordinates,
      restPose,
      bindPose,
      boneRotationLimits,
      ikChainConfiguration: IK_CHAINS,
      ikTargetCoordinates: restPose.ikTargets,
      elbowAndKneePoleTargets,
    },
    facialAnimationData: buildFacialAnimationData(clips),
    handAnimationData: buildFingerRigData(),
    animationData: {
      totalAnimations: animationsData.length,
      animations: animationsData,
    },
    renderingData: {
      canvasWidth: assets.width,
      canvasHeight: assets.height,
      layerRenderingOrder:
        variant === 'side'
          ? ['arm_l', 'leg_l', 'torso', 'leg_r', 'head', 'arm_r']
          : ['leg_l', 'leg_r', 'torso', 'head', 'arm_l', 'arm_r'],
      alphaTransparency: {
        enabled: true,
        premultipliedAlpha: false,
        blendMode: 'SRC_ALPHA, ONE_MINUS_SRC_ALPHA',
      },
      textureMapping: {
        uvSpace: 'normalized_0_1',
        origin: 'top_left',
        textureFilter: 'LINEAR',
      },
      meshDeformation: {
        shader: 'webgl2_dual_quaternion_skinning',
        vertexAttributes: ['a_pos (vec2)', 'a_uv (vec2)', 'a_mask (float)', 'a_alpha (float)', 'a_bones (vec2)', 'a_weights (vec2)'],
      },
      camera: {
        position: { x: assets.width * 0.5, y: assets.height * 0.5 },
        zoom: 1.0,
      },
      frameRate: 24,
      pngSequenceExport: {
        supported: true,
        colorFormat: 'RGBA8',
        transparentBackground: true,
      },
      mp4ExportSupport: {
        supportedInBrowser:
          typeof MediaRecorder !== 'undefined' &&
          (MediaRecorder.isTypeSupported('video/mp4') ||
            MediaRecorder.isTypeSupported('video/mp4;codecs=avc1')),
        fallbackFormat: 'video/webm;codecs=vp9',
        headlessFfmpegCommand:
          'ffmpeg -framerate 24 -i frame_%04d.png -c:v libx264 -pix_fmt yuv420p output.mp4',
      },
    },
    qualityControl: finalQC,
  };
}
