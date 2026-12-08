/* Moving pictures for Model Workshop 4, Change over time (workshop/04-live.html).

   DynamicDemos.run(opts)          the three-box flu model, step by step (S can catch it, I ill in bed, R better)
   DynamicDemos.boxes(el)          763 boys as dots in three boxes, with the two arrows between them
   DynamicDemos.chart(el, opts)    a chart of boys against days since 22 January 1978
   DynamicDemos.chain(el)          one ill boy's chain: 1, 3.85, 14.8, ... boys, against the size of the school

   The data are real: in bed each day at a boarding school in England, January 1978
   (British Medical Journal, 4 March 1978, p. 587; numbers read from its graph by De Vries et al., 2006).
   Every figure the pictures show matches Model Workshop/tools/check_workshop_04.py on the coach's
   drive; the checks at the end of this file say so in the browser console if a number here is
   changed by mistake. */
var DynamicDemos = (function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var BLUE = "#004898", RED = "#d7000f", INK = "#231f20", MUTED = "#6d6e71", FRAME = "#a7a9ac", PAPER = "#f1f2f2";
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- The data and the model ---------- */
  var N = 763, I0 = 3, STEP = 0.1;
  var IN_BED = [3, 8, 26, 76, 225, 298, 258, 233, 189, 128, 68, 29, 14, 4];
  var FIT = { b: 1.75, d: 2.2 }, GUESS = { b: 2, d: 2 };

  /* One run of the model. Returns every step (t, S, I, R, ever ill) and the values at the end of each whole day.
     opts: b, d, step (days), days, i0, vacc (share of healthy boys given a jab before day 0), cut (share of meetings cut),
     recover (false takes away the "get better" arrow). The sums are done in the same order as the coach's script. */
  function run(o) {
    o = o || {};
    var b = o.b === undefined ? FIT.b : o.b, d = o.d === undefined ? FIT.d : o.d;
    var step = o.step || STEP, days = o.days === undefined ? 13 : o.days, i0 = o.i0 === undefined ? I0 : o.i0;
    var vacc = o.vacc || 0, bb = b * (1 - (o.cut || 0)), recover = o.recover !== false;
    var s = (N - i0) * (1 - vacc), i = i0, r = (N - i0) * vacc, ever = i0, t = 0;
    var steps = [{ t: 0, S: s, I: i, R: r, ever: ever, inflow: bb * i * s / N, outflow: recover ? i / d : 0 }];
    var day = [steps[0]];
    var per = step <= 1 ? Math.round(1 / step) : 0, total = per ? days * per : Math.round(days / step);
    for (var k = 1; k <= total; k++) {
      var nw = bb * i * s / N * step, better = recover ? i / d * step : 0;
      s = s - nw; i = i + nw - better; r = r + better; ever = ever + nw;
      t = per ? k / per : k * step;
      var row = { t: t, S: s, I: i, R: r, ever: ever, inflow: bb * i * s / N, outflow: recover ? i / d : 0 };
      steps.push(row);
      if (!per || k % per === 0) day.push(row);
    }
    return { steps: steps, day: day, b: b, d: d, step: step };
  }
  /* Typical gap between the model's ill boys and the real number in bed, over the 14 days of data. */
  function typicalGap(m) {
    var s = 0;
    for (var k = 0; k < IN_BED.length; k++) s += Math.pow(m.day[k].I - IN_BED[k], 2);
    return Math.sqrt(s / IN_BED.length);
  }
  /* The worst whole day (largest number ill at the end of a day), and how many were ever ill, after 60 days. */
  function worst(opts) {
    var m = run(Object.assign({}, opts, { days: 60 })), best = 0;
    m.day.forEach(function (x, k) { if (x.I > m.day[best].I) best = k; });
    return { day: best, ill: m.day[best].I, ever: m.day[m.day.length - 1].ever };
  }
  /* The highest point of the ill curve, at any step. */
  function highest(m) {
    var top = m.steps[0];
    m.steps.forEach(function (x) { if (x.I > top.I) top = x; });
    return top;
  }
  var MONTHS = [["Jan", 31], ["Feb", 28], ["Mar", 31], ["Apr", 30]];
  function date(t) {
    var n = 22 + Math.floor(t + 1e-9), m = 0;
    while (n > MONTHS[m][1]) { n -= MONTHS[m][1]; m++; }
    return n + " " + MONTHS[m][0];
  }
  function whole(x) { return Math.round(x).toLocaleString("en-GB").replace("-", "−"); }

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
  /* A value of the model at any time t, read between steps. */
  function at(m, t, key) {
    var st = m.steps, k = Math.min(st.length - 2, Math.max(0, Math.floor(t / m.step)));
    var a = st[k], b = st[k + 1], f = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t)));
    return a[key] + (b[key] - a[key]) * f;
  }

  /* ---------- 763 boys in three boxes ---------- */
  var BOX = [{ key: "S", name: "Can catch it", x: 0 }, { key: "I", name: "Ill in bed", x: 375 }, { key: "R", name: "Better", x: 750 }];
  var SIDE = 250, COLS = 28, TOP = 64, CELL = SIDE / COLS;
  function boxesDemo(root) {
    var box = svg("svg", { viewBox: "0 -6 1000 420", role: "img", "aria-label": "Three boxes of dots: boys who can catch the flu, boys ill in bed, and boys who are better, with an arrow from each box to the next" });
    root.appendChild(box);
    var gDots = [], counts = [], names = [], flows = [], arrows = [], gFly = svg("g", {});
    BOX.forEach(function (bx, j) {
      box.appendChild(svg("text", { x: bx.x + SIDE / 2, y: 30, "text-anchor": "middle", "font-size": 30, fill: j === 1 ? BLUE : INK }, bx.name));
      box.appendChild(svg("rect", { x: bx.x - 4, y: TOP - 4, width: SIDE + 8, height: SIDE + 8, fill: "none", stroke: FRAME, "stroke-width": 2 }));
      var g = svg("g", {}), list = [];
      for (var k = 0; k < N; k++) {
        var c = svg("circle", { cx: bx.x + (k % COLS + .5) * CELL, cy: TOP + SIDE - (Math.floor(k / COLS) + .5) * CELL, r: 3.3,
          fill: j === 0 ? INK : j === 1 ? BLUE : FRAME, opacity: 0 });
        g.appendChild(c); list.push(c);
      }
      box.appendChild(g); gDots.push(list);
      var n = svg("text", { x: bx.x + SIDE / 2, y: TOP + SIDE + 62, "text-anchor": "middle", "font-size": 44, fill: j === 1 ? BLUE : INK }, "0");
      n.style.fontFamily = "var(--font-display)";
      box.appendChild(n); counts.push(n);
    });
    ["catch it", "get better"].forEach(function (name, j) {
      var x0 = BOX[j].x + SIDE + 14, x1 = BOX[j + 1].x - 14, y = TOP + SIDE / 2;
      var line = svg("line", { x1: x0, y1: y, x2: x1 - 16, y2: y, stroke: BLUE, "stroke-width": 4 });
      var head = svg("path", { d: "M" + (x1 - 20) + " " + (y - 16) + " L" + x1 + " " + y + " L" + (x1 - 20) + " " + (y + 16) + " Z", fill: BLUE });
      box.appendChild(line); box.appendChild(head); arrows.push(line);
      names.push(box.appendChild(svg("text", { x: (x0 + x1) / 2, y: y - 30, "text-anchor": "middle", "font-size": 24, fill: INK }, name)));
      flows.push(box.appendChild(svg("text", { x: (x0 + x1) / 2, y: y + 46, "text-anchor": "middle", "font-size": 22, fill: MUTED }, "")));
    });
    box.appendChild(gFly);
    var dayText = svg("text", { x: 500, y: TOP + SIDE + 108, "text-anchor": "middle", "font-size": 0, fill: MUTED }, "");

    function show(S, I, R, inflow, outflow) {
      var v = [S, I, R];
      v.forEach(function (x, j) {
        var n = Math.round(Math.max(0, x));
        gDots[j].forEach(function (c, k) { c.setAttribute("opacity", k < n ? 1 : 0); });
        counts[j].textContent = whole(x);
      });
      [inflow, outflow].forEach(function (f, j) {
        if (f === undefined) { flows[j].textContent = ""; arrows[j].setAttribute("stroke-width", 4); return; }
        flows[j].textContent = whole(f) + " a day";
        arrows[j].setAttribute("stroke-width", Math.max(3, Math.min(18, 3 + f / 12)));
      });
    }
    /* Dots that fly along the arrows while the flu plays: more dots for a bigger flow. */
    var flying = [];
    function fly(j) {
      var x0 = BOX[j].x + SIDE + 10, x1 = BOX[j + 1].x - 10, y = TOP + SIDE / 2 + (Math.random() - .5) * 30;
      var c = svg("circle", { cx: x0, cy: y, r: 4, fill: j === 0 ? BLUE : FRAME });
      gFly.appendChild(c);
      flying.push({ c: c, x0: x0, x1: x1, born: performance.now() });
    }
    function moveFlying(now) {
      flying = flying.filter(function (f) {
        var p = (now - f.born) / 450;
        if (p >= 1) { gFly.removeChild(f.c); return false; }
        f.c.setAttribute("cx", f.x0 + (f.x1 - f.x0) * p);
        return true;
      });
    }
    function stopFlying() { flying.forEach(function (f) { gFly.removeChild(f.c); }); flying = []; }
    /* Play the flu: msPerDay of screen time for each day. onDay(t) is told the time as it goes. */
    function play(m, days, msPerDay, alive, onDay) {
      var carry = [0, 0], last = 0;
      stopFlying();
      return tween(days * msPerDay, function (p) {
        var t = p * days, dt = t - last; last = t;
        var S = at(m, t, "S"), I = at(m, t, "I"), R = at(m, t, "R"), fin = at(m, t, "inflow"), fout = at(m, t, "outflow");
        show(S, I, R, fin, fout);
        [fin, fout].forEach(function (f, j) {
          carry[j] += f * dt / 6;       /* one flying dot for every 6 boys */
          while (carry[j] >= 1) { carry[j] -= 1; fly(j); }
        });
        moveFlying(performance.now());
        if (onDay) onDay(t);
      }, alive, true).then(function (full) {
        return tween(500, function () { moveFlying(performance.now()); }, alive, true).then(function () { stopFlying(); return full; });
      });
    }
    return { show: show, play: play, stop: stopFlying };
  }

  /* ---------- A chart of boys against days ---------- */
  function chartDemo(root, opts) {
    opts = opts || {};
    var W = 1000, H = opts.height || 520, L = 118, R = 975, T = 50, B = H - 58;
    var box = svg("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": opts.label || "A chart of numbers of boys against days since 22 January 1978" });
    root.appendChild(box);
    var id = "clip" + Math.random().toString(36).slice(2);
    var defs = svg("defs", {}), clip = svg("clipPath", { id: id });
    clip.appendChild(svg("rect", { x: L, y: T, width: R - L, height: B - T }));
    defs.appendChild(clip); box.appendChild(defs);
    var gAxes = svg("g", {}), gLines = svg("g", { "clip-path": "url(#" + id + ")" }), gDots = svg("g", {}), gTop = svg("g", {});
    [gAxes, gLines, gDots, gTop].forEach(function (g) { box.appendChild(g); });
    var st = { x1: opts.days || 13, yMin: opts.yMin || 0, yMax: opts.yMax || 400, ylab: opts.ylab || "Boys ill in bed" };
    var items = {};

    function X(t) { return L + t / st.x1 * (R - L); }
    function Y(v) { return B - (v - st.yMin) / (st.yMax - st.yMin) * (B - T); }
    function niceStep(range) { var raw = range / 5, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; }
    function axes() {
      clear(gAxes);
      var sy = niceStep(st.yMax - st.yMin);
      for (var v = Math.ceil(st.yMin / sy) * sy; v <= st.yMax + 1e-9; v += sy) {
        gAxes.appendChild(svg("line", { x1: L, y1: Y(v), x2: R, y2: Y(v), stroke: v === 0 ? INK : PAPER, "stroke-width": v === 0 ? 1.5 : 2 }));
        gAxes.appendChild(svg("text", { x: L - 14, y: Y(v) + 8, "text-anchor": "end", "font-size": 24, fill: MUTED }, whole(v)));
      }
      var sx = st.x1 <= 14 ? 2 : st.x1 <= 30 ? 5 : 10;
      for (var t = 0; t <= st.x1 + 1e-9; t += sx) {
        gAxes.appendChild(svg("line", { x1: X(t), y1: B, x2: X(t), y2: B + 8, stroke: INK, "stroke-width": 1.5 }));
        gAxes.appendChild(svg("text", { x: X(t), y: B + 38, "text-anchor": "middle", "font-size": 23, fill: MUTED }, date(t)));
      }
      gAxes.appendChild(svg("line", { x1: L, y1: T, x2: L, y2: B, stroke: INK, "stroke-width": 1.5 }));
      gAxes.appendChild(svg("text", { x: L, y: T - 22, "font-size": 24, fill: INK }, st.ylab));
    }
    function pathOf(pts) {
      return pts.map(function (p, k) { return (k ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(Math.max(st.yMin - 5000, Math.min(st.yMax + 5000, p[1]))).toFixed(1); }).join(" ");
    }
    /* A named line. style: color, width, dash, opacity, label (written at its right end or at labelAt). */
    function line(key, pts, style) {
      style = style || {};
      remove(key);
      var p = svg("path", { d: pathOf(pts), fill: "none", stroke: style.color || BLUE, "stroke-width": style.width || 4,
        "stroke-dasharray": style.dash, opacity: style.opacity === undefined ? 1 : style.opacity, "stroke-linejoin": "round", "stroke-linecap": "round" });
      gLines.appendChild(p);
      var item = { el: [p], pts: pts, style: style, path: p };
      if (style.label) {
        var lp = style.labelAt || pts[pts.length - 1];
        var tx = svg("text", { x: X(lp[0]) + (style.dx || 0), y: Y(lp[1]) + (style.dy || -12), "text-anchor": style.anchor || "end", "font-size": style.size || 24, fill: style.color || BLUE }, style.label);
        gTop.appendChild(tx); item.el.push(tx);
      }
      items[key] = item;
      return p;
    }
    /* Draw a line from left to right. */
    function draw(key, pts, style, ms, alive) {
      var p = line(key, pts, style), len = p.getTotalLength();
      p.style.strokeDasharray = len; p.style.strokeDashoffset = len;
      var label = items[key].el[1]; if (label) label.style.opacity = 0;
      return tween(ms === undefined ? 1600 : ms, function (q) { p.style.strokeDashoffset = len * (1 - q); }, alive, true).then(function (full) {
        p.style.strokeDasharray = style && style.dash ? style.dash : ""; p.style.strokeDashoffset = 0;
        if (label) label.style.opacity = 1;
        return full;
      });
    }
    function dots(key, pts, style) {
      style = style || {};
      remove(key);
      var g = svg("g", {});
      pts.forEach(function (p) { g.appendChild(svg("circle", { cx: X(p[0]), cy: Y(p[1]), r: style.r || 8, fill: style.fill || INK, stroke: "#fff", "stroke-width": 2 })); });
      gDots.appendChild(g);
      items[key] = { el: [g], pts: pts, style: style, dots: true };
    }
    function hline(key, v, label, color) {
      remove(key);
      var l = svg("line", { x1: L, y1: Y(v), x2: R, y2: Y(v), stroke: color || RED, "stroke-width": 2.5, "stroke-dasharray": "10 8" });
      var tx = svg("text", { x: R - 6, y: Y(v) - 10, "text-anchor": "end", "font-size": 23, fill: color || RED }, label || "");
      gTop.appendChild(l); gTop.appendChild(tx);
      items[key] = { el: [l, tx], hline: v, label: label, color: color };
    }
    function marker(key, t, v, label) {
      remove(key);
      var g = svg("g", {});
      g.appendChild(svg("line", { x1: X(t), y1: T, x2: X(t), y2: B, stroke: FRAME, "stroke-width": 2 }));
      g.appendChild(svg("circle", { cx: X(t), cy: Y(v), r: 10, fill: BLUE, stroke: "#fff", "stroke-width": 3 }));
      if (label) g.appendChild(svg("text", { x: X(t) + (t > st.x1 * .7 ? -16 : 16), y: Y(v) - 16, "text-anchor": t > st.x1 * .7 ? "end" : "start", "font-size": 24, fill: BLUE }, label));
      gTop.appendChild(g);
      items[key] = { el: [g], marker: [t, v, label] };
    }
    function remove(key) {
      var it = items[key];
      if (!it) return;
      it.el.forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); });
      delete items[key];
    }
    function clearAll() { Object.keys(items).forEach(remove); }
    /* Change the axes. Lines, dots and limits are redrawn for the new scale. */
    function axesTo(o) {
      ["x1", "yMin", "yMax", "ylab"].forEach(function (k) { if (k in o) st[k] = o[k]; });
      axes();
      Object.keys(items).forEach(function (k) {
        var it = items[k];
        if (it.dots) dots(k, it.pts, it.style);
        else if (it.hline !== undefined) hline(k, it.hline, it.label, it.color);
        else if (it.marker) marker(k, it.marker[0], it.marker[1], it.marker[2]);
        else line(k, it.pts, it.style);
      });
    }
    axes();
    return { line: line, draw: draw, dots: dots, hline: hline, marker: marker, remove: remove, clear: clearAll, axes: axesTo, X: X, Y: Y };
  }
  /* The ill boys of a model run, as points [t, I], to day `upTo`. */
  function illPoints(m, upTo, key) {
    key = key || "I";
    return m.steps.filter(function (x) { return upTo === undefined || x.t <= upTo + 1e-9; }).map(function (x) { return [x.t, x[key]]; });
  }
  function dataPoints() { return IN_BED.map(function (v, k) { return [k, v]; }); }

  /* ---------- One ill boy's chain, against the size of the school ---------- */
  function chainDemo(root, r0) {
    r0 = r0 || FIT.b * FIT.d;
    var U = 7.2, base = 300;
    var box = svg("svg", { viewBox: "0 0 1000 330", role: "img", "aria-label": "Squares that grow: 1 boy, then about 4, 15, 57, 220 and 846 boys, beside a square for the 763 boys of the school" });
    root.appendChild(box);
    var sizes = [1];
    while (sizes[sizes.length - 1] < N) sizes.push(sizes[sizes.length - 1] * r0);
    var x = 20, items = [];
    var school = Math.sqrt(N) * U;
    sizes.forEach(function (n, k) {
      var s = Math.sqrt(n) * U, g = svg("g", { opacity: 0 });
      if (k === sizes.length - 1) {
        g.appendChild(svg("rect", { x: x, y: base - school, width: school, height: school, fill: "none", stroke: RED, "stroke-width": 3, "stroke-dasharray": "10 7" }));
        g.appendChild(svg("text", { x: x + s + 18, y: base - school + 24, "font-size": 24, fill: RED }, "red: the whole"));
        g.appendChild(svg("text", { x: x + s + 18, y: base - school + 54, "font-size": 24, fill: RED }, "school, 763 boys"));
      }
      g.appendChild(svg("rect", { x: x, y: base - s, width: s, height: s, fill: k === sizes.length - 1 ? "none" : BLUE, stroke: BLUE, "stroke-width": 2, opacity: k === sizes.length - 1 ? .9 : 1 }));
      g.appendChild(svg("text", { x: x + s / 2, y: base + 30, "text-anchor": "middle", "font-size": 26, fill: INK }, whole(n)));
      box.appendChild(g); items.push(g);
      x += Math.max(s, k === sizes.length - 1 ? school : 0) + 34;
    });
    function play(alive) {
      items.forEach(function (g) { g.setAttribute("opacity", 0); });
      return items.reduce(function (chain, g) {
        return chain.then(function (ok) {
          if (ok === false) return false;
          return tween(650, function (p) { g.setAttribute("opacity", p); }, alive);
        });
      }, Promise.resolve(true));
    }
    function show() { items.forEach(function (g) { g.setAttribute("opacity", 1); }); }
    return { play: play, show: show, sizes: sizes };
  }

  /* ---------- Checks against the coach's script ---------- */
  (function () {
    function near(a, b, tol, what) { console.assert(Math.abs(a - b) <= tol, "DynamicDemos: " + what + " is " + a + ", expected " + b); }
    var h = run({ b: 2, d: 2, step: 1, days: 2 });
    near(h.day[1].S, 754.02, .005, "hand step day 1, can catch"); near(h.day[1].I, 7.48, .005, "hand step day 1, ill");
    near(h.day[1].R, 1.5, .005, "hand step day 1, better");
    near(h.day[2].S, 739.25, .005, "hand step day 2, can catch"); near(h.day[2].I, 18.52, .005, "hand step day 2, ill");
    var first = run({ days: 1 }).steps[1];
    near(first.S, 759.48, .005, "test 2, first row can catch"); near(first.I, 3.39, .005, "test 2, first row ill");
    [[1, 377], [.5, 352], [.25, 329], [.1, 316], [.01, 309]].forEach(function (p) {
      near(highest(run({ b: 2, d: 2, step: p[0] })).I, p[1], .5, "highest point, guess, step " + p[0]);
    });
    var fit = run();
    near(fit.day[5].I, 298, .5, "model on 27 January"); near(typicalGap(fit), 16.5, .05, "typical gap of the fit");
    near(typicalGap(run(GUESS)), 40.1, .05, "typical gap of the guess");
    near(highest(fit).I, 305, .5, "highest point of the fit"); near(highest(fit).t, 5.4, .01, "time of the highest point");
    var w = worst({});
    near(w.ill, 298, .5, "worst day"); near(w.day, 5, 0, "worst day number"); near(w.ever, 747, .5, "ever ill");
    near(worst({ vacc: .25 }).ill, 168, .5, "jab 25%"); near(worst({ vacc: .5 }).ill, 56, .5, "jab 50%");
    near(worst({ vacc: .5 }).ever, 300, .5, "jab 50%, ever ill");
    console.assert(worst({ vacc: .4 }).ill < 100 && worst({ vacc: .39 }).ill >= 100, "DynamicDemos: 40% is the smallest jab share under 100");
    near(worst({ cut: .25 }).ill, 220, .5, "contacts cut 25%"); near(worst({ cut: .5 }).ill, 109, .5, "contacts cut 50%");
    console.assert(worst({ cut: .52 }).ill < 100 && worst({ cut: .51 }).ill >= 100, "DynamicDemos: 52% is the smallest contact cut under 100");
    near(worst({ vacc: .25, cut: .25 }).ill, 107, .5, "jab 25% and cut 25%");
    near(worst({ b: 3 / 2.2 }).ill, 234.1, .05, "R0 = 3, worst day"); near(worst({ b: 1.5 / 2.2 }).ever, 449, .5, "R0 = 1.5, ever ill");
    var ten = run({ step: 10, days: 30 });
    near(ten.day[3].I, -1491, .5, "step 10 days, ill on day 30"); near(ten.day[3].S, -351, .5, "step 10 days, can catch on day 30");
    near(run({ recover: false }).day[3].I, 265, .5, "no 'get better', day 3");
  })();

  return {
    run: run, typicalGap: typicalGap, worst: worst, highest: highest, date: date, whole: whole,
    boxes: boxesDemo, chart: chartDemo, chain: chainDemo, illPoints: illPoints, dataPoints: dataPoints,
    tween: tween, at: at, N: N, IN_BED: IN_BED, FIT: FIT, GUESS: GUESS, STEP: STEP
  };
})();
