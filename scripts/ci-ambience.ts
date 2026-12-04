/**
 * scripts/ci-ambience.ts
 * StoryKit-এর Set ও FX অনুযায়ী ডাউনলোড ছাড়াই সিনেমাটিক ব্যাকগ্রাউন্ড অ্যাম্বিয়েন্স তৈরি করে।
 */
const SR = 44100;

export type AmbienceKind =
  | 'rain_soft'
  | 'wind_howl'
  | 'night_ambience'
  | 'fire_crackle'
  | 'ocean_waves'
  | 'city_hum'
  | 'underwater_deep'
  | 'void_drone'
  | 'room_tone';

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pink noise generator (সাদা নয়েজের চেয়ে অনেক নরম ও প্রাকৃতিক শোনায়) */
function pinkStep(state: Float32Array, white: number): number {
  state[0] = 0.99886 * state[0] + white * 0.0555179;
  state[1] = 0.99332 * state[1] + white * 0.0750759;
  state[2] = 0.96900 * state[2] + white * 0.1538520;
  state[3] = 0.86650 * state[3] + white * 0.3104856;
  state[4] = 0.55000 * state[4] + white * 0.5329522;
  state[5] = -0.7616 * state[5] - white * 0.0168980;
  const pink = state[0] + state[1] + state[2] + state[3] + state[4] + state[5] + state[6] + white * 0.5362;
  state[6] = white * 0.115926;
  return pink * 0.11;
}

/** সিনের set ও fx দেখে কোন ব্যাকগ্রাউন্ড অ্যাম্বিয়েন্স মানাবে তা ঠিক করে */
export function pickAmbienceForScene(set: string, fx: string[] = []): AmbienceKind {
  const s = set.toLowerCase();
  const f = fx.map((x) => x.toLowerCase());

  if (f.includes('rain') || s === 'rainy_window') return 'rain_soft';
  if (s === 'underwater') return 'underwater_deep';
  if (s === 'beach' || s === 'pier' || s === 'harbor' || s === 'lighthouse') return 'ocean_waves';
  if (s === 'campfire' || s === 'volcano' || s === 'snow_cabin') return 'fire_crackle';
  if (s === 'mountain' || s === 'hill' || s === 'winter_track' || s === 'snow' || s === 'canyon' || s === 'rooftop' || f.includes('wind_lines')) {
    return 'wind_howl';
  }
  if (s === 'forest' || s === 'park' || s === 'field' || s === 'bamboo' || s === 'graveyard' || f.includes('fireflies')) {
    return 'night_ambience';
  }
  if (s === 'street' || s === 'subway' || s === 'highway' || s === 'alley' || s === 'bus_stop' || s === 'platform' || s === 'skyline') {
    return 'city_hum';
  }
  if (s.includes('void') || s === 'mirror_room' || s === 'mirror_fight' || s === 'thought_spiral' || s === 'abyss_edge' || s === 'space') {
    return 'void_drone';
  }
  return 'room_tone';
}

/** নির্দিষ্ট সময়ের জন্য অ্যাম্বিয়েন্স অডিও বাফার তৈরি করে */
export function renderAmbienceBed(kind: AmbienceKind, durationSec: number, seed = 101): Float32Array {
  const n = Math.max(1, Math.floor(durationSec * SR));
  const out = new Float32Array(n);
  const rand = rng(seed);
  const pState = new Float32Array(7);

  let lp1 = 0, lp2 = 0, hp1 = 0, prevX = 0;

  if (kind === 'rain_soft') {
    // নরম বৃষ্টি + দূরের মৃদু ড্রপলেট
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const pink = pinkStep(pState, rand() * 2 - 1);
      // 1800 Hz low-pass এবং 220 Hz high-pass
      lp1 += 0.22 * (pink - lp1);
      hp1 = 0.97 * (hp1 + lp1 - prevX);
      prevX = lp1;
      const swell = 0.85 + 0.15 * Math.sin(2 * Math.PI * 0.14 * t);
      out[i] = hp1 * 0.24 * swell;
    }
    // মাঝে মাঝে কাছের বৃষ্টির ফোঁটা
    let nextDrop = Math.floor(SR * 0.1);
    while (nextDrop < n - SR * 0.05) {
      const f = 1400 + rand() * 2200;
      const g = 0.015 + rand() * 0.025;
      for (let k = 0; k < SR * 0.03 && nextDrop + k < n; k++) {
        const dt = k / SR;
        out[nextDrop + k] += Math.sin(2 * Math.PI * f * dt) * Math.exp(-dt * 140) * g;
      }
      nextDrop += Math.floor(SR * (0.04 + rand() * 0.18));
    }
  } else if (kind === 'wind_howl') {
    // পাহাড় বা শীতের বাতাসের শোঁ শোঁ শব্দ (Resonant sweeping filter)
    let svfLow = 0, svfBand = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const pink = pinkStep(pState, rand() * 2 - 1);
      const fc = 260 + 220 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 0.11 * t + Math.sin(t * 0.37)));
      const f = 2 * Math.sin((Math.PI * Math.min(fc, 1200)) / SR);
      const q = 0.35;
      svfLow += f * svfBand;
      const high = pink - svfLow - q * svfBand;
      svfBand += f * high;
      out[i] = svfBand * 0.22 * (0.7 + 0.3 * Math.sin(t * 0.45));
    }
  } else if (kind === 'ocean_waves') {
    // ঢেউ আসা-যাওয়ার ছন্দ (প্রতি ~৮ সেকেন্ডে একটি ঢেউ)
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const pink = pinkStep(pState, rand() * 2 - 1);
      const wave = Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * 0.12 * t), 2.2);
      const alpha = 0.03 + wave * 0.22;
      lp1 += alpha * (pink - lp1);
      out[i] = lp1 * (0.12 + 0.25 * wave);
    }
  } else if (kind === 'fire_crackle') {
    // উষ্ণ আগুনের আঁচ ও কাঠ ফাটার মৃদু শব্দ
    for (let i = 0; i < n; i++) {
      const pink = pinkStep(pState, rand() * 2 - 1);
      lp1 += 0.025 * (pink - lp1);
      out[i] = lp1 * 0.22;
    }
    let idx = Math.floor(SR * 0.15);
    while (idx < n - 600) {
      const g = 0.04 + rand() * 0.09;
      for (let k = 0; k < 400 && idx + k < n; k++) {
        const dt = k / SR;
        out[idx + k] += (rand() * 2 - 1) * Math.exp(-dt * 180) * g;
      }
      idx += Math.floor(SR * (0.06 + rand() * 0.45));
    }
  } else if (kind === 'night_ambience') {
    // রাতের পরিবেশ + মৃদু ঝিঁঝিঁর সুর
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const pink = pinkStep(pState, rand() * 2 - 1);
      lp1 += 0.05 * (pink - lp1);
      const cricketGate = Math.max(0, Math.sin(2 * Math.PI * 0.42 * t)) > 0.35
        ? Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * 18 * t), 4)
        : 0;
      const cricket = (Math.sin(2 * Math.PI * 4120 * t) + 0.4 * Math.sin(2 * Math.PI * 4280 * t)) * cricketGate * 0.012;
      out[i] = lp1 * 0.11 + cricket;
    }
  } else if (kind === 'city_hum') {
    // দূরের শহরের লো-ফ্রিকোয়েন্সি হাম ও মৃদু রুম টোন
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const pink = pinkStep(pState, rand() * 2 - 1);
      lp1 += 0.03 * (pink - lp1);
      lp2 += 0.015 * (lp1 - lp2);
      const hum = Math.sin(2 * Math.PI * 62 * t) * 0.014 + Math.sin(2 * Math.PI * 124 * t) * 0.008;
      out[i] = lp2 * 0.24 + hum;
    }
  } else if (kind === 'underwater_deep') {
    // পানির নিচের চাপা শব্দ ও বাবল
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const pink = pinkStep(pState, rand() * 2 - 1);
      lp1 += 0.02 * (pink - lp1);
      out[i] = lp1 * 0.28 + Math.sin(2 * Math.PI * 54 * t) * 0.02;
    }
    let b = Math.floor(SR * 0.3);
    while (b < n - SR * 0.2) {
      const f0 = 320 + rand() * 280;
      for (let k = 0; k < SR * 0.08 && b + k < n; k++) {
        const dt = k / SR;
        const f = f0 + dt * 1600;
        out[b + k] += Math.sin(2 * Math.PI * f * dt) * Math.sin((Math.PI * k) / (SR * 0.08)) * 0.025;
      }
      b += Math.floor(SR * (0.5 + rand() * 1.6));
    }
  } else if (kind === 'void_drone') {
    // মনের অন্ধকার / আয়না / সাইকোলজিক্যাল স্পেসের জন্য গভীর শিমার
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const pink = pinkStep(pState, rand() * 2 - 1);
      lp1 += 0.025 * (pink - lp1);
      const breath = 0.65 + 0.35 * Math.sin(2 * Math.PI * 0.09 * t);
      const shimmer =
        (Math.sin(2 * Math.PI * 110 * t) * 0.018 +
         Math.sin(2 * Math.PI * 164.81 * t + Math.sin(t * 0.4)) * 0.012 +
         Math.sin(2 * Math.PI * 220.4 * t) * 0.008) * breath;
      out[i] = lp1 * 0.14 + shimmer;
    }
  } else {
    // room_tone: যেন একেবারে মৃত নীরবতা না লাগে, খুব সূক্ষ্ম ঘরের বাতাস
    for (let i = 0; i < n; i++) {
      const pink = pinkStep(pState, rand() * 2 - 1);
      lp1 += 0.04 * (pink - lp1);
      out[i] = lp1 * 0.075;
    }
  }

  // শুরু ও শেষে ০.৪ সেকেন্ড স্মুথ ফেড
  const fade = Math.min(Math.floor(n / 2), Math.floor(SR * 0.4));
  for (let i = 0; i < fade; i++) {
    const k = i / fade;
    out[i] *= k;
    out[n - 1 - i] *= k;
  }
  return out;
}