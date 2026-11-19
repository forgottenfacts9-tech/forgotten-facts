// Minimal "ink theater" helpers: hand-drawn boil filter.
(function (root) {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  function ensureBoilFilter(svg, id) {
    id = id || "ink-boil";
    if (svg.querySelector("#" + id)) return id;
    var defs = svg.querySelector("defs");
    if (!defs) { defs = document.createElementNS(NS, "defs"); svg.insertBefore(defs, svg.firstChild); }
    var f = document.createElementNS(NS, "filter");
    f.setAttribute("id", id);
    f.setAttribute("x", "-10%"); f.setAttribute("y", "-10%");
    f.setAttribute("width", "120%"); f.setAttribute("height", "120%");
    var t = document.createElementNS(NS, "feTurbulence");
    t.setAttribute("type", "fractalNoise"); t.setAttribute("baseFrequency", "0.02");
    t.setAttribute("numOctaves", "2"); t.setAttribute("seed", "1"); t.setAttribute("result", "n");
    var a = document.createElementNS(NS, "animate");
    a.setAttribute("attributeName", "seed"); a.setAttribute("values", "1;2;3;4;5");
    a.setAttribute("dur", "0.5s"); a.setAttribute("calcMode", "discrete");
    a.setAttribute("repeatCount", "indefinite");
    t.appendChild(a);
    var d = document.createElementNS(NS, "feDisplacementMap");
    d.setAttribute("in", "SourceGraphic"); d.setAttribute("in2", "n");
    d.setAttribute("scale", "3"); d.setAttribute("xChannelSelector", "R"); d.setAttribute("yChannelSelector", "G");
    f.appendChild(t); f.appendChild(d); defs.appendChild(f);
    return id;
  }
  root.InkTheater = { ensureBoilFilter: ensureBoilFilter };
})(window);
