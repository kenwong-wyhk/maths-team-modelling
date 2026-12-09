/* Moving pictures for Model Workshop 6, The best plan (workshop/06-live.html).

   The Mini Reserve is made up: a small reserve in the style of IMMC 2026 (Etosha National Park).
   Question 1, today: where do our 10 ranger teams go?            PlanDemos.zones, plans, ranked, greedy
   Question 2, next year: how many ranger teams and drones?        PlanDemos.corners, bestCorner, wholePlans, bestWhole
   Question 3: how many staff do we need?                          PlanDemos.staffCurve, halving
   Pictures: PlanDemos.map(el), grid(el), graph(el), curve(el)

   The figures are the ones printed by the coach's script Model Workshop/tools/check_workshop_06.py.
   The checks at the end of this file say so in the browser console if a number here is changed
   by mistake: open the page with ?check at the end of its address. */
var PlanDemos = (function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var BLUE = "#004898", RED = "#d7000f", INK = "#231f20", MUTED = "#6d6e71", FRAME = "#a7a9ac", PAPER = "#f1f2f2", WHITE = "#ffffff";
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Question 1: the Mini Reserve ---------- */
  var ZONES = [
    { key: "A", name: "North Gate", teams: 1, animals: 7, gate: true },
    { key: "B", name: "Big Waterhole", teams: 6, animals: 30 },
    { key: "C", name: "River", teams: 3, animals: 25 },
    { key: "D", name: "Hills", teams: 4, animals: 14 },
    { key: "E", name: "South Gate", teams: 2, animals: 9, gate: true },
    { key: "F", name: "Small Waterhole", teams: 1, animals: 15 }
  ];
  var BUDGET = 10;
  function animalsOf(i, a) { return a ? a[i] : ZONES[i].animals; }
  /* A plan is a list of zone numbers, 0 to 5. Plan number m guards zone i when bit i of m is 1. */
  function plan(m) { var p = []; for (var i = 0; i < 6; i++) if (m >> i & 1) p.push(i); return p; }
  function plans() { var out = []; for (var m = 0; m < 64; m++) out.push(plan(m)); return out; }
  function teams(p) { return p.reduce(function (s, i) { return s + ZONES[i].teams; }, 0); }
  function animals(p, a) { return p.reduce(function (s, i) { return s + animalsOf(i, a); }, 0); }
  function hasGate(p) { return p.some(function (i) { return ZONES[i].gate; }); }
  function letters(p) { return p.map(function (i) { return ZONES[i].key; }).join(", ") || "none"; }
  function names(p) { return p.map(function (i) { return ZONES[i].name; }).join(", ") || "no zones"; }
  /* "ok", "teams" (more than the budget) or "gate" (no gate guarded) */
  function status(p, o) {
    o = o || {};
    if (teams(p) > (o.budget || BUDGET)) return "teams";
    if (o.gateRule !== false && !hasGate(p)) return "gate";
    return "ok";
  }
  /* Allowed plans, most animals first (then fewest teams). */
  function ranked(o) {
    o = o || {};
    return plans().filter(function (p) { return status(p, o) === "ok"; })
      .sort(function (x, y) { return animals(y, o.animals) - animals(x, o.animals) || teams(x) - teams(y); });
  }
  /* Greedy: the gate with the most animals per team first (rule 2), then again and again the zone with
     the most animals per team that still fits. It never goes back. */
  function greedy(a) {
    var per = function (i) { return animalsOf(i, a) / ZONES[i].teams; };
    var gates = [0, 4].sort(function (x, y) { return per(y) - per(x); });
    var p = [gates[0]], used = ZONES[gates[0]].teams, steps = [{ zone: gates[0], fits: true, used: used, why: "gate" }];
    [0, 1, 2, 3, 4, 5].filter(function (i) { return i !== gates[0]; }).sort(function (x, y) { return per(y) - per(x); }).forEach(function (i) {
      var fits = used + ZONES[i].teams <= BUDGET;
      if (fits) { p.push(i); used += ZONES[i].teams; }
      steps.push({ zone: i, fits: fits, used: used });
    });
    return { plan: p.sort(), used: used, steps: steps };
  }

  /* ---------- Questions 2 and 3: ranger teams (x) and drones (y) ---------- */
  var Q2 = { cost: [5, 7], money: 90, people: [5, 2], staff: 60, drones: 8, area: [30, 40] };
  function rules(o) {
    o = o || {};
    var r = [
      { key: "money", a: Q2.cost[0], b: Q2.cost[1], c: o.money === undefined ? Q2.money : o.money },
      { key: "staff", a: Q2.people[0], b: Q2.people[1], c: o.staff === undefined ? Q2.staff : o.staff },
      { key: "drones", a: 0, b: 1, c: o.drones === undefined ? Q2.drones : o.drones }
    ];
    if (o.only) r = r.filter(function (x) { return o.only.indexOf(x.key) >= 0; });
    if (o.minTeams) r.push({ key: "min", a: -1, b: 0, c: -o.minTeams });
    return r;
  }
  function obeys(x, y, rs) { return x >= -1e-9 && y >= -1e-9 && rs.every(function (r) { return r.a * x + r.b * y <= r.c + 1e-9; }); }
  function round9(v) { return Math.round(v * 1e9) / 1e9; }
  function corners(o) {
    var rs = rules(o), lines = [{ a: 1, b: 0, c: 0 }, { a: 0, b: 1, c: 0 }].concat(rs), pts = [];
    for (var i = 0; i < lines.length; i++) for (var j = i + 1; j < lines.length; j++) {
      var L1 = lines[i], L2 = lines[j], det = L1.a * L2.b - L2.a * L1.b;
      if (Math.abs(det) < 1e-12) continue;
      var x = round9((L1.c * L2.b - L2.c * L1.b) / det), y = round9((L1.a * L2.c - L2.a * L1.c) / det);
      if (obeys(x, y, rs) && !pts.some(function (q) { return Math.abs(q[0] - x) < 1e-9 && Math.abs(q[1] - y) < 1e-9; })) pts.push([x, y]);
    }
    return pts;
  }
  function area(x, y, ar) { ar = ar || Q2.area; return round9(ar[0] * x + ar[1] * y); }
  function bestCorner(ar, o) {
    return corners(o).map(function (q) { return { x: q[0], y: q[1], v: area(q[0], q[1], ar) }; })
      .sort(function (p, q) { return q.v - p.v; });
  }
  function wholePlans(o) {
    var rs = rules(o), out = [];
    for (var y = 0; y <= 20; y++) for (var x = 0; x <= 40; x++) if (obeys(x, y, rs)) out.push([x, y]);
    return out;
  }
  function bestWhole(ar, o) {
    return wholePlans(o).map(function (q) { return { x: q[0], y: q[1], v: area(q[0], q[1], ar) }; })
      .sort(function (p, q) { return q.v - p.v || q.x - p.x || q.y - p.y; });
  }
  /* The best whole-number plan for each staff limit from 0 to max. */
  function staffCurve(max) {
    var out = [];
    for (var s = 0; s <= (max || 100); s++) { var b = bestWhole(null, { staff: s })[0]; out.push({ staff: s, v: b.v, x: b.x, y: b.y }); }
    return out;
  }
  /* Fewest staff for a target area, by halving the gap: lo is too few, hi is enough. */
  function halving(target, lo, hi) {
    lo = lo || 0; hi = hi || 100;
    var tries = [];
    while (hi - lo > 1) {
      var mid = Math.floor((lo + hi) / 2), v = bestWhole(null, { staff: mid })[0].v, good = v >= target;
      tries.push({ staff: mid, v: v, good: good });
      if (good) hi = mid; else lo = mid;
    }
    return { need: hi, tries: tries };
  }

  /* ---------- Small helpers ---------- */
  function svg(tag, attrs, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (tag === "text" && attrs.fill) e.style.fill = attrs.fill;   /* live.css colours svg text: set it on the element */
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function clear(g) { while (g.firstChild) g.removeChild(g.firstChild); }
  function ease(p) { return p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }
  function tween(ms, fn, alive, linear) {
    alive = alive || function () { return true; };
    return new Promise(function (done) {
      if (calm || ms <= 0) { fn(1); done(true); return; }
      var t0 = null;
      (function frame(now) {
        if (!alive()) { done(false); return; }
        if (t0 === null) t0 = now;
        var p = Math.max(0, Math.min(1, (now - t0) / ms));
        fn(linear ? p : ease(p));
        if (p < 1) requestAnimationFrame(frame); else done(true);
      })(performance.now());
    });
  }
  function wait(ms, alive) {
    return new Promise(function (done) {
      if (calm) { done(!alive || alive()); return; }
      setTimeout(function () { done(!alive || alive()); }, ms);
    });
  }
  function num(v) { var r = Math.round(v * 10) / 10; return (r % 1 === 0 ? String(r) : r.toFixed(1)).replace("-", "−"); }

  /* ---------- The map of the Mini Reserve ---------- */
  function map(el, o) {
    o = o || {};
    var W = 900, H = 600, X0 = 30, Y0 = 50, CW = 280, CH = 250;
    var box = svg("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Map of the Mini Reserve: six zones, A to F, with the teams each needs and the animals in it" });
    el.appendChild(box);
    var cells = [], tags = [], gAll = svg("g", {});
    box.appendChild(gAll);
    ZONES.forEach(function (z, i) {
      var c = i % 3, r = Math.floor(i / 3), x = X0 + c * CW, y = Y0 + r * CH, g = svg("g", {});
      if (o.click) { g.style.cursor = "pointer"; g.setAttribute("tabindex", "0"); g.setAttribute("role", "button"); }
      var rect = svg("rect", { x: x + 6, y: y + 6, width: CW - 12, height: CH - 12, fill: WHITE, stroke: FRAME, "stroke-width": 2 });
      var ring = svg("rect", { x: x + 1, y: y + 1, width: CW - 2, height: CH - 2, fill: "none", stroke: RED, "stroke-width": 6, opacity: 0 });
      var title = svg("text", { x: x + 22, y: y + 44, "font-size": 27, fill: INK }, z.key + "  " + z.name);
      var big = svg("text", { x: x + 22, y: y + 122, "font-size": 64, fill: BLUE, "font-family": "Oswald, Arial Narrow, sans-serif" }, String(z.animals));
      var word = svg("text", { x: x + 36 + 33 * String(z.animals).length, y: y + 120, "font-size": 23, fill: MUTED }, "animals");
      var dots = svg("g", {});
      for (var k = 0; k < z.teams; k++) dots.appendChild(svg("circle", { cx: x + 34 + k * 32, cy: y + 190, r: 11, fill: INK }));
      var tlab = svg("text", { x: x + 22, y: y + 230, "font-size": 23, fill: MUTED }, z.teams === 1 ? "needs 1 team" : "needs " + z.teams + " teams");
      [rect, title, big, word, dots, tlab, ring].forEach(function (n) { g.appendChild(n); });
      gAll.appendChild(g);
      cells.push({ g: g, rect: rect, ring: ring, title: title, big: big, word: word, dots: dots, tlab: tlab });
      if (o.click) {
        g.addEventListener("click", function () { o.click(i); });
        g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); o.click(i); } });
      }
    });
    /* The fence, with a gap at each gate. */
    var fence = svg("path", { d: "M" + (X0 + 120) + " " + Y0 + " H" + X0 + " V" + (Y0 + 2 * CH) + " H" + (X0 + CW + 120) +
      " M" + (X0 + CW + 160) + " " + (Y0 + 2 * CH) + " H" + (X0 + 3 * CW) + " V" + Y0 + " H" + (X0 + 160), fill: "none", stroke: INK, "stroke-width": 5 });
    box.appendChild(fence);
    [[X0 + 120, Y0], [X0 + 160, Y0], [X0 + CW + 120, Y0 + 2 * CH], [X0 + CW + 160, Y0 + 2 * CH]].forEach(function (p) {
      box.appendChild(svg("rect", { x: p[0] - 5, y: p[1] - 14, width: 10, height: 28, fill: INK }));
    });
    box.appendChild(svg("text", { x: X0 + 140, y: Y0 - 18, "text-anchor": "middle", "font-size": 22, fill: MUTED }, "gate"));
    box.appendChild(svg("text", { x: X0 + CW + 140, y: Y0 + 2 * CH + 40, "text-anchor": "middle", "font-size": 22, fill: MUTED }, "gate"));
    var state = [];
    function paint(i, on, soft) {
      var c = cells[i];
      c.rect.setAttribute("fill", on ? BLUE : soft ? PAPER : WHITE);
      c.rect.setAttribute("stroke", on ? BLUE : FRAME);
      var fg = on ? WHITE : INK;
      c.title.style.fill = fg; c.big.style.fill = on ? WHITE : BLUE; c.word.style.fill = on ? WHITE : MUTED; c.tlab.style.fill = on ? WHITE : MUTED;
      Array.prototype.forEach.call(c.dots.childNodes, function (d) { d.setAttribute("fill", on ? WHITE : INK); });
    }
    function show(p, soft) { for (var i = 0; i < 6; i++) { state[i] = p.indexOf(i) >= 0; paint(i, state[i], soft && soft.indexOf(i) >= 0); } }
    function ring(i) { cells.forEach(function (c, j) { c.ring.setAttribute("opacity", j === i ? 1 : 0); }); }
    function setAnimals(i, n) {
      var c = cells[i], x = X0 + (i % 3) * CW;
      c.big.textContent = String(n); c.word.setAttribute("x", x + 36 + 33 * String(n).length);
    }
    function chosen() { var p = []; for (var i = 0; i < 6; i++) if (state[i]) p.push(i); return p; }
    show([]);
    return { show: show, ring: ring, setAnimals: setAnimals, chosen: chosen, el: box };
  }

  /* ---------- All 64 plans, one tile each ---------- */
  function grid(el) {
    var COLS = 8, TW = 108, TH = 76, GAP = 6, W = COLS * (TW + GAP), H = 8 * (TH + GAP);
    var box = svg("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "All 64 plans for the six zones, one tile each, with the animals each plan keeps safe" });
    el.appendChild(box);
    var tiles = [];
    for (var m = 0; m < 64; m++) {
      var x = (m % COLS) * (TW + GAP) + 3, y = Math.floor(m / COLS) * (TH + GAP) + 3, g = svg("g", { opacity: 0 });
      var rect = svg("rect", { x: x, y: y, width: TW, height: TH, fill: WHITE, stroke: INK, "stroke-width": 2 });
      var lab = svg("text", { x: x + TW / 2, y: y + 25, "text-anchor": "middle", "font-size": 18, fill: MUTED }, plan(m).map(function (i) { return ZONES[i].key; }).join("") || "none");
      var val = svg("text", { x: x + TW / 2, y: y + 60, "text-anchor": "middle", "font-size": 30, fill: INK, "font-family": "Oswald, Arial Narrow, sans-serif" }, "");
      var tg = svg("text", { x: x + TW - 8, y: y + 22, "text-anchor": "end", "font-size": 17, fill: INK }, "");
      g.appendChild(rect); g.appendChild(lab); g.appendChild(val); g.appendChild(tg);
      box.appendChild(g);
      tiles.push({ g: g, rect: rect, lab: lab, val: val, tag: tg });
    }
    function paint(m, look, a) {
      var t = tiles[m], p = plan(m), st = status(p);
      t.g.setAttribute("opacity", 1);
      t.val.textContent = String(animals(p, a));
      t.rect.removeAttribute("stroke-dasharray");
      if (look === "best") {
        t.rect.setAttribute("fill", BLUE); t.rect.setAttribute("stroke", BLUE); t.rect.setAttribute("stroke-width", 2);
        t.val.style.fill = WHITE; t.lab.style.fill = WHITE; t.tag.style.fill = WHITE; return;
      }
      t.lab.style.fill = MUTED; t.tag.style.fill = INK;
      if (st === "teams") { t.rect.setAttribute("fill", PAPER); t.rect.setAttribute("stroke", PAPER); t.val.style.fill = FRAME; t.lab.style.fill = FRAME; }
      else if (st === "gate") { t.rect.setAttribute("fill", WHITE); t.rect.setAttribute("stroke", FRAME); t.rect.setAttribute("stroke-dasharray", "8 6"); t.val.style.fill = FRAME; }
      else { t.rect.setAttribute("fill", WHITE); t.rect.setAttribute("stroke", INK); t.val.style.fill = INK; }
      t.rect.setAttribute("stroke-width", look === "lead" ? 7 : 2);
      if (look === "lead") t.rect.setAttribute("stroke", BLUE);
    }
    function hide() { tiles.forEach(function (t) { t.g.setAttribute("opacity", 0); t.tag.textContent = ""; }); }
    function index(p) { return p.reduce(function (s, i) { return s + (1 << i); }, 0); }
    /* Try every plan in turn, keeping the best allowed plan so far. */
    function scan(ms, alive, onStep, a) {
      hide();
      var lead = -1, leadV = -1, k = 0, per = ms / 64;
      return new Promise(function (done) {
        (function next() {
          if (alive && !alive()) { done(false); return; }
          if (k >= 64) { if (lead >= 0) paint(lead, "best", a); done(true); return; }
          var p = plan(k);
          if (status(p) === "ok" && animals(p, a) > leadV) {
            if (lead >= 0) paint(lead, null, a);
            lead = k; leadV = animals(p, a);
            paint(k, "lead", a);
          } else paint(k, null, a);
          if (onStep) onStep(k + 1, lead >= 0 ? plan(lead) : null);
          k++;
          if (calm || per < 4) next(); else setTimeout(next, per);
        })();
      });
    }
    function showAll(a) { var best = ranked({ animals: a })[0]; for (var m = 0; m < 64; m++) paint(m, m === index(best) ? "best" : null, a); }
    function tag(p, text) { tiles[index(p)].tag.textContent = text; }
    return { scan: scan, showAll: showAll, hide: hide, tag: tag, index: index, el: box };
  }

  /* ---------- The graph of ranger teams (x) and drones (y) ---------- */
  function graph(el, o) {
    o = o || {};
    var W = 1000, H = 640, L = 96, R = 960, T = 30, B = 560, XM = 20, YM = 14;
    var box = svg("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": o.aria || "Graph: ranger teams across, drones up, with the rules as lines" });
    el.appendChild(box);
    function X(x) { return L + x / XM * (R - L); }
    function Y(y) { return B - y / YM * (B - T); }
    var gGrid = svg("g", {}), gRegion = svg("g", {}), gLines = svg("g", {}), gGoal = svg("g", {}), gDots = svg("g", {}), gTop = svg("g", {});
    [gGrid, gRegion, gLines, gGoal, gDots, gTop].forEach(function (g) { box.appendChild(g); });
    for (var gx = 0; gx <= XM; gx += 2) {
      gGrid.appendChild(svg("line", { x1: X(gx), y1: T, x2: X(gx), y2: B, stroke: gx ? PAPER : INK, "stroke-width": gx ? 2 : 1.5 }));
      gGrid.appendChild(svg("text", { x: X(gx), y: B + 32, "text-anchor": "middle", "font-size": 23, fill: MUTED }, String(gx)));
    }
    for (var gy = 0; gy <= YM; gy += 2) {
      gGrid.appendChild(svg("line", { x1: L, y1: Y(gy), x2: R, y2: Y(gy), stroke: gy ? PAPER : INK, "stroke-width": gy ? 2 : 1.5 }));
      gGrid.appendChild(svg("text", { x: L - 14, y: Y(gy) + 8, "text-anchor": "end", "font-size": 23, fill: MUTED }, String(gy)));
    }
    gGrid.appendChild(svg("text", { x: (L + R) / 2, y: B + 68, "text-anchor": "middle", "font-size": 24, fill: INK }, "Ranger teams, x"));
    gGrid.appendChild(svg("text", { x: L + 10, y: T + 26, "font-size": 24, fill: INK }, "Drones, y"));
    /* Cut the box [0, XM] x [0, YM] by each rule a x + b y <= c (the allowed side). */
    function clip(poly, r) {
      var out = [];
      for (var i = 0; i < poly.length; i++) {
        var P = poly[i], Q = poly[(i + 1) % poly.length];
        var fp = r.a * P[0] + r.b * P[1] - r.c, fq = r.a * Q[0] + r.b * Q[1] - r.c;
        if (fp <= 1e-9) out.push(P);
        if ((fp < -1e-9 && fq > 1e-9) || (fp > 1e-9 && fq < -1e-9)) { var t = fp / (fp - fq); out.push([P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])]); }
      }
      return out;
    }
    function region(rs) { var poly = [[0, 0], [XM, 0], [XM, YM], [0, YM]]; rs.forEach(function (r) { poly = clip(poly, r); }); return poly; }
    function pathOf(poly) { return poly.map(function (p, k) { return (k ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1); }).join(" ") + " Z"; }
    var regionPath = svg("path", { d: "", fill: BLUE, opacity: .14 });
    gRegion.appendChild(regionPath);
    /* Where the line a x + b y = c crosses the box. */
    function ends(r) {
      var pts = [];
      if (r.b !== 0) { [0, XM].forEach(function (x) { var y = (r.c - r.a * x) / r.b; if (y >= -1e-9 && y <= YM + 1e-9) pts.push([x, y]); }); }
      if (r.a !== 0) { [0, YM].forEach(function (y) { var x = (r.c - r.b * y) / r.a; if (x >= -1e-9 && x <= XM + 1e-9) pts.push([x, y]); }); }
      pts.sort(function (p, q) { return p[0] - q[0] || p[1] - q[1]; });
      return [pts[0], pts[pts.length - 1]];
    }
    var LABEL = { money: "money: 5x + 7y ≤ 90", staff: "staff: 5x + 2y ≤ 60", drones: "drones: y ≤ 8", min: "teams: x ≥ 10" };
    var SPOT = { money: [14.2, 3.9, "start"], staff: [9.0, 9.4, "start"], drones: [15.2, 8.35, "start"], min: [10.2, 13.2, "start"] };
    var on = [];
    function drawRule(r, ms, alive) {
      var e = ends(r), line = svg("line", { x1: X(e[0][0]), y1: Y(e[0][1]), x2: X(e[1][0]), y2: Y(e[1][1]), stroke: o.light ? FRAME : INK, "stroke-width": o.light ? 2.5 : 3.5 });
      var len = Math.hypot(X(e[1][0]) - X(e[0][0]), Y(e[1][1]) - Y(e[0][1]));
      line.setAttribute("stroke-dasharray", len); line.setAttribute("stroke-dashoffset", len);
      gLines.appendChild(line);
      var s = SPOT[r.key], lab = svg("text", { x: X(s[0]), y: Y(s[1]), "text-anchor": s[2], "font-size": 23, fill: o.light ? MUTED : INK }, LABEL[r.key]);
      lab.setAttribute("opacity", 0);
      gLines.appendChild(lab);
      return tween(ms === undefined ? 900 : ms, function (p) { line.setAttribute("stroke-dashoffset", len * (1 - p)); lab.setAttribute("opacity", p); }, alive);
    }
    /* Show rules (a list of keys) and the region they leave. */
    function setRules(keys, ms, alive, extra) {
      clear(gLines); on = keys.slice();
      var rs = rules(extra).filter(function (r) { return keys.indexOf(r.key) >= 0; });
      var pr = Promise.resolve(true);
      rs.forEach(function (r) { drawRule(r, 0); });
      regionPath.setAttribute("d", rs.length ? pathOf(region(rs)) : "");
      return pr;
    }
    function addRule(key, ms, alive, extra) {
      if (on.indexOf(key) >= 0) return Promise.resolve(true);
      on.push(key);
      var rs = rules(extra).filter(function (r) { return on.indexOf(r.key) >= 0; });
      var r = rules(extra).filter(function (x) { return x.key === key; })[0];
      return drawRule(r, ms, alive).then(function (ok) {
        var before = regionPath.getAttribute("opacity");
        regionPath.setAttribute("d", pathOf(region(rs)));
        return tween(500, function (p) { regionPath.setAttribute("opacity", .04 + .1 * p); }, alive).then(function () { regionPath.setAttribute("opacity", before || .14); return ok; });
      });
    }
    /* Corners with their areas for the goal ar = [km2 per team, km2 per drone]. */
    var cornerMarks = [];
    function showCorners(ar, extra) {
      cornerMarks.forEach(function (n) { gTop.removeChild(n); }); cornerMarks = [];
      var bc = bestCorner(ar, extra), top = bc[0].v;
      bc.forEach(function (c) {
        var best = Math.abs(c.v - top) < 1e-9, g = svg("g", {});
        g.appendChild(svg("circle", { cx: X(c.x), cy: Y(c.y), r: best ? 13 : 9, fill: best ? BLUE : WHITE, stroke: best ? WHITE : INK, "stroke-width": 3 }));
        /* Label places for the five corners of the three rules; any other corner gets its label above right. */
        var spot = c.x === 0 && c.y === 0 ? [18, -18, "start"] : c.x === 0 ? [18, 36, "start"] : c.y === 0 ? [-18, -18, "end"]
          : c.x === 6.8 && c.y === 8 ? [-16, 36, "end"] : [18, -18, "start"];
        var lx = X(c.x) + spot[0], ly = Y(c.y) + spot[1];
        g.appendChild(svg("text", { x: lx, y: ly, "text-anchor": spot[2], "font-size": best ? 27 : 23, fill: best ? BLUE : INK },
          "(" + num(c.x) + ", " + num(c.y) + ") " + num(c.v)));
        gTop.appendChild(g); cornerMarks.push(g);
      });
      return bc;
    }
    function clearCorners() { cornerMarks.forEach(function (n) { gTop.removeChild(n); }); cornerMarks = []; }
    /* The goal line: every plan on it watches the same area c. */
    var goalLine = svg("line", { stroke: BLUE, "stroke-width": 4, "stroke-dasharray": "14 10", opacity: 0 });
    var goalLab = svg("text", { "font-size": 23, fill: BLUE });
    gGoal.appendChild(goalLine); gGoal.appendChild(goalLab);
    function goal(ar, c) {
      if (c === null) { goalLine.setAttribute("opacity", 0); goalLab.textContent = ""; return; }
      var r = { a: ar[0], b: ar[1], c: c }, e = ends(r);
      if (!e[0]) { goalLine.setAttribute("opacity", 0); goalLab.textContent = ""; return; }
      goalLine.setAttribute("x1", X(e[0][0])); goalLine.setAttribute("y1", Y(e[0][1]));
      goalLine.setAttribute("x2", X(e[1][0])); goalLine.setAttribute("y2", Y(e[1][1]));
      goalLine.setAttribute("opacity", 1);
      var low = e[0][1] < e[1][1] ? e[0] : e[1];
      goalLab.setAttribute("x", Math.min(R - 96, X(low[0]) + 12)); goalLab.setAttribute("y", Y(low[1]) - 14);
      goalLab.textContent = num(c) + " km²";
    }
    function slideGoal(ar, to, ms, alive, extra) {
      return tween(ms || 2400, function (p) { goal(ar, to * p); }, alive);
    }
    /* Whole-number plans as dots. */
    var dots = {};
    function showDots(extra, look) {
      clear(gDots); dots = {};
      wholePlans(extra).forEach(function (q) {
        var d = svg("circle", { cx: X(q[0]), cy: Y(q[1]), r: 7, fill: look === "plain" ? INK : FRAME });
        gDots.appendChild(d); dots[q[0] + "," + q[1]] = d;
      });
    }
    function dot(x, y, fill, r) { var d = dots[x + "," + y]; if (d) { d.setAttribute("fill", fill); d.setAttribute("r", r || 7); } }
    var marks = [];
    function mark(x, y, text, style) {
      style = style || {};
      var g = svg("g", {});
      if (style.broken) {
        g.appendChild(svg("circle", { cx: X(x), cy: Y(y), r: 15, fill: WHITE, stroke: RED, "stroke-width": 4 }));
        g.appendChild(svg("path", { d: "M" + (X(x) - 8) + " " + (Y(y) - 8) + " L" + (X(x) + 8) + " " + (Y(y) + 8) + " M" + (X(x) + 8) + " " + (Y(y) - 8) + " L" + (X(x) - 8) + " " + (Y(y) + 8), stroke: RED, "stroke-width": 4 }));
      } else g.appendChild(svg("circle", { cx: X(x), cy: Y(y), r: style.r || 14, fill: style.fill || BLUE, stroke: WHITE, "stroke-width": 3 }));
      if (text) {
        var tx = style.at ? X(style.at[0]) : X(x) + (style.left ? -22 : 22), ty = style.at ? Y(style.at[1]) : Y(y) + (style.dy || -18);
        g.appendChild(svg("text", { x: tx, y: ty, "text-anchor": style.left ? "end" : "start", "font-size": 25, fill: style.broken ? RED : style.fill || BLUE }, text));
      }
      gTop.appendChild(g); marks.push(g);
      return g;
    }
    function clearMarks() { marks.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); }); marks = []; }
    function scanDots(ar, extra, ms, alive, onStep) {
      var list = wholePlans(extra), lead = null, k = 0, per = (ms || 2400) / list.length;
      return new Promise(function (done) {
        (function next() {
          if (alive && !alive()) { done(false); return; }
          if (k >= list.length) { done(lead); return; }
          var q = list[k], v = area(q[0], q[1], ar);
          if (!lead || v > lead.v) { if (lead) dot(lead.x, lead.y, BLUE); lead = { x: q[0], y: q[1], v: v }; dot(q[0], q[1], RED, 11); }
          else dot(q[0], q[1], BLUE);
          if (onStep) onStep(k + 1, list.length, lead);
          k++;
          if (calm) next(); else setTimeout(next, per);
        })();
      });
    }
    function reset() { clear(gLines); on = []; regionPath.setAttribute("d", ""); clearCorners(); goal(null, null); clear(gDots); dots = {}; clearMarks(); }
    return { setRules: setRules, addRule: addRule, showCorners: showCorners, clearCorners: clearCorners, goal: goal, slideGoal: slideGoal,
      showDots: showDots, dot: dot, mark: mark, clearMarks: clearMarks, scanDots: scanDots, reset: reset, X: X, Y: Y, el: box };
  }

  /* ---------- The staff curve: the most area for each number of staff ---------- */
  function curve(el, o) {
    o = o || {};
    var W = 1000, H = 600, L = 110, R = 960, T = 50, B = 520, XM = 100, YM = 600;
    var box = svg("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Chart: the most area the reserve can watch for each number of staff" });
    el.appendChild(box);
    function X(s) { return L + s / XM * (R - L); }
    function Y(v) { return B - v / YM * (B - T); }
    var gAx = svg("g", {}), gLine = svg("g", {}), gTop = svg("g", {});
    box.appendChild(gAx); box.appendChild(gLine); box.appendChild(gTop);
    for (var v = 0; v <= YM; v += 100) {
      gAx.appendChild(svg("line", { x1: L, y1: Y(v), x2: R, y2: Y(v), stroke: v ? PAPER : INK, "stroke-width": v ? 2 : 1.5 }));
      gAx.appendChild(svg("text", { x: L - 14, y: Y(v) + 8, "text-anchor": "end", "font-size": 23, fill: MUTED }, String(v)));
    }
    for (var s = 0; s <= XM; s += 10) {
      gAx.appendChild(svg("line", { x1: X(s), y1: B, x2: X(s), y2: B + 8, stroke: INK, "stroke-width": 1.5 }));
      gAx.appendChild(svg("text", { x: X(s), y: B + 34, "text-anchor": "middle", "font-size": 23, fill: MUTED }, String(s)));
    }
    gAx.appendChild(svg("line", { x1: L, y1: T, x2: L, y2: B, stroke: INK, "stroke-width": 1.5 }));
    gAx.appendChild(svg("text", { x: L, y: T - 22, "font-size": 24, fill: INK }, "Area watched each day, km²"));
    gAx.appendChild(svg("text", { x: (L + R) / 2, y: B + 70, "text-anchor": "middle", "font-size": 24, fill: INK }, "Staff (money 90 points, at most 8 drones)"));
    var data = staffCurve(XM);
    var d = "M" + X(0) + " " + Y(0);
    data.forEach(function (p, k) { if (k) d += " L" + X(p.staff).toFixed(1) + " " + Y(data[k - 1].v).toFixed(1) + " L" + X(p.staff).toFixed(1) + " " + Y(p.v).toFixed(1); });
    var path = svg("path", { d: d, fill: "none", stroke: BLUE, "stroke-width": 4, "stroke-linejoin": "round" });
    gLine.appendChild(path);
    var len = 0;
    function draw(ms, alive) {
      len = path.getTotalLength ? path.getTotalLength() : 3000;
      path.setAttribute("stroke-dasharray", len); path.setAttribute("stroke-dashoffset", len);
      return tween(ms || 2000, function (p) { path.setAttribute("stroke-dashoffset", len * (1 - p)); }, alive, true);
    }
    function full() { path.removeAttribute("stroke-dasharray"); path.removeAttribute("stroke-dashoffset"); }
    var cursor = svg("g", {});
    gTop.appendChild(cursor);
    function at(sv) {
      clear(cursor);
      var p = data[sv];
      cursor.appendChild(svg("line", { x1: X(sv), y1: T, x2: X(sv), y2: B, stroke: INK, "stroke-width": 2, "stroke-dasharray": "6 6" }));
      cursor.appendChild(svg("circle", { cx: X(sv), cy: Y(p.v), r: 11, fill: BLUE, stroke: WHITE, "stroke-width": 3 }));
      return p;
    }
    var tline = svg("g", {});
    gTop.appendChild(tline);
    function target(v) {
      clear(tline);
      if (v === null) return;
      tline.appendChild(svg("line", { x1: L, y1: Y(v), x2: R, y2: Y(v), stroke: RED, "stroke-width": 3, "stroke-dasharray": "10 8" }));
      tline.appendChild(svg("text", { x: R, y: Y(v) + 34, "text-anchor": "end", "font-size": 23, fill: INK }, "goal: " + v + " km²"));
    }
    var tries = svg("g", {});
    gTop.appendChild(tries);
    var labelled = [];
    function tryMark(t) {
      var y = Y(t.v);
      tries.appendChild(svg("circle", { cx: X(t.staff), cy: y, r: 10, fill: t.good ? BLUE : WHITE, stroke: t.good ? WHITE : INK, "stroke-width": 3 }));
      /* Label a try only when it is well away from the others, so the numbers do not pile up. */
      if (labelled.every(function (s) { return Math.abs(s - t.staff) >= 5; })) {
        labelled.push(t.staff);
        tries.appendChild(svg("text", { x: X(t.staff) + (t.good ? 0 : 10), y: y + (t.good ? -22 : 40), "text-anchor": "middle", "font-size": 22, fill: t.good ? BLUE : INK }, String(t.staff)));
      }
    }
    function answer(sv) {
      var p = data[sv];
      tries.appendChild(svg("text", { x: X(sv) - 16, y: Y(p.v) - 22, "text-anchor": "end", "font-size": 26, fill: BLUE }, sv + " staff"));
    }
    function clearTries() { clear(tries); labelled = []; }
    function reset() { clear(cursor); target(null); clearTries(); full(); }
    return { draw: draw, full: full, at: at, target: target, tryMark: tryMark, answer: answer, clearTries: clearTries, reset: reset, data: data, el: box };
  }

  /* ---------- Checks: the same figures as check_workshop_06.py ---------- */
  function same(x, want, what) { console.assert(x === want, "PlanDemos: " + what + " is " + x + ", expected " + want); }
  function near(x, want, tol, what) { console.assert(Math.abs(x - want) <= tol, "PlanDemos: " + what + " is " + x + ", expected " + want); }
  function checks() {
    var all = plans();
    same(all.length, 64, "plans");
    same(all.filter(function (p) { return teams(p) <= BUDGET; }).length, 43, "plans within 10 teams");
    var ok = ranked();
    same(ok.length, 30, "allowed plans");
    same(letters(ok[0]) + " " + animals(ok[0]) + " " + teams(ok[0]), "C, D, E, F 63 10", "best plan");
    same(letters(ok[1]) + " " + animals(ok[1]), "A, B, C 62", "second plan");
    same(ok.filter(function (p) { return animals(p) > 61; }).length, 2, "plans with more than 61 animals");
    var g = greedy();
    same(letters(g.plan) + " " + animals(g.plan) + " " + g.used, "A, C, E, F 56 7", "greedy plan");
    same(g.steps.map(function (s) { return ZONES[s.zone].key + (s.fits ? "+" : "-"); }).join(""), "A+F+C+B-E+D-", "greedy steps");
    var nog = ranked({ gateRule: false })[0];
    same(letters(nog) + " " + animals(nog), "B, C, F 70", "best plan without the gate rule");
    var nine = ranked({ budget: 9 })[0];
    same(letters(nine) + " " + animals(nine), "A, C, D, F 61", "best plan with at most 9 teams");
    var a32 = ZONES.map(function (z) { return z.animals; }); a32[1] = 32;
    var r32 = ranked({ animals: a32 });
    same(letters(r32[0]) + " " + animals(r32[0], a32), "A, B, C 64", "recount 32: best");
    same(animals([2, 3, 4, 5], a32), 63, "recount 32: the old best");
    var a31 = a32.slice(); a31[1] = 31;
    same(animals([0, 1, 2], a31) === animals([2, 3, 4, 5], a31), true, "recount 31: a tie");
    var bc = bestCorner();
    same(bc.length, 5, "corners");
    same(bc[0].x + "," + bc[0].y + " " + bc[0].v, "9.6,6 528", "best corner");
    same(bc[1].x + "," + bc[1].y + " " + bc[1].v, "6.8,8 524", "second corner");
    same(bestCorner([30, 42])[0].v === bestCorner([30, 42])[1].v, true, "drone 42 km2: two corners tie");
    same(bestCorner([30, 43])[0].x, 6.8, "drone 43 km2: best corner");
    same(bestCorner([30, 11])[0].x, 12, "drone 11 km2: best corner");
    var r285 = bestCorner([28.5, 40]);
    same(r285[0].x + " " + r285[0].v + " " + r285[1].v, "6.8 513.8 513.6", "ranger team 28.5 km2");
    var wp = wholePlans();
    same(wp.length, 96, "whole-number plans");
    var bw = bestWhole();
    same(bw[0].x + "," + bw[0].y + " " + bw[0].v + "; " + bw[1].x + "," + bw[1].y + " " + bw[1].v, "8,7 520; 9,6 510", "best whole-number plans");
    same(wp.some(function (q) { return q[0] === 10 && q[1] === 6; }), false, "10 teams and 6 drones break a rule");
    var m10 = bestWhole(null, { minTeams: 10 })[0];
    same(m10.x + "," + m10.y + " " + m10.v, "10,5 500", "at least 10 ranger teams");
    var c = staffCurve(100), steps = [];
    c.forEach(function (p, k) { if (!k || p.v !== c[k - 1].v) steps.push(p.staff + ":" + p.v); });
    same(steps.join(" "), "0:0 2:40 4:80 6:120 8:160 10:200 12:240 14:280 16:320 21:350 26:380 31:410 36:440 41:470 46:500 54:520 65:530 90:540", "staff curve");
    near(bestCorner(null, { staff: 61 })[0].v - 528, 0.4, 1e-9, "one more person");
    near(bestCorner(null, { money: 91 })[0].v - 528, 5.6, 1e-9, "one more budget point");
    var h = halving(500);
    same(h.need + " " + h.tries.map(function (t) { return t.staff; }).join(","), "46 50,25,37,43,46,44,45", "halving search for 500 km2");
    var comb = function (n, k) { var r = 1; for (var i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
    var sum = function (n, m) { var s = 0; for (var k = 0; k <= m; k++) s += comb(n, k); return s; };
    near(sum(24, 10) * sum(12, 4) * sum(26, 12) / 1.0221853e17, 1, 1e-6, "plans in paper 2026025");
  }
  if (/[?&]check/.test(location.search)) setTimeout(function () { var t0 = performance.now(); checks(); console.log("PlanDemos: checks done in " + Math.round(performance.now() - t0) + " ms"); }, 500);

  return { ZONES: ZONES, BUDGET: BUDGET, Q2: Q2, plan: plan, plans: plans, teams: teams, animals: animals, hasGate: hasGate, status: status,
    letters: letters, names: names, ranked: ranked, greedy: greedy, rules: rules, corners: corners, area: area, bestCorner: bestCorner,
    wholePlans: wholePlans, bestWhole: bestWhole, staffCurve: staffCurve, halving: halving,
    map: map, grid: grid, graph: graph, curve: curve, tween: tween, wait: wait, num: num, svg: svg };
})();
