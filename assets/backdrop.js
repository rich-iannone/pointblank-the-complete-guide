// The animated backdrop of the hero on the book's home page. Rows of data travel across it, past
// checkpoints that each run a validation step. A row that passes a checkpoint gets a green tick,
// and a row that fails one has the failing cell turn red, shakes, and drops out, and the
// checkpoint keeps a tally of its failures. It's faint behind the title and the report beside it,
// paused out of view, and still with reduced motion. (Its scaffolding is the one in the Great
// Tables book.)
(() => {
  "use strict";

  const hero = document.querySelector(".pbb-hero");
  if (!hero) return;
  const canvas = document.createElement("canvas");
  canvas.id = "pbb-backdrop";
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  hero.prepend(canvas);

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  const isDark = () => root.classList.contains("quarto-dark") || document.body.classList.contains("quarto-dark");

  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const smooth = (lo, hi, x) => {
    const k = clamp((x - lo) / (hi - lo), 0, 1);
    return k * k * (3 - 2 * k);
  };
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const font = (size) => `500 ${size}px ui-monospace, SFMono-Regular, Menlo, monospace`;

  // The canvas's size (in CSS pixels); the title and the report's box in it, which is kept clear;
  // and the page's text over it (the lead, the calls to action and the sidebars), kept nearly so
  let W = 0;
  let H = 0;
  let dpr = 1;
  const focus = { left: 0, right: 0, top: 0, bottom: 0 };
  let texts = [];
  const TEXTS = [".pbb-lead", ".pbb-cta", "#quarto-margin-sidebar", "#quarto-sidebar"];

  // How much of a thing to draw at a point: less near the title and the report, and over text
  const gap = (r, x, y) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
  // (`over` is how much over text: less for text, which reads badly over text, than for shapes)
  const clearing = (x, y, over = 0.3) => {
    let k = 0.12 + 0.88 * smooth(0, 120, gap(focus, x, y));
    for (const r of texts) k = Math.min(k, over + (1 - over) * smooth(0, 110, gap(r, x, y)));
    return k;
  };

  function layout() {
    const box = hero.getBoundingClientRect();
    const nav = document.getElementById("quarto-header");
    const navHeight = nav ? nav.offsetHeight : 0;
    const heroTop = box.top + window.scrollY;
    // From under the navbar to below the hero (where it fades out), across the page
    const top = navHeight - heroTop;
    const width = root.clientWidth;
    const height = Math.round(heroTop - navHeight + box.height + Math.min(340, window.innerHeight * 0.4));
    canvas.style.left = `${-box.left}px`;
    canvas.style.top = `${top}px`;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    // (The title and the report)
    const parts = Array.from(hero.querySelectorAll(".pbb-hero-text, .pbb-minireport"))
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0);
    if (parts.length > 0) {
      focus.left = Math.min(...parts.map((r) => r.left));
      focus.right = Math.max(...parts.map((r) => r.right));
      focus.top = Math.min(...parts.map((r) => r.top)) - box.top - top;
      focus.bottom = Math.max(...parts.map((r) => r.bottom)) - box.top - top;
    } else {
      focus.left = width * 0.3;
      focus.right = width * 0.7;
      focus.top = height * 0.2;
      focus.bottom = height * 0.6;
    }
    texts = TEXTS.map((selector) => document.querySelector(selector))
      .filter((el) => el !== null)
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0)
      .map((r) => ({ left: r.left, right: r.right, top: r.top - box.top - top, bottom: r.bottom - box.top - top }));

    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const resized = Math.abs(width - W) > W * 0.1 || Math.abs(height - H) > H * 0.1;
    if (width !== W || height !== H || ratio !== dpr) {
      W = width;
      H = height;
      dpr = ratio;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    return resized;
  }

  /* ── The scene: checkpoints, and the rows that pass them (or don't) ────────────────────────── */

  const CHECKS = [
    "col_vals_not_null()", "col_vals_between()", "col_vals_regex()", "rows_distinct()",
    "col_vals_in_set()", "col_schema_match()", "col_vals_gt()", "rows_complete()",
  ];
  const PASS = [76, 166, 76];
  const FAIL = [226, 0, 0];
  // (Lanes start below the checkpoints' names and tallies)
  const TOP = 58;
  const LANE_H = 32;
  const CELL = 9;
  const FAIL_RATE = 0.04;
  // How long a failed row shakes, and how long it takes to drop out
  const SHAKE = 0.45;
  const DROP = 1.1;
  // How long a checkpoint's full tally stays, and how long it takes to fade
  const TALLY_MAX = 10;
  const TALLY_HOLD = 4;
  const TALLY_FADE = 1.5;

  let checkpoints = [];
  let lanes = [];
  let rows = [];
  let marks = [];
  let t = 0;

  const nextCheckpoint = (x) => {
    const k = checkpoints.findIndex((cp) => cp.x > x);
    return k < 0 ? checkpoints.length : k;
  };

  function makeRow(lane, x) {
    const cells = Array.from({ length: 4 + ((Math.random() * 3) | 0) }, () => Math.random());
    return { lane, x, y: lane.y, cells, next: nextCheckpoint(x), passed: false, failAt: -1, failCell: 0, vy: 0, rot: 0, spin: 0 };
  }

  function init() {
    // The checkpoints, spread across the canvas, each with a validation step's name
    const names = CHECKS.slice().sort(() => Math.random() - 0.5);
    const n = clamp(Math.floor(W / 240), 2, 8);
    checkpoints = names.slice(0, n).map((name, i) => ({
      x: (W * (i + 0.5 + rand(-0.12, 0.12))) / n,
      name,
      tally: (Math.random() * 7) | 0,
      clearAt: Infinity,
    }));

    // The lanes, each with its own depth (nearer ones bigger, faster and stronger)
    lanes = [];
    for (let y = TOP + LANE_H / 2; y < H - 8; y += LANE_H) {
      const z = rand(0.72, 1.05);
      lanes.push({ y: y + rand(-4, 4), z, v: rand(24, 44) * z, wait: rand(0, 200) * z });
    }

    // (A scene under way: rows all along the lanes, and a few seconds run)
    rows = [];
    marks = [];
    for (const lane of lanes) {
      for (let x = rand(-40, 120); x < W + 40; x += rand(130, 380) * lane.z) {
        const row = makeRow(lane, x);
        row.passed = row.next > 0;
        rows.push(row);
      }
    }
    for (let k = 0; k < 120; k++) {
      t += 1 / 30;
      step(1 / 30);
    }
  }

  function step(dt) {
    // New rows, at the left of each lane
    for (const lane of lanes) {
      lane.wait -= lane.v * dt;
      if (lane.wait <= 0) {
        rows.push(makeRow(lane, -40));
        lane.wait = rand(130, 380) * lane.z;
      }
    }

    for (const row of rows) {
      if (row.failAt < 0) {
        row.x += row.lane.v * dt;
        const cp = checkpoints[row.next];
        if (cp && row.x >= cp.x) {
          if (Math.random() < FAIL_RATE) {
            // (Failed: it stops at the checkpoint, which counts it)
            row.x = cp.x;
            row.failAt = t;
            row.failCell = (Math.random() * row.cells.length) | 0;
            row.spin = rand(-1.6, 1.6);
            row.vy = rand(-30, 10);
            marks.push({ fail: true, x: cp.x, y: row.y, z: row.lane.z, born: t });
            if (cp.clearAt === Infinity) {
              cp.tally++;
              if (cp.tally >= TALLY_MAX) cp.clearAt = t + TALLY_HOLD;
            }
          } else {
            row.passed = true;
            row.next++;
            marks.push({ fail: false, x: cp.x, y: row.y, z: row.lane.z, born: t });
          }
        }
      } else if (t - row.failAt > SHAKE) {
        row.vy += 340 * dt;
        row.y += row.vy * dt;
        row.rot += row.spin * dt;
      }
    }

    rows = rows.filter((row) => row.x < W + 60 && (row.failAt < 0 || t - row.failAt < SHAKE + DROP));
    marks = marks.filter((mark) => t - mark.born < 1);
    for (const cp of checkpoints) {
      if (t > cp.clearAt + TALLY_FADE) {
        cp.tally = 0;
        cp.clearAt = Infinity;
      }
    }
  }

  /* ── Drawing it ────────────────────────────────────────────────────────────────────────────── */

  // A soft wash of color behind it all: a warm red, and the green of a passing step
  const WASH = {
    light: [
      [226, 0, 0, 0.07, 0.14, 0.28],
      [255, 140, 120, 0.08, 0.55, 0.1],
      [76, 166, 76, 0.06, 0.88, 0.62],
    ],
    dark: [
      [226, 0, 0, 0.13, 0.16, 0.28],
      [150, 20, 20, 0.12, 0.58, 0.12],
      [76, 166, 76, 0.08, 0.86, 0.6],
    ],
  };

  function drawWash(dark) {
    WASH[dark ? "dark" : "light"].forEach(([r, g, b, a, fx, fy], k) => {
      const x = W * (fx + 0.05 * Math.sin(t * 0.07 + k * 2));
      const y = H * (fy + 0.06 * Math.cos(t * 0.06 + k));
      const radius = Math.max(W, H) * 0.42;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, `rgba(${r},${g},${b},${a})`);
      glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
    });
  }

  function drawCheckpoints(dark) {
    const ink = dark ? [255, 130, 130] : [60, 0, 0];
    const size = W < 600 ? 10 : 11;
    ctx.font = font(size);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 1;
    for (const cp of checkpoints) {
      // Its line, dashed, in pieces (so that it fades by the title)
      ctx.setLineDash([3, 5]);
      for (let y = 46; y < H; y += 24) {
        const alpha = (dark ? 0.3 : 0.24) * clearing(cp.x, y + 12);
        if (alpha < 0.01) continue;
        ctx.strokeStyle = rgba(ink, alpha);
        ctx.beginPath();
        ctx.moveTo(cp.x + 0.5, y);
        ctx.lineTo(cp.x + 0.5, y + 24);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Its name, over it
      const half = ctx.measureText(cp.name).width / 2;
      const room = Math.min(clearing(cp.x - half, 16, 0.04), clearing(cp.x, 16, 0.04), clearing(cp.x + half, 16, 0.04));
      if (room * 0.6 > 0.01) {
        ctx.fillStyle = rgba(ink, (dark ? 0.62 : 0.5) * room);
        ctx.fillText(cp.name, cp.x, 16);
      }

      // And its tally of failures, in fives
      if (cp.tally > 0) {
        const fade = cp.clearAt === Infinity ? 1 : 1 - smooth(cp.clearAt, cp.clearAt + TALLY_FADE, t);
        const groups = Math.ceil(cp.tally / 5);
        const left = cp.x - (groups * 18 - 6) / 2;
        ctx.strokeStyle = rgba(dark ? [255, 80, 80] : FAIL, 0.8 * fade * clearing(cp.x, 31, 0.1));
        ctx.lineWidth = 1.4;
        ctx.lineCap = "round";
        ctx.beginPath();
        for (let i = 0; i < cp.tally; i++) {
          const x = left + Math.floor(i / 5) * 18;
          const j = i % 5;
          if (j < 4) {
            ctx.moveTo(x + j * 3.5 + 0.5, 26);
            ctx.lineTo(x + j * 3.5 + 0.5, 36);
          } else {
            ctx.moveTo(x - 1.5, 34);
            ctx.lineTo(x + 12, 28);
          }
        }
        ctx.stroke();
        ctx.lineCap = "butt";
        ctx.lineWidth = 1;
      }
    }
  }

  function drawRow(row, dark) {
    const age = row.failAt < 0 ? -1 : t - row.failAt;
    const z = row.lane.z;
    let x = row.x;
    let alpha = 0.4 + 0.45 * smooth(0.72, 1.05, z);
    if (age >= 0 && age < SHAKE) x += Math.sin(age * 55) * 3.2 * (1 - age / SHAKE);
    if (age >= SHAKE) alpha *= 1 - smooth(0, DROP, age - SHAKE);
    alpha *= clearing(x, row.y);
    if (alpha < 0.01) return;

    const n = row.cells.length;
    const w = 9 + n * (CELL + 2);
    const h = 13;
    ctx.save();
    ctx.translate(x, row.y);
    ctx.rotate(row.rot);
    ctx.scale(z, z);
    ctx.globalAlpha = alpha;

    // The row, as a strip of cells
    ctx.fillStyle = dark ? "rgba(237, 230, 227, 0.06)" : "rgba(255, 255, 255, 0.92)";
    ctx.strokeStyle = dark ? "rgba(237, 230, 227, 0.3)" : "rgba(60, 0, 0, 0.22)";
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 3);
    ctx.fill();
    ctx.stroke();

    // (Its status, on its left edge, as in a report: gray, green once it's passed a step, and red)
    const status = age >= 0 ? FAIL : row.passed ? PASS : null;
    ctx.fillStyle = status ? rgba(status, 0.95) : dark ? "rgba(237, 230, 227, 0.3)" : "rgba(60, 0, 0, 0.18)";
    ctx.fillRect(-w / 2 + 1.5, -h / 2 + 1.5, 2.5, h - 3);

    row.cells.forEach((shade, k) => {
      const cx = -w / 2 + 7 + k * (CELL + 2);
      if (age >= 0 && k === row.failCell) {
        ctx.fillStyle = dark ? "rgb(255, 70, 70)" : rgba(FAIL, 1);
        if (dark) {
          ctx.shadowColor = "rgba(255, 40, 40, 0.9)";
          ctx.shadowBlur = 8;
        }
        ctx.fillRect(cx, -3.5, CELL, 7);
        ctx.shadowColor = "transparent";
        ctx.shadowBlur = 0;
      } else {
        ctx.fillStyle = dark ? rgba([237, 230, 227], 0.16 + 0.26 * shade) : rgba([60, 0, 0], 0.14 + 0.2 * shade);
        ctx.fillRect(cx, -3.5, CELL, 7);
      }
    });
    ctx.restore();
  }

  function drawMarks(dark) {
    for (const mark of marks) {
      const k = t - mark.born;
      if (mark.fail) {
        // A red flash on the checkpoint's line
        const alpha = (1 - smooth(0, 1, k)) * clearing(mark.x, mark.y);
        if (alpha < 0.01) continue;
        const r = 16 * mark.z;
        const glow = ctx.createRadialGradient(mark.x, mark.y, 0, mark.x, mark.y, r);
        glow.addColorStop(0, rgba(FAIL, (dark ? 0.4 : 0.22) * alpha));
        glow.addColorStop(1, rgba(FAIL, 0));
        ctx.fillStyle = glow;
        ctx.fillRect(mark.x - r, mark.y - r, 2 * r, 2 * r);
        ctx.fillStyle = rgba(dark ? [255, 80, 80] : FAIL, 0.85 * alpha);
        ctx.fillRect(mark.x - 0.5, mark.y - r * 0.9, 2, r * 1.8);
      } else {
        // A green tick, rising off the row
        const alpha = 0.9 * (1 - smooth(0.3, 1, k)) * clearing(mark.x, mark.y);
        if (alpha < 0.01) continue;
        ctx.save();
        ctx.translate(mark.x + 4, mark.y - 13 * mark.z - 6 * k);
        ctx.scale(mark.z, mark.z);
        ctx.strokeStyle = rgba(dark ? [120, 220, 120] : PASS, alpha);
        ctx.lineWidth = 1.7;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        if (dark) {
          ctx.shadowColor = "rgba(90, 210, 90, 0.8)";
          ctx.shadowBlur = 6;
        }
        ctx.beginPath();
        ctx.moveTo(-3, 0);
        ctx.lineTo(-0.8, 2.4);
        ctx.lineTo(3.6, -2.6);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  /* ── Running it ────────────────────────────────────────────────────────────────────────────── */

  let last = 0;
  let frame = 0;
  let inView = true;
  let ready = false;

  function draw(dt) {
    if (dt > 0) step(dt);
    const dark = isDark();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawWash(dark);
    drawCheckpoints(dark);
    if (dark) ctx.globalCompositeOperation = "lighter";
    drawMarks(dark);
    ctx.globalCompositeOperation = "source-over";
    for (const row of rows) drawRow(row, dark);
  }

  const running = () => inView && !motion.matches && !document.hidden;

  function tick(now) {
    frame = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    t += dt;
    draw(dt);
    if (running()) frame = requestAnimationFrame(tick);
  }

  function start() {
    if (!ready) return;
    if (running()) {
      if (frame === 0) {
        last = 0;
        frame = requestAnimationFrame(tick);
      }
    } else {
      // (Still: one frame, as it is)
      if (frame !== 0) cancelAnimationFrame(frame);
      frame = 0;
      draw(0);
    }
  }

  let pending = 0;
  function refit() {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => {
      if (layout() || !ready) init();
      ready = true;
      canvas.classList.add("pbb-on");
      start();
    });
  }

  refit();
  if ("ResizeObserver" in window) new ResizeObserver(refit).observe(hero);
  window.addEventListener("resize", refit);
  motion.addEventListener("change", start);
  document.addEventListener("visibilitychange", start);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      inView = entries[entries.length - 1].isIntersecting;
      start();
    }).observe(canvas);
  }
  // (A theme's toggle: redrawn at once, if it's still)
  const toggled = new MutationObserver(() => {
    if (!running()) draw(0);
  });
  for (const el of [root, document.body]) toggled.observe(el, { attributes: true, attributeFilter: ["class", "data-bs-theme"] });
})();
