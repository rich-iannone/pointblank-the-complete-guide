// The book's home page: the stepper that builds a validation plan one part at a time, the copy
// button for the install command, and the small report in the hero
(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Copy text, and show that it's copied on the button (its icon, for a moment)
  function copyText(button, text) {
    const done = () => {
      const icon = button.querySelector(".bi");
      button.classList.add("pbb-copied");
      if (icon) icon.className = "bi bi-check2";
      setTimeout(() => {
        button.classList.remove("pbb-copied");
        if (icon) icon.className = "bi bi-clipboard";
      }, 1400);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, () => {});
    } else {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
        done();
      } catch (_) {}
      area.remove();
    }
  }

  function setUpCopyButtons() {
    for (const button of document.querySelectorAll("[data-copy]")) {
      button.addEventListener("click", () => copyText(button, button.dataset.copy));
    }
  }

  // The lines of a code cell's code, as elements, each with the line break after it (so that a line
  // can be folded away; the code's text, which the copy button copies, is as it was)
  function codeLines(cell) {
    const lines = Array.from(cell.querySelectorAll("pre code > span"));
    for (const line of lines) {
      const after = line.nextSibling;
      if (after && after.nodeType === Node.TEXT_NODE && after.data === "\n") line.appendChild(after);
    }
    return lines;
  }

  // Fold the runs of lines that aren't new (but the line before and after each new one) into a
  // line that says how many there are, which unfolds them when clicked
  function foldUnchanged(lines, added) {
    const keep = lines.map((_, k) => added[k] || added[k - 1] || added[k + 1]);
    let k = 0;
    while (k < lines.length) {
      if (keep[k]) {
        k++;
        continue;
      }
      let end = k;
      while (end < lines.length && !keep[end]) end++;
      const run = lines.slice(k, end);
      if (run.length >= 3) {
        const [mark, ...rest] = run;
        mark.classList.add("pbb-fold-mark");
        mark.dataset.fold = `${run.length} unchanged lines`;
        mark.tabIndex = 0;
        mark.setAttribute("role", "button");
        mark.setAttribute("aria-label", `Show ${run.length} unchanged lines`);
        for (const line of rest) line.classList.add("pbb-folded");
        const unfold = () => {
          mark.classList.remove("pbb-fold-mark");
          mark.removeAttribute("role");
          mark.removeAttribute("tabindex");
          mark.removeAttribute("aria-label");
          for (const line of rest) line.classList.remove("pbb-folded");
        };
        mark.addEventListener("click", unfold);
        mark.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            unfold();
          }
        });
      }
      k = end;
    }
  }

  // Which lines of `next` aren't in `prev` (by the longest common subsequence of the two)
  function newLines(prev, next) {
    const m = prev.length;
    const n = next.length;
    const lcs = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        lcs[i][j] = prev[i] === next[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
      }
    }
    const added = new Array(n).fill(true);
    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (prev[i] === next[j]) {
        added[j] = false;
        i++;
        j++;
      } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
        i++;
      } else {
        j++;
      }
    }
    return added;
  }

  function setUpStepper(stepper) {
    const steps = Array.from(stepper.querySelectorAll(":scope > .pbb-step"));
    if (steps.length === 0) return;

    const tabs = document.createElement("div");
    tabs.className = "pbb-tabs";
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", "The parts of the plan");

    const viewport = document.createElement("div");
    viewport.className = "pbb-panels";
    const stack = document.createElement("div");
    stack.className = "pbb-stack";
    viewport.appendChild(stack);

    const id = stepper.id || "pbb-stepper";
    let previous = [];

    const buttons = steps.map((step, index) => {
      // The step's name (its first paragraph) goes on its tab
      const nameEl = step.querySelector(".pbb-step-name");
      const name = nameEl ? nameEl.textContent.trim() : `Step ${index + 1}`;
      if (nameEl) {
        const para = nameEl.closest("p");
        (para && para.parentElement === step ? para : nameEl).remove();
      }

      const button = document.createElement("button");
      button.type = "button";
      button.className = "pbb-tab";
      button.id = `${id}-tab-${index}`;
      button.setAttribute("role", "tab");
      button.setAttribute("aria-controls", `${id}-panel-${index}`);
      button.innerHTML = `<span class="pbb-tab-num">${index + 1}</span><span class="pbb-tab-name"></span><span class="pbb-tab-progress" aria-hidden="true"></span>`;
      button.querySelector(".pbb-tab-name").textContent = name;
      tabs.appendChild(button);

      step.id = `${id}-panel-${index}`;
      step.setAttribute("role", "tabpanel");
      step.setAttribute("aria-labelledby", button.id);
      step.classList.add("pbb-panel");

      // The code's lines, with those new to this step marked
      const cell = step.querySelector(".cell");
      if (cell) {
        const lines = codeLines(cell);
        const text = lines.map((line) => line.textContent.replace(/\s+$/, ""));
        const added = newLines(previous, text);
        // (Not when every line is new, as in the first step with a plan, where it would mark it all)
        const compare = previous.length > 0 && added.some((isNew, k) => !isNew && text[k] !== "");
        let count = 0;
        lines.forEach((line, k) => {
          if (compare && added[k] && text[k] !== "") {
            line.classList.add("pbb-new");
            count++;
          }
        });
        if (compare) foldUnchanged(lines, added);
        previous = text;
        const code = cell.querySelector(".cell-code");
        if (code && count > 0) {
          const badge = document.createElement("span");
          badge.className = "pbb-new-count";
          badge.textContent = `${count} new line${count === 1 ? "" : "s"}`;
          code.appendChild(badge);
        }
        // The output first, then the code that made it
        const output = cell.querySelector(".cell-output-display");
        const codeBox = code ? code.closest(".cell > *") : null;
        if (codeBox && output) cell.insertBefore(output, codeBox);
      }

      stack.appendChild(step);
      return button;
    });

    stepper.prepend(tabs);
    stepper.appendChild(viewport);

    let active = -1;
    let observer = null;

    function fitHeight() {
      if (active < 0) return;
      viewport.style.height = `${steps[active].offsetHeight}px`;
    }

    function scrollToNew(step) {
      const pre = step.querySelector(".cell-code pre");
      const first = step.querySelector(".pbb-new");
      if (!pre || !first) return;
      const top = first.offsetTop - pre.offsetTop - 12;
      pre.scrollTo({ top: Math.max(0, top), behavior: reduceMotion.matches ? "auto" : "smooth" });
    }

    function show(index, focus = false) {
      if (index === active) return;
      active = index;
      steps.forEach((step, k) => {
        const on = k === index;
        step.classList.toggle("pbb-active", on);
        step.inert = !on;
        step.setAttribute("aria-hidden", on ? "false" : "true");
        buttons[k].setAttribute("aria-selected", on ? "true" : "false");
        buttons[k].tabIndex = on ? 0 : -1;
        buttons[k].classList.toggle("pbb-done", k < index);
      });
      if (focus) buttons[index].focus();
      if (observer) {
        observer.disconnect();
        observer.observe(steps[index]);
      }
      fitHeight();
      scrollToNew(steps[index]);
    }

    // Autoplay: through the steps while the stepper is in view, until the reader takes over
    const DWELL = 5200;
    let timer = null;
    let playing = !reduceMotion.matches;
    let visible = false;

    function stopPlaying() {
      playing = false;
      stepper.classList.remove("pbb-playing");
      clearTimeout(timer);
      timer = null;
    }

    function schedule() {
      clearTimeout(timer);
      timer = null;
      if (!playing || !visible) {
        stepper.classList.remove("pbb-playing");
        return;
      }
      if (active >= steps.length - 1) {
        stopPlaying();
        return;
      }
      // (Restarting the tab's progress bar)
      stepper.classList.remove("pbb-playing");
      void stepper.offsetWidth;
      stepper.style.setProperty("--pbb-dwell", `${DWELL}ms`);
      stepper.classList.add("pbb-playing");
      timer = setTimeout(() => {
        show(active + 1);
        schedule();
      }, DWELL);
    }

    buttons.forEach((button, index) => {
      button.addEventListener("click", () => {
        stopPlaying();
        show(index);
      });
    });

    tabs.addEventListener("keydown", (event) => {
      const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
      let next = null;
      if (event.key in keys) next = (active + keys[event.key] + steps.length) % steps.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = steps.length - 1;
      if (next === null) return;
      event.preventDefault();
      stopPlaying();
      show(next, true);
    });

    // Working with a report (or its code) stops the autoplay too
    viewport.addEventListener("pointerdown", stopPlaying);
    viewport.addEventListener("focusin", stopPlaying);

    if ("ResizeObserver" in window) {
      observer = new ResizeObserver(fitHeight);
    }
    window.addEventListener("resize", fitHeight);

    stepper.classList.add("pbb-ready");
    show(0);

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            visible = entry.isIntersecting;
            schedule();
          }
        },
        // (In view: across the middle of the window, however tall the stepper is)
        { rootMargin: "-35% 0px -35% 0px" },
      ).observe(stepper);
    }
  }

  // The small report in the hero. Its steps are those of the plan in the stepper, with the same
  // thresholds, and each day it checks a new day of orders: first a day with the defects that the
  // stepper's data has, then days with fewer of them. (It's a picture of a report, made here, so
  // it's hidden from screen readers; the stepper has the real ones.)
  const MINI_STEPS = [
    ["∅", "col_vals_not_null()"],
    [".*", "col_vals_regex()"],
    [">", "col_vals_gt()"],
    ["∈", "col_vals_in_set()"],
    ["≡", "rows_distinct()"],
  ];
  // The fraction of rows that fail each step, on each day
  const MINI_DAYS = [
    ["Orders, Monday", [0.1, 0.1, 0.1, 0.3, 0.2]],
    ["Orders, Tuesday", [0, 0, 0, 0, 0.04]],
    ["Orders, Wednesday", [0.02, 0, 0.17, 0, 0]],
    ["Orders, Thursday", [0, 0, 0, 0, 0]],
  ];
  // The thresholds: a warning for 1 failing row, an error for 15 percent, critical for a quarter
  const LEVELS = [
    ["WARNING", "1", "--pbb-warning", (f) => f > 0],
    ["ERROR", "0.15", "--pbb-error", (f) => f >= 0.15],
    ["CRITICAL", "0.25", "--pbb-critical", (f) => f >= 0.25],
  ];

  function setUpMiniReport(box) {
    const make = (tag, cls, text) => {
      const el = document.createElement(tag);
      if (cls) el.className = cls;
      if (text !== undefined) el.textContent = text;
      return el;
    };

    box.append(make("div", "pbb-mr-title", "Pointblank Validation"));
    const label = box.appendChild(make("div", "pbb-mr-label", MINI_DAYS[0][0]));
    const levels = box.appendChild(make("div", "pbb-mr-levels"));
    for (const [name, value, color] of LEVELS) {
      const badge = levels.appendChild(make("span", "pbb-mr-level"));
      badge.style.setProperty("--pbb-level", `var(${color})`);
      badge.append(make("span", "", name), make("span", "", value));
    }

    const head = box.appendChild(make("div", "pbb-mr-head"));
    head.append(make("span"), make("span"), make("span"), make("span", "pbb-mr-step", "STEP"));
    head.append(make("span", "pbb-mr-num", "PASS"), make("span", "pbb-mr-num", "FAIL"));
    head.append(make("span", "pbb-mr-wec", "W E C"));

    const rows = MINI_STEPS.map(([icon, name], k) => {
      const row = box.appendChild(make("div", "pbb-mr-row"));
      const strip = make("span", "pbb-mr-strip");
      const pass = make("span", "pbb-mr-num", "—");
      const fail = make("span", "pbb-mr-num", "—");
      const wec = make("span", "pbb-mr-wec");
      const dots = LEVELS.map(([, , color]) => {
        const dot = wec.appendChild(make("span", "pbb-mr-dot"));
        dot.style.setProperty("--pbb-level", `var(${color})`);
        return dot;
      });
      const iconBox = make("span");
      iconBox.append(make("span", "pbb-mr-icon", icon));
      row.append(strip, make("span", "pbb-mr-n", String(k + 1)), iconBox, make("span", "pbb-mr-step", name), pass, fail, wec);
      return { row, strip, pass, fail, dots };
    });

    // The result of one step, filled in
    function fill(r, f) {
      r.pass.textContent = (1 - f).toFixed(2);
      r.fail.textContent = f.toFixed(2);
      const reached = LEVELS.map(([, , , test]) => test(f));
      const top = reached.lastIndexOf(true);
      r.strip.style.backgroundColor = top < 0 ? "var(--pbb-pass)" : `var(${LEVELS[top][2]})`;
      return reached;
    }

    function clear(r) {
      r.pass.textContent = "—";
      r.fail.textContent = "—";
      r.strip.style.backgroundColor = "";
      r.dots.forEach((dot) => dot.classList.remove("pbb-on"));
    }

    if (reduceMotion.matches) {
      // (Still: the first day, checked)
      rows.forEach((r, k) => {
        fill(r, MINI_DAYS[0][1][k]).forEach((on, j) => r.dots[j].classList.toggle("pbb-on", on));
      });
      return;
    }

    let day = 0;
    let timers = [];
    let visible = false;
    let running = false;
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));

    function run() {
      running = true;
      const [name, fails] = MINI_DAYS[day];
      label.textContent = name;
      rows.forEach(clear);
      // Each step is checked in turn: its row lights up, then its numbers and levels come in
      rows.forEach((r, k) => {
        const start = 500 + k * 420;
        later(() => r.row.classList.add("pbb-checking"), start);
        later(() => {
          r.row.classList.remove("pbb-checking");
          fill(r, fails[k]).forEach((on, j) => {
            if (on) later(() => r.dots[j].classList.add("pbb-on"), j * 110);
          });
        }, start + 340);
      });
      // And after a while, the next day
      later(() => {
        running = false;
        day = (day + 1) % MINI_DAYS.length;
        if (visible && !document.hidden) run();
      }, 500 + rows.length * 420 + 6500);
    }

    function stop() {
      timers.forEach(clearTimeout);
      timers = [];
      if (running) {
        // (A day stopped partway is shown checked, and the next run starts on the next day)
        running = false;
        rows.forEach((r, k) => {
          r.row.classList.remove("pbb-checking");
          fill(r, MINI_DAYS[day][1][k]).forEach((on, j) => r.dots[j].classList.toggle("pbb-on", on));
        });
        day = (day + 1) % MINI_DAYS.length;
      }
    }

    function update() {
      const go = visible && !document.hidden;
      if (go && timers.length === 0) run();
      else if (!go) stop();
    }

    document.addEventListener("visibilitychange", update);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        visible = entries[entries.length - 1].isIntersecting;
        update();
      }).observe(box);
    } else {
      visible = true;
      update();
    }
  }

  function init() {
    setUpCopyButtons();
    document.querySelectorAll(".pbb-stepper").forEach(setUpStepper);
    document.querySelectorAll(".pbb-minireport").forEach(setUpMiniReport);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
