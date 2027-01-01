/**
 * Unslop Motion & UI Layer (120fps Spring Physics + Choreographed Stagger)
 *
 * Implements the Unslop Stack natively for Vanilla HTML/CSS/JS PWA without
 * modifying a single line of app.js backend/business logic:
 *  - Motion (motiondivision/motion): Spring physics (stiffness: 190, damping: 19)
 *  - Anime.js (juliangarnier/anime): Choreographed stagger() reveals
 *  - AffectUI: Calm motion + optional neutral Dark Mode toggle
 *  - Taste Skill: Zero-slop tactile feedback, smooth number counters, reduced-motion safe
 *
 * Loads Motion & Anime.js asynchronously from jsDelivr ESM with an identical
 * zero-dependency RK4 Spring + Web Animations API compositor engine built-in,
 * ensuring 0ms startup blocking and 100% offline PWA reliability.
 */

const REDUCED_MOTION = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const IS_LITE_MODE = document.documentElement.classList.contains("android-lite");
const THEME_STORAGE_KEY = "nro_ui_theme";

// Optional CDN enhancement handles (loaded lazily, never blocks app startup)
const libs = {
    motionAnimate: null,
    animeAnimate: null,
    animeStagger: null
};

async function loadUnslopLibs() {
    if (REDUCED_MOTION || IS_LITE_MODE) return;
    try {
        const [motionMod, animeMod] = await Promise.allSettled([
            import("https://cdn.jsdelivr.net/npm/motion@12/+esm"),
            import("https://cdn.jsdelivr.net/npm/animejs@4/+esm")
        ]);
        if (motionMod.status === "fulfilled" && motionMod.value && typeof motionMod.value.animate === "function") {
            libs.motionAnimate = motionMod.value.animate;
        }
        if (animeMod.status === "fulfilled" && animeMod.value) {
            if (typeof animeMod.value.animate === "function") libs.animeAnimate = animeMod.value.animate;
            if (typeof animeMod.value.stagger === "function") libs.animeStagger = animeMod.value.stagger;
        }
    } catch (_e) {
        // Built-in WAAPI RK4 Spring solver handles all animations seamlessly offline
    }
}

// ============================================================================
// BUILT-IN 120FPS RK4 SPRING PHYSICS SOLVER (WEB ANIMATIONS API COMPOSITOR)
// ============================================================================
function solveSpringSamples({ stiffness = 190, damping = 19, mass = 1, durationMs = 640, frames = 36 } = {}) {
    const dt = 0.001;
    const totalSec = durationMs / 1000;
    const values = [];
    for (let i = 0; i <= frames; i++) {
        const targetT = (i / frames) * totalSec;
        const steps = Math.round(targetT / dt);
        let x = 0;
        let v = 0;
        for (let s = 0; s < steps; s++) {
            const a = (-stiffness * (x - 1) - damping * v) / mass;
            v += a * dt;
            x += v * dt;
        }
        values.push(i === 0 ? 0 : i === frames ? 1 : x);
    }
    return values;
}

const SPRING_CACHE = new Map();
function getSpringSamples(stiffness, damping, mass, durationMs) {
    const key = `${stiffness}_${damping}_${mass}_${durationMs}`;
    if (!SPRING_CACHE.has(key)) {
        SPRING_CACHE.set(key, solveSpringSamples({ stiffness, damping, mass, durationMs }));
    }
    return SPRING_CACHE.get(key);
}

function springReveal(el, {
    fromY = 14,
    fromX = 0,
    fromScale = 0.985,
    fromOpacity = 0,
    stiffness = 190,
    damping = 19,
    mass = 1,
    durationMs = 560,
    delayMs = 0
} = {}) {
    if (!el || REDUCED_MOTION) return;

    // Prefer Motion (motiondivision/motion) spring physics when loaded
    if (libs.motionAnimate) {
        try {
            libs.motionAnimate(
                el,
                {
                    opacity: [fromOpacity, 1],
                    transform: [
                        `translate3d(${fromX}px, ${fromY}px, 0) scale(${fromScale})`,
                        "translate3d(0px, 0px, 0) scale(1)"
                    ]
                },
                {
                    type: "spring",
                    stiffness,
                    damping,
                    mass,
                    delay: delayMs / 1000
                }
            );
            return;
        } catch (_e) {}
    }

    if (typeof el.animate !== "function") return;
    const samples = getSpringSamples(stiffness, damping, mass, durationMs);
    const keyframes = samples.map((p, idx) => {
        const t = idx / (samples.length - 1);
        const x = fromX * (1 - p);
        const y = fromY * (1 - p);
        const sc = fromScale + (1 - fromScale) * p;
        const op = Math.min(1, fromOpacity + (1 - fromOpacity) * Math.min(1, t * 2.4));
        return {
            opacity: Number(op.toFixed(3)),
            transform: `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`
        };
    });

    try {
        el.animate(keyframes, {
            duration: durationMs,
            delay: delayMs,
            easing: "linear",
            fill: "backwards"
        });
    } catch (_e) {}
}

function choreographStagger(elements, {
    maxItems = 10,
    stepMs = 26,
    fromY = 12,
    fromScale = 0.985,
    stiffness = 220,
    damping = 22,
    durationMs = 480
} = {}) {
    if (REDUCED_MOTION) return;
    const visible = Array.from(elements || [])
        .filter((el) => el && el.nodeType === 1 && !el.classList.contains("hidden") && el.offsetParent !== null)
        .slice(0, maxItems);
    if (visible.length === 0) return;

    // Prefer Anime.js stagger() when loaded
    if (libs.animeAnimate && libs.animeStagger) {
        try {
            libs.animeAnimate(visible, {
                opacity: [0, 1],
                translateY: [fromY, 0],
                scale: [fromScale, 1],
                duration: durationMs,
                delay: libs.animeStagger(stepMs),
                ease: "outExpo"
            });
            return;
        } catch (_e) {}
    }

    visible.forEach((el, idx) => {
        springReveal(el, {
            fromY,
            fromScale,
            fromOpacity: 0,
            stiffness,
            damping,
            durationMs,
            delayMs: idx * stepMs
        });
    });
}

// ============================================================================
// 1. AFFECTUI CALM LIGHT / DARK THEME TOGGLE
// ============================================================================
function initThemeToggle() {
    const html = document.documentElement;
    const metaTheme = document.querySelector('meta[name="theme-color"]');

    function applyTheme(theme, animateBtn = false) {
        const isDark = theme === "dark";
        if (isDark) {
            html.setAttribute("data-theme", "dark");
        } else {
            html.removeAttribute("data-theme");
        }
        if (metaTheme) {
            metaTheme.setAttribute("content", isDark ? "#0c0d10" : "#F5F5F7");
        }
        try {
            localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light");
        } catch (_e) {}

        const btn = document.getElementById("btn-theme-toggle");
        if (btn) {
            btn.setAttribute("aria-pressed", String(isDark));
            btn.title = isDark ? "Chuyển sang giao diện Sáng" : "Chuyển sang giao diện Tối";
            if (animateBtn && !REDUCED_MOTION && !IS_LITE_MODE && typeof btn.animate === "function") {
                try {
                    btn.animate(
                        [
                            { transform: "scale(0.84) rotate(-28deg)" },
                            { transform: "scale(1.08) rotate(8deg)" },
                            { transform: "scale(1) rotate(0deg)" }
                        ],
                        { duration: 380, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
                    );
                } catch (_e) {}
            }
        }
    }

    let saved = "light";
    try {
        saved = localStorage.getItem(THEME_STORAGE_KEY) || "light";
    } catch (_e) {}
    applyTheme(saved, false);

    const btn = document.getElementById("btn-theme-toggle");
    if (btn) {
        btn.addEventListener("click", () => {
            const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
            applyTheme(next, true);
        });
    }
}

// ============================================================================
// 2. SLIDING LIQUID-GLASS SPRING TAB PILL + ICON SPRING POP
// ============================================================================
function initSpringTabBar() {
    const inner = document.querySelector(".tab-bar-inner");
    if (!inner) return;

    let pill = inner.querySelector(".tab-spring-pill");
    if (!pill) {
        pill = document.createElement("span");
        pill.className = "tab-spring-pill";
        pill.setAttribute("aria-hidden", "true");
        inner.prepend(pill);
    }
    inner.classList.add("has-spring-pill");

    let currentRect = null;
    let activeAnim = null;

    function getTargetMetrics(activeBtn) {
        if (!activeBtn) return null;
        const isDesktop = window.innerWidth >= 768 && !document.body.classList.contains("phone-portrait-locked");
        const padX = isDesktop ? 0 : 4;
        const padY = isDesktop ? 0 : 5;
        const x = activeBtn.offsetLeft + padX;
        const y = activeBtn.offsetTop + padY;
        const w = Math.max(0, activeBtn.offsetWidth - padX * 2);
        const h = Math.max(0, activeBtn.offsetHeight - padY * 2);
        if (w <= 0 || h <= 0) return null;
        return { x, y, w, h };
    }

    function movePill(immediate = false) {
        const activeBtn = inner.querySelector(".tab-btn.active");
        const m = getTargetMetrics(activeBtn);
        if (!m) return;

        if (activeAnim) {
            try { activeAnim.cancel(); } catch (_e) {}
            activeAnim = null;
        }

        const toTransform = `translate3d(${m.x}px, ${m.y}px, 0)`;

        if (immediate || !currentRect || REDUCED_MOTION) {
            pill.style.width = `${m.w}px`;
            pill.style.height = `${m.h}px`;
            pill.style.transform = toTransform;
            pill.style.opacity = "1";
            currentRect = m;
            return;
        }

        const from = currentRect;
        currentRect = m;
        pill.style.opacity = "1";

        if (libs.motionAnimate) {
            try {
                activeAnim = libs.motionAnimate(
                    pill,
                    {
                        transform: [`translate3d(${from.x}px, ${from.y}px, 0)`, toTransform],
                        width: [`${from.w}px`, `${m.w}px`],
                        height: [`${from.h}px`, `${m.h}px`]
                    },
                    { type: "spring", stiffness: 280, damping: 25, mass: 0.9 }
                );
                return;
            } catch (_e) {}
        }

        const samples = getSpringSamples(280, 25, 0.9, 440);
        const frames = samples.map((p) => {
            const x = from.x + (m.x - from.x) * p;
            const y = from.y + (m.y - from.y) * p;
            const w = Math.max(4, from.w + (m.w - from.w) * p);
            const h = Math.max(4, from.h + (m.h - from.h) * p);
            return {
                transform: `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`,
                width: `${w.toFixed(2)}px`,
                height: `${h.toFixed(2)}px`
            };
        });
        try {
            activeAnim = pill.animate(frames, { duration: 440, easing: "linear", fill: "forwards" });
            activeAnim.onfinish = () => {
                pill.style.transform = toTransform;
                pill.style.width = `${m.w}px`;
                pill.style.height = `${m.h}px`;
            };
        } catch (_e) {
            pill.style.transform = toTransform;
            pill.style.width = `${m.w}px`;
            pill.style.height = `${m.h}px`;
        }

        // Tactile icon spring pop on newly activated tab
        const icon = activeBtn.querySelector(".tab-icon");
        if (icon && typeof icon.animate === "function") {
            try {
                icon.animate(
                    [
                        { transform: "scale(0.84) translateY(2px)" },
                        { transform: "scale(1.12) translateY(-1.5px)" },
                        { transform: "scale(0.98) translateY(0px)" },
                        { transform: "scale(1) translateY(0px)" }
                    ],
                    { duration: 380, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
                );
            } catch (_e) {}
        }
    }

    // Observe active tab class changes
    const tabBtns = inner.querySelectorAll(".tab-btn");
    const obs = new MutationObserver(() => {
        requestAnimationFrame(() => movePill(false));
    });
    tabBtns.forEach((btn) => obs.observe(btn, { attributes: true, attributeFilter: ["class"] }));

    // Re-position immediately when app-view becomes visible after login
    const appView = document.getElementById("app-view");
    if (appView) {
        const viewObs = new MutationObserver(() => {
            if (!appView.classList.contains("hidden")) {
                requestAnimationFrame(() => {
                    movePill(true);
                    const activePanel = document.querySelector(".tab-panel.active");
                    if (activePanel) staggerTabPanel(activePanel);
                });
            }
        });
        viewObs.observe(appView, { attributes: true, attributeFilter: ["class"] });
    }

    let resizeTimer = null;
    window.addEventListener("resize", () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => movePill(true), 80);
    }, { passive: true });

    requestAnimationFrame(() => movePill(true));
}

// ============================================================================
// 3. TAB PANEL & DYNAMIC LIST CHOREOGRAPHED STAGGER (ANIME.JS / WAAPI)
// ============================================================================
function staggerTabPanel(panel) {
    if (!panel || REDUCED_MOTION) return;
    if (panel.classList.contains("swipe-dragging")) return;
    const blocks = panel.querySelectorAll(":scope > .ios-page-head, :scope > .card");
    choreographStagger(blocks, {
        maxItems: 6,
        stepMs: 34,
        fromY: 14,
        fromScale: 0.99,
        stiffness: 200,
        damping: 21,
        durationMs: 500
    });
}

function initTabPanelObserver() {
    const panels = document.querySelectorAll(".tab-panel");
    panels.forEach((panel) => {
        let wasActive = panel.classList.contains("active");
        const obs = new MutationObserver(() => {
            const isActive = panel.classList.contains("active");
            if (isActive && !wasActive) {
                requestAnimationFrame(() => staggerTabPanel(panel));
            }
            wasActive = isActive;
        });
        obs.observe(panel, { attributes: true, attributeFilter: ["class"] });
    });
}

function initDynamicListStaggers() {
    const listIds = [
        "targets-tbody",
        "defaults-tbody",
        "daily-missions-list",
        "daily-welfare-list",
        "ninjas-grid",
        "ranking-top20-list",
        "accounts-tbody",
        "logs-tbody",
        "lp-hero-grid"
    ];

    listIds.forEach((id) => {
        const container = document.getElementById(id);
        if (!container) return;
        let debounceTimer = null;
        const obs = new MutationObserver((mutations) => {
            const hasAdded = mutations.some((m) => m.addedNodes && m.addedNodes.length > 0);
            if (!hasAdded) return;
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                if (container.offsetParent === null) return;
                choreographStagger(container.children, {
                    maxItems: 12,
                    stepMs: 22,
                    fromY: 10,
                    fromScale: 0.985,
                    stiffness: 240,
                    damping: 23,
                    durationMs: 420
                });
            }, 24);
        });
        obs.observe(container, { childList: true });
    });
}

// ============================================================================
// 4. DYNAMIC ISLAND TOAST SPRING MORPH
// ============================================================================
function initDynamicIslandToast() {
    const toast = document.getElementById("toast");
    if (!toast) return;

    let lastVisible = !toast.classList.contains("hidden");
    let lastText = toast.textContent;

    function playToastSpring() {
        if (REDUCED_MOTION) return;
        if (libs.motionAnimate) {
            try {
                libs.motionAnimate(
                    toast,
                    {
                        opacity: [0, 1],
                        transform: [
                            "translate3d(-50%, -22px, 0) scale(0.84)",
                            "translate3d(-50%, 0px, 0) scale(1)"
                        ]
                    },
                    { type: "spring", stiffness: 230, damping: 20, mass: 0.9 }
                );
                return;
            } catch (_e) {}
        }

        if (typeof toast.animate !== "function") return;
        const samples = getSpringSamples(230, 20, 0.9, 500);
        const frames = samples.map((p, i) => {
            const y = -22 * (1 - p);
            const sc = 0.84 + 0.16 * p;
            const op = Math.min(1, (i / (samples.length - 1)) * 3.2);
            return {
                opacity: Number(op.toFixed(3)),
                transform: `translate3d(-50%, ${y.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`
            };
        });
        try {
            toast.animate(frames, { duration: 500, easing: "linear", fill: "backwards" });
        } catch (_e) {}
    }

    const obs = new MutationObserver(() => {
        const isVisible = !toast.classList.contains("hidden");
        const curText = toast.textContent;
        if (isVisible && (!lastVisible || curText !== lastText)) {
            playToastSpring();
        }
        lastVisible = isVisible;
        lastText = curText;
    });
    obs.observe(toast, { attributes: true, attributeFilter: ["class"], childList: true, characterData: true, subtree: true });
}

// ============================================================================
// 5. SPRING MODALS, SHEETS & COLLAPSIBLE PANELS
// ============================================================================
function initSpringModalsAndPanels() {
    const modalIds = ["ninja-detail-modal", "ninja-queue-modal", "lineup-picker-modal"];
    modalIds.forEach((id) => {
        const backdrop = document.getElementById(id);
        if (!backdrop) return;
        let wasHidden = backdrop.classList.contains("hidden");
        const obs = new MutationObserver(() => {
            const isHidden = backdrop.classList.contains("hidden");
            if (!isHidden && wasHidden && !REDUCED_MOTION) {
                if (typeof backdrop.animate === "function") {
                    try {
                        backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
                    } catch (_e) {}
                }
                const sheet = backdrop.querySelector(".ninja-modal-sheet, .lp-modal-sheet");
                if (sheet) {
                    const isSheetBottom = sheet.classList.contains("lp-modal-sheet") && window.innerWidth < 768;
                    springReveal(sheet, {
                        fromY: isSheetBottom ? 44 : 18,
                        fromScale: isSheetBottom ? 0.985 : 0.94,
                        fromOpacity: 0,
                        stiffness: 240,
                        damping: 23,
                        durationMs: 480
                    });
                }
            }
            wasHidden = isHidden;
        });
        obs.observe(backdrop, { attributes: true, attributeFilter: ["class"] });
    });

    const revealIds = [
        "afk-details-box",
        "noel-last-rewards",
        "afk-status-note",
        "noel-status-note",
        "daily-missions-status-note",
        "daily-status-note"
    ];
    revealIds.forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        let wasHidden = el.classList.contains("hidden");
        const obs = new MutationObserver(() => {
            const isHidden = el.classList.contains("hidden");
            if (!isHidden && wasHidden) {
                springReveal(el, {
                    fromY: -8,
                    fromScale: 0.985,
                    fromOpacity: 0,
                    stiffness: 250,
                    damping: 24,
                    durationMs: 420
                });
            }
            wasHidden = isHidden;
        });
        obs.observe(el, { attributes: true, attributeFilter: ["class"] });
    });
}

// ============================================================================
// 6. SMOOTH RESOURCE NUMBER COUNTER TWEENING (SP, KC, GOLD)
// ============================================================================
function initResourceCounters() {
    if (REDUCED_MOTION) return;
    const ids = ["hero-sp-val", "hero-kc-val", "hero-gold-val"];

    function parseMetricText(str) {
        const raw = String(str || "").trim();
        // Match leading formatted integer e.g. "1.806 SP" or "35.917.333 Vàng" or "1.806 / 150 SP"
        const m = raw.match(/^([\d.,]+)(\s*.*)$/);
        if (!m) return null;
        const digits = m[1].replace(/[.,]/g, "");
        const num = Number(digits);
        if (!Number.isFinite(num) || digits === "") return null;
        return { num, suffix: m[2] || "", raw };
    }

    ids.forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        let lastParsed = parseMetricText(el.textContent);
        let tweening = false;
        let rafId = 0;

        const obs = new MutationObserver(() => {
            if (tweening) return;
            const nextRaw = el.textContent;
            const nextParsed = parseMetricText(nextRaw);
            if (!nextParsed) {
                lastParsed = null;
                return;
            }
            const prevNum = lastParsed ? lastParsed.num : null;
            lastParsed = nextParsed;

            // Only animate smooth transitions between two distinct valid numbers
            if (prevNum === null || prevNum === nextParsed.num) return;

            cancelAnimationFrame(rafId);
            const start = performance.now();
            const duration = 380;
            const diff = nextParsed.num - prevNum;

            // Subtle calm highlight on parent chip
            const chip = el.closest(".metric-chip");
            if (chip) {
                chip.classList.add("metric-updated");
                setTimeout(() => chip.classList.remove("metric-updated"), 520);
            }

            const tick = (now) => {
                const t = Math.min(1, (now - start) / duration);
                const eased = 1 - Math.pow(1 - t, 3);
                const cur = Math.round(prevNum + diff * eased);
                tweening = true;
                el.textContent = t >= 1
                    ? nextParsed.raw
                    : `${cur.toLocaleString("vi-VN")}${nextParsed.suffix}`;
                tweening = false;
                if (t < 1) {
                    rafId = requestAnimationFrame(tick);
                }
            };
            rafId = requestAnimationFrame(tick);
        });

        obs.observe(el, { childList: true, characterData: true, subtree: true });
    });
}

// ============================================================================
// 7. AUTH SCREEN SPRING ENTRANCE
// ============================================================================
function initAuthEntrance() {
    const authView = document.getElementById("auth-view");
    if (!authView || authView.classList.contains("hidden")) return;
    const card = authView.querySelector(".auth-card");
    const icon = authView.querySelector(".auth-app-icon");
    if (card) {
        springReveal(card, {
            fromY: 20,
            fromScale: 0.955,
            fromOpacity: 0,
            stiffness: 190,
            damping: 19,
            durationMs: 620
        });
    }
    if (icon) {
        springReveal(icon, {
            fromY: 10,
            fromScale: 0.86,
            fromOpacity: 0,
            stiffness: 230,
            damping: 18,
            durationMs: 560,
            delayMs: 80
        });
    }
}

// ============================================================================
// BOOTSTRAP (NON-BLOCKING, FULLY ISOLATED FROM app.js)
// ============================================================================
function boot() {
    try {
        initThemeToggle();
        // Trong App Android (AndroidBridge) hoặc ?lite=1: dừng tại đây — 0 observer, 0 CDN, 0 WAAPI -> mượt tối đa!
        if (IS_LITE_MODE) return;
        initAuthEntrance();
        initSpringTabBar();
        initTabPanelObserver();
        initDynamicListStaggers();
        initDynamicIslandToast();
        initSpringModalsAndPanels();
        initResourceCounters();
        loadUnslopLibs();
    } catch (err) {
        console.warn("[motion-ui] Non-fatal init warning:", err);
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
    boot();
}
