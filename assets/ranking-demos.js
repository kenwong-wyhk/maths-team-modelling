/* Moving pictures for Model Workshop 1, Scoring and ranking (workshop/01-live.html).

   RankingDemos.rescale(el, opts)    rulers for the criteria; the trails slide from their real values to 0-1
   RankingDemos.topsis(el, opts)     a square with a point to drag: its distances to the best and worst corners
   RankingDemos.explorer(el, opts)   one bar for each trail, re-sorted whenever the model changes
   RankingDemos.ahp(el)              three comparisons, the weights they give, and the consistency ratio

   The trails are made up for the workshop. Every figure the pictures show matches
   Model Workshop/tools/check_workshop_01.py on the coach's drive; the checks at the end of this file
   say so in the browser console if a number here is changed by mistake. */
var RankingDemos = (function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var BLUE = "#004898", RED = "#d7000f", INK = "#231f20", MUTED = "#6d6e71", FRAME = "#a7a9ac";
  var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- The data ---------- */
  var TRAILS = {
    A: { climb: 520, coach: 36, shade: 58, length: 5.5 },
    B: { climb: 380, coach: 18, shade: 36, length: 6.0 },
    C: { climb: 430, coach: 40, shade: 48, length: 4.0 },
    D: { climb: 600, coach: 12, shade: 40, length: 6.5 },
    E: { climb: 400, coach: 60, shade: 30, length: 5.0 },
    F: { climb: 800, coach: 54, shade: 95, length: 7.0 }   // the trail nobody would choose (Break it)
  };
  /* Walking time: 1 hour for every 5 km, plus 1 hour for every 600 m of climb. */
  Object.keys(TRAILS).forEach(function (n) {
    var t = TRAILS[n];
    t.time = Math.round(60 * (t.length / 5 + t.climb / 600));
  });
  /* "end" is the fixed far end of each ruler when it shows the real values. */
  var CRIT = {
    climb:  { name: "Climb", unit: "m", lower: true, end: 1000 },
    coach:  { name: "Coach ride", unit: "min", lower: true, end: 90 },
    shade:  { name: "Shade", unit: "%", lower: false, end: 100 },
    length: { name: "Length", unit: "km", lower: true, end: 10 },
    time:   { name: "Walking time", unit: "min", lower: true, end: 200 }
  };
  var BASE = ["climb", "coach", "shade", "length"];
  var POINTS = { climb: 3, coach: 2, shade: 3, length: 2, time: 2.5 };   // weights before dividing by their total

  /* ---------- The model ---------- */
  function rescale(names, keys) {
    var r = {};
    names.forEach(function (n) { r[n] = {}; });
    keys.forEach(function (k) {
      var v = names.map(function (n) { return TRAILS[n][k]; });
      var lo = Math.min.apply(null, v), hi = Math.max.apply(null, v);
      names.forEach(function (n) {
        var x = TRAILS[n][k];
        r[n][k] = CRIT[k].lower ? (hi - x) / (hi - lo) : (x - lo) / (hi - lo);
      });
    });
    return r;
  }
  function weights(keys, points) {
    var total = 0, w = {};
    keys.forEach(function (k) { total += points[k]; });
    keys.forEach(function (k) { w[k] = total ? points[k] / total : 1 / keys.length; });
    return w;
  }
  function score(state) {
    var names = ["A", "B", "C", "D", "E"].concat(state.withF ? ["F"] : []);
    var keys = BASE.concat(state.withTime ? ["time"] : []);
    var w = weights(keys, state.points), out = {};
    if (state.method === "textbook") {
      var v = {}, best = {}, worst = {};
      keys.forEach(function (k) {
        var norm = Math.sqrt(names.reduce(function (s, n) { return s + TRAILS[n][k] * TRAILS[n][k]; }, 0));
        names.forEach(function (n) { (v[n] = v[n] || {})[k] = w[k] * TRAILS[n][k] / norm; });
        var col = names.map(function (n) { return v[n][k]; });
        best[k] = CRIT[k].lower ? Math.min.apply(null, col) : Math.max.apply(null, col);
        worst[k] = CRIT[k].lower ? Math.max.apply(null, col) : Math.min.apply(null, col);
      });
      names.forEach(function (n) {
        var dp = 0, dm = 0;
        keys.forEach(function (k) { dp += Math.pow(v[n][k] - best[k], 2); dm += Math.pow(v[n][k] - worst[k], 2); });
        out[n] = Math.sqrt(dm) / (Math.sqrt(dp) + Math.sqrt(dm));
      });
      return out;
    }
    var r = rescale(names, keys);
    names.forEach(function (n) {
      if (state.method === "topsis") {
        var dp = 0, dm = 0;
        keys.forEach(function (k) { dp += Math.pow(w[k] * (1 - r[n][k]), 2); dm += Math.pow(w[k] * r[n][k], 2); });
        out[n] = Math.sqrt(dm) / (Math.sqrt(dp) + Math.sqrt(dm));
      } else {
        var s = 0;
        keys.forEach(function (k) { s += w[k] * r[n][k]; });
        out[n] = s;
      }
    });
    return out;
  }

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
  function fmt(x, dp) { return x.toFixed(dp === undefined ? 2 : dp); }
  function button(label, cls) { var b = make("button", cls || "btn", label); b.type = "button"; return b; }

  /* ---------- 1. Rulers: real values stretched to 0-1 ---------- */
  function rescaleDemo(root, opts) {
    opts = opts || {};
    var keys = opts.keys || BASE, rowH = 125, width = 1000, x0 = 310, x1 = 950;
    var names = ["A", "B", "C", "D", "E", "F"];
    var box = svg("svg", { viewBox: "0 0 " + width + " " + (keys.length * rowH + (opts.gap ? 40 : 10)), role: "img",
      "aria-label": "Rulers for " + keys.map(function (k) { return CRIT[k].name.toLowerCase(); }).join(", ") + ", with trails A to E as dots." });
    root.appendChild(box);
    var rows = keys.map(function (k, i) {
      var y = i * rowH + 72, c = CRIT[k], g = svg("g", {});
      box.appendChild(g);
      g.appendChild(svg("text", { x: 0, y: y - 6, "font-size": 34, fill: INK }, c.name + " (" + c.unit + ")"));
      g.appendChild(svg("text", { x: 0, y: y + 30, "font-size": 26, fill: MUTED }, c.lower ? "less is better" : "more is better"));
      g.appendChild(svg("line", { x1: x0, y1: y, x2: x1, y2: y, stroke: INK, "stroke-width": 2 }));
      g.appendChild(svg("line", { x1: x0, y1: y - 10, x2: x0, y2: y + 10, stroke: INK, "stroke-width": 2 }));
      g.appendChild(svg("line", { x1: x1, y1: y - 10, x2: x1, y2: y + 10, stroke: INK, "stroke-width": 2 }));
      var left = svg("text", { x: x0, y: y + 42, "font-size": 25, "text-anchor": "middle", fill: MUTED });
      var right = svg("text", { x: x1, y: y + 42, "font-size": 25, "text-anchor": "middle", fill: MUTED });
      g.appendChild(left); g.appendChild(right);
      var gap = null;
      if (opts.gap) {
        gap = { line: svg("line", { stroke: BLUE, "stroke-width": 3 }), text: svg("text", { "font-size": 30, fill: BLUE, "text-anchor": "middle" }) };
        g.appendChild(gap.line); g.appendChild(gap.text);
      }
      var dots = {};
      names.forEach(function (n) {
        var d = { c: svg("circle", { r: 10, cy: y, fill: n === "F" ? MUTED : BLUE, stroke: "#fff", "stroke-width": 2 }),
                  t: svg("text", { "font-size": 30, "text-anchor": "middle", fill: INK }, n) };
        g.appendChild(d.c); g.appendChild(d.t);
        dots[n] = d;
      });
      return { k: k, y: y, left: left, right: right, dots: dots, gap: gap, pos: {} };
    });
    /* Where each trail sits (0 to 1 along the ruler) in each state. */
    function target(state) {
      var five = ["A", "B", "C", "D", "E"], six = five.concat(["F"]);
      var r = state === "raw" ? null : rescale(state === "scaledF" ? six : five, keys);
      return rows.map(function (row) {
        var p = {};
        names.forEach(function (n) {
          p[n] = state === "raw" ? TRAILS[n][row.k] / CRIT[row.k].end : (r[n] ? r[n][row.k] : null);
        });
        return p;
      });
    }
    var state = null;
    function paint(row, pos, fOpacity) {
      var placed = [];
      row.dots.F.c.setAttribute("opacity", fOpacity); row.dots.F.t.setAttribute("opacity", fOpacity);
      names.filter(function (n) { return pos[n] !== null && pos[n] !== undefined && (n !== "F" || fOpacity > .01); })
        .sort(function (a, b) { return pos[a] - pos[b]; })
        .forEach(function (n) {
          var x = x0 + (x1 - x0) * pos[n], tier = 0;
          /* labels of dots that sit close together go one row higher, so they never overlap */
          placed.forEach(function (q) { if (Math.abs(q.x - x) < 30 && q.tier === tier) tier++; });
          placed.push({ x: x, tier: tier });
          var d = row.dots[n], o = n === "F" ? fOpacity : 1;
          d.c.setAttribute("cx", x); d.t.setAttribute("x", x); d.t.setAttribute("y", row.y - 20 - tier * 30);
          d.c.setAttribute("opacity", o); d.t.setAttribute("opacity", o);
        });
      if (row.gap) {
        var a = pos[opts.gap[0]], b = pos[opts.gap[1]], show = state !== "raw";
        var xa = x0 + (x1 - x0) * a, xb = x0 + (x1 - x0) * b;
        row.gap.line.setAttribute("x1", xb); row.gap.line.setAttribute("x2", xa);
        row.gap.line.setAttribute("y1", row.y + 62); row.gap.line.setAttribute("y2", row.y + 62);
        row.gap.text.setAttribute("x", (xa + xb) / 2); row.gap.text.setAttribute("y", row.y + 96);
        row.gap.text.textContent = opts.gap[0] + "'s lead over " + opts.gap[1] + ": " + fmt(a - b);
        row.gap.line.setAttribute("opacity", show ? 1 : 0); row.gap.text.setAttribute("opacity", show ? 1 : 0);
      }
    }
    function labels(to) {
      rows.forEach(function (row) {
        var c = CRIT[row.k];
        row.left.textContent = to === "raw" ? "0" : "0 = worst";
        row.right.textContent = to === "raw" ? c.end + " " + c.unit : "1 = best";
      });
    }
    /* Move to "raw", "scaled" (trails A to E) or "scaledF" (with trail F). Returns a promise. */
    function show(to, alive, ms) {
      var from = rows.map(function (row) { var p = {}; names.forEach(function (n) { p[n] = row.pos[n]; }); return p; });
      var goal = target(to), fFrom = state === "scaledF" ? 1 : 0, fTo = to === "scaledF" ? 1 : 0;
      var swapped = false;
      state = to;
      return tween(ms === undefined ? 1600 : ms, function (p) {
        if (!swapped && p >= .5) { labels(to); swapped = true; }
        rows.forEach(function (row, i) {
          var now = {};
          names.forEach(function (n) {
            var a = from[i][n], b = goal[i][n];
            if (b === null) b = a;               // F stays where it was while it fades out
            if (a === null || a === undefined) a = b;
            now[n] = a + (b - a) * p;
            row.pos[n] = now[n];
          });
          paint(row, now, fFrom + (fTo - fFrom) * p);
        });
      }, alive).then(function () {
        rows.forEach(function (row, i) { names.forEach(function (n) { if (goal[i][n] === null) row.pos[n] = null; }); });
      });
    }
    function set(to) {
      var goal = target(to);
      state = to; labels(to);
      rows.forEach(function (row, i) { row.pos = goal[i]; paint(row, goal[i], to === "scaledF" ? 1 : 0); });
    }
    set(opts.start || "raw");
    return { show: show, set: set, state: function () { return state; } };
  }

  /* ---------- 2. TOPSIS on a square: drag a point ---------- */
  function topsisDemo(root, opts) {
    opts = opts || {};
    var X0 = 90, X1 = 570, Y0 = 520, Y1 = 40, S = X1 - X0;
    var WALKS = { P: [1, 0], Q: [.5, 1], R: [0, .5] };   // the hand example: climb score, shade score
    var wrap = make("div", "rk-topsis");
    var box = svg("svg", { viewBox: "0 0 620 600", role: "img", style: "touch-action:none;cursor:crosshair",
      "aria-label": "A square from 0 to 1 on both axes, with the best corner top right and the worst bottom left. Drag the point to move it." });
    var read = make("div", "rk-readout");
    wrap.appendChild(box);
    /* the numbers go beside the square, or into another element (opts.readout), or nowhere (opts.readout === false) */
    if (opts.readout) opts.readout.appendChild(read); else if (opts.readout !== false) wrap.appendChild(read);
    if (opts.readout !== undefined) wrap.classList.add("rk-alone");
    root.appendChild(wrap);
    function X(x) { return X0 + S * x; }
    function Y(y) { return Y0 - S * y; }
    box.appendChild(svg("rect", { x: X0, y: Y1, width: S, height: S, fill: "#fff", stroke: FRAME, "stroke-width": 1.5 }));
    [.25, .5, .75].forEach(function (t) {
      box.appendChild(svg("line", { x1: X(t), y1: Y1, x2: X(t), y2: Y0, stroke: FRAME, "stroke-width": .7, "stroke-dasharray": "2 6" }));
      box.appendChild(svg("line", { x1: X0, y1: Y(t), x2: X1, y2: Y(t), stroke: FRAME, "stroke-width": .7, "stroke-dasharray": "2 6" }));
    });
    box.appendChild(svg("text", { x: (X0 + X1) / 2, y: 585, "font-size": 24, "text-anchor": "middle" }, opts.xLabel || "score on criterion 1"));
    box.appendChild(svg("text", { x: 28, y: (Y0 + Y1) / 2, "font-size": 24, "text-anchor": "middle", transform: "rotate(-90 28 " + (Y0 + Y1) / 2 + ")" }, opts.yLabel || "score on criterion 2"));
    box.appendChild(svg("text", { x: X0, y: 550, "font-size": 20, "text-anchor": "middle", fill: MUTED }, "0"));
    box.appendChild(svg("text", { x: X1, y: 550, "font-size": 20, "text-anchor": "middle", fill: MUTED }, "1"));
    box.appendChild(svg("text", { x: X0 - 14, y: Y0 + 7, "font-size": 20, "text-anchor": "end", fill: MUTED }, "0"));
    box.appendChild(svg("text", { x: X0 - 14, y: Y1 + 7, "font-size": 20, "text-anchor": "end", fill: MUTED }, "1"));
    var half = svg("g", { opacity: 0 });
    half.appendChild(svg("line", { x1: X(0), y1: Y(1), x2: X(1), y2: Y(0), stroke: MUTED, "stroke-width": 2.5, "stroke-dasharray": "10 8" }));
    half.appendChild(svg("text", { x: X(.2) + 10, y: Y(.8) - 14, "font-size": 22, fill: MUTED }, "closeness 0.5"));
    box.appendChild(half);
    var toBest = svg("line", { stroke: BLUE, "stroke-width": 3.5, "stroke-dasharray": "12 8" });
    var toWorst = svg("line", { stroke: RED, "stroke-width": 3.5, "stroke-dasharray": "12 8" });
    box.appendChild(toBest); box.appendChild(toWorst);
    box.appendChild(svg("circle", { cx: X1, cy: Y1, r: 13, fill: BLUE }));
    box.appendChild(svg("circle", { cx: X0, cy: Y0, r: 12, fill: "#fff", stroke: RED, "stroke-width": 4 }));
    box.appendChild(svg("text", { x: X1 - 22, y: Y1 + 8, "font-size": 24, "text-anchor": "end", fill: BLUE }, "best"));
    box.appendChild(svg("text", { x: X0 + 22, y: Y0 - 14, "font-size": 24, fill: RED }, "worst"));
    var walks = svg("g", { opacity: 0 });
    Object.keys(WALKS).forEach(function (n) {
      var p = WALKS[n], c = close(p[0], p[1]);
      walks.appendChild(svg("circle", { cx: X(p[0]), cy: Y(p[1]), r: 10, fill: INK, stroke: "#fff", "stroke-width": 2 }));
      var tx = X(p[0]) + (p[0] > .8 ? -16 : 16), anchor = p[0] > .8 ? "end" : "start";
      walks.appendChild(svg("text", { x: tx, y: Y(p[1]) + (p[1] > .9 ? 34 : -14), "font-size": 26, "text-anchor": anchor }, n + "  " + fmt(c.c)));
    });
    box.appendChild(walks);
    var dot = svg("circle", { r: 15, fill: INK, stroke: "#fff", "stroke-width": 3, style: "cursor:grab" });
    box.appendChild(dot);
    var pt = opts.start || [.7, .4];
    function close(x, y) {
      var b = Math.sqrt((1 - x) * (1 - x) + (1 - y) * (1 - y)), w = Math.sqrt(x * x + y * y);
      return { b: b, w: w, c: b + w ? w / (b + w) : .5 };
    }
    function draw() {
      var x = pt[0], y = pt[1], c = close(x, y);
      dot.setAttribute("cx", X(x)); dot.setAttribute("cy", Y(y));
      toBest.setAttribute("x1", X(x)); toBest.setAttribute("y1", Y(y)); toBest.setAttribute("x2", X1); toBest.setAttribute("y2", Y1);
      toWorst.setAttribute("x1", X(x)); toWorst.setAttribute("y1", Y(y)); toWorst.setAttribute("x2", X0); toWorst.setAttribute("y2", Y0);
      read.innerHTML = "";
      [["Distance to best", c.b, "rk-best"], ["Distance to worst", c.w, "rk-worst"]].forEach(function (r) {
        var p = make("p", r[2]); p.appendChild(make("span", "", r[0] + " ")); p.appendChild(make("b", "", fmt(r[1]))); read.appendChild(p);
      });
      var f = make("p", "rk-frac");
      f.textContent = "closeness = " + fmt(c.w) + " ÷ (" + fmt(c.b) + " + " + fmt(c.w) + ")";
      read.appendChild(f);
      var m = make("p", "rk-meter"); m.appendChild(make("b", "", fmt(c.c))); m.appendChild(make("small", "", "closeness"));
      read.appendChild(m);
    }
    function moveTo(e) {
      var m = box.getScreenCTM();
      if (!m) return;
      var p = box.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
      var q = p.matrixTransform(m.inverse());
      pt = [Math.max(0, Math.min(1, (q.x - X0) / S)), Math.max(0, Math.min(1, (Y0 - q.y) / S))];
      draw();
    }
    var dragging = false;
    box.addEventListener("pointerdown", function (e) { dragging = true; box.setPointerCapture(e.pointerId); moveTo(e); e.preventDefault(); });
    box.addEventListener("pointermove", function (e) { if (dragging) moveTo(e); });
    box.addEventListener("pointerup", function () { dragging = false; });
    box.addEventListener("pointercancel", function () { dragging = false; });
    draw();
    function fade(g, on) { g.style.transition = "opacity .6s"; g.setAttribute("opacity", on ? 1 : 0); }
    return {
      showHalf: function (on) { fade(half, on); },
      showWalks: function (on) { fade(walks, on); },
      /* glide the point somewhere, for the presenter who would rather not drag */
      moveTo: function (x, y, alive) {
        var a = pt.slice();
        return tween(1200, function (p) { pt = [a[0] + (x - a[0]) * p, a[1] + (y - a[1]) * p]; draw(); }, alive);
      }
    };
  }

  /* ---------- 3. Bars for the trails, re-sorted as the model changes ---------- */
  function explorer(root, opts) {
    opts = opts || {};
    var state = {
      method: opts.method || "mean", withF: !!opts.withF, withTime: !!opts.withTime,
      points: Object.assign({}, POINTS)
    };
    var ROW = 2.7;   // em per bar
    var wrap = make("div", "rk-explorer");
    var controls = make("div", "rk-controls");
    var bars = make("div", "rk-bars");
    var say = make("p", "rk-say");
    wrap.appendChild(controls); wrap.appendChild(bars); wrap.appendChild(say); root.appendChild(wrap);
    var rows = {}, shown = {};
    ["A", "B", "C", "D", "E", "F"].forEach(function (n) {
      var row = make("div", "rk-row"), name = make("span", "rk-name", "Trail " + n), track = make("div", "rk-track"),
        fill = make("i", n === "F" ? "rk-fill rk-f" : "rk-fill"), val = make("b", "rk-val", "");
      track.appendChild(fill); row.appendChild(name); row.appendChild(track); row.appendChild(val);
      bars.appendChild(row);
      rows[n] = { row: row, fill: fill, val: val, v: 0 };
    });
    var methodBtns = {}, sliderBox = null, sliders = {};
    if (opts.controls) {
      if (opts.controls.indexOf("method") >= 0) {
        var g = make("div", "btns");
        [["mean", "Weighted mean"], ["topsis", "TOPSIS"]].concat(opts.controls.indexOf("textbook") >= 0 ? [["textbook", "Textbook TOPSIS"]] : [])
          .forEach(function (m) {
            var b = button(m[1]);
            b.addEventListener("click", function () { set({ method: m[0] }); });
            methodBtns[m[0]] = b; g.appendChild(b);
          });
        controls.appendChild(g);
      }
      if (opts.controls.indexOf("weights") >= 0) {
        sliderBox = make("div", "rk-sliders");
        BASE.concat(["time"]).forEach(function (k) {
          var lab = make("label", "rk-slider"), out = make("b", ""), inp = document.createElement("input");
          inp.type = "range"; inp.min = 0; inp.max = 10; inp.step = .5; inp.value = state.points[k];
          inp.setAttribute("aria-label", "Weight of " + CRIT[k].name.toLowerCase());
          inp.addEventListener("input", function () { state.points[k] = +inp.value; update(); });
          lab.appendChild(make("span", "", CRIT[k].name)); lab.appendChild(inp); lab.appendChild(out);
          sliderBox.appendChild(lab);
          sliders[k] = { lab: lab, inp: inp, out: out };
        });
        var reset = button("Reset the weights");
        reset.addEventListener("click", function () {
          state.points = Object.assign({}, POINTS);
          Object.keys(sliders).forEach(function (k) { sliders[k].inp.value = state.points[k]; });
          update();
        });
        sliderBox.appendChild(reset);
        controls.appendChild(sliderBox);
      }
    }
    function update(fromZero, alive) {
      var s = score(state), names = Object.keys(s).sort(function (a, b) { return s[b] - s[a]; });
      bars.style.height = (names.length * ROW) + "em";
      ["A", "B", "C", "D", "E", "F"].forEach(function (n) {
        var r = rows[n], on = s[n] !== undefined;
        r.row.style.opacity = on ? 1 : 0;
        if (!on) return;
        r.row.style.top = (names.indexOf(n) * ROW) + "em";
        var from = fromZero ? 0 : r.v, to = s[n];
        if (fromZero) { r.fill.style.transition = "none"; r.fill.style.width = "0"; r.fill.offsetWidth; r.fill.style.transition = ""; }
        r.fill.style.width = (to * 100) + "%";
        r.v = to;
        tween(fromZero ? 1800 : 700, function (p) { r.val.textContent = fmt(from + (to - from) * p, 3); }, alive);
        r.row.title = "Trail " + n + ": " + fmt(to, 3);
      });
      Object.keys(methodBtns).forEach(function (m) { methodBtns[m].classList.toggle("on", m === state.method); });
      if (sliderBox) {
        var keys = BASE.concat(state.withTime ? ["time"] : []), w = weights(keys, state.points);
        Object.keys(sliders).forEach(function (k) {
          sliders[k].lab.style.display = keys.indexOf(k) >= 0 ? "" : "none";
          sliders[k].out.textContent = w[k] !== undefined ? fmt(w[k]) : "";
        });
      }
      if (opts.onChange) opts.onChange(s, names, state);
      say.textContent = opts.say ? opts.say(s, names, state) : "";
    }
    function set(change, alive) { Object.assign(state, change); update(false, alive); }
    update();
    return {
      set: set,
      /* bars grow from zero, for the moment the scene opens */
      play: function (alive) { update(true, alive); },
      state: function () { return state; },
      reset: function (change) { state.points = Object.assign({}, POINTS); Object.assign(state, change || {}); update(); }
    };
  }

  /* ---------- 4. AHP: compare two at a time ---------- */
  var SCALE = [];
  for (var i = 9; i >= 2; i--) SCALE.push(1 / i);
  for (i = 1; i <= 9; i++) SCALE.push(i);
  function ahpWeights(a, b, c) {
    /* order: shade, climb, length. a = shade : climb, b = climb : length, c = shade : length */
    var M = [[1, a, c], [1 / a, 1, b], [1 / c, 1 / b, 1]];
    var g = M.map(function (row) { return Math.pow(row[0] * row[1] * row[2], 1 / 3); });
    var t = g[0] + g[1] + g[2], w = g.map(function (x) { return x / t; });
    var lam = 0;
    M.forEach(function (row, r) { lam += (row[0] * w[0] + row[1] * w[1] + row[2] * w[2]) / w[r] / 3; });
    return { w: w, cr: Math.max(0, (lam - 3) / 2 / 0.58) };
  }
  function ahpDemo(root) {
    var NAMES = ["Shade", "Climb", "Length"];
    var PAIRS = [[0, 1], [1, 2], [0, 2]];
    var idx = [SCALE.indexOf(2), SCALE.indexOf(2), SCALE.indexOf(4)];
    var wrap = make("div", "rk-ahp"), left = make("div", "rk-pairs"), right = make("div", "rk-weights");
    wrap.appendChild(left); wrap.appendChild(right); root.appendChild(wrap);
    var sentences = PAIRS.map(function (p, k) {
      var lab = make("label", "rk-pair"), text = make("span", ""), inp = document.createElement("input");
      inp.type = "range"; inp.min = 0; inp.max = SCALE.length - 1; inp.step = 1; inp.value = idx[k];
      inp.setAttribute("aria-label", NAMES[p[0]] + " compared with " + NAMES[p[1]].toLowerCase());
      inp.addEventListener("input", function () { idx[k] = +inp.value; draw(); });
      lab.appendChild(text); lab.appendChild(inp); left.appendChild(lab);
      return { text: text, inp: inp, p: p };
    });
    var check = make("p", "rk-check");
    left.appendChild(check);
    var wbars = NAMES.map(function (n) {
      var row = make("div", "rk-row rk-static"), name = make("span", "rk-name", n), track = make("div", "rk-track"),
        fill = make("i", "rk-fill"), val = make("b", "rk-val");
      track.appendChild(fill); row.appendChild(name); row.appendChild(track); row.appendChild(val);
      right.appendChild(row);
      return { fill: fill, val: val };
    });
    var cr = make("p", "rk-meter");
    right.appendChild(cr);
    var crSay = make("p", "rk-crsay");
    right.appendChild(crSay);
    function words(v, a, b) {
      if (v === 1) return a + " and " + b.toLowerCase() + " matter equally";
      if (v > 1) return a + " matters " + v + " times as much as " + b.toLowerCase();
      return b + " matters " + Math.round(1 / v) + " times as much as " + a.toLowerCase();
    }
    function show(v) {
      if (Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v));
      if (v < 1 && Math.abs(1 / v - Math.round(1 / v)) < 1e-9) return "1/" + Math.round(1 / v);
      return v >= 1 ? v.toFixed(1) : v.toFixed(2);
    }
    function draw() {
      var v = idx.map(function (i) { return SCALE[i]; });
      sentences.forEach(function (s, k) { s.text.textContent = words(v[k], NAMES[s.p[0]], NAMES[s.p[1]]); });
      var want = v[0] * v[1];
      check.textContent = "The first two say shade should matter " + show(want) + " times as much as length. The third says " + show(v[2]) + ".";
      var r = ahpWeights(v[0], v[1], v[2]);
      r.w.forEach(function (w, k) { wbars[k].fill.style.width = (w * 100) + "%"; wbars[k].val.textContent = fmt(w, 3); });
      cr.innerHTML = "";
      cr.appendChild(make("b", "", fmt(r.cr))); cr.appendChild(make("small", "", "consistency ratio (CR)"));
      crSay.textContent = r.cr < 1e-9 ? "0: the comparisons agree exactly." : r.cr <= 0.1 ? "Below 0.1: they disagree a little. That is normal." : "Above 0.1: they disagree too much. Talk it over again.";
      crSay.classList.toggle("rk-high", r.cr > 0.1);
    }
    draw();
    return { set: function (a, b, c) { idx = [SCALE.indexOf(a), SCALE.indexOf(b), SCALE.indexOf(c)]; sentences.forEach(function (s, k) { s.inp.value = idx[k]; }); draw(); } };
  }

  /* ---------- Checks against the coach's script ---------- */
  (function () {
    function round(o) { var out = {}; Object.keys(o).forEach(function (k) { out[k] = +o[k].toFixed(3); }); return JSON.stringify(out); }
    var p = POINTS;
    var want = [
      [{ method: "mean", points: p }, '{"A":0.589,"B":0.579,"C":0.708,"D":0.307,"E":0.393}'],
      [{ method: "topsis", points: p }, '{"A":0.582,"B":0.554,"C":0.683,"D":0.357,"E":0.446}'],
      [{ method: "mean", withF: true, points: p }, '{"A":0.529,"B":0.569,"C":0.631,"D":0.422,"E":0.419,"F":0.325}'],
      [{ method: "topsis", withF: true, points: p }, '{"A":0.532,"B":0.538,"C":0.586,"D":0.425,"E":0.462,"F":0.429}'],
      [{ method: "mean", withTime: true, points: p }, '{"A":0.556,"B":0.583,"C":0.766,"D":0.246,"E":0.476}'],
      [{ method: "textbook", points: p }, '{"A":0.592,"B":0.61,"C":0.563,"D":0.562,"E":0.299}']
    ];
    want.forEach(function (c) { console.assert(round(score(c[0])) === c[1], "RankingDemos: figures changed", c[0], round(score(c[0]))); });
    var t = ahpWeights(2, 2, 4);
    console.assert(t.w.map(function (x) { return x.toFixed(3); }).join() === "0.571,0.286,0.143" && t.cr < 1e-9, "RankingDemos: AHP check");
    console.assert(["A", "B", "C", "D", "E", "F"].map(function (n) { return TRAILS[n].time; }).join() === "118,110,91,138,100,164", "RankingDemos: walking times");
  })();

  return { rescale: rescaleDemo, topsis: topsisDemo, explorer: explorer, ahp: ahpDemo, score: score, TRAILS: TRAILS };
})();
