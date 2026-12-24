/* ==========================================================================
   مصر — رحلة بالتمرير
   One rAF loop, one scroll listener, transforms and opacity only.
   No dependencies. ~5 kB unminified.
   ========================================================================== */
(() => {
  "use strict";

  const docEl = document.documentElement;
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const nfCache = new Map();

  const num = (dec) => {
    if (!nfCache.has(dec)) {
      nfCache.set(
        dec,
        new Intl.NumberFormat("ar-EG", {
          minimumFractionDigits: dec,
          maximumFractionDigits: dec,
        })
      );
    }
    return nfCache.get(dec);
  };

  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const easeOut = (t) => 1 - Math.pow(1 - t, 4);

  /* ---------------------------------------------------------------- counters */
  const counters = [...document.querySelectorAll(".num")].map((el) => ({
    el,
    to: parseFloat(el.dataset.to),
    dec: parseInt(el.dataset.dec || "0", 10),
    done: false,
  }));

  const settle = (c) => {
    c.done = true;
    c.el.textContent = num(c.dec).format(c.to);
  };

  const countUp = (c) => {
    if (c.done) return;
    c.done = true;
    if (reduceMq.matches) return settle(c);
    const dur = 1500;
    const t0 = performance.now();
    const tick = (now) => {
      const t = clamp((now - t0) / dur);
      if (t < 1) {
        c.el.textContent = num(c.dec).format(c.to * easeOut(t));
        requestAnimationFrame(tick);
      } else {
        c.el.textContent = num(c.dec).format(c.to);
      }
    };
    requestAnimationFrame(tick);
  };

  /* ----------------------------------------------------------------- reveals */
  const revealed = new WeakSet();

  const reveal = (section) => {
    if (!section || revealed.has(section)) return;
    revealed.add(section);
    section.classList.add("is-in");
    section.querySelectorAll(".num").forEach((el) => {
      const c = counters.find((x) => x.el === el);
      if (c) countUp(c);
    });
  };

  const allSections = [...document.querySelectorAll(".ch, .interlude, .closing, .hero")];

  /* -------------------------------------------------------------- scroll rig */
  const hero = document.querySelector("[data-hero]");
  const heroMedia = document.querySelector("[data-hero-media]");
  const cue = document.querySelector(".cue");
  const bar = document.querySelector(".progress i");
  const chNum = document.getElementById("chNum");
  const interlude = document.querySelector(".interlude");
  const topbar = document.querySelector(".topbar");
  const railLinks = new Map(
    [...document.querySelectorAll("[data-rail]")].map((a) => [a.dataset.rail, a])
  );

  const chapters = [...document.querySelectorAll(".ch")].map((sec) => ({
    sec,
    id: sec.id,
    ch: sec.dataset.ch,
    media: sec.querySelector("[data-media]"),
    shade: sec.querySelector("[data-shade]"),
    top: 0,
    span: 1,
    lit: false,
  }));

  const closeSec = document.querySelector("[data-closing]");
  const closeFrame = document.querySelector("[data-close-frame]");
  const closeText = document.querySelector(".closing__text");
  let closeTop = 0;
  let closeSpan = 1;

  let vh = window.innerHeight;
  let docH = 1;
  let pending = false;

  const measure = () => {
    vh = window.innerHeight;
    const y = window.scrollY;
    chapters.forEach((c) => {
      const r = c.sec.getBoundingClientRect();
      c.top = r.top + y;
      c.span = Math.max(1, r.height - vh);
    });
    if (closeSec) {
      const r = closeSec.getBoundingClientRect();
      closeTop = r.top + y;
      closeSpan = Math.max(1, r.height - vh);
    }
    docH = Math.max(1, docEl.scrollHeight - vh);
  };

  const paint = () => {
    pending = false;
    const y = window.scrollY;

    /* progress bar */
    if (bar) bar.style.transform = `scaleX(${clamp(y / docH).toFixed(4)})`;

    /* hero: slow push-in, copy drifts up and out */
    if (hero && y < vh * 1.25) {
      const t = clamp(y / vh);
      if (heroMedia) heroMedia.style.transform = `translate3d(0,${(t * 9).toFixed(2)}%,0) scale(${(1 + t * 0.06).toFixed(3)})`;
      if (cue) cue.classList.toggle("is-gone", t > 0.12);
    }

    /* chapters */
    let active = null;
    for (const c of chapters) {
      const p = (y - c.top) / c.span;
      if (p < -0.25 || p > 1.25) continue;
      const q = clamp(p);

      if (c.media) {
        const ty = (0.5 - q) * 7.5;
        const sc = 1.07 - 0.07 * q;
        c.media.style.transform = `translate3d(0,${ty.toFixed(2)}%,0) scale(${sc.toFixed(3)})`;
      }
      if (c.shade) {
        /* a full black panel at both ends: a dissolve through black between chapters */
        const open = smooth(0.02, 0.24, q) * (1 - smooth(0.8, 0.99, q));
        c.shade.style.opacity = (1 - open).toFixed(3);
      }
      if (!c.lit && q > 0.14) {
        c.lit = true;
        reveal(c.sec);
      }
      if (q > 0.05 && q < 0.95) active = c;
    }

    /* chapter counter + rail */
    if (active && chNum && chNum.dataset.ch !== active.ch) {
      chNum.dataset.ch = active.ch;
      chNum.textContent = num(0).format(parseInt(active.ch, 10));
      railLinks.forEach((a, id) => a.setAttribute("aria-current", id === active.id ? "true" : "false"));
    }

    /* closing: the photograph recedes, the words arrive */
    if (closeSec && closeFrame && closeText) {
      const p = clamp((y - closeTop) / closeSpan);
      if (p > -0.1 && p < 1.1) {
        const s = 1 - 0.56 * smooth(0.05, 0.6, p);
        const ty = -17 * smooth(0.05, 0.6, p);
        closeFrame.style.transform = `translate3d(0,${ty.toFixed(2)}%,0) scale(${s.toFixed(3)})`;
        closeFrame.style.borderRadius = `${(14 * smooth(0.05, 0.66, p)).toFixed(1)}px`;
        const o = smooth(0.6, 0.88, p);
        closeText.style.opacity = o.toFixed(3);
        closeText.style.transform = `translate3d(0,${((1 - o) * 22).toFixed(2)}px,0)`;
        if (p > 0.35) reveal(closeSec);
      }
    }

    /* the top bar inverts over the light interlude */
    if (topbar && interlude) {
      const r = interlude.getBoundingClientRect();
      const barH = 52;
      const over = r.top < barH && r.bottom > 0;
      topbar.classList.toggle("is-light", over);
    }
  };

  const onScroll = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(paint);
  };

  /* --------------------------------------------------------- intersection */
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          reveal(e.target);
          io.unobserve(e.target);
        }
      });
    },
    { rootMargin: "0px 0px -18% 0px", threshold: 0.2 }
  );

  const arm = () => {
    allSections.forEach((s) => {
      if (s.classList.contains("ch")) return; /* chapters are driven by scroll progress */
      io.observe(s);
    });
  };

  /* ------------------------------------------------------------------ boot */
  const start = () => {
    measure();

    if (reduceMq.matches) {
      /* the film becomes a book: nothing to drive, everything readable */
      allSections.forEach(reveal);
      counters.forEach(settle);
      if (closeText) closeText.style.opacity = "1";
      if (bar) bar.style.transform = "scaleX(1)";
      if (cue) cue.classList.add("is-gone");
      return;
    }

    reveal(hero);
    arm();
    paint();

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", () => {
      measure();
      onScroll();
    });
    window.addEventListener("load", () => {
      measure();
      onScroll();
    });
    if (window.ResizeObserver) new ResizeObserver(() => { measure(); onScroll(); }).observe(document.body);
  };

  const onMq = () => {
    if (reduceMq.matches) {
      allSections.forEach(reveal);
      counters.forEach(settle);
      if (closeText) closeText.style.opacity = "1";
      window.removeEventListener("scroll", onScroll);
    } else {
      measure();
      onScroll();
    }
  };
  if (reduceMq.addEventListener) reduceMq.addEventListener("change", onMq);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();

  /* reveal-failsafe: nothing may stay invisible if a callback never arrives */
  setTimeout(function () {
    document.querySelectorAll('.rv').forEach(function (el) { el.classList.add('is-in'); });
    document.querySelectorAll('.ln > span').forEach(function (el) { el.classList.add('is-in'); });
  }, 2500);
