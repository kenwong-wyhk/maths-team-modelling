/* Moving pictures for Model Workshop 2, Fitting and forecasting (workshop/02-live.html).

   ForecastDemos.squares(el, opts)   five points and a line to drag; each gap is drawn as a square
   ForecastDemos.stories(el)         three small sketches: the same amount, the same percentage, a ceiling
   ForecastDemos.chart(el, opts)     Hong Kong's population with fitted curves, hidden years, gaps and the future
   ForecastDemos.fit(model, from, to, deg)   the fitted curve as a function of the year (population in thousands)

   The population is the Census and Statistics Department's mid-year figure (Table 110-01001, read
   7 Dec 2026; 2026 is provisional). Every figure the pictures show matches
   Model Workshop/tools/check_workshop_02.py on the coach's drive; the checks at the end of this file
   say so in the browser console if a number here is changed by mistake. */
var ForecastDemos = (function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var BLUE = "#004898", RED = "#d7000f", GREEN = "#2e7d32", INK = "#231f20", MUTED = "#6d6e71", FRAME = "#a7a9ac";
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- The data ---------- */
  var POP = {
    1961: 3168.1, 1962: 3305.2, 1963: 3420.9, 1964: 3504.6, 1965: 3597.9, 1966: 3629.9,
    1967: 3722.8, 1968: 3802.7, 1969: 3863.9, 1970: 3959.0, 1971: 4045.3, 1972: 4123.6,
    1973: 4241.6, 1974: 4377.8, 1975: 4461.6, 1976: 4518.0, 1977: 4583.7, 1978: 4667.5,
    1979: 4929.7, 1980: 5063.1, 1981: 5183.4, 1982: 5264.5, 1983: 5345.1, 1984: 5397.9,
    1985: 5456.2, 1986: 5524.6, 1987: 5580.5, 1988: 5627.6, 1989: 5686.2, 1990: 5704.5,
    1991: 5752.0, 1992: 5800.5, 1993: 5901.0, 1994: 6035.4, 1995: 6156.1, 1996: 6435.5,
    1997: 6489.3, 1998: 6543.7, 1999: 6606.5, 2000: 6665.0, 2001: 6714.3, 2002: 6744.1,
    2003: 6730.8, 2004: 6783.5, 2005: 6813.2, 2006: 6857.1, 2007: 6916.3, 2008: 6957.8,
    2009: 6972.8, 2010: 7024.2, 2011: 7071.6, 2012: 7150.1, 2013: 7178.9, 2014: 7229.5,
    2015: 7291.3, 2016: 7336.6, 2017: 7393.2, 2018: 7452.6, 2019: 7507.9, 2020: 7481.0,
    2021: 7413.1, 2022: 7346.1, 2023: 7536.1, 2024: 7524.1, 2025: 7498.9, 2026: 7518.3
  };
  var FIRST = 1961, LAST = 2026, T0 = 1961;
  var GOV = { year: 2046, mid: 8190, low: 7760, high: 8960 };   // thousands; projection published Aug 2023
  var MODELS = {
    line: { name: "Line", color: BLUE, dash: "12 7" },
    exp:  { name: "Exponential", color: RED, dash: "4 6" },
    logi: { name: "Logistic", color: GREEN, dash: "" },
    poly: { name: "Polynomial", color: RED, dash: "" }
  };

  /* ---------- Least squares ---------- */
  function solve(a, b) {
    var n = b.length, m = a.map(function (row, i) { return row.concat([b[i]]); });
    for (var col = 0; col < n; col++) {
      var piv = col;
      for (var r = col + 1; r < n; r++) if (Math.abs(m[r][col]) > Math.abs(m[piv][col])) piv = r;
      var tmp = m[col]; m[col] = m[piv]; m[piv] = tmp;
      for (r = 0; r < n; r++) {
        if (r === col) continue;
        var f = m[r][col] / m[col][col];
        for (var k = col; k <= n; k++) m[r][k] -= f * m[col][k];
      }
    }
    return m.map(function (row, i) { return row[n] / row[i]; });
  }
  function lineFit(xs, ys) {
    var n = xs.length, mx = 0, my = 0, sxy = 0, sxx = 0, i;
    for (i = 0; i < n; i++) { mx += xs[i] / n; my += ys[i] / n; }
    for (i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) * (xs[i] - mx); }
    var b = sxy / sxx;
    return { a: my - b * mx, b: b };
  }
  /* x is scaled to -1..1 first, so that degree 6 is still accurate; the best polynomial does not depend on it. */
  function polyFit(xs, ys, deg) {
    var lo = Math.min.apply(null, xs), hi = Math.max.apply(null, xs), mid = (lo + hi) / 2, half = (hi - lo) / 2;
    var us = xs.map(function (x) { return (x - mid) / half; });
    var a = [], b = [], i, j;
    for (i = 0; i <= deg; i++) {
      a.push([]);
      for (j = 0; j <= deg; j++) a[i].push(us.reduce(function (s, u) { return s + Math.pow(u, i + j); }, 0));
      b.push(us.reduce(function (s, u, k) { return s + ys[k] * Math.pow(u, i); }, 0));
    }
    var c = solve(a, b);
    return function (x) { var u = (x - mid) / half, s = 0; for (var k = 0; k < c.length; k++) s += c[k] * Math.pow(u, k); return s; };
  }
  function logistic(K, c, r) { return function (t) { return K / (1 + c * Math.exp(-r * t)); }; }
  function sse(f, ts, ys) { var s = 0; for (var i = 0; i < ts.length; i++) s += Math.pow(f(ts[i]) - ys[i], 2); return s; }
  /* Least squares for y = K / (1 + c e^(-rt)): try many ceilings K (for each, ln(K/y - 1) is a straight
     line), keep the best, then improve all three numbers together (Levenberg-Marquardt). */
  function logisticFit(ts, ys) {
    var top = Math.max.apply(null, ys), best = null, i;
    for (i = 1; i < 400; i++) {
      var K = top * (1 + i * 0.005);
      var l = lineFit(ts, ys.map(function (y) { return Math.log(K / y - 1); }));
      var s = sse(logistic(K, Math.exp(l.a), -l.b), ts, ys);
      if (!best || s < best.s) best = { s: s, p: [K, Math.exp(l.a), -l.b] };
    }
    var p = best.p, lam = 1e-3, sOld = best.s, sNew = sOld;
    for (var it = 0; it < 500; it++) {
      var jtj = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], jtr = [0, 0, 0];
      for (i = 0; i < ts.length; i++) {
        var e = Math.exp(-p[2] * ts[i]), d = 1 + p[1] * e;
        var row = [1 / d, -p[0] * e / (d * d), p[0] * p[1] * ts[i] * e / (d * d)], res = p[0] / d - ys[i];
        for (var u = 0; u < 3; u++) { jtr[u] += row[u] * res; for (var v = 0; v < 3; v++) jtj[u][v] += row[u] * row[v]; }
      }
      var moved = false;
      while (!moved) {
        var a = jtj.map(function (r, u) { return r.map(function (x, v) { return u === v ? x * (1 + lam) : x; }); });
        var step = solve(a, jtr.map(function (x) { return -x; }));
        var q = [p[0] + step[0], p[1] + step[1], p[2] + step[2]];
        if (q[0] > 0 && q[1] > 0) {
          sNew = sse(logistic(q[0], q[1], q[2]), ts, ys);
          if (sNew < sOld) { p = q; lam /= 3; moved = true; break; }
        }
        lam *= 4;
        if (lam > 1e12) return p;
      }
      if (Math.abs(sOld - sNew) < 1e-12 * sOld) break;
      sOld = sNew;
    }
    return p;
  }

  var cache = {};
  /* The fitted curve, as a function of the year. Population in thousands. */
  function fit(model, from, to, deg) {
    from = from || FIRST; to = to || LAST;
    var key = [model, from, to, deg].join(",");
    if (cache[key]) return cache[key];
    var years = [], ts = [], ps = [], y, f, params;
    for (y = from; y <= to; y++) { years.push(y); ts.push(y - T0); ps.push(POP[y]); }
    if (model === "line") {
      var l = lineFit(ts, ps); params = l;
      f = function (yr) { return l.a + l.b * (yr - T0); };
    } else if (model === "exp") {
      var e = lineFit(ts, ps.map(Math.log)); params = { A: Math.exp(e.a), g: Math.exp(e.b) };
      f = function (yr) { return params.A * Math.pow(params.g, yr - T0); };
    } else if (model === "logi") {
      var q = logisticFit(ts, ps), lg = logistic(q[0], q[1], q[2]); params = { K: q[0], c: q[1], g: Math.exp(q[2]) };
      f = function (yr) { return lg(yr - T0); };
    } else if (model === "poly") {
      var pf = polyFit(ts, ps, deg); params = { deg: deg };
      f = function (yr) { return pf(yr - T0); };
    }
    f.params = params;
    cache[key] = f;
    return f;
  }
  /* The typical gap: square root of the mean squared gap, in thousands. */
  function typicalGap(f, from, to) {
    var s = 0, n = 0;
    for (var y = from; y <= to; y++) { s += Math.pow(f(y) - POP[y], 2); n++; }
    return Math.sqrt(s / n);
  }
  function rSquared(f, from, to) {
    var m = 0, n = to - from + 1, y, res = 0, tot = 0;
    for (y = from; y <= to; y++) m += POP[y] / n;
    for (y = from; y <= to; y++) { res += Math.pow(f(y) - POP[y], 2); tot += Math.pow(POP[y] - m, 2); }
    return 1 - res / tot;
  }
  function mil(x) { return (x / 1000).toFixed(2).replace("-", "−"); }

  /* ---------- Helpers ---------- */
  function svg(tag, attrs, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function make(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function ease(p) { return p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }
  /* Calls fn(0..1) over ms; stops if alive() turns false (the presenter left the scene). */
  function tween(ms, fn, alive) {
    alive = alive || function () { return true; };
    return new Promise(function (done) {
      if (calm || ms <= 0) { fn(1); return done(); }
      var t0 = performance.now();
      (function frame(now) {
        if (!alive()) return done();
        var p = Math.min(1, (now - t0) / ms);
        fn(ease(p));
        if (p < 1) requestAnimationFrame(frame); else done();
      })(t0);
    });
  }
  function clear(g) { while (g.firstChild) g.removeChild(g.firstChild); }

  /* ---------- 1. Least squares: every gap is a square ---------- */
  var FIVE = [[0, 1], [1, 3], [2, 2], [3, 5], [4, 4]];
  function squaresDemo(root, opts) {
    opts = opts || {};
    var U = 74, X0 = 70, Y0 = 520, W = X0 + 5.3 * U + 30, H = Y0 + 50;
    var X = function (x) { return X0 + (x + 0.5) * U; }, Y = function (y) { return Y0 - y * U; };
    var box = svg("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Five points and a straight line. Each gap between a point and the line is drawn as a square." });
    box.style.touchAction = "none"; box.style.width = "100%"; box.style.height = "auto";
    var grid = svg("g", {});
    for (var gx = 0; gx <= 4; gx++) {
      grid.appendChild(svg("line", { x1: X(gx), y1: Y0, x2: X(gx), y2: Y0 + 6, stroke: INK }));
      grid.appendChild(svg("text", { x: X(gx), y: Y0 + 28, "text-anchor": "middle", "font-size": 20, fill: MUTED }, gx));
    }
    for (var gy = 0; gy <= 6; gy++) {
      grid.appendChild(svg("line", { x1: X(-.5), y1: Y(gy), x2: X(4.5), y2: Y(gy), stroke: "#e6e7e8" }));
      grid.appendChild(svg("text", { x: X(-.5) - 10, y: Y(gy) + 6, "text-anchor": "end", "font-size": 20, fill: MUTED }, gy));
    }
    grid.appendChild(svg("line", { x1: X(-.5), y1: Y0, x2: X(4.5), y2: Y0, stroke: INK, "stroke-width": 1.5 }));
    grid.appendChild(svg("line", { x1: X(-.5), y1: Y0, x2: X(-.5), y2: Y(6.6), stroke: INK, "stroke-width": 1.5 }));
    box.appendChild(grid);
    var sq = svg("g", {}), ln = svg("line", { stroke: BLUE, "stroke-width": 4 }), dots = svg("g", {}), handles = svg("g", {});
    box.appendChild(sq); box.appendChild(ln); box.appendChild(dots); box.appendChild(handles);
    FIVE.forEach(function (p) { dots.appendChild(svg("circle", { cx: X(p[0]), cy: Y(p[1]), r: 8, fill: INK })); });
    var h0 = svg("circle", { r: 15, fill: "#ffffff", stroke: BLUE, "stroke-width": 4, style: "cursor:grab" });
    var h4 = svg("circle", { r: 15, fill: "#ffffff", stroke: BLUE, "stroke-width": 4, style: "cursor:grab" });
    handles.appendChild(h0); handles.appendChild(h4);
    var read = make("div", "fc-readout");
    var total = make("p", "fc-total"), eq = make("p", "fc-eq");
    read.appendChild(total); read.appendChild(eq);
    var wrap = make("div", "fc-squares");
    wrap.appendChild(box); wrap.appendChild(read);
    root.appendChild(wrap);

    var at0 = 3, at4 = 3;   // the line's height at x = 0 and at x = 4
    function totalOf(a0, a4) {
      return FIVE.reduce(function (s, p) { var yl = a0 + (a4 - a0) * p[0] / 4; return s + Math.pow(p[1] - yl, 2); }, 0);
    }
    function draw() {
      var b = (at4 - at0) / 4, a = at0;
      ln.setAttribute("x1", X(-.5)); ln.setAttribute("y1", Y(a - .5 * b));
      ln.setAttribute("x2", X(4.5)); ln.setAttribute("y2", Y(a + 4.5 * b));
      h0.setAttribute("cx", X(0)); h0.setAttribute("cy", Y(at0));
      h4.setAttribute("cx", X(4)); h4.setAttribute("cy", Y(at4));
      clear(sq);
      FIVE.forEach(function (p) {
        var yl = a + b * p[0], gap = p[1] - yl, side = Math.abs(gap) * U;
        var left = p[0] === 4 ? X(p[0]) - side : X(p[0]);   // the last square goes to the left, to stay on the graph
        sq.appendChild(svg("rect", { x: left, y: Math.min(Y(p[1]), Y(yl)), width: side, height: side,
          fill: BLUE, "fill-opacity": .16, stroke: BLUE, "stroke-width": 1.5 }));
      });
      var t = totalOf(at0, at4);
      total.innerHTML = "";
      total.appendChild(make("small", "", "Total area of the squares"));
      total.appendChild(make("b", "", t.toFixed(2)));
      eq.textContent = "Line: y = " + b.toFixed(2) + "x + " + a.toFixed(2);
      if (opts.onChange) opts.onChange(t);
    }
    function moveTo(a0, a4, alive, ms) {
      var f0 = at0, f4 = at4;
      return tween(ms === undefined ? 1400 : ms, function (p) { at0 = f0 + (a0 - f0) * p; at4 = f4 + (a4 - f4) * p; draw(); }, alive);
    }
    var drag = null;
    function pick(e) {
      var m = box.getScreenCTM(); if (!m) return null;
      var pt = box.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      return pt.matrixTransform(m.inverse());
    }
    box.addEventListener("pointerdown", function (e) {
      var q = pick(e); if (!q) return;
      drag = Math.abs(q.x - X(0)) < Math.abs(q.x - X(4)) ? 0 : 4;
      box.setPointerCapture(e.pointerId); e.preventDefault();
      move(e);
    });
    function move(e) {
      if (drag === null) return;
      var q = pick(e); if (!q) return;
      var v = Math.max(-0.5, Math.min(6.5, (Y0 - q.y) / U));
      if (drag === 0) at0 = v; else at4 = v;
      draw();
    }
    box.addEventListener("pointermove", move);
    box.addEventListener("pointerup", function () { drag = null; });
    box.addEventListener("pointercancel", function () { drag = null; });
    draw();
    var best = lineFit([0, 1, 2, 3, 4], [1, 3, 2, 5, 4]);
    return {
      reset: function () { at0 = 3; at4 = 3; draw(); },
      joinEnds: function (alive) { return moveTo(1, 4, alive); },
      best: function (alive) { return moveTo(best.a, best.a + 4 * best.b, alive); },
      total: function () { return totalOf(at0, at4); }
    };
  }

  /* ---------- 2. Three stories, three shapes ---------- */
  function storiesDemo(root) {
    var defs = [
      { key: "line", title: "The same amount more each year", f: function (t) { return 1 + 0.5 * t; }, formula: "P = a + b × t" },
      { key: "exp", title: "The same percentage more each year", f: function (t) { return 1.2 * Math.pow(1.21, t); }, formula: "P = A × g<sup>t</sup>" },
      { key: "logi", title: "Fast, then slower, towards a ceiling", f: function (t) { return 8 / (1 + 7 * Math.pow(1.9, -t)); }, formula: "P = K ÷ (1 + c × g<sup>−t</sup>)" }
    ];
    var wrap = make("div", "fc-stories"), paths = [];
    defs.forEach(function (d) {
      var cell = make("div", "fc-story");
      var box = svg("svg", { viewBox: "0 0 300 220", role: "img", "aria-label": d.title });
      box.appendChild(svg("line", { x1: 20, y1: 200, x2: 290, y2: 200, stroke: INK, "stroke-width": 1.5 }));
      box.appendChild(svg("line", { x1: 20, y1: 200, x2: 20, y2: 10, stroke: INK, "stroke-width": 1.5 }));
      if (d.key === "logi") {
        box.appendChild(svg("line", { x1: 20, y1: 200 - 8 * 22, x2: 290, y2: 200 - 8 * 22, stroke: GREEN, "stroke-width": 1.5, "stroke-dasharray": "6 5" }));
        box.appendChild(svg("text", { x: 286, y: 200 - 8 * 22 - 8, "text-anchor": "end", "font-size": 18, fill: GREEN }, "ceiling K"));
      }
      var pts = [];
      for (var t = 0; t <= 10.001; t += .1) pts.push((20 + t * 26.5).toFixed(1) + "," + (200 - Math.min(8.6, d.f(t)) * 22).toFixed(1));
      var path = svg("polyline", { points: pts.join(" "), fill: "none", stroke: MODELS[d.key].color, "stroke-width": 5, "stroke-linecap": "round" });
      box.appendChild(path);
      paths.push(path);
      cell.appendChild(box);
      cell.appendChild(make("h3", "", MODELS[d.key].name));
      cell.appendChild(make("p", "", d.title));
      var fm = make("p", "fc-formula"); fm.innerHTML = d.formula; cell.appendChild(fm);
      wrap.appendChild(cell);
    });
    root.appendChild(wrap);
    function play(alive) {
      paths.forEach(function (p) { var L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; });
      return paths.reduce(function (chain, p) {
        return chain.then(function () {
          var L = p.getTotalLength();
          return tween(1100, function (q) { p.style.strokeDashoffset = L * (1 - q); }, alive);
        });
      }, Promise.resolve());
    }
    return { play: play };
  }

  /* ---------- 3. The population chart ---------- */
  /* state: x0, x1 (years shown), yMax (millions), from, to (years fitted), show {model: 0..1}, deg,
     cover (0..1: the curtain over the hidden years), dots (0..1: dots appearing), gaps (model or null), gov (0..1) */
  function chartDemo(root, opts) {
    opts = opts || {};
    var strip = !!opts.strip;
    var W = 1000, L = 96, R = 840, T = 22, B = strip ? 392 : 500, S0 = 492, S1 = 622, H = strip ? 640 : 560;
    var box = svg("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": opts.label || "Hong Kong's population, 1961 to 2026, with curves fitted to it." });
    box.style.width = "100%"; box.style.height = "auto";
    var id = "fc" + Math.random().toString(36).slice(2, 8);
    var defs = svg("defs", {}), clip = svg("clipPath", { id: id });
    clip.appendChild(svg("rect", { x: L, y: T, width: R - L, height: B - T }));
    defs.appendChild(clip); box.appendChild(defs);
    var gAxes = svg("g", {}), gCover = svg("g", {}), gDots = svg("g", {}), gCurves = svg("g", { "clip-path": "url(#" + id + ")" }),
      gGov = svg("g", {}), gLabels = svg("g", {}), gStrip = svg("g", {});
    [gAxes, gCover, gDots, gCurves, gGov, gLabels, gStrip].forEach(function (g) { box.appendChild(g); });
    root.appendChild(box);

    var state = Object.assign({ x0: 1960, x1: 2026, yMax: 12, from: FIRST, to: LAST, show: {}, deg: 1, cover: 0, dots: 1, gaps: null, gov: 0 }, opts.start || {});
    state.show = Object.assign({}, state.show);
    function X(year) { return L + (year - state.x0) / (state.x1 - state.x0) * (R - L); }
    function Y(th) { return B - th / 1000 / state.yMax * (B - T); }
    function curveOf(m) { return fit(m, state.from, state.to, m === "poly" ? state.deg : undefined); }

    function axes() {
      clear(gAxes);
      var span = state.x1 - state.x0, stepX = span > 100 ? 20 : 10;
      for (var yr = Math.ceil(state.x0 / stepX) * stepX; yr <= state.x1 + .01; yr += stepX) {
        gAxes.appendChild(svg("line", { x1: X(yr), y1: B, x2: X(yr), y2: B + 7, stroke: INK }));
        gAxes.appendChild(svg("text", { x: X(yr), y: B + 30, "text-anchor": "middle", "font-size": 20, fill: MUTED }, yr));
      }
      var stepY = state.yMax > 16 ? 4 : 2;
      for (var v = 0; v <= state.yMax + .01; v += stepY) {
        gAxes.appendChild(svg("line", { x1: L, y1: Y(v * 1000), x2: R, y2: Y(v * 1000), stroke: v === 0 ? INK : "#e6e7e8", "stroke-width": v === 0 ? 1.5 : 1 }));
        gAxes.appendChild(svg("text", { x: L - 12, y: Y(v * 1000) + 7, "text-anchor": "end", "font-size": 20, fill: MUTED }, v));
      }
      gAxes.appendChild(svg("line", { x1: L, y1: T, x2: L, y2: B, stroke: INK, "stroke-width": 1.5 }));
      gAxes.appendChild(svg("text", { x: L - 66, y: (T + B) / 2, "text-anchor": "middle", "font-size": 20, fill: INK, transform: "rotate(-90 " + (L - 66) + " " + (T + B) / 2 + ")" }, "Population (millions)"));
      if (state.x1 > LAST + .5) {
        gAxes.appendChild(svg("line", { x1: X(LAST + .5), y1: T, x2: X(LAST + .5), y2: B, stroke: FRAME, "stroke-dasharray": "3 5" }));
        gAxes.appendChild(svg("text", { x: X(LAST + .5) + 8, y: B - 12, "font-size": 18, fill: MUTED }, "future"));
      }
    }
    function cover() {
      clear(gCover);
      if (state.to >= LAST || state.cover <= 0.001) return;
      var x = X(state.to + .5), w = X(LAST + .5) - x;
      gCover.appendChild(svg("rect", { x: x, y: T, width: w, height: B - T, fill: "#e6e7e8", opacity: state.cover }));
      gCover.appendChild(svg("text", { x: x + w / 2, y: T + 26, "text-anchor": "middle", "font-size": 19, fill: INK, opacity: state.cover },
        "hidden: " + (state.to + 1) + "–" + LAST));
    }
    function dots() {
      clear(gDots);
      var n = LAST - FIRST + 1, shown = Math.round(state.dots * n);
      for (var i = 0; i < shown; i++) {
        var yr = FIRST + i, hidden = yr > state.to, out = yr < state.from;
        var op = hidden ? 1 - state.cover : (out ? .35 : 1);
        if (op < 0.02) continue;
        gDots.appendChild(svg("circle", { cx: X(yr), cy: Y(POP[yr]), r: 4.5, fill: hidden ? "#ffffff" : INK, stroke: INK, "stroke-width": hidden ? 2 : 0, opacity: op }));
      }
    }
    function curves() {
      clear(gCurves); clear(gLabels);
      var labels = [];
      Object.keys(state.show).forEach(function (m) {
        var p = state.show[m];
        if (!(p > 0.001)) return;
        var f = curveOf(m), start = state.from, end = start + (state.x1 - start) * p, pts = [];
        for (var yr = start; yr <= end + 1e-9; yr += .25) {
          var v = f(yr), y = Y(v);
          pts.push(X(yr).toFixed(1) + "," + Math.max(-2000, Math.min(4000, y)).toFixed(1));
        }
        var mm = MODELS[m];
        gCurves.appendChild(svg("polyline", { points: pts.join(" "), fill: "none", stroke: mm.color, "stroke-width": m === "logi" ? 5 : 4, "stroke-dasharray": mm.dash, "stroke-linecap": "round" }));
        if (p > .98) {
          var v1 = f(state.x1);
          labels.push({ m: m, v: v1, y: Math.max(T + 10, Math.min(B - 4, Y(v1))) });
        }
      });
      labels.sort(function (a, b) { return a.y - b.y; });
      for (var i = 1; i < labels.length; i++) if (labels[i].y - labels[i - 1].y < 50) labels[i].y = labels[i - 1].y + 50;
      labels.forEach(function (l) {
        var mm = MODELS[l.m], name = l.m === "poly" ? "Degree " + state.deg : mm.name;
        var off = Y(l.v) < T ? " ↑" : (Y(l.v) > B ? " ↓" : "");
        gLabels.appendChild(svg("line", { x1: R + 14, y1: l.y - 8, x2: R + 50, y2: l.y - 8, stroke: mm.color, "stroke-width": 4, "stroke-dasharray": mm.dash }));
        gLabels.appendChild(svg("text", { x: R + 58, y: l.y - 2, "font-size": 19, fill: INK }, name + off));
        gLabels.appendChild(svg("text", { x: R + 14, y: l.y + 24, "font-size": 24, "font-weight": 700, fill: INK }, mil(l.v)));
      });
    }
    function gov() {
      clear(gGov);
      if (state.gov <= 0.001 || state.x1 < GOV.year - .5) return;
      var x = X(GOV.year) - 30, o = state.gov;
      gGov.appendChild(svg("line", { x1: x, y1: Y(GOV.low), x2: x, y2: Y(GOV.high), stroke: INK, "stroke-width": 3, opacity: o }));
      [GOV.low, GOV.high].forEach(function (v) { gGov.appendChild(svg("line", { x1: x - 9, y1: Y(v), x2: x + 9, y2: Y(v), stroke: INK, "stroke-width": 3, opacity: o })); });
      gGov.appendChild(svg("rect", { x: x - 9, y: Y(GOV.mid) - 9, width: 18, height: 18, fill: "#ffffff", stroke: INK, "stroke-width": 3, transform: "rotate(45 " + x + " " + Y(GOV.mid) + ")", opacity: o }));
      gGov.appendChild(svg("text", { x: x - 18, y: Y(GOV.high) - 12, "text-anchor": "end", "font-size": 19, fill: INK, opacity: o }, "Government: 8.19 (7.76 to 8.96)"));
    }
    function gaps() {
      clear(gStrip);
      if (!strip || !state.gaps) return;
      var f = curveOf(state.gaps), mm = MODELS[state.gaps], mid = (S0 + S1) / 2, scale = (S1 - S0) / 2 / 600;
      gStrip.appendChild(svg("line", { x1: L, y1: mid, x2: R, y2: mid, stroke: INK, "stroke-width": 1.5 }));
      gStrip.appendChild(svg("text", { x: L - 12, y: S0 + 8, "text-anchor": "end", "font-size": 17, fill: MUTED }, "+600"));
      gStrip.appendChild(svg("text", { x: L - 12, y: S1, "text-anchor": "end", "font-size": 17, fill: MUTED }, "−600"));
      gStrip.appendChild(svg("text", { x: L, y: S0 - 26, "font-size": 19, fill: INK },
        "Gaps for the " + mm.name.toLowerCase() + ": real minus curve, thousands. Typical gap " + Math.round(typicalGap(f, state.from, state.to)) + " thousand."));
      var w = Math.max(3, (R - L) / (state.x1 - state.x0) * .7);
      for (var yr = state.from; yr <= state.to; yr++) {
        var gp = POP[yr] - f(yr), h = Math.min(Math.abs(gp), 640) * scale;
        gStrip.appendChild(svg("rect", { x: X(yr) - w / 2, y: gp > 0 ? mid - h : mid, width: w, height: Math.max(h, .5), fill: gp > 0 ? BLUE : RED }));
      }
    }
    function draw() { axes(); cover(); dots(); curves(); gov(); gaps(); }

    /* Move to a new state. Numbers (and each curve's progress) slide; everything else changes at once. */
    function set(to, ms, alive) {
      to = to || {};
      var from = { x0: state.x0, x1: state.x1, yMax: state.yMax, cover: state.cover, dots: state.dots, gov: state.gov, show: Object.assign({}, state.show) };
      ["from", "to", "deg", "gaps"].forEach(function (k) { if (k in to) state[k] = to[k]; });
      var goal = { show: Object.assign({}, state.show, to.show || {}) };
      ["x0", "x1", "yMax", "cover", "dots", "gov"].forEach(function (k) { goal[k] = k in to ? to[k] : state[k]; });
      Object.keys(goal.show).forEach(function (m) { if (!(m in from.show)) from.show[m] = 0; });
      return tween(ms === undefined ? 1400 : ms, function (p) {
        ["x0", "x1", "yMax", "cover", "dots", "gov"].forEach(function (k) { state[k] = from[k] + (goal[k] - from[k]) * p; });
        Object.keys(goal.show).forEach(function (m) { state.show[m] = from.show[m] + (goal.show[m] - from.show[m]) * p; });
        draw();
      }, alive);
    }
    draw();
    return { set: set, state: function () { return state; }, curve: curveOf };
  }

  /* ---------- Checks against the coach's script ---------- */
  (function () {
    function near(a, b, what) { console.assert(Math.abs(a - b) < 0.006, "ForecastDemos: " + what + " is " + a.toFixed(3) + ", expected " + b); }
    var five = lineFit([0, 1, 2, 3, 4], [1, 3, 2, 5, 4]);
    near(five.b, 0.8, "test line slope"); near(five.a, 1.4, "test line intercept");
    var line = fit("line"), exp = fit("exp"), logi = fit("logi");
    near(line(2046) / 1000, 9.51, "line 2046"); near(exp(2046) / 1000, 11.15, "exponential 2046"); near(logi(2046) / 1000, 7.92, "logistic 2046");
    near(logi.params.K / 1000, 8.13, "logistic ceiling");
    near(typicalGap(line, 1961, 2026) / 1000, .250, "line typical gap"); near(typicalGap(logi, 1961, 2026) / 1000, .081, "logistic typical gap");
    near(typicalGap(fit("line", 1961, 2011), 2012, 2026) / 1000, .713, "line hidden gap");
    near(typicalGap(fit("exp", 1961, 2011), 2012, 2026) / 1000, 1.559, "exponential hidden gap");
    near(typicalGap(fit("logi", 1961, 2011), 2012, 2026) / 1000, .079, "logistic hidden gap");
    near(fit("logi", 1961, 2019)(2026) / 1000, 7.66, "logistic from 2019, 2026");
    near(fit("poly", 1961, 2011, 6)(2046) / 1000, -35.42, "degree 6 from 2011, 2046");
    near(rSquared(fit("poly", 1961, 2011, 6), 1961, 2011), .9957, "degree 6 R squared");
    near(fit("logi", 2006, 2026)(2046) / 1000, 7.67, "logistic from 2006");
    near(fit("line", 2006, 2026)(2046) / 1000, 8.31, "line from 2006");
  })();

  return {
    squares: squaresDemo, stories: storiesDemo, chart: chartDemo,
    fit: fit, typicalGap: typicalGap, rSquared: rSquared, mil: mil, POP: POP, GOV: GOV, MODELS: MODELS
  };
})();
