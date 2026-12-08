/* Moving pictures for Model Workshop 5, Chance (workshop/05-live.html).

   ChanceDemos.flu(seed, opts)       one run of the 1978 flu where every boy rolls his own dice
   ChanceDemos.runs(first, n, opts)  n runs, run k with seed first + k
   ChanceDemos.oneDie(seed)          the one-die game: 1-2 gets better, 3-6 passes it on; stop at 0 or 5 ill
   ChanceDemos.classGame(seed)       a class of 30 played to the end, with a row die and a seat die
   ChanceDemos.die(el), seats(el), hist(el, opts), plot(el, opts)   the pictures

   The random numbers come from a small generator called mulberry32, written the same way in the
   coach's script Model Workshop/tools/check_workshop_05.py, so with the same seed the runs here are
   exactly the runs counted there. The checks at the end of this file say so in the browser console
   if a number here is changed by mistake: open the page with ?check at the end of its address. */
var ChanceDemos = (function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var BLUE = "#004898", RED = "#d7000f", INK = "#231f20", MUTED = "#6d6e71", FRAME = "#a7a9ac", PAPER = "#f1f2f2";
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Random numbers ---------- */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /* How many of n boys "roll a success" when each has chance p (counted by skipping ahead). */
  function binom(rand, n, p) {
    if (n <= 0 || p <= 0) return 0;
    if (p >= 1) return n;
    var lq = Math.log(1 - p), x = 0, c = 0;
    for (;;) {
      x += Math.floor(Math.log(1 - rand()) / lq) + 1;
      if (x > n) return c;
      c++;
    }
  }
  /* k-th percentile by counting: of n values in order, value number ceil(k/100 x n). */
  function pct(sorted, k) { return sorted[Math.ceil(k / 100 * sorted.length) - 1]; }
  function sortNum(a) { return a.slice().sort(function (x, y) { return x - y; }); }

  /* ---------- The 1978 flu with chance ---------- */
  var N = 763, B = 1.75, D = 2.2, STEP = 0.1, SMALL = 50;
  /* One run: 3 ill (or opts.i0) on 22 January; each step of 0.1 day every boy who can catch it catches it
     with chance b x I / N x 0.1, and every ill boy gets better with chance 0.1 / d. opts.vacc: share of the
     healthy boys given a jab before term. opts.trace: also keep the ill boys after every step. */
  function flu(seed, o) {
    o = o || {};
    var i0 = o.i0 === undefined ? 3 : o.i0, vacc = o.vacc || 0, days = o.days === undefined ? 60 : o.days;
    var b = o.b === undefined ? B : o.b, d = o.d === undefined ? D : o.d;
    var rand = rng(seed), s = Math.round((N - i0) * (1 - vacc)), i = i0, ever = i0, pr = STEP / d;
    var daily = [i], trace = o.trace ? [[0, i]] : null, per = 10;
    for (var k = 1; k <= days * per; k++) {
      if (i > 0) {
        var nw = binom(rand, s, b * i * STEP / N), bt = binom(rand, i, pr);
        s -= nw; i += nw - bt; ever += nw;
        if (trace) trace.push([k / per, i]);
      } else if (trace && trace[trace.length - 1][1] !== 0) trace.push([k / per, 0]);
      if (k % per === 0) daily.push(i);
    }
    var worst = 0, day = 0;
    daily.forEach(function (v, j) { if (v > worst) { worst = v; day = j; } });
    return { daily: daily, ever: ever, worst: worst, day: day, trace: trace, fizzled: ever < SMALL };
  }
  function runs(first, n, o) { var out = []; for (var k = 0; k < n; k++) out.push(flu(first + k, o)); return out; }
  function count(list, fn) { var c = 0; list.forEach(function (x) { if (fn(x)) c++; }); return c; }

  /* ---------- The dice games ---------- */
  function oneDie(seed, stop) {
    stop = stop || 5;
    var rand = rng(seed), ill = 1, rolls = [];
    while (ill > 0 && ill < stop) {
      var die = Math.floor(rand() * 6) + 1;
      rolls.push(die); ill += die <= 2 ? -1 : 1;
    }
    return { fizzled: ill === 0, rolls: rolls };
  }
  /* A class of 30 (5 rows of 6 seats), 1 ill. Each roll: 1-2 an ill student gets better; 3-6 an ill student
     meets the student in a random seat, who catches it only if they can. Seats 0 .. s-1 are the ones who can. */
  function classGame(seed, n) {
    n = n || 30;
    var rand = rng(seed), s = n - 1, i = 1, ever = 1, events = [], trace = [1];
    while (i > 0) {
      var die = Math.floor(rand() * 6) + 1, ev = { die: die };
      if (die <= 2) i--;
      else {
        var seat = Math.floor(rand() * n);
        ev.seat = seat; ev.caught = seat < s;
        if (ev.caught) { s--; i++; ever++; }
      }
      events.push(ev); trace.push(i);
    }
    return { ever: ever, rolls: events.length, events: events, trace: trace };
  }
  /* Exact chance of each final number ever ill in the class game. */
  function classExact(n) {
    n = n || 30;
    var alive = {}, fin = [];
    for (var k = 0; k <= n; k++) fin.push(0);
    alive[(n - 1) + "," + 1] = 1;
    for (var s = n - 1; s >= 0; s--) for (var i = n; i >= 1; i--) {
      var key = s + "," + i, p = alive[key];
      if (p === undefined) continue;
      delete alive[key];
      var a = 1 / 3, c = 2 / 3 * s / n;
      if (i === 1) fin[n - s] += p * a / (a + c);
      else alive[s + "," + (i - 1)] = (alive[s + "," + (i - 1)] || 0) + p * a / (a + c);
      if (s > 0) alive[(s - 1) + "," + (i + 1)] = (alive[(s - 1) + "," + (i + 1)] || 0) + p * c / (a + c);
    }
    return fin;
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
  function whole(x) { return Math.round(x).toLocaleString("en-GB").replace("-", "−"); }
  function niceStep(range, parts) { var raw = range / (parts || 5), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; }

  /* ---------- A die ---------- */
  var PIPS = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[28, 28], [50, 50], [72, 72]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]],
    5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]], 6: [[28, 26], [72, 26], [28, 50], [72, 50], [28, 74], [72, 74]] };
  function die(el, size, label) {
    var box = svg("svg", { viewBox: "0 0 100 " + (label ? 128 : 100), width: size || 110, role: "img", "aria-label": label || "a die" });
    box.style.overflow = "visible";
    var face = svg("rect", { x: 3, y: 3, width: 94, height: 94, rx: 16, fill: "#fff", stroke: INK, "stroke-width": 3 });
    var g = svg("g", {});
    box.appendChild(face); box.appendChild(g);
    if (label) box.appendChild(svg("text", { x: 50, y: 124, "text-anchor": "middle", "font-size": 17, fill: MUTED }, label));
    el.appendChild(box);
    function show(n, color) {
      clear(g);
      if (!n) return;
      PIPS[n].forEach(function (p) { g.appendChild(svg("circle", { cx: p[0], cy: p[1], r: 9, fill: color || INK })); });
    }
    function roll(n, ms, alive) {
      var k = 0;
      return new Promise(function (done) {
        if (calm || !ms) { show(n); done(true); return; }
        (function spin() {
          if (alive && !alive()) { done(false); return; }
          if (k * 70 >= ms) { show(n); done(true); return; }
          show(1 + Math.floor(Math.random() * 6)); k++;
          setTimeout(spin, 70);
        })();
      });
    }
    function seatFace(n, color) { show(n, color); }
    return { show: show, roll: roll, seatFace: seatFace, el: box };
  }

  /* ---------- A class of 30: 5 rows of 6 seats ---------- */
  function seats(el, n) {
    n = n || 30;
    var cols = 6, rows = Math.ceil(n / cols), W = 600, CELL = 92, X0 = 40, Y0 = 70;
    var box = svg("svg", { viewBox: "0 0 " + W + " " + (Y0 + rows * CELL + 20), role: "img", "aria-label": "A class of 30 in 5 rows of 6 seats" });
    el.appendChild(box);
    box.appendChild(svg("rect", { x: 170, y: 6, width: 260, height: 34, rx: 4, fill: PAPER, stroke: FRAME }));
    box.appendChild(svg("text", { x: 300, y: 30, "text-anchor": "middle", "font-size": 20, fill: MUTED }, "front of the class"));
    var cells = [], marks = [];
    for (var k = 0; k < n; k++) {
      var r = Math.floor(k / cols), c = k % cols;
      var x = X0 + c * CELL + (c >= 3 ? 24 : 0), y = Y0 + r * CELL;
      var rect = svg("rect", { x: x, y: y, width: CELL - 14, height: CELL - 14, rx: 12, fill: "#fff", stroke: INK, "stroke-width": 2.5 });
      box.appendChild(rect); cells.push(rect);
      var ring = svg("rect", { x: x - 6, y: y - 6, width: CELL - 2, height: CELL - 2, rx: 16, fill: "none", stroke: BLUE, "stroke-width": 5, opacity: 0 });
      box.appendChild(ring); marks.push(ring);
    }
    for (var rr = 0; rr < rows; rr++) box.appendChild(svg("text", { x: 22, y: Y0 + rr * CELL + 46, "text-anchor": "middle", "font-size": 20, fill: MUTED }, String(rr + 1)));
    var state = [];
    function set(k, st) {
      state[k] = st;
      cells[k].setAttribute("fill", st === "I" ? BLUE : st === "R" ? FRAME : "#fff");
      cells[k].setAttribute("stroke", st === "R" ? FRAME : st === "I" ? BLUE : INK);
    }
    function reset(sick) {
      for (var k = 0; k < n; k++) { set(k, "S"); marks[k].setAttribute("opacity", 0); }
      if (sick !== undefined) set(sick, "I");
    }
    function mark(k) { marks.forEach(function (m, j) { m.setAttribute("opacity", j === k ? 1 : 0); }); }
    function counts() { var c = { S: 0, I: 0, R: 0 }; state.forEach(function (s) { c[s]++; }); return c; }
    reset();
    return { set: set, reset: reset, mark: mark, state: state, counts: counts, n: n };
  }

  /* ---------- A bar chart of many runs (a histogram), or a dot plot ---------- */
  function hist(el, o) {
    o = o || {};
    var st = { x0: o.x0 || 0, x1: o.x1, bin: o.bin, yMax: o.yMax, xlab: o.xlab || "", ylab: o.ylab || "Runs", dots: !!o.dots,
      fmt: o.fmt || whole, tick: o.tick, H: o.H || 520 };
    var L = 110, R = 970, T = 56, B = st.H - 74;
    var box = svg("svg", { viewBox: "0 0 1000 " + st.H, role: "img", "aria-label": o.aria || "a bar chart of many runs" });
    el.appendChild(box);
    var gAxes = svg("g", {}), gBars = svg("g", {}), gTop = svg("g", {});
    box.appendChild(gAxes); box.appendChild(gBars); box.appendChild(gTop);
    var lines = {}, values = [];
    function X(v) { return L + (v - st.x0) / (st.x1 - st.x0) * (R - L); }
    function Y(c) { return B - c / st.yMax * (B - T); }
    function bins(vals) {
      var nb = Math.round((st.x1 - st.x0) / st.bin), c = [];
      for (var k = 0; k < nb; k++) c.push(0);
      vals.forEach(function (v) { if (typeof v === "object") v = v.v; var k = Math.floor((v - st.x0) / st.bin + 1e-9); if (k >= 0 && k < nb) c[k]++; else if (k >= nb) c[nb - 1]++; });
      return c;
    }
    function axes(maxCount) {
      clear(gAxes);
      if (!st.dots) {
        if (!o.yMax) st.yMax = Math.max(5, Math.ceil(maxCount / niceStep(maxCount || 5, 4)) * niceStep(maxCount || 5, 4));
        var sy = niceStep(st.yMax, 4);
        for (var v = 0; v <= st.yMax + 1e-9; v += sy) {
          gAxes.appendChild(svg("line", { x1: L, y1: Y(v), x2: R, y2: Y(v), stroke: v === 0 ? INK : PAPER, "stroke-width": v === 0 ? 1.5 : 2 }));
          gAxes.appendChild(svg("text", { x: L - 14, y: Y(v) + 8, "text-anchor": "end", "font-size": 24, fill: MUTED }, whole(v)));
        }
        gAxes.appendChild(svg("text", { x: L, y: T - 24, "font-size": 24, fill: INK }, st.ylab));
      } else gAxes.appendChild(svg("line", { x1: L, y1: B, x2: R, y2: B, stroke: INK, "stroke-width": 1.5 }));
      var sx = st.tick || niceStep(st.x1 - st.x0, 8);
      for (var t = st.x0; t <= st.x1 + 1e-9; t += sx) {
        gAxes.appendChild(svg("line", { x1: X(t), y1: B, x2: X(t), y2: B + 8, stroke: INK, "stroke-width": 1.5 }));
        gAxes.appendChild(svg("text", { x: X(t), y: B + 36, "text-anchor": "middle", "font-size": 23, fill: MUTED }, st.fmt(t)));
      }
      gAxes.appendChild(svg("text", { x: (L + R) / 2, y: B + 68, "text-anchor": "middle", "font-size": 24, fill: INK }, st.xlab));
    }
    function draw(vals, color) {
      values = vals;
      var c = bins(vals), mx = Math.max.apply(null, c.concat([1]));
      axes(mx); clear(gBars);
      if (st.dots) {
        /* A dot plot: one dot per value, stacked in its bin. A value can be {v: value, c: colour}. */
        var r = o.r || 11, height = [];
        vals.forEach(function (v) {
          var col = typeof v === "object" ? v.c : color || BLUE, x = typeof v === "object" ? v.v : v;
          var k = Math.max(0, Math.min(c.length - 1, Math.floor((x - st.x0) / st.bin + 1e-9))), j = height[k] || 0;
          height[k] = j + 1;
          gBars.appendChild(svg("circle", { cx: X(st.x0 + (k + .5) * st.bin), cy: B - r - 2 - j * (2 * r + 3), r: r, fill: col, stroke: "#fff", "stroke-width": 2 }));
        });
      } else {
        c.forEach(function (n, k) {
          if (!n) return;
          var x = X(st.x0 + k * st.bin) + 1, w = Math.max(1, X(st.x0 + (k + 1) * st.bin) - X(st.x0 + k * st.bin) - 2);
          gBars.appendChild(svg("rect", { x: x, y: Y(n), width: w, height: B - Y(n), fill: (o.barColor && o.barColor(st.x0 + k * st.bin)) || color || BLUE }));
        });
      }
      redrawLines();
      return c;
    }
    /* Grow the chart run by run. */
    function grow(vals, ms, alive, color) {
      if (o.yMax === undefined && !st.dots) { var c = bins(vals); axes(Math.max.apply(null, c)); st.yMaxFixed = st.yMax; }
      var keep = o.yMax; if (st.yMaxFixed) o.yMax = st.yMaxFixed;
      return tween(ms, function (p) { draw(vals.slice(0, Math.max(1, Math.round(p * vals.length))), color); }, alive, true).then(function (full) {
        o.yMax = keep; st.yMaxFixed = null; return full;
      });
    }
    function vline(key, v, label, style) {
      style = style || {};
      remove(key);
      var x = X(v), g = svg("g", {});
      g.appendChild(svg("line", { x1: x, y1: T - 6, x2: x, y2: B, stroke: style.color || INK, "stroke-width": style.width || 3, "stroke-dasharray": style.dash || "10 8" }));
      if (label) {
        var right = style.side ? style.side === "right" : x < (L + R) / 2;
        g.appendChild(svg("text", { x: x + (right ? 10 : -10), y: (style.y || T + 8), "text-anchor": right ? "start" : "end", "font-size": style.size || 23, fill: style.textColor || INK }, label));
      }
      gTop.appendChild(g);
      lines[key] = { el: g, v: v, label: label, style: style };
    }
    function remove(key) { if (lines[key]) { gTop.removeChild(lines[key].el); delete lines[key]; } }
    function redrawLines() { Object.keys(lines).forEach(function (k) { var l = lines[k]; vline(k, l.v, l.label, l.style); }); }
    function clearAll() { Object.keys(lines).forEach(remove); clear(gBars); values = []; axes(0); }
    axes(0);
    return { draw: draw, grow: grow, vline: vline, remove: remove, clear: clearAll, X: X, Y: Y, bins: bins };
  }

  /* ---------- A line chart with any x axis ---------- */
  function plot(el, o) {
    o = o || {};
    var st = { x1: o.x1, yMax: o.yMax, ylab: o.ylab || "", xlab: o.xlab || "", fmt: o.fmt || whole, tick: o.tick, H: o.H || 520 };
    var L = 110, R = 970, T = 56, B = st.H - 74;
    var box = svg("svg", { viewBox: "0 0 1000 " + st.H, role: "img", "aria-label": o.aria || "a line chart" });
    el.appendChild(box);
    var gAxes = svg("g", {}), gLines = svg("g", {}), gTop = svg("g", {});
    box.appendChild(gAxes); box.appendChild(gLines); box.appendChild(gTop);
    function X(t) { return L + t / st.x1 * (R - L); }
    function Y(v) { return B - v / st.yMax * (B - T); }
    (function axes() {
      var sy = niceStep(st.yMax, 4);
      for (var v = 0; v <= st.yMax + 1e-9; v += sy) {
        gAxes.appendChild(svg("line", { x1: L, y1: Y(v), x2: R, y2: Y(v), stroke: v === 0 ? INK : PAPER, "stroke-width": v === 0 ? 1.5 : 2 }));
        gAxes.appendChild(svg("text", { x: L - 14, y: Y(v) + 8, "text-anchor": "end", "font-size": 24, fill: MUTED }, whole(v)));
      }
      var sx = st.tick || niceStep(st.x1, 6);
      for (var t = 0; t <= st.x1 + 1e-9; t += sx) {
        gAxes.appendChild(svg("line", { x1: X(t), y1: B, x2: X(t), y2: B + 8, stroke: INK, "stroke-width": 1.5 }));
        gAxes.appendChild(svg("text", { x: X(t), y: B + 36, "text-anchor": "middle", "font-size": 23, fill: MUTED }, st.fmt(t)));
      }
      gAxes.appendChild(svg("line", { x1: L, y1: T, x2: L, y2: B, stroke: INK, "stroke-width": 1.5 }));
      gAxes.appendChild(svg("text", { x: L, y: T - 24, "font-size": 24, fill: INK }, st.ylab));
      gAxes.appendChild(svg("text", { x: (L + R) / 2, y: B + 68, "text-anchor": "middle", "font-size": 24, fill: INK }, st.xlab));
    })();
    function line(pts, style) {
      style = style || {};
      var d = pts.map(function (p, k) { return (k ? "L" : "M") + X(Math.min(p[0], st.x1)).toFixed(1) + " " + Y(Math.min(p[1], st.yMax)).toFixed(1); }).join(" ");
      var p = svg("path", { d: d, fill: "none", stroke: style.color || BLUE, "stroke-width": style.width || 3, opacity: style.opacity === undefined ? 1 : style.opacity, "stroke-linejoin": "round", "stroke-linecap": "round" });
      gLines.appendChild(p);
      return p;
    }
    function label(x, y, text, style) {
      style = style || {};
      gTop.appendChild(svg("text", { x: X(x), y: Y(y), "text-anchor": style.anchor || "start", "font-size": style.size || 24, fill: style.color || INK }, text));
    }
    function clearAll() { clear(gLines); clear(gTop); }
    return { line: line, label: label, clear: clearAll, X: X, Y: Y };
  }

  /* ---------- Checks: the same figures as check_workshop_05.py ---------- */
  function near(x, want, tol, what) { console.assert(Math.abs(x - want) <= tol, "ChanceDemos: " + what + " is " + x + ", expected " + want); }
  function checks() {
    var r7 = rng(7), tot = 0, sevens = 0;
    for (var k = 0; k < 10000; k++) { var t = Math.floor(r7() * 6) + Math.floor(r7() * 6) + 2; tot += t; if (t === 7) sevens++; }
    near(tot, 69583, 0, "two dice, total of 10,000 rolls"); near(sevens, 1619, 0, "two dice, number of 7s");
    var g1 = []; for (k = 0; k < 1000; k++) g1.push(oneDie(30000 + k));
    near(count(g1, function (g) { return g.fizzled; }), 470, 0, "one-die game, fizzled of 1,000");
    var cg = []; for (k = 0; k < 1000; k++) cg.push(classGame(20000 + k));
    near(count(cg, function (g) { return g.ever <= 5; }), 512, 0, "class games with 5 or fewer ill");
    near(count(cg, function (g) { return g.ever === 1; }), 361, 0, "class games with only the first ill");
    near(count(cg, function (g) { return g.ever >= 9 && g.ever <= 14; }), 39, 0, "class games with 9 to 14 ill");
    near(cg[0].ever, 22, 0, "first class game, ever ill"); near(cg[0].rolls, 59, 0, "first class game, rolls");
    var ex = classExact();
    near(ex[1], 15 / 44, 1e-12, "exact chance only the first is ill");
    near(ex.reduce(function (s, p, j) { return s + j * p; }, 0), 11.698, .001, "exact mean ever ill");
    var r3 = runs(1000, 1000), w = sortNum(r3.map(function (r) { return r.worst; }));
    near(count(r3, function (r) { return r.fizzled; }), 12, 0, "3 ill, fizzled of 1,000");
    near(pct(w, 5), 270, 0, "3 ill, 5th percentile"); near(pct(w, 50), 301, 0, "3 ill, median"); near(pct(w, 95), 337, 0, "3 ill, 95th percentile");
    near(r3[0].worst, 307, 0, "run 1, worst day"); near(r3[19].worst, 308, 0, "run 20, worst day");
    near(count(r3, function (r) { return !r.fizzled && (r.day === 5 || r.day === 6); }), 831, 0, "worst day on 27 or 28 January");
    near(count(runs(5000, 1000, { i0: 1 }), function (r) { return r.fizzled; }), 250, 0, "1 ill, fizzled of 1,000");
    [[.40, 491], [.45, 82], [.46, 56], [.47, 23]].forEach(function (c) {
      near(count(runs(9000, 1000, { vacc: c[0] }), function (r) { return r.worst >= 100; }), c[1], 0, "jab " + c[0] + ", runs with 100 or more");
    });
    var teams = [1, 1, 2, 2, 0, 2, 3, 1, 2, 0, 2, 5];
    teams.forEach(function (want, j) { near(count(runs(70000 + j * 20, 20, { vacc: .45 }), function (r) { return r.worst >= 100; }), want, 0, "team " + (j + 1) + " of 20 runs"); });
  }
  /* The checks take a few seconds, so they run only when the page is opened with ?check at the end of its address. */
  if (/[?&]check/.test(location.search)) setTimeout(function () { var t0 = performance.now(); checks(); console.log("ChanceDemos: checks done in " + Math.round(performance.now() - t0) + " ms"); }, 500);

  return { N: N, B: B, D: D, STEP: STEP, SMALL: SMALL, rng: rng, binom: binom, pct: pct, sortNum: sortNum, flu: flu, runs: runs, count: count,
    oneDie: oneDie, classGame: classGame, classExact: classExact, die: die, seats: seats, hist: hist, plot: plot,
    tween: tween, wait: wait, whole: whole, svg: svg };
})();
