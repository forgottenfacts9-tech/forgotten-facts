// Minimal stickman puppet (SVG). Joint coordinates are relative to the hips.
(function (root) {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var KEYS = ["hips","chest","neck","head","shR","elR","haR","shL","elL","haL","hipR","knR","ftR","hipL","knL","ftL"];
  function mk(tag, a) {
    var n = document.createElementNS(NS, tag);
    for (var k in a) n.setAttribute(k, a[k]);
    return n;
  }
  function P(p) { return p[0].toFixed(1) + " " + p[1].toFixed(1); }

  function create(mount, o) {
    o = o || {};
    var puppet = {
      cx: o.cx == null ? 960 : o.cx,
      ground: o.ground == null ? 900 : o.ground,
      headR: o.headR || 46,
      strokeWidth: o.strokeWidth || 6,
      parts: {}, joints: {}, hands: {}
    };
    var svg = mount.ownerSVGElement || mount;
    var attrs = {
      fill: "none", stroke: o.color || "#333", "stroke-width": puppet.strokeWidth,
      "stroke-linecap": "round", "stroke-linejoin": "round"
    };
    if (o.boil === "boil" && root.InkTheater) {
      attrs.filter = "url(#" + root.InkTheater.ensureBoilFilter(svg) + ")";
    }
    puppet.outer = mk("g", {});
    puppet.ink = mk("g", attrs);
    puppet.outer.appendChild(puppet.ink);
    mount.appendChild(puppet.outer);

    ["torso","shoulders","armR","armL","legR","legL","head"].forEach(function (n) {
      var p = mk("path", { pathLength: 1 });
      puppet.parts[n] = p; puppet.ink.appendChild(p);
    });

    // Face details are separate SVG elements so expressions can animate without redrawing the body.
    // Visible joint nodes keep elbows, knees and shoulders connected during rig motion.
    ["shR","elR","shL","elL","knR","knL"].forEach(function (key) {
      var joint = mk("circle", { cx: 0, cy: 0, r: key.indexOf("sh")===0 ? 5 : 4,
        fill: o.color || "#333", stroke: "none" });
      puppet.joints[key] = joint; puppet.ink.appendChild(joint);
    });

    ["haR","haL"].forEach(function (key) {
      var hand = mk("g", { fill: "none", stroke: o.color || "#333", "stroke-width": Math.max(2.5, puppet.strokeWidth * .48), "stroke-linecap": "round", "stroke-linejoin":"round" });
      // Five articulated fingers, each drawn as two phalange segments.
      for (var fi=0; fi<5; fi++) hand.appendChild(mk("path", { d: "M0 0 l0 0 l0 0" }));
      puppet.hands[key] = hand; puppet.ink.appendChild(hand);
    });
    puppet.feet = {};
    ["ftR","ftL"].forEach(function(key){var foot=mk("path",{d:"M0 0 q8 2 17 0",fill:"none",stroke:o.color||"#333","stroke-width":puppet.strokeWidth+1,"stroke-linecap":"round"});puppet.feet[key]=foot;puppet.ink.appendChild(foot);});

    puppet.face = mk("g", { fill: "none", stroke: o.color || "#333", "stroke-width": Math.max(3, puppet.strokeWidth *  0.62), "stroke-linecap": "round" });
    puppet.leftEye = mk("circle", { cx: -17, cy: -190, r: 4, fill: o.color || "#333", stroke: "none" });
    puppet.rightEye = mk("circle", { cx: 17, cy: -190, r: 4, fill: o.color || "#333", stroke: "none" });
    puppet.leftBrow = mk("path", { d: "M-29 -204 Q-17 -211 -5 -204" });
    puppet.rightBrow = mk("path", { d: "M5 -204 Q17 -211 29 -204" });
    puppet.mouth = mk("path", { d: "M-13 -164 Q0 -158 13 -164" });
    puppet.face.appendChild(puppet.leftBrow); puppet.face.appendChild(puppet.rightBrow);
    puppet.face.appendChild(puppet.leftEye); puppet.face.appendChild(puppet.rightEye); puppet.face.appendChild(puppet.mouth);
    puppet.ink.appendChild(puppet.face);
    puppet.talk = function (tl, start, duration) {
      var end = start + Math.max(0.3, duration), t = start + 0.08;
      while (t < end - 0.08) {
        tl.to(puppet.mouth, { attr: { d: "M-13 -164 Q0 -145 13 -164" }, duration: 0.09, ease: "none" }, t);
        tl.to(puppet.mouth, { attr: { d: "M-13 -164 Q0 -158 13 -164" }, duration: 0.10, ease: "none" }, t + 0.09);
        t += 0.22;
      }
      return puppet;
    };

    puppet.setPose = function (po) {
      puppet._lastPose = po;
      for (var i = 0; i < KEYS.length; i++) if (!po[KEYS[i]]) return;
      var r = puppet.headR, c = [po.head[0], po.head[1] - (r - 46)];
      var pt = puppet.parts;
      pt.torso.setAttribute("d", "M " + P(po.hipL) + " L " + P(po.hips) + " L " + P(po.hipR) +
        " M " + P(po.hips) + " L " + P(po.chest) + " L " + P(po.neck));
      pt.shoulders.setAttribute("d", "M " + P(po.shL) + " L " + P(po.neck) + " L " + P(po.shR));
      pt.armR.setAttribute("d", "M " + P(po.shR) + " L " + P(po.elR) + " L " + P(po.haR));
      pt.armL.setAttribute("d", "M " + P(po.shL) + " L " + P(po.elL) + " L " + P(po.haL));
      pt.legR.setAttribute("d", "M " + P(po.hipR) + " L " + P(po.knR) + " L " + P(po.ftR));
      pt.legL.setAttribute("d", "M " + P(po.hipL) + " L " + P(po.knL) + " L " + P(po.ftL));
      pt.head.setAttribute("d", "M " + (c[0]-r).toFixed(1) + " " + c[1].toFixed(1) +
        " a " + r + " " + r + " 0 1 0 " + (2*r) + " 0 a " + r + " " + r + " 0 1 0 " + (-2*r) + " 0");
      ["elR","elL","knR","knL","shR","shL"].forEach(function (key) {
        puppet.joints[key].setAttribute("cx", po[key][0]); puppet.joints[key].setAttribute("cy", po[key][1]);
      });
      ["haR","haL"].forEach(function (key) {
        var hand = puppet.hands[key], hp = po[key], sign = key === "haR" ? 1 : -1;
        hand.setAttribute("transform", "translate(" + hp[0] + " " + hp[1] + ")");
        Array.prototype.forEach.call(hand.children, function (finger, fi) {
          var spread=(fi-2)*5, curl=(po.fingers&&po.fingers[key]&&po.fingers[key][fi])||0;
          var length=fi===0?13:(fi===4?15:19);
          finger.setAttribute("d", "M0 0 l"+(sign*(length*.55))+" "+(spread-5+curl*.35)+" l"+(sign*(length*.45))+" "+(spread-5+curl));
        });
      });
      ["ftR","ftL"].forEach(function(key){var fp=po[key];puppet.feet[key].setAttribute("d","M "+fp[0]+" "+fp[1]+" q "+(key==="ftR"?10:-10)+" 5 "+(key==="ftR"?20:-20)+" 0");});
      var face = po.face || {}, eyes = face.eyes || "normal", mouth = face.mouth || "flat";
      var eyeR = eyes === "wide" ? 6 : (eyes === "narrow" ? 2.5 : (eyes === "closed" ? 1 : 4));
      puppet.leftEye.setAttribute("r", eyeR); puppet.rightEye.setAttribute("r", eyeR);
      var mouthPaths = { flat:"M-13 -164 Q0 -164 13 -164", smile:"M-13 -164 Q0 -150 13 -164", small_o:"M-7 -166 a7 9 0 1 0 14 0 a7 9 0 1 0 -14 0", frown:"M-13 -154 Q0 -169 13 -154" };
      puppet.mouth.setAttribute("d", mouthPaths[mouth] || mouthPaths.flat);
      var brow = face.brows || "normal";
      puppet.leftBrow.setAttribute("d", brow === "raised" ? "M-29 -211 Q-17 -224 -5 -211" : "M-29 -204 Q-17 -211 -5 -204");
      puppet.rightBrow.setAttribute("d", brow === "raised" ? "M5 -211 Q17 -224 29 -211" : "M5 -204 Q17 -211 29 -204");
      var headAngle = Number(face.headAngle || 0);
      pt.head.setAttribute("transform", "rotate(" + headAngle + " " + c[0] + " " + c[1] + ")");
      puppet.face.setAttribute("transform", "rotate(" + headAngle + " 0 -182)");
    };
    puppet.lifeMotion = function (tl, start, duration) {
      // Subtle breathing plus periodic blinks; applied on a separate SVG layer from pose changes.
      puppet.ink.style.transformBox = "fill-box";
      puppet.ink.style.transformOrigin = "50% 52%";
      tl.to(puppet.ink, { scaleY: 1.012, duration: 1.7, ease: "sine.inOut", yoyo: true, repeat: Math.max(0, Math.floor(duration/3.4)-1) }, start);
      puppet.face.style.transformBox = "fill-box";
      puppet.face.style.transformOrigin = "50% 50%";
      tl.to(puppet.face, { scaleY: 0.12, duration: 0.075, yoyo: true, repeat: Math.max(0, Math.floor(duration/3.2)-1), repeatDelay: 3.1, ease: "power1.inOut" }, start + 1.2);
    };
    puppet.talkWords = function (tl, words, sceneStart) {
      // Approximate text-to-viseme mapping. This is not phoneme extraction; it
      // gives varied mouth silhouettes synchronized to actual word timestamps.
      var shapes = {
        open: "M-13 -164 Q0 -139 13 -164 Q0 -151 -13 -164",
        wide: "M-15 -164 Q0 -151 15 -164",
        round: "M-8 -166 a8 10 0 1 0 16 0 a8 10 0 1 0 -16 0",
        closed: "M-13 -164 Q0 -164 13 -164"
      };
      (words || []).forEach(function (w) {
        var text = String(w.text || "").toLowerCase();
        var shape = /[ou]/.test(text) ? shapes.round : (/[iy]/.test(text) ? shapes.wide : (/[bmp]/.test(text) ? shapes.closed : shapes.open));
        var t = sceneStart + Number(w.offset || 0), d = Math.max(0.07, Math.min(0.32, Number(w.duration || 0.12)));
        tl.set(puppet.mouth, { attr: { d: shape } }, t);
        tl.to(puppet.mouth, { attr: { d: shapes.closed }, duration: Math.max(0.04, d*0.18), ease: "none" }, t + d*0.82);
      });
    };

    puppet.talkVisemes = function (tl, words, sceneStart) {
      var shapes = {closed:"M-13 -164 Q0 -164 13 -164", open:"M-13 -164 Q0 -139 13 -164", wide:"M-16 -164 Q0 -154 16 -164", round:"M-8 -166 a8 10 0 1 0 16 0 a8 10 0 1 0 -16 0", teeth:"M-13 -164 Q0 -153 13 -164 M-8 -159h16", tongue:"M-12 -164 Q0 -145 12 -164", neutral:"M-13 -164 Q0 -161 13 -164"};
      (words||[]).forEach(function(w){ (w.visemes||[]).forEach(function(v){ var t=sceneStart+Number(v.at||0), d=Math.max(.035,Number(v.dur||.07)); tl.set(puppet.mouth,{attr:{d:shapes[v.shape]||shapes.neutral}},t); tl.to(puppet.mouth,{attr:{d:shapes.neutral},duration:Math.min(.04,d*.2),ease:"none"},t+Math.max(0,d-.04)); }); });
      return puppet;
    };
    puppet.place = function (groundY, rootY) {
      puppet.outer.setAttribute("transform",
        "translate(" + puppet.cx + "," + (puppet.ground - (groundY || 262) + (rootY || 0)) + ")");
    };

    // Draw-on animation. Returns the time at which drawing is finished.
    puppet.drawIn = function (tl, opts) {
      opts = opts || {};
      var start = opts.start || 0, step = 0.12, dur = 0.35, i = 0;
      for (var n in puppet.parts) {
        var el = puppet.parts[n];
        el.style.strokeDasharray = "1";
        el.style.strokeDashoffset = "1";
        tl.to(el, { strokeDashoffset: 0, duration: dur, ease: "power1.inOut" }, start + i * step);
        i++;
      }
      return start + (i - 1) * step + dur;
    };

    return puppet;
  }
  // V14 bridge: keep the Director/Mocap pose contract, render through the V13 articulated rig.
  function createV14(mount, o) {
    o = o || {};
    if (!root.InkRigV13 || typeof root.InkRigV13.create !== "function") {
      throw new Error("V14 requires character-rig-v13.js to load before ink-puppet.js");
    }
    var puppet = create(mount, o); // preserves talk/lip-sync/lifecycle API compatibility
    puppet.ink.style.display = "none";
    var rig = root.InkRigV13.create(puppet.outer, {
      skin: o.skin || "#f3d4ae", cloth: o.cloth || o.color || "#b8793e",
      ink: o.ink || "#25211e"
    });
    rig.svg.setAttribute("transform", "scale(1.02)");
    puppet.rig = rig;
    function angle(a, b) {
      return Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI;
    }
    function safePoint(po, key, fallback) { return po[key] || fallback; }
    puppet.setPose = function (po) {
      if (!po) return puppet;
      puppet._lastPose = po;
      var shR=safePoint(po,"shR",[52,-140]), elR=safePoint(po,"elR",[64,-58]), haR=safePoint(po,"haR",[72,26]);
      var shL=safePoint(po,"shL",[-52,-140]), elL=safePoint(po,"elL",[-64,-58]), haL=safePoint(po,"haL",[-72,26]);
      var hipR=safePoint(po,"hipR",[26,-6]), knR=safePoint(po,"knR",[32,120]), ftR=safePoint(po,"ftR",[40,262]);
      var hipL=safePoint(po,"hipL",[-26,-6]), knL=safePoint(po,"knL",[-32,120]), ftL=safePoint(po,"ftL",[-40,262]);
      var f=po.face||{}, mouth={flat:"neutral",smile:"happy",open:"surprised",small_o:"surprised",frown:"sad"};
      rig.pose({
        armR:{angle:angle(shR,elR)-25.9,elbow:angle(elR,haR)-angle(shR,elR)+19.4},
        armL:{angle:angle(shL,elL)+25.9,elbow:angle(elL,haL)-angle(shL,elL)-19.4},
        legR:{angle:angle(hipR,knR)-6.0,knee:angle(knR,ftR)-angle(hipR,knR)+3.6},
        legL:{angle:angle(hipL,knL)+6.0,knee:angle(knL,ftL)-angle(hipL,knL)-3.6},
        head:Number((f.headAngle)||0), torso:angle(safePoint(po,"hips",[0,0]),safePoint(po,"chest",[0,-88])) * 0.12,
        expression: mouth[f.mouth] || (f.eyes==="wide" ? "surprised" : "neutral"),
        x: Number(po.rootX||0), y: 0
      });
      // Apply finger curl values if supplied by mocap/pose data.
      ["armL","armR"].forEach(function(side){
        var hand=rig.limbs[side] && rig.limbs[side].hand;
        var vals=po.fingers && po.fingers[side==="armL"?"haL":"haR"];
        if(hand && vals) hand.querySelectorAll("path").forEach(function(node,i){
          node.setAttribute("transform","rotate("+Number(vals[i]||0)+")");
        });
      });
      return puppet;
    };
    puppet.talk = function(tl,start,duration) {
      var end=start+Math.max(.3,duration), t=start+.08;
      while(t<end-.08){
        tl.to({}, {duration:.09,onStart:function(){rig.setExpression("surprised");}},t);
        tl.to({}, {duration:.10,onStart:function(){rig.setExpression("neutral");}},t+.09);
        t+=.22;
      }
      return puppet;
    };
    puppet.talkWords = function(tl,words,sceneStart) {
      (words||[]).forEach(function(w){var txt=String(w.text||"").toLowerCase();
        var ex=/[ou]/.test(txt)?"surprised":(/[iy]/.test(txt)?"happy":"neutral");
        tl.to({}, {duration:Math.max(.07,Number(w.duration||.12)),onStart:function(){rig.setExpression(ex);}},sceneStart+Number(w.offset||0));
      }); return puppet;
    };
    puppet.talkVisemes = puppet.talkWords;
    puppet.lifeMotion = function(tl,start,duration){
      tl.to(rig.layers.torso,{scaleY:1.018,duration:1.7,ease:"sine.inOut",yoyo:true,repeat:Math.max(0,Math.floor(duration/3.4)-1)},start);
      tl.to(rig.head,{scaleY:.96,duration:.075,yoyo:true,repeat:Math.max(0,Math.floor(duration/3.2)-1),repeatDelay:3.1},start+1.2);
      return puppet;
    };
    puppet.drawIn = function(tl,opts){
      opts=opts||{}; var start=opts.start||0, i=0;
      Object.keys(rig.layers).forEach(function(k){var g=rig.layers[k];
        tl.fromTo(g,{opacity:0},{opacity:1,duration:.18},start+i*.035); i++;
      }); return start+Math.max(0,i-1)*.035+.18;
    };
    puppet.place = function(groundY,rootY){
      puppet.outer.setAttribute("transform","translate("+puppet.cx+","+(puppet.ground-(groundY||262)+(rootY||0))+")");
      return puppet;
    };
    return puppet;
  }
  root.InkPuppet = { create: create, createV14: createV14 };
})(window);
