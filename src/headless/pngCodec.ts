import fs from 'node:fs';
import zlib from 'node:zlib';

const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

// Precomputed CRC32 table for fast PNG chunk checksums
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type: string, data: Uint8Array): Buffer {
  const len = data.length;
  const out = Buffer.allocUnsafe(12 + len);
  out.writeUInt32BE(len, 0);
  out.write(type, 4, 4, 'ascii');
  Buffer.from(data.buffer, data.byteOffset, data.byteLength).copy(out, 8);
  const crc = crc32(out.subarray(4, 8 + len));
  out.writeUInt32BE(crc, 8 + len);
  return out;
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

export interface DecodedPng {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export function decodePngBuffer(buf: Buffer): DecodedPng {
  if (buf.length < 24 || !buf.subarray(0, 8).equals(PNG_SIG)) {
    throw new Error('Invalid PNG signature');
  }
  let pos = 8;
  let width = 0;
  let height = 0;
  let colorType = 6;
  const idatChunks: Buffer[] = [];

  while (pos + 12 <= buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      colorType = data[9];
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
    pos += 12 + len;
  }

  if (width <= 0 || height <= 0 || idatChunks.length === 0) {
    throw new Error('Corrupt PNG: missing IHDR or IDAT');
  }

  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : 4;
  const stride = width * bpp;
  const rgba = new Uint8ClampedArray(width * height * 4);
  const prevRow = new Uint8Array(stride);
  const curRow = new Uint8Array(stride);

  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const rowStart = y * (stride + 1) + 1;
    for (let i = 0; i < stride; i++) {
      const x = raw[rowStart + i];
      const a = i >= bpp ? curRow[i - bpp] : 0;
      const b = prevRow[i];
      const c = i >= bpp ? prevRow[i - bpp] : 0;
      let val = x;
      if (filter === 1) val = (x + a) & 0xff;
      else if (filter === 2) val = (x + b) & 0xff;
      else if (filter === 3) val = (x + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) val = (x + paeth(a, b, c)) & 0xff;
      curRow[i] = val;
    }

    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      if (bpp === 4) {
        rgba[o] = curRow[x * 4];
        rgba[o + 1] = curRow[x * 4 + 1];
        rgba[o + 2] = curRow[x * 4 + 2];
        rgba[o + 3] = curRow[x * 4 + 3];
      } else {
        rgba[o] = curRow[x * 3];
        rgba[o + 1] = curRow[x * 3 + 1];
        rgba[o + 2] = curRow[x * 3 + 2];
        rgba[o + 3] = 255;
      }
    }
    prevRow.set(curRow);
  }

  return { width, height, data: rgba };
}

export function decodePngFile(filePath: string): DecodedPng {
  const buf = fs.readFileSync(filePath);
  return decodePngBuffer(buf);
}

/**
 * Encodes an RGBA8 Uint8ClampedArray/Uint8Array into a valid transparent PNG Buffer.
 * Uses sub filter (type 1) + fast zlib level 3 for crisp compression in headless batch runs.
 */
export function encodePngBuffer(
  width: number,
  height: number,
  rgba: Uint8ClampedArray | Uint8Array
): Buffer {
  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.allocUnsafe(height * (stride + 1));

  for (let y = 0; y < height; y++) {
    const outRow = y * (stride + 1);
    const inRow = y * stride;
    raw[outRow] = 1; // Sub filter
    for (let i = 0; i < stride; i++) {
      const left = i >= 4 ? rgba[inRow + i - 4] : 0;
      raw[outRow + 1 + i] = (rgba[inRow + i] - left) & 0xff;
    }
  }

  const compressed = zlib.deflateSync(raw, { level: 3 });

  return Buffer.concat([
    PNG_SIG,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

export function verifyPngBuffer(buf: Buffer): {
  valid: boolean;
  width: number;
  height: number;
  opaquePixels: number;
  error?: string;
} {
  try {
    if (buf.length < 64) {
      return { valid: false, width: 0, height: 0, opaquePixels: 0, error: 'File too small (<= 64 bytes)' };
    }
    const decoded = decodePngBuffer(buf);
    let opaquePixels = 0;
    const d = decoded.data;
    for (let i = 3; i < d.length; i += 4) {
      if (d[i] > 8) opaquePixels++;
    }
    return {
      valid: decoded.width > 0 && decoded.height > 0,
      width: decoded.width,
      height: decoded.height,
      opaquePixels,
    };
  } catch (err) {
    return {
      valid: false,
      width: 0,
      height: 0,
      opaquePixels: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
