(function (root) {
  "use strict";
  function lerpPose(a, b, t) {
    var out = {};
    for (var k in b) {
      if (Array.isArray(b[k]) && Array.isArray(a[k])) {
        out[k] = [a[k][0]+(b[k][0]-a[k][0])*t, a[k][1]+(b[k][1]-a[k][1])*t];
      } else if (typeof b[k] === "number" && typeof a[k] === "number") {
        out[k] = a[k] + (b[k]-a[k])*t;
      } else if (k === "face" && b[k]) { out[k] = b[k]; }
      else { out[k] = b[k]; }
    }
    return out;
  }
  function computeAntiPose(from, to, s) {
    s = s == null ? 0.15 : s; var anti = {};
    for (var k in from) {
      if (Array.isArray(from[k]) && Array.isArray(to[k]))
        anti[k] = [from[k][0]-(to[k][0]-from[k][0])*s, from[k][1]-(to[k][1]-from[k][1])*s];
      else anti[k] = from[k];
    }
    return anti;
  }
  function computeOvershootPose(from, to, a) {
    a = a == null ? 0.2 : a; var over = {};
    for (var k in to) {
      if (Array.isArray(to[k]) && Array.isArray(from[k]))
        over[k] = [to[k][0]+(to[k][0]-from[k][0])*a, to[k][1]+(to[k][1]-from[k][1])*a];
      else over[k] = to[k];
    }
    return over;
  }
  function applyPose(puppet, pose) {
    puppet.setPose(pose); puppet.place(pose.groundY || 262, pose.rootY || 0);
  }
  function morph(tl, puppet, fromPose, toPose, opts) {
    opts = opts || {}; var dur = opts.dur || 0.3, start = opts.start || 0;
    var ease = opts.ease || "power2.inOut"; var proxy = { u: 0 };
    tl.to(proxy, { u: 1, duration: dur, ease: ease, onUpdate: function () {
      puppet.setPose(lerpPose(fromPose, toPose, proxy.u));
      var gY = toPose.groundY || 262;
      var rY = (fromPose.rootY||0) + proxy.u*((toPose.rootY||0)-(fromPose.rootY||0));
      puppet.place(gY, rY);
    }}, start);
  }
  function anticipate(tl, puppet, fromPose, toPose, opts) {
    opts = opts || {}; var dur = opts.dur || 0.4, start = opts.start || 0;
    var over = opts.overshoot == null ? 0.2 : opts.overshoot;
    var anti = computeAntiPose(fromPose, toPose, 0.2);
    var ov = computeOvershootPose(fromPose, toPose, over);
    morph(tl, puppet, fromPose, anti, {start:start, dur:dur*0.28, ease:"power2.out"});
    morph(tl, puppet, anti, ov, {start:start+dur*0.28, dur:dur*0.5, ease:"power2.in"});
    morph(tl, puppet, ov, toPose, {start:start+dur*0.78, dur:dur*0.22, ease:"power2.out"});
  }
  function playMocap(tl, puppet, clip, opts) {
    opts = opts || {}; var dur = opts.dur || 2, start = opts.start || 0;
    var settleTo = opts.settleTo || null, settleDur = settleTo ? Math.min(dur * 0.3, Math.max(0.08, Number(opts.settleDur) || 0.16)) : 0;
    var proxy = { u: 0 };
    tl.to(proxy, { u: 1, duration: dur, ease: "none", onUpdate: function () {
      var lt = proxy.u*dur;
      var sampleTime = settleTo ? Math.min(lt, Math.max(0, dur-settleDur)) : lt;
      var idx = Math.floor(sampleTime*clip.fps) % clip.frames.length;
      var fr = clip.frames[idx];
      if (settleTo && lt > dur-settleDur) {
        var u = Math.min(1, (lt-(dur-settleDur))/settleDur);
        var blended = lerpPose(fr, settleTo, u);
        puppet.setPose(blended); puppet.place(settleTo.groundY || clip.groundY, blended.rootY || 0);
      } else { puppet.setPose(fr); puppet.place(clip.groundY, fr.rootY || 0); }
    }}, start);
  }
  function holdShake(tl, puppet, pose, opts) {
    opts = opts || {}; var dur = opts.dur || 0.5, start = opts.start || 0;
    var intensity = opts.intensity || 6;
    var proxy = { u: 0 };
    tl.to(proxy, { u:1, duration:dur, ease:"none", onUpdate: function () {
      var tt = proxy.u * dur, k = proxy.u >= 1 ? 0 : 1;
      var dx = (Math.sin(tt*91.7) + Math.sin(tt*57.3 + 1.3)) * 0.25 * intensity * k;
      var dy = Math.sin(tt*73.1 + 0.7) * 0.15 * intensity * k;
      if (puppet.shake) puppet.shake.setAttribute("transform", "translate("+dx+" "+dy+")");
    }}, start);
  }
  root.Transitions = { morph:morph, anticipate:anticipate, playMocap:playMocap, holdShake:holdShake, applyPose:applyPose, lerpPose:lerpPose };
})(window);
