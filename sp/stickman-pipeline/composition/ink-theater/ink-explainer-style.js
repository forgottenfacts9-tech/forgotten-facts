/* Role-specific vector character styling for the user's supplied stickman sheet.
 * Drawn directly on the V14 articulated rig so costume and identity remain visible. */
(function (root) {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var INK = "#171717";
  function el(tag, attrs) {
    var n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }
  function firstPath(group) { return group && group.querySelector("path"); }
  function setPathStyle(group, fill, stroke, width) {
    var p = firstPath(group);
    if (!p) return;
    p.setAttribute("fill", fill);
    p.setAttribute("stroke", stroke || INK);
    p.setAttribute("stroke-width", width || 4);
    p.setAttribute("stroke-linejoin", "round");
    p.setAttribute("stroke-linecap", "round");
  }
  function outlinedLine(parent, d, color, width) {
    parent.appendChild(el("path", { d: d, fill: "none", stroke: INK, "stroke-width": width + 6, "stroke-linecap": "round", "stroke-linejoin": "round" }));
    parent.appendChild(el("path", { d: d, fill: "none", stroke: color, "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round" }));
  }
  function drawAnimal(rig) {
    Object.keys(rig.layers || {}).forEach(function (key) { rig.layers[key].setAttribute("display", "none"); });
    var g = el("g", { class: "dangerous-animal", "aria-label": "dangerous animal" });
    rig.svg.appendChild(g);
    var fur = "#d98b35", cream = "#f6e6c5";
    var tail = el("g", { class: "animal-tail" }); g.appendChild(tail);
    tail.appendChild(el("path", { d: "M-105 -100 Q-158 -128 -169 -81 Q-177 -46 -146 -42", fill: "none", stroke: INK, "stroke-width": 16, "stroke-linecap": "round" }));
    tail.appendChild(el("path", { d: "M-105 -100 Q-158 -128 -169 -81 Q-177 -46 -146 -42", fill: "none", stroke: fur, "stroke-width": 10, "stroke-linecap": "round" }));
    var rearLegs = el("g", { class: "animal-rear-legs" }); g.appendChild(rearLegs);
    var body = el("g", { class: "animal-body" }); g.appendChild(body);
    body.appendChild(el("path", { d: "M-126 -124 Q-68 -181 26 -151 Q82 -145 114 -111 L104 -66 Q42 -34 -60 -48 Q-132 -59 -132 -94Z", fill: fur, stroke: INK, "stroke-width": 7, "stroke-linejoin": "round" }));
    body.appendChild(el("path", { d: "M-83 -65 Q-20 -38 89 -69 Q69 -30 -29 -29 Q-69 -35 -83 -65Z", fill: cream, stroke: INK, "stroke-width": 4, "stroke-linejoin": "round" }));
    var frontLegs = el("g", { class: "animal-front-legs" }); g.appendChild(frontLegs);
    var legDefs = [[-91,-68,-105,72],[-45,-53,-52,78],[48,-55,43,76],[88,-73,101,67]];
    var animalLegs = legDefs.map(function (p, i) {
      var parent = i < 2 ? rearLegs : frontLegs;
      var leg = el("g", { class: "animal-leg animal-leg-" + i }); parent.appendChild(leg);
      outlinedLine(leg, "M"+p[0]+" "+p[1]+" Q"+(p[0]+5)+" "+(p[1]+42)+" "+p[2]+" "+p[3]+" q 10 9 25 0", cream, 14);
      leg.appendChild(el("path", { d: "M"+(p[2]-2)+" "+(p[3]+1)+" q 13 10 28 0", fill: "none", stroke: INK, "stroke-width": 7, "stroke-linecap": "round" }));
      return { node: leg, pivot: [p[0], p[1]] };
    });
    // Head, ears, muzzle, saber teeth, and expressive face.
    var head = el("g", { class: "animal-head" }); g.appendChild(head);
    head.appendChild(el("path", { d: "M51 -133 L42 -180 L83 -158 M101 -143 L126 -175 L128 -130", fill: fur, stroke: INK, "stroke-width": 7, "stroke-linejoin": "round" }));
    head.appendChild(el("circle", { cx: 88, cy: -128, r: 42, fill: fur, stroke: INK, "stroke-width": 7 }));
    head.appendChild(el("path", { d: "M103 -119 Q142 -131 153 -105 Q144 -82 108 -88 Q93 -99 103 -119Z", fill: cream, stroke: INK, "stroke-width": 5 }));
    head.appendChild(el("path", { d: "M116 -106 Q117 -78 127 -69 Q137 -85 134 -107Z M143 -106 Q145 -82 152 -77 Q159 -91 154 -109Z", fill: "#fffdf8", stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" }));
    head.appendChild(el("path", { d: "M113 -96 Q132 -78 150 -98", fill: "none", stroke: "#9f392f", "stroke-width": 7, "stroke-linecap": "round" }));
    head.appendChild(el("circle", { cx: 102, cy: -143, r: 5, fill: INK }));
    // Character-sheet stripes move with the torso.
    ["M-84 -132l-15 36", "M-43 -145l-18 43", "M2 -145l-16 49", "M42 -136l-12 38"].forEach(function (d) {
      body.appendChild(el("path", { d: d, fill: "none", stroke: "#71441f", "stroke-width": 11, "stroke-linecap": "round" }));
    });
    rig.animal = g;
    rig.animalParts = { group: g, body: body, head: head, tail: tail, legs: animalLegs };
    return g;
  }
  function animateAnimal(tl, puppet, beats, start) {
    var parts = puppet && puppet.rig && puppet.rig.animalParts;
    if (!parts || !tl) return puppet;
    var cursor = Number(start) || 0;
    (beats || []).forEach(function (beat) {
      var action = String(beat.action === "mocap" ? (beat.clip || "") : (beat.action || "hold")).toLowerCase();
      var defaultDuration = action === "jump" || action === "leap" ? 0.9 : action === "wave" ? 1.022 : action === "hold" || action === "pose" ? 0.5 : action === "morph" ? 0.3 : action === "anticipate" ? 0.4 : ["walk", "run", "sprint", "flee", "march", "sneak", "hunt", "injured_walk", "shuffle", "backward_walk", "crawl", "climb", "swim", "carry", "haul", "rowing", "sail"].indexOf(action) >= 0 || beat.action === "mocap" ? 2 : 0.8;
      var duration = Math.max(0.12, action === "jump" || action === "leap" || action === "wave" ? defaultDuration : Number(beat.dur) || defaultDuration);
      var isRun = action === "run" || action === "sprint" || action === "flee";
      var isWalk = isRun || ["walk", "march", "sneak", "hunt", "injured_walk", "shuffle", "backward_walk", "crawl"].indexOf(action) >= 0;
      if (isWalk) {
        var step = isRun ? 0.16 : 0.28;
        var amplitude = isRun ? 42 : 27;
        var phase = 0;
        for (var t = cursor; t < cursor + duration - 0.015; t += step, phase++) {
          var sign = phase % 2 === 0 ? 1 : -1;
          parts.legs.forEach(function (leg, i) {
            var angle = [ -amplitude, amplitude, amplitude, -amplitude ][i] * sign;
            tl.to(leg.node, { rotation: angle, svgOrigin: leg.pivot[0] + " " + leg.pivot[1], duration: Math.min(step, cursor + duration - t), ease: "sine.inOut" }, t);
          });
          tl.to(parts.body, { y: isRun ? -7 : -3, duration: step / 2, yoyo: true, repeat: 1, ease: "sine.inOut" }, t);
          tl.to(parts.tail, { rotation: 11 * sign, svgOrigin: "-105 -100", duration: step, ease: "sine.inOut" }, t);
        }
        var settleDur = Math.min(0.14, duration), settleAt = cursor + duration - settleDur;
        parts.legs.forEach(function (leg) { tl.to(leg.node, { rotation: 0, svgOrigin: leg.pivot[0] + " " + leg.pivot[1], duration: settleDur, ease: "power1.out" }, settleAt); });
        tl.to(parts.body, { y: 0, duration: settleDur, ease: "power1.out" }, settleAt);
        tl.to(parts.tail, { rotation: 0, svgOrigin: "-105 -100", duration: settleDur, ease: "power1.out" }, settleAt);
      } else if (action === "jump" || action === "leap") {
        tl.to(parts.group, { y: -42, duration: duration / 2, yoyo: true, repeat: 1, ease: "power1.out" }, cursor);
        tl.to(parts.legs[0].node, { rotation: -24, svgOrigin: parts.legs[0].pivot.join(" "), duration: duration / 2, yoyo: true, repeat: 1 }, cursor);
        tl.to(parts.legs[3].node, { rotation: 24, svgOrigin: parts.legs[3].pivot.join(" "), duration: duration / 2, yoyo: true, repeat: 1 }, cursor);
      } else if (["attack", "fight", "hunt_strike"].indexOf(action) >= 0) {
        tl.to(parts.group, { x: 38, duration: Math.min(0.18, duration / 3), yoyo: true, repeat: 1, ease: "power2.in" }, cursor);
        tl.to(parts.head, { rotation: 12, svgOrigin: "88 -128", duration: Math.min(0.18, duration / 3), yoyo: true, repeat: 1, ease: "power2.in" }, cursor);
      }
      cursor += duration;
    });
    return puppet;
  }
  function enhance(puppet, opts) {
    opts = opts || {};
    var role = String(opts.characterType || "ancient_human").toLowerCase();
    var rig = puppet && puppet.rig;
    if (!rig || !rig.layers) { puppet.characterType = role; return puppet; }
    puppet.characterType = role;
    if (role === "dangerous_animal") { drawAnimal(rig); return puppet; }

    var palette = {
      modern_narrator: { cloth: "#b77b42", trim: "#694628", skin: "#fffdf8" },
      ancient_human: { cloth: "#b77b42", trim: "#694628", skin: "#fffdf8" },
      cave_man: { cloth: "#795238", trim: "#493323", skin: "#fffdf8" },
      hunter: { cloth: "#a06a3d", trim: "#493323", skin: "#fffdf8" },
      old_man: { cloth: "#8a6848", trim: "#554535", skin: "#fffdf8" },
      boy: { cloth: "#b77b42", trim: "#694628", skin: "#fffdf8" },
      girl: { cloth: "#b77b42", trim: "#694628", skin: "#fffdf8" }
    };
    var look = palette[role] || palette.ancient_human;
    var headCircle = rig.layers.head && rig.layers.head.querySelector("circle");
    if (headCircle) { headCircle.setAttribute("fill", look.skin); headCircle.setAttribute("stroke", INK); headCircle.setAttribute("stroke-width", "5"); }
    var neckPath = firstPath(rig.layers.neck);
    if (neckPath) { neckPath.setAttribute("fill", look.skin); neckPath.setAttribute("stroke", INK); neckPath.setAttribute("stroke-width", "4"); }
    setPathStyle(rig.layers.torso, look.cloth, INK, 5);
    var pelvisPath = firstPath(rig.layers.pelvis);
    if (pelvisPath) {
      pelvisPath.setAttribute("d", "M-29 0 Q0 -11 29 0 L36 43 L25 38 L17 48 L8 40 L0 50 L-9 40 L-18 48 L-26 38 L-36 43Z");
      pelvisPath.setAttribute("fill", look.cloth); pelvisPath.setAttribute("stroke", INK); pelvisPath.setAttribute("stroke-width", "5");
    }
    // The reference has bold black limbs and a jagged tunic hem.
    ["arm-L", "arm-R", "leg-L", "leg-R"].forEach(function (name) {
      var group = rig.layers[name];
      if (!group) return;
      group.querySelectorAll("path").forEach(function (p) {
        if (p.getAttribute("fill") === "none") { p.setAttribute("stroke", INK); p.setAttribute("stroke-width", name.indexOf("arm") === 0 ? "15" : "17"); }
      });
      group.querySelectorAll("circle").forEach(function (c) { c.setAttribute("fill", look.skin); c.setAttribute("stroke", INK); c.setAttribute("stroke-width", "3"); });
    });
    // Collar, cross-body strap, and belt are separate costume details.
    var torso = rig.layers.torso;
    torso.appendChild(el("path", { d: "M-12 -77 L0 -57 L12 -77", fill: "none", stroke: look.trim, "stroke-width": 5, "stroke-linejoin": "round" }));
    torso.appendChild(el("path", { d: "M-23 -21 L22 1", fill: "none", stroke: look.trim, "stroke-width": 7, "stroke-linecap": "round", opacity: role === "hunter" || role === "cave_man" ? "1" : "0" }));
    rig.layers.pelvis.appendChild(el("path", { d: "M-26 8 Q0 14 26 8", fill: "none", stroke: look.trim, "stroke-width": 6, "stroke-linecap": "round" }));

    var head = rig.layers.head;
    var face = head && head.querySelector('[data-layer="face"]');
    if (head && (role === "girl" || role === "old_man" || role === "cave_man" || role === "hunter")) {
      var hairColor = role === "old_man" ? "#77736c" : "#493629";
      var hairD = role === "girl"
        ? "M-33 -119 Q-39 -157 0 -157 Q39 -155 34 -116 L29 -99 Q22 -112 23 -129 Q0 -139 -24 -124 L-27 -99Z"
        : "M-32 -128 Q-35 -157 0 -158 Q34 -155 33 -128 L25 -120 Q0 -140 -26 -119Z";
      var hair = el("path", { d: hairD, fill: hairColor, stroke: INK, "stroke-width": 4, "stroke-linejoin": "round" });
      if (face) head.insertBefore(hair, face); else head.appendChild(hair);
      if (role === "old_man") head.appendChild(el("path", { d: "M-23 -103 Q0 -91 23 -103 Q20 -70 0 -63 Q-20 -72 -23 -103Z", fill: "#77736c", stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" }));
    }
    if (role === "hunter" || role === "cave_man") {
      head.appendChild(el("path", { d: "M-31 -137 Q0 -146 31 -137 L29 -128 Q0 -136 -29 -127Z", fill: role === "hunter" ? "#a13f32" : "#6e4b31", stroke: INK, "stroke-width": 3 }));
    }
    if (role === "hunter" || role === "cave_man") {
      var weapon = el("g", { class: "character-spear", transform: "translate(48 -30) rotate(12)" });
      weapon.appendChild(el("path", { d: "M0 0 L0 -172", fill: "none", stroke: INK, "stroke-width": 12, "stroke-linecap": "round" }));
      weapon.appendChild(el("path", { d: "M0 0 L0 -172", fill: "none", stroke: "#76502e", "stroke-width": 7, "stroke-linecap": "round" }));
      weapon.appendChild(el("path", { d: "M0 -174 L-13 -145 L0 -151 L13 -145Z", fill: "#aeb9c0", stroke: INK, "stroke-width": 3, "stroke-linejoin": "round" }));
      rig.svg.appendChild(weapon);
    }
    puppet.roleDecoration = { palette: look, rig: rig };
    return puppet;
  }
  root.InkExplainerStyle = { enhance: enhance, animateAnimal: animateAnimal };
})(window);
