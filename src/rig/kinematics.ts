import { IK_CHAINS } from './defaultRig';
import {
  BoneDef,
  BoneId,
  IKChainId,
  Mat2D,
  PoseState,
  Vec2,
  WorldBoneTransform,
} from './types';

export function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpAngle(a: number, b: number, t: number): number {
  const diff = normalizeAngle(b - a);
  return a + diff * t;
}

export function composeMat2D(pos: Vec2, angle: number, sx = 1, sy = 1): Mat2D {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [c * sx, s * sx, -s * sy, c * sy, pos.x, pos.y];
}

export function mulMat2D(m1: Mat2D, m2: Mat2D): Mat2D {
  const [a1, b1, c1, d1, tx1, ty1] = m1;
  const [a2, b2, c2, d2, tx2, ty2] = m2;
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * tx2 + c1 * ty2 + tx1,
    b1 * tx2 + d1 * ty2 + ty1,
  ];
}

export function invertMat2D(m: Mat2D): Mat2D {
  const [a, b, c, d, tx, ty] = m;
  const det = a * d - b * c;
  if (Math.abs(det) < 1e-8) return [1, 0, 0, 1, 0, 0];
  const inv = 1 / det;
  return [
    d * inv,
    -b * inv,
    -c * inv,
    a * inv,
    (c * ty - d * tx) * inv,
    (b * tx - a * ty) * inv,
  ];
}

export function transformPoint(m: Mat2D, p: Vec2): Vec2 {
  return {
    x: m[0] * p.x + m[2] * p.y + m[4],
    y: m[1] * p.x + m[3] * p.y + m[5],
  };
}

export function getBoneRestMetrics(bone: BoneDef) {
  const dx = bone.restTail.x - bone.restHead.x;
  const dy = bone.restTail.y - bone.restHead.y;
  return {
    length: Math.max(1, Math.hypot(dx, dy)),
    angle: Math.atan2(dy, dx),
  };
}

/**
 * Solves Forward Kinematics for all bones given a PoseState.
 * Bones array must be topologically ordered (parents before children).
 */
export function solveFK(
  bones: BoneDef[],
  pose: PoseState,
  pinFeetToFloor = false,
  floorY = 1495
): Record<BoneId, WorldBoneTransform> {
  const byId = Object.fromEntries(bones.map((b) => [b.id, b])) as Record<BoneId, BoneDef>;
  const result = {} as Record<BoneId, WorldBoneTransform>;

  // First pass: pure FK
  for (const bone of bones) {
    const { length, angle: restAngle } = getBoneRestMetrics(bone);
    const bindMat = composeMat2D(bone.restHead, restAngle, 1, 1);
    const sx = pose.scaleX[bone.id] ?? 1;
    const sy = pose.scaleY[bone.id] ?? 1;
    const angleOffset = pose.angles[bone.id] ?? 0;

    let worldHead: Vec2;
    let worldAngle: number;

    if (!bone.parentId) {
      worldHead = {
        x: bone.restHead.x + pose.rootOffset.x,
        y: bone.restHead.y + pose.rootOffset.y,
      };
      worldAngle = restAngle + angleOffset;
    } else {
      const parentDef = byId[bone.parentId];
      const parentWorld = result[bone.parentId];
      const { angle: parentRestAngle } = getBoneRestMetrics(parentDef);
      const parentBindInv = invertMat2D(parentWorld.bindMat);
      const localHead = transformPoint(parentBindInv, bone.restHead);
      worldHead = transformPoint(parentWorld.worldMat, localHead);
      const localRestAngle = normalizeAngle(restAngle - parentRestAngle);
      worldAngle = parentWorld.worldAngle + localRestAngle + angleOffset;
    }

    const worldMat = composeMat2D(worldHead, worldAngle, sx, sy);
    const worldTail = transformPoint(worldMat, { x: length, y: 0 });
    const skinMat = mulMat2D(worldMat, invertMat2D(bindMat));

    result[bone.id] = {
      id: bone.id,
      worldHead,
      worldTail,
      worldAngle,
      length: length * sx,
      worldMat,
      bindMat,
      skinMat,
      skinAngle: normalizeAngle(worldAngle - restAngle),
      skinTx: skinMat[4],
      skinTy: skinMat[5],
      skinScaleX: sx,
      skinScaleY: sy,
    };
  }

  // Optional 2-bone IK pass on enabled chains (if user is dragging IK or leg pinning)
  // Note: when IK is enabled, IK targets are stored in pose.ikTargets.
  // However, presets/FK animations drive angles directly unless IK override is active.
  void pinFeetToFloor;
  void floorY;

  return result;
}

/**
 * Solves 2-bone analytical IK for a single chain and updates pose.angles in-place
 * on a cloned PoseState.
 */
export function applyTwoBoneIK(
  bones: BoneDef[],
  pose: PoseState,
  chainId: IKChainId,
  target: Vec2
): PoseState {
  const chain = IK_CHAINS[chainId];
  const byId = Object.fromEntries(bones.map((b) => [b.id, b])) as Record<BoneId, BoneDef>;

  const upperDef = byId[chain.upperBone];
  const lowerDef = byId[chain.lowerBone];
  const worldBefore = solveFK(bones, pose);

  const upperWorld = worldBefore[chain.upperBone];
  const parentId = upperDef.parentId;
  const parentWorldAngle = parentId ? worldBefore[parentId].worldAngle : 0;
  const parentRestAngle = parentId ? getBoneRestMetrics(byId[parentId]).angle : 0;

  const { length: L1Base, angle: upperRestAngle } = getBoneRestMetrics(upperDef);
  const { length: L2Base, angle: lowerRestAngle } = getBoneRestMetrics(lowerDef);

  const L1 = L1Base * (pose.scaleX[chain.upperBone] ?? 1);
  const L2 = L2Base * (pose.scaleX[chain.lowerBone] ?? 1);

  const origin = upperWorld.worldHead;
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const rawDist = Math.hypot(dx, dy);
  const minDist = Math.abs(L1 - L2) + 2;
  const maxDist = L1 + L2 - 0.5;
  const dist = clamp(rawDist, minDist, maxDist);

  const baseAngle = Math.atan2(dy, dx);
  const cosA = clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
  const angleA = Math.acos(cosA);
  const flip = pose.ikFlip[chainId];
  const upperTargetWorldAngle = baseAngle + (flip ? -angleA : angleA);

  const midJoint: Vec2 = {
    x: origin.x + Math.cos(upperTargetWorldAngle) * L1,
    y: origin.y + Math.sin(upperTargetWorldAngle) * L1,
  };

  // Clamped target direction from midJoint
  const clampedTarget: Vec2 =
    rawDist > maxDist && rawDist > 1e-4
      ? {
          x: origin.x + (dx / rawDist) * maxDist,
          y: origin.y + (dy / rawDist) * maxDist,
        }
      : target;

  const lowerTargetWorldAngle = Math.atan2(
    clampedTarget.y - midJoint.y,
    clampedTarget.x - midJoint.x
  );

  const upperLocalRest = normalizeAngle(upperRestAngle - parentRestAngle);
  const lowerLocalRest = normalizeAngle(lowerRestAngle - upperRestAngle);

  const nextUpperAngle = normalizeAngle(
    upperTargetWorldAngle - (parentWorldAngle + upperLocalRest)
  );
  const nextLowerAngle = normalizeAngle(
    lowerTargetWorldAngle - (upperTargetWorldAngle + lowerLocalRest)
  );

  return {
    ...pose,
    angles: {
      ...pose.angles,
      [chain.upperBone]: nextUpperAngle,
      [chain.lowerBone]: nextLowerAngle,
    },
    ikTargets: {
      ...pose.ikTargets,
      [chainId]: { ...target },
    },
  };
}

/**
 * Updates pose.ikTargets to match the current FK end-effector (wrist/ankle) world positions.
 */
export function syncIKTargetsFromPose(bones: BoneDef[], pose: PoseState): PoseState {
  const world = solveFK(bones, pose);
  return {
    ...pose,
    ikTargets: {
      arm_l: { ...world.forearm_l.worldTail },
      arm_r: { ...world.forearm_r.worldTail },
      leg_l: { ...world.shin_l.worldTail },
      leg_r: { ...world.shin_r.worldTail },
    },
  };
}

/**
 * Solves IK for all enabled chains (useful when dragging Root with Pin Feet enabled).
 */
export function solvePinnedChains(
  bones: BoneDef[],
  pose: PoseState,
  chainsToSolve: IKChainId[]
): PoseState {
  let current = pose;
  for (const cid of chainsToSolve) {
    if (current.ikEnabled[cid]) {
      current = applyTwoBoneIK(bones, current, cid, current.ikTargets[cid]);
    }
  }
  return current;
}
