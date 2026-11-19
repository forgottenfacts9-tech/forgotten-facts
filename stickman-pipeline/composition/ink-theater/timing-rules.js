(function (root) {
  "use strict";
  var rules = {
    shock:       { anticipate: 0.25, overshoot: 0.30, hold: 0.55, shake: true, shakeIntensity: 8 },
    surprise:    { anticipate: 0.15, overshoot: 0.20, hold: 0.40, shake: true, shakeIntensity: 5 },
    wave:        { prepDur: 0.15, waveDur: 0.35, repeats: 3, speedup: 0.82 },
    jump:        { prepDur: 0.25, airDur: 0.35, landDur: 0.30, overshoot: 0.25 },
    doubleTake:  { hold: 0.65, secondShakeAt: 0.30, intensity: 5 },
    comicPause:  { hold: 0.40 },
    quickReact:  { morphDur: 0.18, hold: 0.25 },
    slowRealize: { morphDur: 0.55, hold: 0.50 }
  };
  function get(n) { return rules[n] || { morphDur: 0.3, hold: 0.3 }; }
  function repeatDelay(b, i) { return b * Math.pow(0.82, i); }
  root.TimingRules = { get: get, repeatDelay: repeatDelay, all: rules };
})(window);
