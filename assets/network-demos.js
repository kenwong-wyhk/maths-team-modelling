/* Moving pictures for Model Workshop 3, Graphs and networks (workshop/03-live.html).

   NetworkDemos.building(el, opts)   the made-up building: floor plan, dots and lines, labels, cuts, and the fire drill
   NetworkDemos.splitChart(el)       time to empty the hall against the number of people sent west
   NetworkDemos.sweep(el)            the sweep: visit every room (nearest room first, uncross, try every route)
   NetworkDemos.simulate(edges, routes, counts)   the fire drill, in steps of 2 seconds
   NetworkDemos.maxFlow(edges), NetworkDemos.cuts(edges), NetworkDemos.dijkstra(edges)

   The building is made up for the workshop. Every figure the pictures show matches
   Model Workshop/tools/check_workshop_03.py on the coach's drive; the checks at the end of this
   file say so in the browser console if a number here is changed by mistake. */
var NetworkDemos = (function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var BLUE = "#004898", RED = "#d7000f", INK = "#231f20", MUTED = "#6d6e71", FRAME = "#a7a9ac", PAPER = "#f1f2f2";
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- The building ---------- */
  var NODES = {
    H: { name: "Hall", x: 500, y: 110 },
    E: { name: "East landing", x: 840, y: 250 },
    W: { name: "West landing", x: 160, y: 250 },
    A: { name: "Foot of Stair A", x: 840, y: 470 },
    B: { name: "Foot of Stair B", x: 160, y: 470 },
    P: { name: "Playground", x: 500, y: 596 }
  };
  /* name, end, end, walking time (s), capacity (people per second) */
  var EDGES = [
    ["east doors", "H", "E", 8, 2.0],
    ["west door", "H", "W", 10, 1.0],
    ["2/F corridor", "E", "W", 20, 1.5],
    ["Stair A", "E", "A", 30, 1.0],
    ["Stair B", "W", "B", 30, 1.5],
    ["G/F corridor", "A", "B", 24, 1.5],
    ["east path", "A", "P", 20, 2.0],
    ["west path", "B", "P", 36, 2.0]
  ];
  var PEOPLE = 600, STEP = 2;
  var ROUTES = { east: ["H", "E", "A", "P"], west: ["H", "W", "B", "P"], corridor: ["H", "E", "W", "B", "P"] };
  var HALL = { x0: 300, y0: 20, x1: 700, y1: 200 }, FIELD = { x0: 330, y0: 556, x1: 670, y1: 634 };
  /* where each line's label sits, and how far along the line its cut marks go */
  var LABEL_AT = { "east doors": [765, 176], "west door": [235, 176], "2/F corridor": [500, 250], "Stair A": [840, 365], "Stair B": [160, 365], "G/F corridor": [500, 470], "east path": [770, 566], "west path": [230, 566] };
  var CUT_AT = { "east doors": .6, "west door": .6, "2/F corridor": .25, "Stair A": .25, "Stair B": .25, "G/F corridor": .25, "east path": .5, "west path": .5 };

  function copyEdges(edges) { return (edges || EDGES).map(function (e) { return e.slice(); }); }
  function edgeBetween(edges, u, v) {
    for (var i = 0; i < edges.length; i++) if ((edges[i][1] === u && edges[i][2] === v) || (edges[i][1] === v && edges[i][2] === u)) return edges[i];
    return null;
  }
  function routeTime(edges, r) { var s = 0; for (var i = 0; i + 1 < r.length; i++) s += edgeBetween(edges, r[i], r[i + 1])[3]; return s; }
  function mmss(s) { s = Math.round(s); return Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
  function fmt1(x) { return (Math.round(x * 10) / 10).toFixed(1); }

  /* ---------- Shortest path: Dijkstra's method, one step at a time ---------- */
  function dijkstra(edges, start) {
    edges = edges || EDGES; start = start || "H";
    var best = {}, prev = {}, fixed = [], steps = [];
    best[start] = 0; prev[start] = null;
    var isFixed = function (n) { return fixed.indexOf(n) >= 0; };
    while (fixed.length < Object.keys(best).length) {
      var u = null;
      Object.keys(best).forEach(function (n) { if (!isFixed(n) && (u === null || best[n] < best[u] || (best[n] === best[u] && n < u))) u = n; });
      fixed.push(u);
      var step = { fix: u, time: best[u], via: prev[u], checks: [] };
      edges.forEach(function (e) {
        var v = e[1] === u ? e[2] : e[2] === u ? e[1] : null;
        if (v === null || isFixed(v)) return;
        var t = best[u] + e[3], better = !(v in best) || t < best[v];
        step.checks.push({ node: v, time: t, edge: e[0], better: better, old: v in best ? best[v] : null });
        if (better) { best[v] = t; prev[v] = u; }
      });
      steps.push(step);
    }
    var path = ["P"];
    while (prev[path[0]] !== null && prev[path[0]] !== undefined) path.unshift(prev[path[0]]);
    return { steps: steps, best: best, prev: prev, path: path };
  }

  /* ---------- Most people per second: maximum flow and cuts ---------- */
  function maxFlow(edges) {
    edges = edges || EDGES;
    var cap = {}, flow = {}, keys = [];
    edges.forEach(function (e) {
      [[e[1], e[2]], [e[2], e[1]]].forEach(function (k) {
        var id = k[0] + k[1];
        if (!(id in cap)) { cap[id] = 0; flow[id] = 0; keys.push(k); }
        cap[id] += e[4];
      });
    });
    var total = 0;
    for (;;) {
      var par = { H: null }, todo = ["H"];
      while (todo.length && !("P" in par)) {
        var u = todo.shift();
        keys.forEach(function (k) {
          if (k[0] === u && !(k[1] in par) && cap[k[0] + k[1]] - flow[k[0] + k[1]] > 1e-9) { par[k[1]] = u; todo.push(k[1]); }
        });
      }
      if (!("P" in par)) break;
      var v = "P", push = Infinity;
      while (par[v] !== null) { push = Math.min(push, cap[par[v] + v] - flow[par[v] + v]); v = par[v]; }
      v = "P";
      while (par[v] !== null) { flow[par[v] + v] += push; flow[v + par[v]] -= push; v = par[v]; }
      total += push;
    }
    return { total: Math.round(total * 100) / 100, flow: flow };
  }
  function cuts(edges) {
    edges = edges || EDGES;
    var mid = ["E", "W", "A", "B"], out = [];
    for (var mask = 0; mask < 16; mask++) {
      var side = { H: true };
      mid.forEach(function (n, i) { if (mask & (1 << i)) side[n] = true; });
      var cut = edges.filter(function (e) { return !!side[e[1]] !== !!side[e[2]]; });
      out.push({ total: Math.round(cut.reduce(function (s, e) { return s + e[4]; }, 0) * 100) / 100, cut: cut.map(function (e) { return e[0]; }), side: Object.keys(side) });
    }
    out.sort(function (a, b) { return a.total - b.total || a.cut.length - b.cut.length; });
    return out;
  }
  function separates(edges, cutNames) {
    var seen = { H: true }, todo = ["H"];
    while (todo.length) {
      var u = todo.shift();
      edges.forEach(function (e) {
        if (cutNames.indexOf(e[0]) >= 0) return;
        var v = e[1] === u ? e[2] : e[2] === u ? e[1] : null;
        if (v && !seen[v]) { seen[v] = true; todo.push(v); }
      });
    }
    return !seen.P;
  }

  /* ---------- The fire drill ----------
     Steps of 2 seconds. In each step every door, corridor or stair lets in at most capacity x 2 people
     from the queue in front of it, first come first served; they take the walking time to reach the far
     end and join the next queue on their route. The same rules as simulate() in check_workshop_03.py. */
  function simulate(edges, routes, counts) {
    edges = edges || EDGES;
    var n = counts.reduce(function (s, c) { return s + c; }, 0), R = routes.length;
    var assigned = routes.map(function () { return 0; }), who = [];
    for (var i = 0; i < n; i++) {
      var r = 0, bestD = null;
      for (var j = 0; j < R; j++) { var d = counts[j] * (i + 1) - assigned[j] * n; if (bestD === null || d > bestD) { bestD = d; r = j; } }
      who.push(r); assigned[r]++;
    }
    var keys = [], cap = {}, trav = {};
    edges.forEach(function (e) {
      [[e[1], e[2]], [e[2], e[1]]].forEach(function (k) { var id = k[0] + k[1]; keys.push(id); cap[id] = Math.round(e[4] * STEP); trav[id] = e[3] / STEP; });
    });
    var queue = {}, longest = {};
    keys.forEach(function (k) { queue[k] = []; longest[k] = 0; });
    var people = [], arrivals = {}, order = 0, joins = 0;
    for (i = 0; i < n; i++) {
      var rt = routes[who[i]];
      people.push({ route: rt, hops: [{ k: rt[0] + rt[1], join: 0, jo: joins++ }], done: null, fin: null });
      queue[rt[0] + rt[1]].push(i);
    }
    var left = n, step = 0, finished = 0;
    while (left > 0) {
      (arrivals[step] || []).forEach(function (a) {
        var p = people[a.p], h = a.h;
        if (h + 2 === p.route.length) { p.done = step * STEP; p.fin = finished++; left--; }
        else {
          var k = p.route[h + 1] + p.route[h + 2];
          p.hops.push({ k: k, join: step, jo: joins++ });
          queue[k].push(a.p);
        }
      });
      delete arrivals[step];
      keys.forEach(function (k) {
        var q = queue[k], go = Math.min(cap[k], q.length);
        for (var g = 0; g < go; g++) {
          var p = people[q[g]], hop = p.hops[p.hops.length - 1];
          hop.dep = step; hop.arr = step + trav[k];
          (arrivals[hop.arr] = arrivals[hop.arr] || []).push({ p: q[g], h: p.hops.length - 1, o: order++ });
        }
        queue[k] = q.slice(go);
        if (queue[k].length > longest[k]) longest[k] = queue[k].length;
      });
      step++;
      if (step > 5000) throw new Error("NetworkDemos: the drill did not finish");
    }
    var end = 0;
    people.forEach(function (p) { if (p.done > end) end = p.done; });
    return { end: end, people: people, longest: longest };
  }

  /* ---------- Small helpers ---------- */
  function svg(tag, attrs, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] !== undefined) e.setAttribute(k, attrs[k]);
    if (tag === "text" && attrs.fill) e.style.fill = attrs.fill; /* the page's CSS colours svg text; a style wins over it */
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function ease(p) { return p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }
  function tween(ms, fn, alive) {
    alive = alive || function () { return true; };
    return new Promise(function (done) {
      if (calm || ms <= 0) { fn(1); return done(); }
      var t0 = performance.now();
      (function frame(now) {
        if (!alive()) return done();
        var p = Math.max(0, Math.min(1, (now - t0) / ms));
        fn(ease(p));
        if (p < 1) requestAnimationFrame(frame); else done();
      })(t0);
    });
  }
  function wait(ms, alive) { return tween(calm ? 0 : ms, function () {}, alive); }
  function clear(g) { while (g.firstChild) g.removeChild(g.firstChild); }

  /* ---------- 1. The building: plan, graph, labels, cuts, people ---------- */
  function buildingDemo(root, opts) {
    opts = opts || {};
    var edges = copyEdges(opts.edges);
    var box = svg("svg", { viewBox: "0 0 1000 640", role: "img", "aria-label": opts.label || "A diagram of a made-up building: a hall on the second floor, two landings joined by a corridor, two stairs, and a playground." });
    box.style.width = "100%"; box.style.height = "auto"; box.style.display = "block";
    var gPlan = svg("g", {}), gEdges = svg("g", {}), gMarks = svg("g", {}), gLabels = svg("g", {}), gNodes = svg("g", {}), gTimes = svg("g", {}), gPeople = svg("g", {}), gHit = svg("g", {});
    [gPlan, gEdges, gPeople, gMarks, gLabels, gNodes, gTimes, gHit].forEach(function (g) { box.appendChild(g); });
    root.appendChild(box);

    /* the floor plan, drawn lightly */
    function rect(x0, y0, x1, y1, extra) { var r = svg("rect", { x: x0, y: y0, width: x1 - x0, height: y1 - y0, fill: PAPER, stroke: FRAME, "stroke-width": 1.5 }); if (extra) for (var k in extra) r.setAttribute(k, extra[k]); gPlan.appendChild(r); return r; }
    function note(x, y, t, anchor, size) { gPlan.appendChild(svg("text", { x: x, y: y, "font-size": size || 17, fill: MUTED, "text-anchor": anchor || "start" }, t)); }
    rect(HALL.x0, HALL.y0, HALL.x1, HALL.y1);
    note(HALL.x0 + 12, HALL.y0 + 24, "Hall, 2/F: 600 students");
    rect(200, 235, 800, 265);
    note(500, 288, "2/F corridor", "middle", 15);
    rect(110, 215, 210, 285); rect(790, 215, 890, 285);
    [[815, 865, "Stair A"], [135, 185, "Stair B"]].forEach(function (s) {
      rect(s[0], 290, s[1], 440);
      for (var y = 302; y < 440; y += 14) gPlan.appendChild(svg("line", { x1: s[0], y1: y, x2: s[1], y2: y, stroke: FRAME }));
    });
    rect(590, 265, 650, 455); note(620, 366, "Lift", "middle", 15);
    rect(200, 455, 800, 485); note(500, 508, "G/F corridor", "middle", 15);
    rect(110, 440, 210, 500); rect(790, 440, 890, 500);
    [[[840, 500], [640, 556]], [[160, 500], [360, 556]]].forEach(function (p) {
      gPlan.appendChild(svg("line", { x1: p[0][0], y1: p[0][1], x2: p[1][0], y2: p[1][1], stroke: "#d9dadb", "stroke-width": 26 }));
    });
    rect(FIELD.x0, FIELD.y0, FIELD.x1, FIELD.y1, { fill: "#eef3f8" });
    note(18, 34, "2/F", "start", 20); note(18, 472, "G/F", "start", 20);
    note(985, 630, "Not to scale", "end", 14);

    /* where each line starts and ends on the picture */
    function crossWall(from, to, r) {
      var lo = 0, hi = 1;
      for (var i = 0; i < 40; i++) {
        var m = (lo + hi) / 2, x = from.x + (to.x - from.x) * m, y = from.y + (to.y - from.y) * m;
        if (x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1) lo = m; else hi = m;
      }
      return { x: from.x + (to.x - from.x) * hi, y: from.y + (to.y - from.y) * hi };
    }
    function endPoint(u, v) {
      var a = NODES[u], b = NODES[v];
      if (u === "H") return crossWall(a, b, HALL);
      if (u === "P") return crossWall(a, b, FIELD);
      return { x: a.x, y: a.y };
    }
    var line = {}, hit = {}, label = {}, mid = {};
    function drawEdges() {
      clear(gEdges); clear(gLabels); clear(gHit);
      edges.forEach(function (e) {
        var a = NODES[e[1]], b = NODES[e[2]];
        var l = svg("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: INK, "stroke-width": 4, "stroke-linecap": "round" });
        if (e.locked) { l.setAttribute("stroke", FRAME); l.setAttribute("stroke-dasharray", "8 8"); }
        gEdges.appendChild(l); line[e[0]] = l;
        var len = Math.hypot(b.x - a.x, b.y - a.y);
        l.style.strokeDasharray = e.locked ? "8 8" : len; l.style.strokeDashoffset = e.locked ? 0 : len * (1 - shown); l.style.opacity = shown > 0 ? 1 : 0;
        var h = svg("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: "transparent", "stroke-width": 34 });
        h.style.cursor = clickFn ? "pointer" : "default";
        h.addEventListener("click", function () { if (clickFn) clickFn(e[0]); });
        gHit.appendChild(h); hit[e[0]] = h;
        var f = CUT_AT[e[0]] === undefined ? .5 : CUT_AT[e[0]], at = LABEL_AT[e[0]] || [(a.x + b.x) / 2, (a.y + b.y) / 2];
        mid[e[0]] = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, nx: -(b.y - a.y) / len, ny: (b.x - a.x) / len };
        var g = svg("g", { transform: "translate(" + at[0] + "," + at[1] + ")" });
        var bg = svg("rect", { x: -48, y: -17, width: 96, height: 32, rx: 4, fill: "#ffffff", stroke: FRAME, "stroke-width": 1 });
        var t = svg("text", { x: 0, y: 7, "text-anchor": "middle", "font-size": 21, fill: INK, "font-variant-numeric": "tabular-nums" });
        g.appendChild(bg); g.appendChild(t); gLabels.appendChild(g);
        label[e[0]] = { g: g, t: t, bg: bg };
      });
      setLabels(labelMode);
    }
    var nodeEl = {};
    Object.keys(NODES).forEach(function (n) {
      var p = NODES[n], g = svg("g", { transform: "translate(" + p.x + "," + p.y + ")" });
      var c = svg("circle", { r: 24, fill: "#ffffff", stroke: BLUE, "stroke-width": 3.5 });
      var t = svg("text", { y: 8, "text-anchor": "middle", "font-size": 23, "font-weight": 600, fill: INK }, n);
      g.appendChild(c); g.appendChild(t); gNodes.appendChild(g);
      nodeEl[n] = { g: g, c: c, t: t };
    });
    var shown = opts.graph === undefined ? 1 : opts.graph, labelMode = opts.labels || "none", clickFn = null;
    function setLabels(mode, extra) {
      labelMode = mode;
      edges.forEach(function (e) {
        var L = label[e[0]];
        if (!L) return;
        var txt = mode === "time" ? e[3] + " s" : mode === "cap" ? fmt1(e[4]) + "/s" : mode === "both" ? e[3] + " s · " + fmt1(e[4]) + "/s" : mode === "flow" && extra ? fmt1(Math.abs(extra[e[0]] || 0)) + " of " + fmt1(e[4]) : "";
        if (e.locked) txt = "closed";
        L.t.textContent = txt;
        var w = Math.max(60, txt.length * 11.5 + 18);
        L.bg.setAttribute("x", -w / 2); L.bg.setAttribute("width", w);
        L.g.style.display = txt && shown > .5 ? "" : "none";
      });
    }
    function setGraph(p) {
      shown = p;
      edges.forEach(function (e) {
        var l = line[e[0]]; if (!l || e.locked) return;
        var len = +l.style.strokeDasharray; l.style.strokeDashoffset = len * (1 - p); l.style.opacity = p > 0 ? 1 : 0;
      });
      Object.keys(nodeEl).forEach(function (n) { nodeEl[n].g.style.opacity = Math.min(1, p * 1.6); });
      setLabels(labelMode);
    }
    drawEdges(); setGraph(shown);
    if (opts.plan !== undefined) gPlan.style.opacity = opts.plan;

    /* times beside the dots (Dijkstra) */
    var timeEl = {};
    function nodeTime(n, text, state) {
      if (!timeEl[n]) {
        var p = NODES[n], dx = n === "E" || n === "A" ? 58 : n === "W" || n === "B" ? -58 : n === "H" ? 0 : 0, dy = n === "H" ? 58 : n === "P" ? -46 : -40;
        var g = svg("g", { transform: "translate(" + (p.x + dx) + "," + (p.y + dy) + ")" });
        var bg = svg("rect", { x: -40, y: -20, width: 80, height: 36, rx: 5, fill: "#ffffff", stroke: FRAME });
        var t = svg("text", { y: 8, "text-anchor": "middle", "font-size": 23, fill: INK, "font-variant-numeric": "tabular-nums" });
        g.appendChild(bg); g.appendChild(t); gTimes.appendChild(g);
        timeEl[n] = { g: g, t: t, bg: bg };
      }
      var T = timeEl[n];
      T.g.style.display = text === null ? "none" : "";
      T.t.textContent = text || "";
      T.t.setAttribute("font-weight", state === "fixed" ? 700 : 400);
      T.t.style.fill = state === "fixed" ? BLUE : MUTED;
      T.bg.setAttribute("stroke", state === "fixed" ? BLUE : FRAME);
      T.bg.setAttribute("stroke-width", state === "fixed" ? 2.5 : 1);
    }
    function nodeState(n, state) {
      var N = nodeEl[n];
      N.c.setAttribute("fill", state === "fixed" ? BLUE : "#ffffff");
      N.t.style.fill = state === "fixed" ? "#ffffff" : INK;
      N.c.setAttribute("stroke-width", state === "next" ? 7 : 3.5);
    }
    function resetMarks() {
      clear(gMarks);
      Object.keys(nodeEl).forEach(function (n) { nodeState(n, "normal"); });
      Object.keys(timeEl).forEach(function (n) { nodeTime(n, null); });
      edges.forEach(function (e) { if (line[e[0]] && !e.locked) { line[e[0]].setAttribute("stroke", INK); line[e[0]].setAttribute("stroke-width", 4); } });
    }
    function markEdge(name, how) {
      var l = line[name]; if (!l) return;
      l.setAttribute("stroke", how === "off" ? INK : BLUE);
      l.setAttribute("stroke-width", how === "path" ? 12 : how === "check" ? 8 : 4);
    }
    function markPath(nodes) {
      for (var i = 0; i + 1 < nodes.length; i++) { var e = edgeBetween(edges, nodes[i], nodes[i + 1]); if (e) markEdge(e[0], "path"); }
    }
    /* red cut marks: a short line across each cut line */
    function showCut(names) {
      clear(gMarks);
      names.forEach(function (name) {
        var m = mid[name]; if (!m) return;
        var dx = m.ny, dy = -m.nx;
        [-7, 7].forEach(function (s) {
          gMarks.appendChild(svg("line", { x1: m.x - m.nx * 28 + dx * s, y1: m.y - m.ny * 28 + dy * s, x2: m.x + m.nx * 28 + dx * s, y2: m.y + m.ny * 28 + dy * s, stroke: RED, "stroke-width": 6, "stroke-linecap": "round" }));
        });
      });
    }

    /* ---------- the people ---------- */
    var dots = [], slotCache = {};
    function behind(k) {
      var u = k[0], v = k[1];
      if (u === "H") return v === "E" ? { x: -1, y: -.35 } : { x: 1, y: -.35 };
      if (u === "E" || u === "A") return { x: 1, y: 0 };
      if (u === "W" || u === "B") return { x: -1, y: 0 };
      return { x: 0, y: -1 };
    }
    function slots(k) {
      if (slotCache[k]) return slotCache[k];
      var s = endPoint(k[0], k[1]), d = behind(k), list = [], gap = 7.4;
      for (var i = -60; i <= 60; i++) for (var j = -60; j <= 60; j++) {
        var x = s.x + i * gap + (j % 2 ? gap / 2 : 0), y = s.y + j * gap * .87;
        var along = (x - s.x) * d.x + (y - s.y) * d.y;
        if (along < 4) continue;
        if (k[0] === "H" && !(x > HALL.x0 + 6 && x < HALL.x1 - 6 && y > HALL.y0 + 34 && y < HALL.y1 - 6)) continue;
        if (x < 6 || x > 994 || y < 6 || y > 634) continue;
        list.push({ x: x, y: y, r: Math.hypot(x - s.x, y - s.y) });
      }
      list.sort(function (a, b) { return a.r - b.r; });
      return (slotCache[k] = list);
    }
    function fieldSlot(i) {
      var cols = 46, gap = (FIELD.x1 - FIELD.x0 - 16) / (cols - 1);
      return { x: FIELD.x0 + 8 + (i % cols) * gap, y: FIELD.y1 - 9 - Math.floor(i / cols) * 6.2 };
    }
    function ensureDots(n) {
      while (dots.length < n) { var c = svg("circle", { r: 2.9, fill: BLUE }); gPeople.appendChild(c); dots.push(c); }
      dots.forEach(function (c, i) { c.style.display = i < n ? "" : "none"; });
    }
    function placePeople(sim, t) {
      var people = sim.people, step = t / STEP, waiting = {};
      ensureDots(people.length);
      var done = 0;
      people.forEach(function (p, i) {
        var c = dots[i], hop = null, state = "wait";
        if (p.done !== null && t >= p.done) { var f = fieldSlot(p.fin); c.setAttribute("cx", f.x); c.setAttribute("cy", f.y); done++; return; }
        for (var h = p.hops.length - 1; h >= 0; h--) {
          var H = p.hops[h];
          if (step >= H.join) { hop = H; state = H.dep !== undefined && step >= H.dep ? "move" : "wait"; break; }
        }
        if (state === "move") {
          var k = hop.k, a = endPoint(k[0], k[1]), b = endPoint(k[1], k[0]);
          var q = Math.min(1, (step - hop.dep) / (hop.arr - hop.dep));
          c.setAttribute("cx", a.x + (b.x - a.x) * q); c.setAttribute("cy", a.y + (b.y - a.y) * q);
        } else (waiting[hop.k] = waiting[hop.k] || []).push({ i: i, jo: hop.jo });
      });
      Object.keys(waiting).forEach(function (k) {
        var list = waiting[k].sort(function (a, b) { return a.jo - b.jo; }), S = slots(k);
        list.forEach(function (w, r) { var s = S[Math.min(r, S.length - 1)]; dots[w.i].setAttribute("cx", s.x); dots[w.i].setAttribute("cy", s.y); });
      });
      return done;
    }
    var playing = 0;
    /* Play a drill: msPerSecond of screen time for each second of the drill. onTick(time, done) after each frame. */
    function play(sim, alive, onTick, msPerSecond) {
      var id = ++playing, rate = msPerSecond || 22;
      alive = alive || function () { return true; };
      return new Promise(function (resolve) {
        var t0 = performance.now();
        (function frame(now) {
          if (!alive() || id !== playing) return resolve(false);
          var t = calm ? sim.end : Math.max(0, Math.min(sim.end, (now - t0) / rate));
          var done = placePeople(sim, t);
          if (onTick) onTick(t, done);
          if (t < sim.end) requestAnimationFrame(frame); else resolve(true);
        })(t0);
      });
    }
    function stop() { playing++; }
    function showStart(sim) { stop(); placePeople(sim, 0); }
    function hidePeople() { stop(); ensureDots(0); }

    return {
      svg: box,
      plan: function (p) { gPlan.style.opacity = p; },
      /* move between the floor plan and the graph; planTo fades the plan at the same time */
      graph: function (to, ms, alive, planTo) {
        var from = shown, p0 = +(gPlan.style.opacity || 1);
        return tween(ms || 0, function (q) { setGraph(from + (to - from) * q); if (planTo !== undefined) gPlan.style.opacity = p0 + (planTo - p0) * q; }, alive);
      },
      labels: setLabels,
      edges: function (list) { if (list) { edges = copyEdges(list); list.forEach(function (e, i) { edges[i].locked = e.locked; }); drawEdges(); setGraph(shown); } return edges; },
      onEdgeClick: function (fn) { clickFn = fn; Object.keys(hit).forEach(function (k) { hit[k].style.cursor = fn ? "pointer" : "default"; }); },
      nodeTime: nodeTime, nodeState: nodeState, markEdge: markEdge, markPath: markPath, resetMarks: resetMarks,
      cut: showCut, play: play, stop: stop, showStart: showStart, hidePeople: hidePeople
    };
  }

  /* ---------- 2. Splitting the crowd between two routes ---------- */
  function splitChartDemo(root) {
    var L = 130, R = 960, T = 30, B = 310;
    var box = svg("svg", { viewBox: "0 0 1000 400", role: "img", "aria-label": "A graph of the time to empty the hall against the number of people sent by the west route. The time is lowest when about half go each way." });
    box.style.width = "100%"; box.style.height = "auto"; box.style.display = "block";
    root.appendChild(box);
    var X = function (w) { return L + (R - L) * w / PEOPLE; }, Y = function (s) { return B - (B - T) * s / 720; };
    for (var s = 0; s <= 720; s += 120) {
      box.appendChild(svg("line", { x1: L, y1: Y(s), x2: R, y2: Y(s), stroke: s ? "#e6e7e8" : INK, "stroke-width": s ? 1 : 1.5 }));
      if (s % 240 === 0) box.appendChild(svg("text", { x: L - 14, y: Y(s) + 10, "text-anchor": "end", "font-size": 30, fill: MUTED }, s / 60 + " min"));
    }
    for (var w = 0; w <= PEOPLE; w += 100) box.appendChild(svg("text", { x: X(w), y: B + 38, "text-anchor": "middle", "font-size": 30, fill: MUTED }, w));
    box.appendChild(svg("text", { x: (L + R) / 2, y: B + 82, "text-anchor": "middle", "font-size": 30, fill: INK }, "Sent by the west route"));
    var pts = [];
    for (w = 0; w <= PEOPLE; w += 10) pts.push([w, simulate(EDGES, [ROUTES.east, ROUTES.west], [PEOPLE - w, w]).end]);
    var curve = svg("path", { d: "M" + pts.map(function (p) { return X(p[0]).toFixed(1) + "," + Y(p[1]).toFixed(1); }).join("L"), fill: "none", stroke: BLUE, "stroke-width": 4, "stroke-linejoin": "round" });
    box.appendChild(curve);
    var marker = svg("circle", { r: 12, fill: BLUE, stroke: "#ffffff", "stroke-width": 3 }), tag = svg("text", { "font-size": 34, fill: INK, "font-weight": 600 });
    box.appendChild(marker); box.appendChild(tag);
    marker.style.display = "none";
    function at(w) {
      var p = pts[Math.round(w / 10)];
      marker.style.display = "";
      marker.setAttribute("cx", X(p[0])); marker.setAttribute("cy", Y(p[1]));
      tag.setAttribute("x", X(p[0]) + (p[0] > 450 ? -18 : 18)); tag.setAttribute("y", Y(p[1]) - 18);
      tag.setAttribute("text-anchor", p[0] > 450 ? "end" : "start");
      tag.textContent = mmss(p[1]);
      return p[1];
    }
    var best = pts.reduce(function (a, b) { return b[1] < a[1] ? b : a; });
    return { at: at, best: best, points: pts };
  }

  /* ---------- 3. The sweep: visit every room and come back ---------- */
  var ROOMS = [[50, 0], [35, 40], [10, 25], [25, 10], [95, 55], [55, 35], [75, 20], [60, 10]];
  function dist(i, j) { return Math.hypot(ROOMS[i][0] - ROOMS[j][0], ROOMS[i][1] - ROOMS[j][1]); }
  function tourLen(t) { var s = 0; for (var i = 0; i < t.length; i++) s += dist(t[i], t[(i + 1) % t.length]); return s; }
  function nearestFirst() {
    var t = [0], left = [1, 2, 3, 4, 5, 6, 7];
    while (left.length) {
      var here = t[t.length - 1], best = null;
      left.forEach(function (j) { if (best === null || dist(here, j) < dist(here, best) - 1e-9) best = j; });
      t.push(best); left.splice(left.indexOf(best), 1);
    }
    return t;
  }
  function crossingsOf(t) {
    function side(p, q, r) { return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); }
    var n = t.length, out = [];
    for (var i = 0; i < n; i++) for (var j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      var a = ROOMS[t[i]], b = ROOMS[t[(i + 1) % n]], c = ROOMS[t[j]], d = ROOMS[t[(j + 1) % n]];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) out.push([i, j]);
    }
    return out;
  }
  function uncrossOnce(t) {
    var c = crossingsOf(t); if (!c.length) return null;
    var i = c[0][0], j = c[0][1], s = t.slice();
    var part = s.slice(i + 1, j + 1).reverse();
    for (var k = 0; k < part.length; k++) s[i + 1 + k] = part[k];
    return { tour: s, legs: [i, j] };
  }
  function everyRoute() {
    var best = null, count = 0, rest = [1, 2, 3, 4, 5, 6, 7];
    (function perm(arr, k) {
      if (k === arr.length) {
        if (arr[0] > arr[arr.length - 1]) return;
        count++;
        var t = [0].concat(arr), L = tourLen(t);
        if (best === null || L < best.len - 1e-9) best = { tour: t, len: L };
        return;
      }
      for (var i = k; i < arr.length; i++) {
        var a = arr.slice(); var tmp = a[k]; a[k] = a[i]; a[i] = tmp;
        perm(a, k + 1);
      }
    })(rest, 0);
    return { best: best, count: count };
  }
  function sweepDemo(root) {
    var X = function (x) { return 70 + x * 8.6; }, Y = function (y) { return 590 - y * 8.6; };
    var box = svg("svg", { viewBox: "0 0 1000 640", role: "img", "aria-label": "Seven rooms and a start S. A route visits every room once and returns to S." });
    box.style.width = "100%"; box.style.height = "auto"; box.style.display = "block";
    root.appendChild(box);
    box.appendChild(svg("rect", { x: X(0) - 20, y: Y(60) - 20, width: X(100) - X(0) + 40, height: Y(0) - Y(60) + 40, fill: PAPER, stroke: FRAME }));
    box.appendChild(svg("text", { x: X(100) + 20, y: Y(60) - 30, "text-anchor": "end", "font-size": 24, fill: MUTED }, "Floor 100 m × 60 m · straight lines"));
    var gRoute = svg("g", {}), gFlash = svg("g", {}), gRooms = svg("g", {});
    box.appendChild(gRoute); box.appendChild(gFlash); box.appendChild(gRooms);
    ROOMS.forEach(function (r, i) {
      var g = svg("g", { transform: "translate(" + X(r[0]) + "," + Y(r[1]) + ")" });
      g.appendChild(svg("rect", { x: -26, y: -26, width: 52, height: 52, rx: i ? 5 : 26, fill: i ? "#ffffff" : BLUE, stroke: BLUE, "stroke-width": 3 }));
      g.appendChild(svg("text", { y: 10, "text-anchor": "middle", "font-size": 29, "font-weight": 600, fill: i ? INK : "#ffffff" }, i ? i : "S"));
      gRooms.appendChild(g);
    });
    var current = [];
    function drawTour(t, upTo) {
      clear(gRoute);
      var n = upTo === undefined ? t.length : upTo;
      for (var i = 0; i < n; i++) {
        var a = ROOMS[t[i]], b = ROOMS[t[(i + 1) % t.length]];
        gRoute.appendChild(svg("line", { x1: X(a[0]), y1: Y(a[1]), x2: X(b[0]), y2: Y(b[1]), stroke: BLUE, "stroke-width": 5, "stroke-linecap": "round" }));
      }
    }
    function flash(t, legs) {
      clear(gFlash);
      (legs || []).forEach(function (i) {
        var a = ROOMS[t[i]], b = ROOMS[t[(i + 1) % t.length]];
        gFlash.appendChild(svg("line", { x1: X(a[0]), y1: Y(a[1]), x2: X(b[0]), y2: Y(b[1]), stroke: RED, "stroke-width": 9, "stroke-linecap": "round" }));
      });
    }
    var api = {
      reset: function () { current = []; clear(gRoute); clear(gFlash); },
      nearest: function (alive, onLeg) {
        var t = nearestFirst(); current = t; clear(gFlash);
        var legs = t.length, chain = Promise.resolve();
        for (var i = 1; i <= legs; i++) (function (i) {
          chain = chain.then(function () {
            if (alive && !alive()) return;
            drawTour(t, i);
            var part = 0; for (var k = 0; k < i; k++) part += dist(t[k], t[(k + 1) % t.length]);
            if (onLeg) onLeg(part, i === legs);
            return wait(650, alive);
          });
        })(i);
        return chain.then(function () { return t; });
      },
      uncross: function (alive) {
        if (!current.length) current = nearestFirst();
        var u = uncrossOnce(current);
        if (!u) { clear(gFlash); return Promise.resolve(null); }
        flash(current, u.legs);
        return wait(1100, alive).then(function () {
          if (alive && !alive()) return null;
          current = u.tour; drawTour(current); clear(gFlash);
          return { len: tourLen(current), left: crossingsOf(current).length };
        });
      },
      all: function (alive, onCount) {
        var res = everyRoute();
        return tween(1600, function (p) { if (onCount) onCount(Math.round(res.count * p)); }, alive).then(function () {
          current = res.best.tour; drawTour(current); clear(gFlash);
          return res;
        });
      },
      length: function () { return current.length ? tourLen(current) : 0; }
    };
    return api;
  }

  /* ---------- Checks against the coach's script ---------- */
  (function () {
    function same(a, b, what) { console.assert(a === b, "NetworkDemos: " + what + " is " + a + ", expected " + b); }
    function near(a, b, what) { console.assert(Math.abs(a - b) < 0.06, "NetworkDemos: " + what + " is " + a + ", expected " + b); }
    var d = dijkstra(EDGES);
    same(d.steps.map(function (s) { return s.fix + s.time; }).join(" "), "H0 E8 W10 A38 B40 P58", "Dijkstra order");
    same(d.path.join(""), "HEAP", "shortest route");
    same(maxFlow(EDGES).total, 2.5, "maximum flow");
    same(cuts(EDGES)[0].cut.join(", "), "Stair A, Stair B", "smallest cut");
    var wider = copyEdges(); wider[3][4] = 1.5;
    same(maxFlow(wider).total, 3, "maximum flow with Stair A at 1.5");
    wider[3][4] = 2.0;
    same(maxFlow(wider).total, 3, "maximum flow with Stair A at 2.0");
    wider = copyEdges(); wider[0][4] = 2.5;
    same(maxFlow(wider).total, 2.5, "maximum flow with wider east doors");
    same(simulate(EDGES, [ROUTES.east], [1]).end, 58, "one person");
    same(simulate(EDGES, [ROUTES.east], [PEOPLE]).end, 656, "everyone by the shortest route");
    same(simulate(EDGES, [ROUTES.west], [PEOPLE]).end, 674, "everyone by the west route");
    same(simulate(EDGES, [ROUTES.east, ROUTES.west], [310, 290]).end, 366, "best two-route split");
    same(simulate(EDGES, [ROUTES.east, ROUTES.west], [300, 300]).end, 374, "half and half");
    same(simulate(EDGES, [ROUTES.east, ROUTES.west, ROUTES.corridor], [240, 240, 120]).end, 320, "three routes");
    var locked = EDGES.filter(function (e) { return e[0] !== "west door"; });
    same(maxFlow(locked).total, 2, "west door locked: flow");
    same(simulate(locked, [ROUTES.east, ROUTES.corridor], [330, 270]).end, 392, "west door locked: time");
    var smoke = EDGES.filter(function (e) { return e[0] !== "2/F corridor"; });
    same(maxFlow(smoke).total, 2, "smoke: flow");
    same(simulate(smoke, [ROUTES.east, ROUTES.west], [310, 290]).end, 366, "smoke: time");
    var t = nearestFirst();
    near(tourLen(t), 282.4, "nearest room first");
    var u1 = uncrossOnce(t), u2 = uncrossOnce(u1.tour);
    near(tourLen(u1.tour), 269.9, "first uncross"); near(tourLen(u2.tour), 215.1, "second uncross");
    same(uncrossOnce(u2.tour), null, "no crossings left");
    var all = everyRoute();
    same(all.count, 2520, "number of routes"); near(all.best.len, 215.1, "best route");
  })();

  return {
    building: buildingDemo, splitChart: splitChartDemo, sweep: sweepDemo,
    simulate: simulate, maxFlow: maxFlow, cuts: cuts, separates: separates, dijkstra: dijkstra,
    EDGES: EDGES, ROUTES: ROUTES, PEOPLE: PEOPLE, NODES: NODES, routeTime: routeTime, mmss: mmss, fmt1: fmt1, copyEdges: copyEdges
  };
})();
