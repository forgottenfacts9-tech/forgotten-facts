import { BONE_INDEX_MAP, BONE_ORDER } from './defaultRig';
import {
  renderFacePatchCanvas,
  renderHandGestureCanvas,
  renderPartnerCanvas,
  renderPropCanvas,
} from './faceAndHandRenderer';
import { clamp } from './kinematics';
import {
  BoneId,
  CharacterAssets,
  CharacterVariant,
  LayerId,
  LayerMesh,
  LayerZConfig,
  PoseState,
  WorldBoneTransform,
} from './types';

const VERTEX_SHADER_SRC = `#version 300 es
precision highp float;

layout(location = 0) in vec2 a_pos;
layout(location = 1) in vec2 a_uv;
layout(location = 2) in float a_alpha;

uniform vec2 u_resolution;
uniform vec2 u_pan;
uniform float u_zoom;

out vec2 v_uv;
out float v_alpha;

void main() {
  vec2 screenPos = a_pos * u_zoom + u_pan;
  vec2 clip = (screenPos / u_resolution) * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  v_uv = a_uv;
  v_alpha = a_alpha;
}
`;

const FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;
in float v_alpha;
uniform sampler2D u_tex;
uniform vec3 u_tint;
uniform float u_alpha;

out vec4 outColor;

void main() {
  vec4 tex = texture(u_tex, v_uv);
  float a = tex.a * u_alpha * v_alpha;
  if (a < 0.004) discard;
  outColor = vec4(tex.rgb * u_tint * u_alpha * v_alpha, a);
}
`;

interface DualQuat {
  w: number;
  z: number;
  dx: number;
  dy: number;
  hasScale: boolean;
  mat: [number, number, number, number, number, number];
}

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile error: ${log}`);
  }
  return shader;
}

export function buildBoneDualQuats(
  worldTransforms: Record<BoneId, WorldBoneTransform>
): DualQuat[] {
  return BONE_ORDER.map((id) => {
    const wt = worldTransforms[id];
    const halfAngle = wt.skinAngle * 0.5;
    const w = Math.cos(halfAngle);
    const z = Math.sin(halfAngle);
    const tx = wt.skinTx;
    const ty = wt.skinTy;
    const dx = 0.5 * (tx * w + ty * z);
    const dy = 0.5 * (ty * w - tx * z);
    const hasScale =
      Math.abs(wt.skinScaleX - 1) > 0.005 || Math.abs(wt.skinScaleY - 1) > 0.005;
    return {
      w,
      z,
      dx,
      dy,
      hasScale,
      mat: wt.skinMat,
    };
  });
}

export function skinMeshVertices(
  mesh: LayerMesh,
  dqs: DualQuat[],
  outBuffer: Float32Array,
  hideBoneIdx = -1
): void {
  const verts = mesh.vertices;
  for (let i = 0; i < verts.length; i++) {
    const v = verts[i];
    const off = i * 5;
    const dq0 = dqs[v.b0];

    let rx: number;
    let ry: number;

    if (v.w1 < 0.001) {
      const m = dq0.mat;
      rx = m[0] * v.x + m[2] * v.y + m[4];
      ry = m[1] * v.x + m[3] * v.y + m[5];
    } else {
      const dq1 = dqs[v.b1];
      if (dq0.hasScale || dq1.hasScale) {
        const m0 = dq0.mat;
        const m1 = dq1.mat;
        const x0 = m0[0] * v.x + m0[2] * v.y + m0[4];
        const y0 = m0[1] * v.x + m0[3] * v.y + m0[5];
        const x1 = m1[0] * v.x + m1[2] * v.y + m1[4];
        const y1 = m1[1] * v.x + m1[3] * v.y + m1[5];
        rx = x0 * v.w0 + x1 * v.w1;
        ry = y0 * v.w0 + y1 * v.w1;
      } else {
        const dot = dq0.w * dq1.w + dq0.z * dq1.z;
        const s = dot < 0 ? -1 : 1;
        const bw = v.w0 * dq0.w + v.w1 * s * dq1.w;
        const bz = v.w0 * dq0.z + v.w1 * s * dq1.z;
        const bdx = v.w0 * dq0.dx + v.w1 * s * dq1.dx;
        const bdy = v.w0 * dq0.dy + v.w1 * s * dq1.dy;
        const len = Math.hypot(bw, bz) || 1;
        const nw = bw / len;
        const nz = bz / len;
        const ndx = bdx / len;
        const ndy = bdy / len;
        const cosT = nw * nw - nz * nz;
        const sinT = 2 * nw * nz;
        const tx = 2 * (ndx * nw - ndy * nz);
        const ty = 2 * (ndy * nw + ndx * nz);
        rx = cosT * v.x - sinT * v.y + tx;
        ry = sinT * v.x + cosT * v.y + ty;
      }
    }

    let vAlpha = 1;
    if (hideBoneIdx >= 0) {
      const hw =
        (v.b0 === hideBoneIdx ? v.w0 : 0) + (v.b1 === hideBoneIdx ? v.w1 : 0);
      if (hw > 0.14) {
        vAlpha = 1 - clamp((hw - 0.14) / 0.24, 0, 1);
      }
    }

    outBuffer[off] = rx;
    outBuffer[off + 1] = ry;
    outBuffer[off + 2] = v.u;
    outBuffer[off + 3] = v.v;
    outBuffer[off + 4] = vAlpha;
  }
}

export function getOrderedLayerIds(layerZ: LayerZConfig): LayerId[] {
  const order: LayerId[] = [];
  if (!layerZ.armLInFront) order.push('arm_l');
  if (!layerZ.armRInFront) order.push('arm_r');
  order.push('leg_l', 'leg_r', 'torso', 'head');
  if (layerZ.armLInFront) order.push('arm_l');
  if (layerZ.armRInFront) order.push('arm_r');
  return order;
}

export class RigWebGLRenderer {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private uResolution: WebGLUniformLocation;
  private uPan: WebGLUniformLocation;
  private uZoom: WebGLUniformLocation;
  private uTex: WebGLUniformLocation;
  private uTint: WebGLUniformLocation;
  private uAlpha: WebGLUniformLocation;

  private textures: Partial<Record<LayerId, WebGLTexture>> = {};
  private vaos: Partial<Record<LayerId, WebGLVertexArrayObject>> = {};
  private vbos: Partial<Record<LayerId, WebGLBuffer>> = {};
  private ebos: Partial<Record<LayerId, WebGLBuffer>> = {};
  private scratchBuffers: Partial<Record<LayerId, Float32Array>> = {};
  private indexCounts: Partial<Record<LayerId, number>> = {};

  private overlayVao: WebGLVertexArrayObject | null = null;
  private overlayVbo: WebGLBuffer | null = null;
  private overlayEbo: WebGLBuffer | null = null;
  private overlayQuadData = new Float32Array(20);
  private overlayTextures: Record<string, WebGLTexture> = {};
  private overlayCanvases: Record<string, HTMLCanvasElement> = {};

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
    });
    if (!gl) {
      throw new Error('WebGL2 is not supported in this browser.');
    }
    this.gl = gl;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
    const program = gl.createProgram()!;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`Program link error: ${gl.getProgramInfoLog(program)}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    this.program = program;
    this.uResolution = gl.getUniformLocation(program, 'u_resolution')!;
    this.uPan = gl.getUniformLocation(program, 'u_pan')!;
    this.uZoom = gl.getUniformLocation(program, 'u_zoom')!;
    this.uTex = gl.getUniformLocation(program, 'u_tex')!;
    this.uTint = gl.getUniformLocation(program, 'u_tint')!;
    this.uAlpha = gl.getUniformLocation(program, 'u_alpha')!;

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    this.overlayVao = gl.createVertexArray()!;
    this.overlayVbo = gl.createBuffer()!;
    this.overlayEbo = gl.createBuffer()!;
    gl.bindVertexArray(this.overlayVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.overlayVbo);
    gl.bufferData(gl.ARRAY_BUFFER, 20 * 4, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.overlayEbo);
    gl.bufferData(
      gl.ELEMENT_ARRAY_BUFFER,
      new Uint16Array([0, 1, 2, 0, 2, 3]),
      gl.STATIC_DRAW
    );
    gl.bindVertexArray(null);
  }

  private drawCanvasQuad(
    key: string,
    canvas: HTMLCanvasElement,
    cx: number,
    cy: number,
    w: number,
    h: number,
    angle: number,
    flipY = false
  ) {
    const gl = this.gl;
    if (!this.overlayVao || !this.overlayVbo) return;

    let tex = this.overlayTextures[key];
    if (!tex) {
      tex = gl.createTexture()!;
      this.overlayTextures[key] = tex;
    }

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const hw = w * 0.5;
    const hh = h * 0.5;
    const d = this.overlayQuadData;

    const v0 = flipY ? 1 : 0;
    const v1 = flipY ? 0 : 1;
    const corners: ReadonlyArray<[number, number, number, number]> = [
      [-hw, -hh, 0, v0],
      [hw, -hh, 1, v0],
      [hw, hh, 1, v1],
      [-hw, hh, 0, v1],
    ];

    for (let i = 0; i < 4; i++) {
      const [lx, ly, u, v] = corners[i];
      d[i * 5] = cx + lx * cos - ly * sin;
      d[i * 5 + 1] = cy + lx * sin + ly * cos;
      d[i * 5 + 2] = u;
      d[i * 5 + 3] = v;
      d[i * 5 + 4] = 1;
    }

    gl.bindVertexArray(this.overlayVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.overlayVbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
  }

  private getOrCreateCanvas(key: string): HTMLCanvasElement {
    let c = this.overlayCanvases[key];
    if (!c) {
      c = document.createElement('canvas');
      this.overlayCanvases[key] = c;
    }
    return c;
  }

  uploadAssets(assets: CharacterAssets) {
    const gl = this.gl;
    const ids: LayerId[] = ['leg_l', 'leg_r', 'torso', 'head', 'arm_l', 'arm_r'];
    for (const id of ids) {
      if (this.textures[id]) {
        gl.deleteTexture(this.textures[id]!);
      }
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        assets.layerCanvases[id]
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.generateMipmap(gl.TEXTURE_2D);
      this.textures[id] = tex;
    }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
  }

  uploadMeshes(meshes: Record<LayerId, LayerMesh>) {
    const gl = this.gl;
    const ids: LayerId[] = ['leg_l', 'leg_r', 'torso', 'head', 'arm_l', 'arm_r'];
    for (const id of ids) {
      const mesh = meshes[id];
      if (!this.vaos[id]) {
        this.vaos[id] = gl.createVertexArray()!;
        this.vbos[id] = gl.createBuffer()!;
        this.ebos[id] = gl.createBuffer()!;
      }

      const vao = this.vaos[id]!;
      const vbo = this.vbos[id]!;
      const ebo = this.ebos[id]!;

      const floatBuf = new Float32Array(mesh.vertices.length * 5);
      this.scratchBuffers[id] = floatBuf;
      this.indexCounts[id] = mesh.indices.length;

      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, floatBuf.byteLength, gl.DYNAMIC_DRAW);

      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 8);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 16);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
    }
  }

  clear(width: number, height: number) {
    const gl = this.gl;
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  renderPass(
    meshes: Record<LayerId, LayerMesh>,
    worldTransforms: Record<BoneId, WorldBoneTransform>,
    layerZ: LayerZConfig,
    viewWidth: number,
    viewHeight: number,
    panX: number,
    panY: number,
    zoom: number,
    tint: [number, number, number] = [1, 1, 1],
    alpha = 1,
    pose?: PoseState,
    variant: CharacterVariant = 'tpose'
  ): Partial<Record<LayerId, Float32Array>> {
    const gl = this.gl;
    gl.useProgram(this.program);
    gl.uniform2f(this.uResolution, viewWidth, viewHeight);
    gl.uniform2f(this.uPan, panX, panY);
    gl.uniform1f(this.uZoom, zoom);
    gl.uniform1i(this.uTex, 0);
    gl.uniform3f(this.uTint, tint[0], tint[1], tint[2]);
    gl.uniform1f(this.uAlpha, alpha);

    if (pose?.partner && pose.partner.kind !== 'none' && alpha > 0.9) {
      const pCanvas = this.getOrCreateCanvas('partner');
      renderPartnerCanvas(pCanvas, pose.partner);
      this.drawCanvasQuad(
        'partner',
        pCanvas,
        pose.partner.x,
        pose.partner.y,
        520,
        1040,
        0
      );
    }

    const dqs = buildBoneDualQuats(worldTransforms);
    const orderedIds = getOrderedLayerIds(layerZ);

    for (const id of orderedIds) {
      const mesh = meshes[id];
      const count = this.indexCounts[id] ?? 0;
      const buf = this.scratchBuffers[id];
      const tex = this.textures[id];
      const vao = this.vaos[id];
      const vbo = this.vbos[id];
      if (!mesh || !count || !buf || !tex || !vao || !vbo) continue;

      const customHandR =
        id === 'arm_r' &&
        pose?.handGestureR &&
        pose.handGestureR !== 'default' &&
        variant !== 'back';
      const customHandL =
        id === 'arm_l' &&
        pose?.handGestureL &&
        pose.handGestureL !== 'default' &&
        variant !== 'back';
      const hideBoneIdx = customHandR
        ? BONE_INDEX_MAP.hand_r
        : customHandL
        ? BONE_INDEX_MAP.hand_l
        : -1;

      skinMeshVertices(mesh, dqs, buf, hideBoneIdx);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);

      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);

      if (
        id === 'head' &&
        pose?.face?.active &&
        variant !== 'back' &&
        variant !== 'side'
      ) {
        const hw = worldTransforms.head;
        if (hw) {
          const faceCanvas = this.getOrCreateCanvas('face');
          renderFacePatchCanvas(faceCanvas, pose.face, variant);
          const fcx = hw.worldHead.x + (hw.worldTail.x - hw.worldHead.x) * 0.5;
          const fcy = hw.worldHead.y + (hw.worldTail.y - hw.worldHead.y) * 0.5;
          const fAngle = hw.worldAngle + Math.PI * 0.5;
          const qSize = variant === 'apose' ? 274 : 244;
          this.drawCanvasQuad('face', faceCanvas, fcx, fcy, qSize, qSize, fAngle);
        }
      }

      if (customHandR) {
        const hr = worldTransforms.hand_r;
        if (hr) {
          const hCanvas = this.getOrCreateCanvas('hand_r');
          renderHandGestureCanvas(hCanvas, pose!.handGestureR!);
          const midX = hr.worldHead.x + (hr.worldTail.x - hr.worldHead.x) * 0.42;
          const midY = hr.worldHead.y + (hr.worldTail.y - hr.worldHead.y) * 0.42;
          this.drawCanvasQuad('hand_r', hCanvas, midX, midY, 138, 138, hr.worldAngle);
        }
      }

      if (customHandL) {
        const hl = worldTransforms.hand_l;
        if (hl) {
          const hCanvas = this.getOrCreateCanvas('hand_l');
          renderHandGestureCanvas(hCanvas, pose!.handGestureL!);
          const midX = hl.worldHead.x + (hl.worldTail.x - hl.worldHead.x) * 0.42;
          const midY = hl.worldHead.y + (hl.worldTail.y - hl.worldHead.y) * 0.42;
          this.drawCanvasQuad('hand_l', hCanvas, midX, midY, 138, 138, hl.worldAngle, true);
        }
      }
    }

    if (pose?.prop && pose.prop.kind !== 'none' && alpha > 0.9) {
      const prCanvas = this.getOrCreateCanvas('prop');
      renderPropCanvas(prCanvas, pose.prop);
      const s = (pose.prop.scale ?? 1) * 140;
      this.drawCanvasQuad(
        'prop',
        prCanvas,
        pose.prop.x,
        pose.prop.y,
        s,
        s,
        pose.prop.angle ?? 0
      );
    }

    gl.bindVertexArray(null);
    return this.scratchBuffers;
  }

  dispose() {
    const gl = this.gl;
    Object.values(this.textures).forEach((t) => t && gl.deleteTexture(t));
    Object.values(this.overlayTextures).forEach((t) => t && gl.deleteTexture(t));
    Object.values(this.vaos).forEach((v) => v && gl.deleteVertexArray(v));
    Object.values(this.vbos).forEach((b) => b && gl.deleteBuffer(b));
    Object.values(this.ebos).forEach((b) => b && gl.deleteBuffer(b));
    if (this.overlayVao) gl.deleteVertexArray(this.overlayVao);
    if (this.overlayVbo) gl.deleteBuffer(this.overlayVbo);
    if (this.overlayEbo) gl.deleteBuffer(this.overlayEbo);
    gl.deleteProgram(this.program);
  }
}
