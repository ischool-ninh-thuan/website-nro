(() => {
    const QUALITY_NAMES = {
        1: "Trắng",
        2: "Lục",
        3: "Lam",
        4: "Tím",
        5: "Vàng",
        6: "Đỏ"
    };

    // 41 mốc mua Thể Lực chuẩn theo ConfigData.json (goods2 id=1001, 1 KC = 1 SP)
    const SP_BUY_TIERS = [
        { lan: 1, sp: 75, kc: 75, vip: 0 }, { lan: 2, sp: 90, kc: 90, vip: 0 },
        { lan: 3, sp: 95, kc: 95, vip: 0 }, { lan: 4, sp: 105, kc: 105, vip: 0 },
        { lan: 5, sp: 110, kc: 110, vip: 0 }, { lan: 6, sp: 120, kc: 120, vip: 3 },
        { lan: 7, sp: 125, kc: 125, vip: 3 }, { lan: 8, sp: 135, kc: 135, vip: 4 },
        { lan: 9, sp: 140, kc: 140, vip: 4 }, { lan: 10, sp: 150, kc: 150, vip: 5 },
        { lan: 11, sp: 155, kc: 155, vip: 5 }, { lan: 12, sp: 165, kc: 165, vip: 6 },
        { lan: 13, sp: 170, kc: 170, vip: 6 }, { lan: 14, sp: 180, kc: 180, vip: 7 },
        { lan: 15, sp: 185, kc: 185, vip: 7 }, { lan: 16, sp: 195, kc: 195, vip: 8 },
        { lan: 17, sp: 200, kc: 200, vip: 8 }, { lan: 18, sp: 210, kc: 210, vip: 9 },
        { lan: 19, sp: 215, kc: 215, vip: 9 }, { lan: 20, sp: 225, kc: 225, vip: 10 },
        { lan: 21, sp: 230, kc: 230, vip: 10 }, { lan: 22, sp: 240, kc: 240, vip: 11 },
        { lan: 23, sp: 245, kc: 245, vip: 11 }, { lan: 24, sp: 255, kc: 255, vip: 12 },
        { lan: 25, sp: 260, kc: 260, vip: 12 }, { lan: 26, sp: 270, kc: 270, vip: 13 },
        { lan: 27, sp: 275, kc: 275, vip: 13 }, { lan: 28, sp: 285, kc: 285, vip: 14 },
        { lan: 29, sp: 290, kc: 290, vip: 14 }, { lan: 30, sp: 300, kc: 300, vip: 15 },
        { lan: 31, sp: 305, kc: 305, vip: 15 }, { lan: 32, sp: 310, kc: 310, vip: 16 },
        { lan: 33, sp: 315, kc: 315, vip: 16 }, { lan: 34, sp: 320, kc: 320, vip: 17 },
        { lan: 35, sp: 325, kc: 325, vip: 17 }, { lan: 36, sp: 330, kc: 330, vip: 18 },
        { lan: 37, sp: 335, kc: 335, vip: 18 }, { lan: 38, sp: 340, kc: 340, vip: 19 },
        { lan: 39, sp: 345, kc: 345, vip: 19 }, { lan: 40, sp: 350, kc: 350, vip: 20 },
        { lan: 41, sp: 355, kc: 355, vip: 20 }
    ];

    const state = {
        sb: null,
        user: null,
        catalog: [],
        catalogMap: Object.create(null),
        selectedCatalogIds: Object.create(null),
        selectedDailyIds: new Set(),
        selectedDailyMissionIds: new Set(),
        dailyOpenState: Object.create(null),
        dailyMissionsOpen: null,
        rankingMode: "normal",
        rankingSeedOffset: 1,
        rankingEntriesByMode: { normal: [], limited: [] },
        rankingCustomLineup: { normal: null, limited: null },
        rankingHeroCatalog: [],
        rankingSimResults: Object.create(null),
        rankingSimPower: 0,
        rankingLoadedCacheKey: "",
        rankingWorkerPool: [],
        rankingWorkerSyncedKeys: [],
        rankingQueue: [],
        rankingDoneCount: 0,
        rankingTotalCount: 0,
        rankingSimStartedAt: 0,
        rankingWorkerReqId: 0,
        lpTroopFilter: 0,
        lpDraftIds: [],
        accountHerosMap: Object.create(null),
        afkDailyConfigMap: Object.create(null),
        hireTargetConfigMap: Object.create(null),
        noelEventStatusMap: Object.create(null),
        selectedNinjaId: 0,
        pendingQueueSlot: null,
        accounts: [],
        activeAccountId: "",
        targets: [],
        defaults: [],
        logs: [],
        latestSpLogByAccount: Object.create(null),
        ghSettings: {
            owner: "hien-huynh",
            repo: "auto-stamina",
            workflow: "stamina.yml",
            pat: ""
        },
        checkingPollTimer: null,
        spTickTimer: null
    };

    const $ = (id) => document.getElementById(id);

    function getSupabaseConfig() {
        const cfg = window.APP_CONFIG || {};
        return {
            url: (cfg.SUPABASE_URL || "").trim(),
            key: (cfg.SUPABASE_ANON_KEY || "").trim()
        };
    }

    function initSupabaseClient(url, key) {
        if (!url || !key || url.includes("YOUR_SUPABASE") || key.includes("YOUR_SUPABASE")) {
            return null;
        }
        return window.supabase.createClient(url, key);
    }

    let toastTimer = null;
    function showToast(msg, isError = false) {
        const el = $("toast");
        el.textContent = msg;
        el.className = isError ? "toast error" : "toast";
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.add("hidden"), 4000);
    }

    function escapeHtml(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function formatDate(iso) {
        if (!iso) return "-";
        const d = new Date(iso);
        return d.toLocaleString("vi-VN", { hour12: false });
    }

    function formatFragmentLabel(c) {
        const cleanName = String((c && c.name) || "")
            .replace(/\s*\(mảnh\)\s*$/i, "")
            .trim();
        const amt = (c && Number(c.forge_amount)) || 1;
        return `${cleanName} (${amt})`;
    }

    function getFragmentIconUrl(fragId) {
        return `assets/fragments/${Number(fragId) || 30101}.webp`;
    }

    function renderFragmentThumb(fragId, quality = 1, sizeClass = "") {
        const q = Number(quality) || 1;
        const sizeCls = sizeClass ? ` ${sizeClass}` : "";
        return `
            <div class="frag-icon-box${sizeCls} q-ring-${q}">
                <img src="${getFragmentIconUrl(fragId)}" alt="" loading="lazy" onerror="this.style.opacity='0.2'" />
            </div>
        `;
    }

    // Khóa hướng hiển thị chiều dọc (Portrait) khi mở bằng điện thoại, kể cả khi thiết bị xoay ngang
    function initMobilePortraitLock() {
        const isTouchPhone = () => {
            const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
            const uaMobile = /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(navigator.userAgent || "");
            const shortSide = Math.min(window.innerWidth, window.innerHeight);
            return (coarse || uaMobile) && shortSide <= 540;
        };

        const applyLock = () => {
            if (!isTouchPhone()) {
                document.body.classList.remove("phone-portrait-locked", "rotate-ccw", "rotate-cw");
                return;
            }
            const isLandscape = window.innerWidth > window.innerHeight;
            if (!isLandscape) {
                document.body.classList.remove("phone-portrait-locked", "rotate-ccw", "rotate-cw");
                return;
            }

            let angle = 90;
            if (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === "number") {
                angle = window.screen.orientation.angle;
            } else if (typeof window.orientation === "number") {
                angle = window.orientation;
            }

            const rotatedClockwise = angle === 270 || angle === -90;
            document.body.classList.add("phone-portrait-locked");
            document.body.classList.toggle("rotate-cw", rotatedClockwise);
            document.body.classList.toggle("rotate-ccw", !rotatedClockwise);
        };

        // Thử dùng Screen Orientation API chuẩn trình duyệt (hiệu lực với PWA / Chrome Android)
        if (window.screen && window.screen.orientation && typeof window.screen.orientation.lock === "function") {
            window.screen.orientation.lock("portrait").catch(() => {});
        }

        applyLock();
        window.addEventListener("resize", applyLock);
        window.addEventListener("orientationchange", () => setTimeout(applyLock, 60));
    }

    function syncPreviewIcon(selectId, imgId, frameId) {
        const sel = $(selectId);
        const img = $(imgId);
        const frame = $(frameId);
        if (!sel || !img || !frame) return;
        const fid = Number(sel.value) || 30101;
        const frag = state.catalogMap[fid];
        const q = frag ? (Number(frag.quality) || 1) : 1;
        img.src = getFragmentIconUrl(fid);
        frame.className = `frag-icon-box sm q-ring-${q}`;
    }

    // =========================================================
    // AUTHENTICATION
    // =========================================================
    async function bootstrap() {
        const { url, key } = getSupabaseConfig();
        state.sb = initSupabaseClient(url, key);
        if (!state.sb) {
            const errBox = $("auth-error");
            errBox.textContent = "Chưa cấu hình SUPABASE_URL / SUPABASE_ANON_KEY trong config.js.";
            errBox.classList.remove("hidden");
            showAuthView();
            return;
        }

        const { data } = await state.sb.auth.getSession();
        if (data && data.session && data.session.user) {
            onSignedIn(data.session.user);
        } else {
            showAuthView();
        }
    }

    function showAuthView() {
        $("auth-view").classList.remove("hidden");
        $("app-view").classList.add("hidden");
    }

    async function onSignedIn(user) {
        state.user = user;
        $("user-email-label").textContent = user.email || "Đã đăng nhập";
        $("auth-view").classList.add("hidden");
        $("app-view").classList.remove("hidden");
        await loadAllData();
    }

    $("login-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const errBox = $("auth-error");
        errBox.classList.add("hidden");

        if (!state.sb) {
            errBox.textContent = "Chưa cấu hình SUPABASE_URL / SUPABASE_ANON_KEY trong config.js.";
            errBox.classList.remove("hidden");
            return;
        }

        const email = $("login-email").value.trim();
        const password = $("login-password").value;

        const { data, error } = await state.sb.auth.signInWithPassword({ email, password });
        if (error) {
            errBox.textContent = `Đăng nhập thất bại: ${error.message}`;
            errBox.classList.remove("hidden");
            return;
        }
        onSignedIn(data.user);
    });

    $("btn-logout").addEventListener("click", async () => {
        if (state.sb) await state.sb.auth.signOut();
        state.user = null;
        showAuthView();
    });

    // =========================================================
    // TABS & SWIPE NGANG MƯỢT KIỂU iOS SPRING
    // =========================================================
    const TAB_ORDER = Array.from(document.querySelectorAll(".tab-btn"))
        .map((b) => b.dataset.tab)
        .filter(Boolean);

    function getActiveTabIndex() {
        const activeBtn = document.querySelector(".tab-btn.active");
        const cur = activeBtn ? activeBtn.dataset.tab : TAB_ORDER[0];
        const idx = TAB_ORDER.indexOf(cur);
        return idx >= 0 ? idx : 0;
    }

    function activateTab(tabName, direction = 0) {
        const prevIdx = getActiveTabIndex();
        const nextIdx = TAB_ORDER.indexOf(tabName);
        if (nextIdx < 0) return;

        const dir = direction !== 0
            ? direction
            : (nextIdx > prevIdx ? 1 : nextIdx < prevIdx ? -1 : 0);

        document.querySelectorAll(".tab-btn").forEach((b) => {
            b.classList.toggle("active", b.dataset.tab === tabName);
        });

        document.querySelectorAll(".tab-panel").forEach((p) => {
            p.classList.remove("active", "swipe-dragging", "swipe-snap-back", "tab-enter-from-right", "tab-enter-from-left");
            p.style.transform = "";
            p.style.opacity = "";
        });

        const nextPanel = $(`tab-${tabName}`);
        if (nextPanel) {
            nextPanel.classList.add("active");
            if (dir > 0) {
                nextPanel.classList.add("tab-enter-from-right");
            } else if (dir < 0) {
                nextPanel.classList.add("tab-enter-from-left");
            }
            nextPanel.addEventListener("animationend", () => {
                nextPanel.classList.remove("tab-enter-from-right", "tab-enter-from-left");
            }, { once: true });
        }

        const activeBtn = document.querySelector(`.tab-btn[data-tab="${tabName}"]`);
        if (activeBtn && typeof activeBtn.scrollIntoView === "function") {
            activeBtn.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
        }

        if (tabName === "ranking") {
            renderRankingTab(getActiveAccount(), true);
        }
        if (tabName === "accounts") {
            loadCronSchedule();
        }

        const lockRoot = $("portrait-lock-root");
        if (document.body.classList.contains("phone-portrait-locked") && lockRoot) {
            lockRoot.scrollTo({ top: 0, behavior: "smooth" });
        } else {
            window.scrollTo({ top: 0, behavior: "smooth" });
        }
    }

    document.querySelectorAll(".tab-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            activateTab(btn.dataset.tab);
        });
    });

    (function initTabSwipeGesture() {
        const container = document.querySelector("main.container");
        if (!container) return;

        let startX = 0;
        let startY = 0;
        let startTime = 0;
        let lastDx = 0;
        let mode = "idle"; // idle | horizontal | vertical
        let activePanel = null;

        function hasBlockingModalOrControl(target) {
            if (!$("app-view") || $("app-view").classList.contains("hidden")) return true;
            if (document.querySelector(".ninja-modal-backdrop:not(.hidden)")) return true;
            if (!target || !target.closest) return false;
            if (target.closest("input, select, textarea, [contenteditable]")) return true;
            return false;
        }

        function canAncestorScrollHorizontally(target, dx) {
            let el = target;
            while (el && el !== container && el !== document.body) {
                if (el.scrollWidth > el.clientWidth + 4) {
                    const style = window.getComputedStyle(el);
                    if (style.overflowX === "auto" || style.overflowX === "scroll") {
                        if (dx < 0 && el.scrollLeft + el.clientWidth < el.scrollWidth - 2) return true;
                        if (dx > 0 && el.scrollLeft > 2) return true;
                    }
                }
                el = el.parentElement;
            }
            return false;
        }

        function mapTouchDelta(rawDx, rawDy) {
            if (document.body.classList.contains("phone-portrait-locked")) {
                if (document.body.classList.contains("rotate-ccw")) {
                    return { dx: -rawDy, dy: rawDx };
                }
                if (document.body.classList.contains("rotate-cw")) {
                    return { dx: rawDy, dy: -rawDx };
                }
            }
            return { dx: rawDx, dy: rawDy };
        }

        container.addEventListener("touchstart", (e) => {
            if (!e.touches || e.touches.length !== 1) return;
            if (hasBlockingModalOrControl(e.target)) {
                mode = "vertical";
                return;
            }
            const t = e.touches[0];
            startX = t.clientX;
            startY = t.clientY;
            startTime = performance.now();
            lastDx = 0;
            mode = "idle";
            activePanel = container.querySelector(".tab-panel.active");
        }, { passive: true });

        container.addEventListener("touchmove", (e) => {
            if (!e.touches || e.touches.length !== 1 || !activePanel) return;
            if (mode === "vertical") return;

            const t = e.touches[0];
            const { dx, dy } = mapTouchDelta(t.clientX - startX, t.clientY - startY);

            if (mode === "idle") {
                if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
                if (Math.abs(dy) >= Math.abs(dx) * 0.9 || canAncestorScrollHorizontally(e.target, dx)) {
                    mode = "vertical";
                    return;
                }
                mode = "horizontal";
                activePanel.classList.remove("swipe-snap-back", "tab-enter-from-right", "tab-enter-from-left");
                activePanel.classList.add("swipe-dragging");
            }

            if (mode === "horizontal") {
                lastDx = dx;
                const curIdx = getActiveTabIndex();
                const atStartEdge = curIdx === 0 && dx > 0;
                const atEndEdge = curIdx === TAB_ORDER.length - 1 && dx < 0;

                let visualDx = dx;
                if (atStartEdge || atEndEdge) {
                    // Độ đệm đàn hồi (rubber-band) khi vuốt chạm biên đầu/cuối
                    visualDx = Math.sign(dx) * Math.min(54, Math.abs(dx) * 0.25);
                } else {
                    visualDx = dx * 0.84;
                }

                const screenW = Math.max(320, container.clientWidth || window.innerWidth);
                const opacity = (atStartEdge || atEndEdge)
                    ? 1
                    : Math.max(0.72, 1 - (Math.abs(dx) / (screenW * 1.9)));

                activePanel.style.transform = `translate3d(${visualDx.toFixed(1)}px, 0, 0)`;
                activePanel.style.opacity = opacity.toFixed(3);
            }
        }, { passive: true });

        function finishSwipe() {
            if (mode !== "horizontal" || !activePanel) {
                mode = "idle";
                activePanel = null;
                return;
            }

            const panel = activePanel;
            const elapsed = Math.max(1, performance.now() - startTime);
            const velocity = Math.abs(lastDx) / elapsed; // px/ms
            const screenW = Math.max(320, container.clientWidth || window.innerWidth);
            const threshold = Math.min(82, screenW * 0.22);
            const curIdx = getActiveTabIndex();

            const shouldSwitch = Math.abs(lastDx) >= threshold || (Math.abs(lastDx) >= 32 && velocity >= 0.35);
            const targetIdx = lastDx < 0 ? curIdx + 1 : curIdx - 1;

            panel.classList.remove("swipe-dragging");

            if (shouldSwitch && targetIdx >= 0 && targetIdx < TAB_ORDER.length) {
                const dir = targetIdx > curIdx ? 1 : -1;
                activateTab(TAB_ORDER[targetIdx], dir);
            } else {
                // Nảy đàn hồi mượt về vị trí cũ (spring overshoot)
                panel.classList.add("swipe-snap-back");
                panel.style.transform = "translate3d(0, 0, 0)";
                panel.style.opacity = "1";
                setTimeout(() => {
                    panel.classList.remove("swipe-snap-back");
                    panel.style.transform = "";
                    panel.style.opacity = "";
                }, 360);
            }

            mode = "idle";
            activePanel = null;
        }

        container.addEventListener("touchend", finishSwipe, { passive: true });
        container.addEventListener("touchcancel", finishSwipe, { passive: true });
    })();

    // =========================================================
    // LOAD DATA FROM SUPABASE
    // =========================================================
    async function loadAllData() {
        await Promise.all([loadCatalog(), loadAccounts(), loadGhSettings()]);
        await Promise.all([loadTargets(), loadDefaults(), loadLogs(), loadArenaTop20Entries()]);
        renderActionCenter();
        renderNinjaTab();
        fetchLatestGithubRunStatus();
        loadCronSchedule(false).then(() => loadAfkCronSchedule(false));
    }

    async function loadGhSettings() {
        const { data, error } = await state.sb.from("app_settings").select("*");
        if (error) return;
        const map = Object.create(null);
        for (const r of (data || [])) {
            map[r.key] = r.value;
            if (r.key && r.key.startsWith("account_heros_")) {
                const accId = r.key.slice("account_heros_".length);
                try {
                    const parsed = typeof r.value === "string" ? JSON.parse(r.value) : r.value;
                    if (parsed && Array.isArray(parsed.heros)) {
                        state.accountHerosMap[accId] = parsed;
                    }
                } catch (_e) {}
            } else if (r.key && r.key.startsWith("afk_daily_config_")) {
                const accId = r.key.slice("afk_daily_config_".length);
                try {
                    const parsed = typeof r.value === "string" ? JSON.parse(r.value) : r.value;
                    if (parsed && typeof parsed === "object") {
                        state.afkDailyConfigMap[accId] = parsed;
                    }
                } catch (_e) {}
            } else if (r.key && r.key.startsWith("hire_target_config_")) {
                const accId = r.key.slice("hire_target_config_".length);
                try {
                    const parsed = typeof r.value === "string" ? JSON.parse(r.value) : r.value;
                    if (parsed && typeof parsed === "object") {
                        state.hireTargetConfigMap[accId] = parsed;
                    }
                } catch (_e) {}
            } else if (r.key && r.key.startsWith("noel_event_status_")) {
                const accId = r.key.slice("noel_event_status_".length);
                try {
                    const parsed = typeof r.value === "string" ? JSON.parse(r.value) : r.value;
                    if (parsed && typeof parsed === "object") {
                        state.noelEventStatusMap[accId] = parsed;
                    }
                } catch (_e) {}
            }
        }

        state.ghSettings.owner = map.github_owner || "hien-huynh";
        state.ghSettings.repo = map.github_repo || "auto-stamina";
        state.ghSettings.workflow = map.github_workflow || "stamina.yml";
        state.ghSettings.pat = map.github_pat || "";

        $("gh-owner").value = state.ghSettings.owner;
        $("gh-repo").value = state.ghSettings.repo;
        $("gh-workflow").value = state.ghSettings.workflow;
        $("gh-pat").value = state.ghSettings.pat;
    }

    async function loadCatalog() {
        const { data, error } = await state.sb
            .from("fragment_catalog")
            .select("*")
            .order("id", { ascending: true });

        if (error) {
            showToast(`Lỗi tải danh mục mảnh: ${error.message}`, true);
            return;
        }

        state.catalog = data || [];
        state.catalogMap = Object.create(null);
        for (const item of state.catalog) {
            state.catalogMap[item.id] = item;
        }

        if (state.catalog.length === 0) {
            $("btn-import-catalog").classList.remove("hidden");
        } else {
            $("btn-import-catalog").classList.add("hidden");
        }

        renderCatalogSelect();
        renderCatalogTable();
    }

    async function loadAccounts() {
        const { data, error } = await state.sb
            .from("game_accounts")
            .select("*")
            .order("created_at", { ascending: true });

        if (error) {
            showToast(`Lỗi tải tài khoản game: ${error.message}`, true);
            return;
        }

        state.accounts = data || [];
        if (!state.activeAccountId || !state.accounts.some((a) => a.id === state.activeAccountId)) {
            state.activeAccountId = state.accounts[0] ? state.accounts[0].id : "";
        }

        renderAccountSelectors();
        renderAccountsTable();
        renderActionCenter();
    }

    async function loadTargets() {
        if (!state.activeAccountId) {
            state.targets = [];
            renderTargetsTable();
            return;
        }

        const { data, error } = await state.sb
            .from("hunt_targets")
            .select("*")
            .eq("account_id", state.activeAccountId)
            .order("sort_order", { ascending: true })
            .order("updated_at", { ascending: true })
            .order("fragment_id", { ascending: true });

        if (error) {
            showToast(`Lỗi tải mục tiêu: ${error.message}`, true);
            return;
        }

        state.targets = data || [];
        renderTargetsTable();
        updateSpCalculator();
    }

    async function loadDefaults() {
        if (!state.activeAccountId) {
            state.defaults = [];
            renderDefaultsTable();
            return;
        }

        const { data, error } = await state.sb
            .from("default_fragments")
            .select("*")
            .eq("account_id", state.activeAccountId)
            .order("sort_order", { ascending: true })
            .order("created_at", { ascending: true });

        if (error) {
            showToast(`Lỗi tải mảnh mặc định: ${error.message}`, true);
            return;
        }

        state.defaults = data || [];
        renderDefaultsTable();
        updateSpCalculator();
    }

    async function loadLogs() {
        const filterAcc = $("logs-account-filter").value;
        let query = state.sb
            .from("run_logs")
            .select("*")
            .order("started_at", { ascending: false })
            .limit(50);

        if (filterAcc && filterAcc !== "all") {
            query = query.eq("account_id", filterAcc);
        }

        const { data, error } = await query;
        if (error) {
            showToast(`Lỗi tải lịch sử: ${error.message}`, true);
            return;
        }

        state.logs = data || [];
        for (const log of state.logs) {
            if (!log || !log.account_id || log.sp_after === null || log.sp_after === undefined) continue;
            const logIso = log.finished_at || log.started_at;
            const logMs = logIso ? new Date(logIso).getTime() : 0;
            const prev = state.latestSpLogByAccount[log.account_id];
            if (!prev || logMs > prev.ms) {
                state.latestSpLogByAccount[log.account_id] = {
                    sp: Number(log.sp_after) || 0,
                    iso: logIso,
                    ms: logMs
                };
            }
        }
        renderLogsTable();
        renderActionCenter();
    }

    // =========================================================
    // IMPORT CATALOG FROM data/manh_thuat.json
    // =========================================================
    $("btn-import-catalog").addEventListener("click", async () => {
        const btn = $("btn-import-catalog");
        btn.disabled = true;
        btn.textContent = "Đang nạp...";
        try {
            let rows = Array.isArray(window.FRAGMENT_CATALOG_DATA) ? window.FRAGMENT_CATALOG_DATA : null;
            if (!rows) {
                const res = await fetch("data/manh_thuat.json");
                if (!res.ok) throw new Error(`Không đọc được data/manh_thuat.json (${res.status})`);
                rows = await res.json();
            }
            const payload = rows.map((r) => ({
                id: Number(r.id),
                name: String(r.name || ""),
                drop_chapters: Array.isArray(r.drop_chapters) ? r.drop_chapters : [],
                story_chapters: Array.isArray(r.story_chapters) ? r.story_chapters : [],
                quality: Number(r.quality) || 1,
                merge_equip_id: Number(r.merge_equip_id) || 0,
                forge_amount: Number(r.forge_amount) || 1
            }));

            const { error } = await state.sb.from("fragment_catalog").upsert(payload, { onConflict: "id" });
            if (error) throw error;
            showToast(`Đã nạp thành công ${payload.length} mảnh thuật vào Supabase!`);
            await loadCatalog();
        } catch (err) {
            showToast(`Nạp danh mục thất bại: ${err.message}`, true);
        } finally {
            btn.disabled = false;
            btn.textContent = "Nạp 100 mảnh vào DB";
        }
    });

    // =========================================================
    // RENDER UI
    // =========================================================
    function renderAccountSelectors() {
        const sel = $("active-account-select");
        const logSel = $("logs-account-filter");
        const prevLogFilter = logSel.value || "all";

        if (state.accounts.length === 0) {
            sel.innerHTML = `<option value="">-- Chưa có tài khoản --</option>`;
            logSel.innerHTML = `<option value="all">Tất cả tài khoản</option>`;
            $("target-account-hint").textContent = "Hãy thêm tài khoản game ở tab Tài khoản Game";
            return;
        }

        sel.innerHTML = state.accounts
            .map((a) => `<option value="${a.id}">${escapeHtml(a.label)} (S${a.server_id})</option>`)
            .join("");
        sel.value = state.activeAccountId;

        const curAcc = state.accounts.find((a) => a.id === state.activeAccountId);
        $("target-account-hint").textContent = curAcc
            ? `Đang thiết lập cho: ${curAcc.label} • Server ${curAcc.server_id}`
            : "";
        const hintEl = $("catalog-target-hint");
        if (hintEl) {
            hintEl.textContent = curAcc
                ? `Áp dụng cho: ${curAcc.label} (Server ${curAcc.server_id}) • Chạm vào mảnh để chọn`
                : "Chạm vào mảnh bên dưới để chọn nhiều mảnh cùng lúc";
        }
        $("sweep-account-hint").textContent = curAcc
            ? `Tài khoản đang chọn: ${curAcc.label} (Server ${curAcc.server_id}) • Dùng trực tiếp Sweep của game`
            : "Hãy thêm tài khoản game ở tab Tài khoản Game";
        const dailyHintEl = $("daily-account-hint");
        if (dailyHintEl) {
            dailyHintEl.textContent = curAcc
                ? `Tài khoản: ${curAcc.label} (Server ${curAcc.server_id}) • Chỉ hiển thị mục Phúc Lợi Ngày`
                : "Hãy thêm tài khoản game ở tab Tài khoản Game";
        }

        logSel.innerHTML = `<option value="all">Tất cả tài khoản</option>` + state.accounts
            .map((a) => `<option value="${a.id}">${escapeHtml(a.label)} (S${a.server_id})</option>`)
            .join("");
        logSel.value = prevLogFilter;
    }

    $("active-account-select").addEventListener("change", async (e) => {
        state.activeAccountId = e.target.value;
        state.selectedDailyIds.clear();
        state.selectedDailyMissionIds.clear();
        state.dailyOpenState = Object.create(null);
        state.dailyMissionsOpen = null;
        state.rankingCustomLineup = { normal: null, limited: null };
        state.rankingSimResults = Object.create(null);
        state.rankingLoadedCacheKey = "";
        state.rankingWorkerSyncedKeys = [];
        state.rankingQueue = [];
        renderAccountSelectors();
        await Promise.all([loadTargets(), loadDefaults(), loadArenaTop20Entries()]);
        renderActionCenter();
        renderNinjaTab();
    });

    $("logs-account-filter").addEventListener("change", loadLogs);
    $("btn-refresh").addEventListener("click", async () => {
        const overlay = $("global-loading-overlay");
        const refreshBtn = $("btn-refresh");
        const startedAt = Date.now();
        if (overlay) overlay.classList.remove("hidden");
        if (refreshBtn) refreshBtn.disabled = true;
        try {
            await loadAllData();
        } finally {
            const elapsed = Date.now() - startedAt;
            if (elapsed < 380) {
                await new Promise((r) => setTimeout(r, 380 - elapsed));
            }
            if (overlay) overlay.classList.add("hidden");
            if (refreshBtn) refreshBtn.disabled = false;
        }
    });

    function renderCatalogSelect() {
        const sortedCatalog = state.catalog.slice().sort((a, b) => {
            const qDiff = (Number(b.quality) || 0) - (Number(a.quality) || 0);
            if (qDiff !== 0) return qDiff;
            return (Number(b.id) || 0) - (Number(a.id) || 0);
        });
        const optsHtml = sortedCatalog.length === 0
            ? `<option value="">-- Chưa nạp danh mục mảnh --</option>`
            : sortedCatalog
                .map((c) => `<option value="${c.id}">${escapeHtml(formatFragmentLabel(c))}</option>`)
                .join("");

        $("target-fragment-select").innerHTML = optsHtml;
        $("default-fragment-select").innerHTML = optsHtml;
        syncPreviewIcon("target-fragment-select", "target-frag-preview", "target-preview-frame");
        syncPreviewIcon("default-fragment-select", "default-frag-preview", "default-preview-frame");
        renderTargetFragPicker(sortedCatalog);
    }

    let cachedSortedCatalog = [];

    function renderTargetFragPicker(sortedList) {
        if (Array.isArray(sortedList)) cachedSortedCatalog = sortedList;
        const listEl = $("target-frag-picker-list");
        const labelEl = $("target-frag-picker-label");
        const sel = $("target-fragment-select");
        const searchEl = $("target-frag-picker-search");
        if (!listEl || !labelEl || !sel) return;

        const selectedId = Number(sel.value) || 0;
        const selectedFrag = state.catalogMap[selectedId];
        labelEl.textContent = selectedFrag ? formatFragmentLabel(selectedFrag) : "-- Chọn mảnh thuật --";

        const kw = searchEl ? searchEl.value.trim().toLowerCase() : "";
        const items = cachedSortedCatalog.filter((c) => {
            if (!kw) return true;
            return c.name.toLowerCase().includes(kw) || String(c.id).includes(kw);
        });

        if (items.length === 0) {
            listEl.innerHTML = `<div class="empty-state" style="padding:14px;">Không tìm thấy mảnh phù hợp.</div>`;
            return;
        }

        listEl.innerHTML = items.map((c) => {
            const q = Number(c.quality) || 1;
            const activeCls = Number(c.id) === selectedId ? "active" : "";
            return `
                <button type="button" class="frag-picker-option ${activeCls}" data-frag-pick="${c.id}">
                    <span class="frag-icon-box sm q-ring-${q}">
                        <img src="${getFragmentIconUrl(c.id)}" alt="" loading="lazy" onerror="this.style.display='none'" />
                    </span>
                    <span class="frag-picker-option-name q-${q}">${escapeHtml(formatFragmentLabel(c))}</span>
                </button>
            `;
        }).join("");
    }

    (function setupTargetFragPicker() {
        const picker = $("target-frag-picker");
        const btn = $("target-frag-picker-btn");
        const menu = $("target-frag-picker-menu");
        const search = $("target-frag-picker-search");
        const list = $("target-frag-picker-list");
        const sel = $("target-fragment-select");
        if (!picker || !btn || !menu || !list || !sel) return;

        const closeMenu = () => {
            menu.classList.add("hidden");
            btn.setAttribute("aria-expanded", "false");
        };

        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const isOpen = !menu.classList.contains("hidden");
            if (isOpen) {
                closeMenu();
            } else {
                renderTargetFragPicker();
                menu.classList.remove("hidden");
                btn.setAttribute("aria-expanded", "true");
                if (search) {
                    search.value = "";
                    renderTargetFragPicker();
                    setTimeout(() => search.focus(), 30);
                }
            }
        });

        if (search) {
            search.addEventListener("input", () => renderTargetFragPicker());
            search.addEventListener("click", (e) => e.stopPropagation());
        }

        list.addEventListener("click", (e) => {
            const opt = e.target.closest("[data-frag-pick]");
            if (!opt) return;
            const fid = String(opt.dataset.fragPick);
            sel.value = fid;
            syncPreviewIcon("target-fragment-select", "target-frag-preview", "target-preview-frame");
            renderTargetFragPicker();
            closeMenu();
        });

        document.addEventListener("click", (e) => {
            if (!picker.contains(e.target)) closeMenu();
        });
    })();

    $("target-fragment-select").addEventListener("change", () => {
        syncPreviewIcon("target-fragment-select", "target-frag-preview", "target-preview-frame");
    });
    $("default-fragment-select").addEventListener("change", () => {
        syncPreviewIcon("default-fragment-select", "default-frag-preview", "default-preview-frame");
    });

    function renderTargetsTable() {
        const listEl = $("targets-tbody");
        let doneCount = 0;
        let totalMissing = 0;

        for (const t of state.targets) {
            const miss = Math.max(0, Number(t.target_qty) - Number(t.current_qty));
            if (miss === 0) doneCount++;
            totalMissing += miss;
        }

        $("stat-total-targets").textContent = state.targets.length;
        $("stat-done-targets").textContent = doneCount;
        $("stat-pending-targets").textContent = state.targets.length - doneCount;
        $("stat-missing-qty").textContent = totalMissing;

        if (state.targets.length === 0) {
            listEl.innerHTML = `<div class="empty-state">Chưa có mục tiêu nào cho tài khoản này.</div>`;
            return;
        }

        listEl.innerHTML = state.targets.map((t, idx) => {
            const frag = state.catalogMap[t.fragment_id];
            const name = frag ? formatFragmentLabel(frag) : `Mảnh #${t.fragment_id}`;
            const q = frag ? (Number(frag.quality) || 1) : 1;
            const cur = Number(t.current_qty) || 0;
            const goal = Number(t.target_qty) || 0;
            const minDrop = Math.max(1, Number(t.min_drop) || 1);
            const missing = Math.max(0, goal - cur);
            const pct = goal > 0 ? Math.min(100, Math.round((cur / goal) * 100)) : 100;
            const isDone = missing === 0;

            return `
                <div class="frag-card">
                    <div class="frag-card-main">
                        ${renderFragmentThumb(t.fragment_id, q)}
                        <div class="frag-card-info">
                            <div class="frag-card-title-row">
                                <div class="frag-card-title q-${q}">
                                    <span class="rank-pill">#${idx + 1}</span>
                                    <span class="frag-name-txt">${escapeHtml(name)}</span>
                                </div>
                                <span class="badge ${isDone ? "badge-done" : "badge-pending"}">
                                    ${isDone ? "Hoàn thành" : "Đang tìm"}
                                </span>
                            </div>
                            <div class="frag-meta-row">
                                <span>Hiện có <strong style="color:var(--text)">${cur}</strong> / ${goal} • Thiếu <strong class="text-info">${missing}</strong></span>
                                <span>${pct}%</span>
                            </div>
                            <div class="progress-track">
                                <div class="progress-fill ${isDone ? "done" : ""}" style="width:${pct}%"></div>
                            </div>
                        </div>
                    </div>
                    <div class="frag-card-footer">
                        <div class="inline-inputs-wrap">
                            <div class="mini-field">
                                <span>SL</span>
                                <input type="number" min="1" value="${goal}" data-target-qty="${t.id}" />
                            </div>
                            <div class="mini-field">
                                <span>Min</span>
                                <input type="number" min="1" max="5" value="${minDrop}" data-target-min="${t.id}" />
                            </div>
                        </div>
                        <div class="card-actions">
                            <button class="btn btn-outline btn-sm" data-move-target="${t.id}" data-dir="-1" ${idx === 0 ? "disabled" : ""} aria-label="Lên">↑</button>
                            <button class="btn btn-outline btn-sm" data-move-target="${t.id}" data-dir="1" ${idx === state.targets.length - 1 ? "disabled" : ""} aria-label="Xuống">↓</button>
                            <button class="btn btn-tinted btn-sm" data-save-target="${t.id}">Lưu</button>
                            <button class="btn btn-danger-outline btn-sm" data-del-target="${t.id}">Xóa</button>
                        </div>
                    </div>
                </div>
            `;
        }).join("");
    }

    function renderCatalogTable() {
        const gridEl = $("catalog-tbody");
        if (!gridEl) return;
        const keyword = $("catalog-search") ? $("catalog-search").value.trim().toLowerCase() : "";
        const qFilter = $("catalog-quality-filter") ? $("catalog-quality-filter").value : "all";

        const filtered = state.catalog
            .filter((c) => {
                if (qFilter !== "all" && String(c.quality) !== qFilter) return false;
                if (keyword && !c.name.toLowerCase().includes(keyword) && !String(c.id).includes(keyword)) return false;
                return true;
            })
            .sort((a, b) => {
                const qDiff = (Number(b.quality) || 0) - (Number(a.quality) || 0);
                if (qDiff !== 0) return qDiff;
                return (Number(b.id) || 0) - (Number(a.id) || 0);
            });

        const gridEl2 = $("catalog-tbody");
        if (!gridEl2) return;
        if (filtered.length === 0) {
            gridEl2.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Không có dữ liệu mảnh thuật phù hợp.</div>`;
            return;
        }

        gridEl2.innerHTML = filtered.map((c) => {
            const isSelected = Boolean(state.selectedCatalogIds[c.id]);
            return `
                <div class="catalog-tile ${isSelected ? "selected" : ""}" data-select-id="${c.id}">
                    ${renderFragmentThumb(c.id, c.quality, "sm")}
                    <div class="catalog-tile-name q-${c.quality}">${escapeHtml(formatFragmentLabel(c))}</div>
                    <span class="catalog-check-badge">✓</span>
                </div>
            `;
        }).join("");
        updateCatalogActionBar();
    }

    function updateCatalogActionBar() {
        const countEl = $("catalog-selected-count");
        if (!countEl) return;
        const count = Object.keys(state.selectedCatalogIds).filter((k) => state.selectedCatalogIds[k]).length;
        countEl.textContent = count;
        $("btn-bulk-add-targets").disabled = count === 0;
        $("btn-bulk-add-defaults").disabled = count === 0;
        if (count > 0) {
            $("btn-clear-selected").classList.remove("hidden");
        } else {
            $("btn-clear-selected").classList.add("hidden");
        }
    }

    function renderDefaultsTable() {
        const listEl = $("defaults-tbody");
        if (state.defaults.length === 0) {
            listEl.innerHTML = `<div class="empty-state">Chưa có mảnh mặc định nào cho tài khoản này.</div>`;
            return;
        }

        listEl.innerHTML = state.defaults.map((d, idx) => {
            const frag = state.catalogMap[d.fragment_id];
            const label = frag ? formatFragmentLabel(frag) : `Mảnh #${d.fragment_id}`;
            const q = frag ? (Number(frag.quality) || 1) : 1;
            const minDrop = Math.max(1, Number(d.min_drop) || 1);
            return `
                <div class="frag-card">
                    <div class="frag-card-main">
                        ${renderFragmentThumb(d.fragment_id, q, "sm")}
                        <div class="frag-card-info">
                            <div class="frag-card-title q-${q}">
                                <span class="rank-pill">#${idx + 1}</span>
                                <span class="frag-name-txt">${escapeHtml(label)}</span>
                            </div>
                        </div>
                    </div>
                    <div class="frag-card-footer">
                        <div class="mini-field">
                            <span>Min</span>
                            <input type="number" min="1" max="5" value="${minDrop}" data-default-min="${d.id}" />
                        </div>
                        <div class="card-actions">
                            <button class="btn btn-outline btn-sm" data-move-default="${d.id}" data-dir="-1" ${idx === 0 ? "disabled" : ""} aria-label="Lên">↑</button>
                            <button class="btn btn-outline btn-sm" data-move-default="${d.id}" data-dir="1" ${idx === state.defaults.length - 1 ? "disabled" : ""} aria-label="Xuống">↓</button>
                            <button class="btn btn-tinted btn-sm" data-save-default="${d.id}">Lưu</button>
                            <button class="btn btn-danger-outline btn-sm" data-del-default="${d.id}">Xóa</button>
                        </div>
                    </div>
                </div>
            `;
        }).join("");
    }

    if ($("catalog-search")) $("catalog-search").addEventListener("input", renderCatalogTable);
    if ($("catalog-quality-filter")) $("catalog-quality-filter").addEventListener("change", renderCatalogTable);

    function renderAccountsTable() {
        const listEl = $("accounts-tbody");
        if (state.accounts.length === 0) {
            listEl.innerHTML = `<div class="empty-state">Chưa có tài khoản game nào.</div>`;
            return;
        }

        listEl.innerHTML = state.accounts.map((a) => `
            <div class="account-card">
                <div class="account-card-meta">
                    <div class="account-card-title">
                        <span>${escapeHtml(a.label)}</span>
                        <span class="badge badge-info">S${a.server_id}</span>
                        <span class="badge ${a.is_active ? "badge-done" : "badge-off"}">
                            ${a.is_active ? "Đang bật" : "Tạm tắt"}
                        </span>
                    </div>
                    <div class="muted">${escapeHtml(a.game_user)}</div>
                </div>
                <div class="card-actions">
                    <button class="btn btn-tinted btn-sm" data-edit-acc="${a.id}">Sửa</button>
                    <button class="btn btn-danger-outline btn-sm" data-del-acc="${a.id}">Xóa</button>
                </div>
            </div>
        `).join("");
    }

    function renderLogsTable() {
        const listEl = $("logs-tbody");
        if (state.logs.length === 0) {
            listEl.innerHTML = `<div class="empty-state">Chưa có phiên Auto nào được ghi nhận.</div>`;
            return;
        }

        listEl.innerHTML = state.logs.map((l) => {
            const collectedArr = Array.isArray(l.collected) ? l.collected : [];
            const chipsHtml = collectedArr.length > 0
                ? `<div class="log-collected-chips">${collectedArr.map((x) => {
                    const fid = Number(x.fragment_id);
                    const frag = state.catalogMap[fid];
                    const qClass = frag ? `q-${frag.quality}` : "";
                    const imgHtml = fid ? `<img src="${getFragmentIconUrl(fid)}" alt="" loading="lazy" onerror="this.style.display='none'" />` : "";
                    return `<span class="log-chip ${qClass}">${imgHtml}${escapeHtml(x.name || fid)}: +${x.gained}</span>`;
                }).join("")}</div>`
                : "";
            const badgeClass = l.status === "success" ? "badge-done" : (l.status === "error" ? "badge-err" : "badge-pending");

            return `
                <div class="log-card">
                    <div class="log-card-top">
                        <div class="log-card-acc">
                            <span>${escapeHtml(l.account_label || "-")}</span>
                            ${l.server_id ? `<span class="badge badge-info">S${l.server_id}</span>` : ""}
                        </div>
                        <span class="badge ${badgeClass}">${escapeHtml(l.status)}</span>
                    </div>
                    <div class="log-card-top">
                        <div class="log-card-sp">
                            <img src="assets/zones/sp.webp" alt="SP" />
                            <span>${l.sp_before ?? "-"} → ${l.sp_after ?? "-"} SP</span>
                        </div>
                        <div class="log-card-time">${formatDate(l.started_at)}</div>
                    </div>
                    ${chipsHtml}
                    <div class="log-card-summary">${escapeHtml(l.summary || "-")}</div>
                </div>
            `;
        }).join("");
    }

    // =========================================================
    // CRUD TARGETS
    // =========================================================
    $("add-target-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!state.activeAccountId) {
            showToast("Vui lòng tạo và chọn 1 tài khoản game trước!", true);
            return;
        }

        const fragment_id = Number($("target-fragment-select").value);
        const target_qty = Math.max(1, Number($("target-qty-input").value) || 1);
        const min_drop = Math.max(1, Number($("target-min-drop-input").value) || 1);
        const existing = state.targets.find((t) => Number(t.fragment_id) === fragment_id);
        const maxOrder = state.targets.reduce((m, t) => Math.max(m, Number(t.sort_order) || 0), 0);

        const { error } = await state.sb
            .from("hunt_targets")
            .upsert({
                account_id: state.activeAccountId,
                fragment_id,
                target_qty,
                min_drop,
                sort_order: existing ? existing.sort_order : maxOrder + 1,
                updated_at: new Date().toISOString()
            }, { onConflict: "account_id,fragment_id" });

        if (error) {
            showToast(`Lỗi lưu mục tiêu: ${error.message}`, true);
            return;
        }
        showToast("Đã lưu mục tiêu mảnh thuật!");
        await loadTargets();
    });

    $("targets-tbody").addEventListener("click", async (e) => {
        const moveId = e.target.dataset.moveTarget;
        const saveId = e.target.dataset.saveTarget;
        const delId = e.target.dataset.delTarget;

        if (moveId) {
            const dir = Number(e.target.dataset.dir);
            const idx = state.targets.findIndex((t) => t.id === moveId);
            const swapIdx = idx + dir;
            if (idx < 0 || swapIdx < 0 || swapIdx >= state.targets.length) return;

            const cur = state.targets[idx];
            const other = state.targets[swapIdx];
            const [r1, r2] = await Promise.all([
                state.sb.from("hunt_targets").update({ sort_order: swapIdx + 1 }).eq("id", cur.id),
                state.sb.from("hunt_targets").update({ sort_order: idx + 1 }).eq("id", other.id)
            ]);
            if (r1.error || r2.error) {
                showToast(`Lỗi đổi thứ tự: ${(r1.error || r2.error).message}`, true);
            } else {
                await loadTargets();
            }
            return;
        }

        if (saveId) {
            const inpQty = document.querySelector(`input[data-target-qty="${saveId}"]`);
            const inpMin = document.querySelector(`input[data-target-min="${saveId}"]`);
            const qty = Math.max(1, Number(inpQty ? inpQty.value : 1) || 1);
            const minDrop = Math.max(1, Number(inpMin ? inpMin.value : 1) || 1);
            const { error } = await state.sb
                .from("hunt_targets")
                .update({ target_qty: qty, min_drop: minDrop, updated_at: new Date().toISOString() })
                .eq("id", saveId);

            if (error) showToast(`Lỗi cập nhật: ${error.message}`, true);
            else {
                showToast("Đã cập nhật mục tiêu & min mảnh!");
                await loadTargets();
            }
        }

        if (delId) {
            const { error } = await state.sb.from("hunt_targets").delete().eq("id", delId);
            if (error) showToast(`Lỗi xóa mục tiêu: ${error.message}`, true);
            else {
                showToast("Đã xóa mục tiêu.");
                await loadTargets();
            }
        }
    });

    if ($("catalog-tbody")) $("catalog-tbody").addEventListener("click", (e) => {
        const row = e.target.closest("[data-select-id]");
        if (!row) return;
        const fid = Number(row.dataset.selectId);
        if (!fid) return;

        if (state.selectedCatalogIds[fid]) {
            delete state.selectedCatalogIds[fid];
            row.classList.remove("selected");
        } else {
            state.selectedCatalogIds[fid] = true;
            row.classList.add("selected");
        }
        updateCatalogActionBar();
    });

    if ($("btn-clear-selected")) $("btn-clear-selected").addEventListener("click", () => {
        state.selectedCatalogIds = Object.create(null);
        renderCatalogTable();
    });

    if ($("btn-bulk-add-targets")) $("btn-bulk-add-targets").addEventListener("click", async () => {
        if (!state.activeAccountId) {
            showToast("Vui lòng tạo và chọn 1 tài khoản game trước!", true);
            return;
        }
        const ids = Object.keys(state.selectedCatalogIds)
            .filter((k) => state.selectedCatalogIds[k])
            .map(Number);
        if (ids.length === 0) return;

        const target_qty = Math.max(1, Number($("catalog-bulk-qty").value) || 1);
        const min_drop = Math.max(1, Number($("catalog-bulk-min-drop").value) || 1);
        let maxOrder = state.targets.reduce((m, t) => Math.max(m, Number(t.sort_order) || 0), 0);
        const existingMap = Object.create(null);
        for (const t of state.targets) existingMap[t.fragment_id] = t;

        const now = new Date().toISOString();
        const payload = ids.map((fragment_id) => ({
            account_id: state.activeAccountId,
            fragment_id,
            target_qty,
            min_drop,
            sort_order: existingMap[fragment_id] ? existingMap[fragment_id].sort_order : ++maxOrder,
            updated_at: now
        }));

        const btn = $("btn-bulk-add-targets");
        btn.disabled = true;
        btn.textContent = "Đang thêm...";
        try {
            const { error } = await state.sb
                .from("hunt_targets")
                .upsert(payload, { onConflict: "account_id,fragment_id" });
            if (error) throw error;

            state.selectedCatalogIds = Object.create(null);
            renderCatalogTable();
            await loadTargets();
            showToast(`Đã thêm ${ids.length} mảnh vào mục tiêu (SL: ${target_qty})!`);
        } catch (err) {
            showToast(`Lỗi thêm mục tiêu: ${err.message}`, true);
        } finally {
            btn.textContent = "+ Mục tiêu";
            updateCatalogActionBar();
        }
    });

    if ($("btn-bulk-add-defaults")) $("btn-bulk-add-defaults").addEventListener("click", async () => {
        if (!state.activeAccountId) {
            showToast("Vui lòng tạo và chọn 1 tài khoản game trước!", true);
            return;
        }
        const ids = Object.keys(state.selectedCatalogIds)
            .filter((k) => state.selectedCatalogIds[k])
            .map(Number);
        if (ids.length === 0) return;

        let maxOrder = state.defaults.reduce((m, d) => Math.max(m, Number(d.sort_order) || 0), 0);
        const min_drop = Math.max(1, Number($("catalog-bulk-min-drop").value) || 1);
        const existingMap = Object.create(null);
        for (const d of state.defaults) existingMap[d.fragment_id] = d;

        const payload = ids.map((fragment_id) => ({
            account_id: state.activeAccountId,
            fragment_id,
            min_drop,
            sort_order: existingMap[fragment_id] ? existingMap[fragment_id].sort_order : ++maxOrder
        }));

        const btn = $("btn-bulk-add-defaults");
        btn.disabled = true;
        btn.textContent = "Đang lưu...";
        try {
            const { error } = await state.sb
                .from("default_fragments")
                .upsert(payload, { onConflict: "account_id,fragment_id" });
            if (error) throw error;

            state.selectedCatalogIds = Object.create(null);
            renderCatalogTable();
            await loadDefaults();
            showToast(`Đã thêm ${ids.length} mảnh vào danh sách Mặc định!`);
        } catch (err) {
            showToast(`Lỗi thêm mảnh mặc định: ${err.message}`, true);
        } finally {
            btn.textContent = "+ Mặc định";
            updateCatalogActionBar();
        }
    });

    $("add-default-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!state.activeAccountId) {
            showToast("Vui lòng tạo và chọn 1 tài khoản game trước!", true);
            return;
        }
        const fragment_id = Number($("default-fragment-select").value);
        const min_drop = Math.max(1, Number($("default-min-drop-input").value) || 1);
        const existing = state.defaults.find((d) => Number(d.fragment_id) === fragment_id);
        const maxOrder = state.defaults.reduce((m, d) => Math.max(m, Number(d.sort_order) || 0), 0);

        const { error } = await state.sb
            .from("default_fragments")
            .upsert({
                account_id: state.activeAccountId,
                fragment_id,
                min_drop,
                sort_order: existing ? existing.sort_order : maxOrder + 1
            }, { onConflict: "account_id,fragment_id" });

        if (error) {
            showToast(`Lỗi thêm mảnh mặc định: ${error.message}`, true);
            return;
        }
        showToast("Đã thêm mảnh mặc định!");
        await loadDefaults();
    });

    $("defaults-tbody").addEventListener("click", async (e) => {
        const moveId = e.target.dataset.moveDefault;
        const saveId = e.target.dataset.saveDefault;
        const delId = e.target.dataset.delDefault;

        if (saveId) {
            const inpMin = document.querySelector(`input[data-default-min="${saveId}"]`);
            const minDrop = Math.max(1, Number(inpMin ? inpMin.value : 1) || 1);
            const { error } = await state.sb
                .from("default_fragments")
                .update({ min_drop: minDrop })
                .eq("id", saveId);
            if (error) showToast(`Lỗi lưu min mảnh: ${error.message}`, true);
            else {
                showToast("Đã cập nhật min mảnh mặc định!");
                await loadDefaults();
            }
            return;
        }

        if (moveId) {
            const dir = Number(e.target.dataset.dir);
            const idx = state.defaults.findIndex((d) => d.id === moveId);
            const swapIdx = idx + dir;
            if (idx < 0 || swapIdx < 0 || swapIdx >= state.defaults.length) return;

            const cur = state.defaults[idx];
            const other = state.defaults[swapIdx];
            const curOrder = idx + 1;
            const otherOrder = swapIdx + 1;

            const [r1, r2] = await Promise.all([
                state.sb.from("default_fragments").update({ sort_order: otherOrder }).eq("id", cur.id),
                state.sb.from("default_fragments").update({ sort_order: curOrder }).eq("id", other.id)
            ]);
            if (r1.error || r2.error) {
                showToast(`Lỗi đổi thứ tự: ${(r1.error || r2.error).message}`, true);
            } else {
                await loadDefaults();
            }
        }

        if (delId) {
            const { error } = await state.sb.from("default_fragments").delete().eq("id", delId);
            if (error) showToast(`Lỗi xóa mảnh mặc định: ${error.message}`, true);
            else {
                showToast("Đã xóa khỏi danh sách mặc định.");
                await loadDefaults();
            }
        }
    });

    // =========================================================
    // CRUD ACCOUNTS
    // =========================================================
    function resetAccountForm() {
        $("acc-id").value = "";
        $("acc-label").value = "";
        $("acc-user").value = "";
        $("acc-pass").value = "";
        $("acc-server").value = "3";
        $("acc-active").checked = true;
        $("account-form-title").textContent = "Thêm tài khoản game mới";
        $("acc-submit-btn").textContent = "Lưu tài khoản";
        $("acc-cancel-btn").classList.add("hidden");
    }

    $("acc-cancel-btn").addEventListener("click", resetAccountForm);

    $("account-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const id = $("acc-id").value;
        const payload = {
            label: $("acc-label").value.trim(),
            game_user: $("acc-user").value.trim(),
            game_pass: $("acc-pass").value,
            server_id: Number($("acc-server").value),
            is_active: $("acc-active").checked
        };

        const res = id
            ? await state.sb.from("game_accounts").update(payload).eq("id", id)
            : await state.sb.from("game_accounts").insert(payload);

        if (res.error) {
            showToast(`Lỗi lưu tài khoản: ${res.error.message}`, true);
            return;
        }
        showToast(id ? "Đã cập nhật tài khoản!" : "Đã thêm tài khoản mới!");
        resetAccountForm();
        await loadAccounts();
        await Promise.all([loadTargets(), loadDefaults()]);
    });

    $("accounts-tbody").addEventListener("click", async (e) => {
        const editId = e.target.dataset.editAcc;
        const delId = e.target.dataset.delAcc;

        if (editId) {
            const acc = state.accounts.find((a) => a.id === editId);
            if (!acc) return;
            $("acc-id").value = acc.id;
            $("acc-label").value = acc.label;
            $("acc-user").value = acc.game_user;
            $("acc-pass").value = acc.game_pass;
            $("acc-server").value = String(acc.server_id);
            $("acc-active").checked = Boolean(acc.is_active);
            $("account-form-title").textContent = `Chỉnh sửa: ${acc.label}`;
            $("acc-submit-btn").textContent = "Cập nhật";
            $("acc-cancel-btn").classList.remove("hidden");
        }

        if (delId) {
            if (!confirm("Xóa tài khoản này sẽ xóa luôn các mục tiêu mảnh của nó. Bạn chắc chắn?")) return;
            const { error } = await state.sb.from("game_accounts").delete().eq("id", delId);
            if (error) showToast(`Lỗi xóa tài khoản: ${error.message}`, true);
            else {
                showToast("Đã xóa tài khoản.");
                await loadAccounts();
                await Promise.all([loadTargets(), loadDefaults()]);
            }
        }
    });

    // =========================================================
    // ACTION CENTER: KIỂM TRA SP, TÍNH TOÁN MUA THỂ LỰC & KÍCH HOẠT ACTIONS
    // =========================================================
    function getActiveAccount() {
        return state.accounts.find((a) => a.id === state.activeAccountId) || null;
    }

    // Lấy mốc SP mới nhất giữa snapshot trong game_accounts và log chạy gần nhất trong run_logs,
    // cộng +1 SP mỗi phút khi dưới giới hạn maxSp, và DỪNG hồi khi >= maxSp.
    function getRealtimeAccountSp(acc) {
        if (!acc) return { baseSp: 0, maxSp: 0, elapsedMin: 0, gainedRegen: 0, currentSp: 0, baseTimeIso: null, sourceLabel: "" };

        let baseSp = Number(acc.last_sp) || 0;
        const maxSp = Number(acc.last_sp_max) || 0;
        let baseTimeIso = acc.last_checked_at || null;
        let baseTimeMs = baseTimeIso ? new Date(baseTimeIso).getTime() : 0;
        let sourceLabel = baseTimeIso ? "kiểm tra" : "";

        // Đối chiếu thêm với phiên run_logs gần nhất của tài khoản này (có sp_after)
        const latestLog = state.latestSpLogByAccount[acc.id];
        if (latestLog && latestLog.ms > baseTimeMs) {
            baseSp = latestLog.sp;
            baseTimeIso = latestLog.iso;
            baseTimeMs = latestLog.ms;
            sourceLabel = "log chạy";
        }

        const rawElapsedMin = baseTimeMs > 0
            ? Math.max(0, Math.floor((Date.now() - baseTimeMs) / 60000))
            : 0;

        let currentSp = baseSp;
        let gainedRegen = 0;
        if (maxSp > 0) {
            if (baseSp >= maxSp) {
                // Đã đạt hoặc vượt mốc tối đa (do mua/nhận SP) -> không cộng hồi ước tính nữa
                currentSp = baseSp;
                gainedRegen = 0;
            } else {
                currentSp = Math.min(maxSp, baseSp + rawElapsedMin);
                gainedRegen = currentSp - baseSp;
            }
        } else {
            currentSp = baseSp + rawElapsedMin;
            gainedRegen = rawElapsedMin;
        }

        return { baseSp, maxSp, elapsedMin: rawElapsedMin, gainedRegen, currentSp, baseTimeIso, sourceLabel };
    }

    function ensureSpRealtimeTicker() {
        if (state.spTickTimer) return;
        state.spTickTimer = setInterval(() => {
            if (state.user && state.activeAccountId) {
                renderActionCenter();
            }
        }, 15000);
    }

    function getTodayVnDateKey() {
        const vn = new Date(Date.now() + 7 * 60 * 60 * 1000);
        const y = vn.getUTCFullYear();
        const m = String(vn.getUTCMonth() + 1).padStart(2, "0");
        const d = String(vn.getUTCDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
    }

    function renderArenaStats(acc) {
        const dateNote = $("arena-date-note");
        const elNorm = $("arena-normal-stat");
        const elLim = $("arena-limited-stat");
        const elKage = $("arena-kage-stat");
        const swNorm = $("sweep-stat-normal");
        const swLim = $("sweep-stat-limited");
        const swKage = $("sweep-stat-kage");
        const swSanBat = $("sweep-stat-san-bat");
        const swThiLuyen = $("sweep-stat-thi-luyen");
        const swViThu = $("sweep-stat-vi-thu");
        const swTranhBa = $("sweep-stat-tranh-ba");

        const stats = acc && acc.last_arena_stats && typeof acc.last_arena_stats === "object"
            ? acc.last_arena_stats
            : null;
        const hasData = Boolean(stats && stats.updated_at);

        if (!hasData) {
            if (dateNote) dateNote.textContent = "Bấm Kiểm tra";
            if (elNorm) { elNorm.textContent = "(--/20)"; elNorm.classList.remove("arena-done"); }
            if (elLim) { elLim.textContent = "(--/20)"; elLim.classList.remove("arena-done"); }
            if (elKage) { elKage.textContent = "(--/20)"; elKage.classList.remove("arena-done"); }
            if (swNorm) swNorm.textContent = "";
            if (swLim) swLim.textContent = "";
            if (swKage) swKage.textContent = "";
            if (swSanBat) swSanBat.textContent = "";
            if (swThiLuyen) swThiLuyen.textContent = "";
            if (swViThu) swViThu.textContent = "";
            if (swTranhBa) swTranhBa.textContent = "";
            syncNinjaMissionUI();
            return;
        }

        const isToday = stats.date_vn === getTodayVnDateKey();
        const n = stats.normal || { total: 0 };
        const l = stats.limited || { total: 0 };
        const k = stats.kage || { total: 0 };

        if (dateNote) dateNote.textContent = isToday ? "" : "(hôm qua)";

        const applyPill = (el, obj) => {
            if (!el) return;
            const cnt = Number(obj.total) || 0;
            el.textContent = `(${cnt}/20)`;
            el.classList.toggle("arena-done", isToday && cnt >= 20);
        };
        applyPill(elNorm, n);
        applyPill(elLim, l);
        applyPill(elKage, k);

        if (swNorm) swNorm.textContent = isToday ? `(${Number(n.total) || 0}/20)` : "";
        if (swLim) swLim.textContent = isToday ? `(${Number(l.total) || 0}/20)` : "";
        if (swKage) swKage.textContent = isToday ? `(${Number(k.total) || 0}/20)` : "";

        const act = (isToday && stats.activities && typeof stats.activities === "object") ? stats.activities : null;
        const fmtZoneStat = (el, z) => {
            if (!el) return;
            if (!z || !(Number(z.total) > 0)) {
                el.textContent = "";
                el.style.color = "";
                return;
            }
            const used = Number(z.used) || 0;
            const total = Number(z.total) || 0;
            el.textContent = `(${used}/${total} lượt)`;
            el.style.color = used >= total ? "var(--ios-green)" : "";
        };
        fmtZoneStat(swSanBat, act && act.san_bat);
        fmtZoneStat(swThiLuyen, act && act.thi_luyen);
        fmtZoneStat(swViThu, act && act.vi_thu);
        if (swTranhBa) {
            const tb = act && act.tranh_ba;
            if (tb) {
                const done = Number(tb.wavesDone) || 0;
                const tot = Number(tb.totalWaves) || 15;
                const rst = Number(tb.remainReset) || 0;
                swTranhBa.textContent = `(${done}/${tot} • Reset ${rst})`;
                swTranhBa.style.color = (done >= tot && rst <= 0) ? "var(--ios-green)" : "";
            } else {
                swTranhBa.textContent = "";
                swTranhBa.style.color = "";
            }
        }
        syncNinjaMissionUI();

        const btnArena = $("btn-run-arena");
        if (btnArena) {
            const all20 = isToday && Number(n.total) >= 20 && Number(l.total) >= 20 && Number(k.total) >= 20;
            btnArena.disabled = all20;
            btnArena.title = all20 ? "Cả 3 Đấu Trường đã đạt 20/20 hôm nay" : "";
        }
    }

    function getTodayArenaStatus(acc) {
        const stats = acc && acc.last_arena_stats && typeof acc.last_arena_stats === "object" ? acc.last_arena_stats : null;
        if (!stats || stats.date_vn !== getTodayVnDateKey()) {
            return { normal: false, limited: false, kage: false, allDone: false };
        }
        const normal = Number(stats.normal && stats.normal.total) >= 20;
        const limited = Number(stats.limited && stats.limited.total) >= 20;
        const kage = Number(stats.kage && stats.kage.total) >= 20;
        return { normal, limited, kage, allDone: normal && limited && kage };
    }

    function renderActionCenter() {
        const acc = getActiveAccount();
        const statusEl = $("sp-status-summary");
        const spBuyLimitEl = $("sp-buy-limit-text");
        const heroSpEl = $("hero-sp-val");
        const heroKcEl = $("hero-kc-val");
        const heroGoldEl = $("hero-gold-val");
        const heroLvRow = $("hero-level-row");
        if (!acc) {
            if (statusEl) statusEl.textContent = "Chưa có tài khoản game — hãy thêm tài khoản trước.";
            if (spBuyLimitEl) spBuyLimitEl.textContent = "0/5 lượt";
            if (heroSpEl) heroSpEl.textContent = "-- SP";
            if (heroKcEl) heroKcEl.textContent = "-- KC";
            if (heroGoldEl) heroGoldEl.textContent = "-- Vàng";
            if (heroLvRow) heroLvRow.classList.add("hidden");
            $("btn-check-sp").disabled = true;
            $("btn-run-action").disabled = true;
            renderArenaStats(null);
            updateSpCalculator();
            updateGoldBuyPreview();
            renderDailyWelfare(null);
            renderRankingTab(null);
            renderAfkDailySection();
            renderNoelEventSection();
            return;
        }

        $("btn-check-sp").disabled = false;
        $("btn-run-action").disabled = false;
        ensureSpRealtimeTicker();

        const spInfo = getRealtimeAccountSp(acc);
        const stone = Number(acc.last_stone) || 0;
        const gold = Number(acc.last_gold) || 0;
        const bought = Number(acc.last_sp_bought) || 0;
        const maxBuy = Number(acc.last_sp_max_buy) || 5;

        if (heroSpEl) {
            heroSpEl.textContent = spInfo.maxSp > 0
                ? `${spInfo.currentSp}/${spInfo.maxSp} SP`
                : `${spInfo.currentSp} SP`;
        }
        if (heroKcEl) {
            heroKcEl.textContent = `${stone.toLocaleString("vi-VN")} KC`;
        }
        if (heroGoldEl) {
            heroGoldEl.textContent = `${gold.toLocaleString("vi-VN")} Vàng`;
        }

        // Hiển thị Level & EXP tài khoản
        const teamLv = Number(acc.last_team_lv) || 0;
        const teamExp = Number(acc.last_team_exp) || 0;
        const teamMaxExp = Number(acc.last_team_max_exp) || 0;
        if (heroLvRow) {
            if (teamLv > 0) {
                heroLvRow.classList.remove("hidden");
                const lvEl = $("hero-lv-val");
                const expFill = $("hero-exp-fill");
                const expTxt = $("hero-exp-text");
                if (lvEl) lvEl.textContent = `Lv.${teamLv}`;
                const pct = teamMaxExp > 0 ? Math.min(100, Math.round((teamExp / teamMaxExp) * 100)) : 100;
                if (expFill) expFill.style.width = `${pct}%`;
                if (expTxt) {
                    expTxt.textContent = teamMaxExp > 0
                        ? `${teamExp.toLocaleString("vi-VN")} / ${teamMaxExp.toLocaleString("vi-VN")} EXP`
                        : `${teamExp.toLocaleString("vi-VN")} EXP`;
                }
            } else {
                heroLvRow.classList.add("hidden");
            }
        }

        if (spBuyLimitEl) {
            spBuyLimitEl.textContent = `${bought}/${maxBuy} lượt`;
        }
        if (statusEl) {
            const sourceStr = spInfo.baseTimeIso
                ? `${spInfo.sourceLabel} lúc ${formatDate(spInfo.baseTimeIso)}`
                : "Chưa có dữ liệu SP";
            statusEl.textContent = `${bought}/${maxBuy} lượt mua SP • ${sourceStr}`;
        }
        renderArenaStats(acc);

        const remainSlots = Math.max(0, maxBuy - bought);
        const inp = $("buy-sp-count");
        inp.max = String(remainSlots);
        if (Number(inp.value) > remainSlots) inp.value = String(remainSlots);
        if (Number(inp.value) < 0) inp.value = "0";

        // Giới hạn lượt Mua Vàng
        const goldBought = Number(acc.last_gold_bought) || 0;
        const goldMaxBuy = Number(acc.last_gold_max_buy) || 5;
        const goldRemain = Math.max(0, goldMaxBuy - goldBought);
        const goldInp = $("buy-gold-count");
        if (goldInp) {
            goldInp.max = String(goldRemain);
            if (Number(goldInp.value) > goldRemain) goldInp.value = String(goldRemain);
            if (Number(goldInp.value) < 0) goldInp.value = "0";
        }

        updateSpCalculator();
        updateGoldBuyPreview();
        renderDailyWelfare(acc);
        renderRankingTab(acc);
        renderLuckyWheelSection();
        renderNinjaSchoolSection();
        renderAfkDailySection();
        renderNoelEventSection();
        renderGuildHireSection();
    }

    // Công thức chuẩn goods2 id=2001 trong ConfigData.json: lần n tốn min(2000, n*10) KC -> nhận tối thiểu price*1000 Vàng
    function computeBuyGoldPreview(acc, buyCount) {
        const curStone = acc ? (Number(acc.last_stone) || 0) : 0;
        const bought = acc ? (Number(acc.last_gold_bought) || 0) : 0;
        const maxBuy = acc ? (Number(acc.last_gold_max_buy) || 5) : 5;
        const remainSlots = Math.max(0, maxBuy - bought);
        const actualCount = Math.min(Math.max(0, buyCount), remainSlots);

        let kcCost = 0;
        let baseGold = 0;
        for (let i = 1; i <= actualCount; i++) {
            const turnNo = bought + i;
            const price = Math.min(2000, turnNo * 10);
            kcCost += price;
            baseGold += price * 1000;
        }
        return { actualCount, bought, maxBuy, remainSlots, kcCost, baseGold, curStone };
    }

    function updateGoldBuyPreview() {
        const acc = getActiveAccount();
        const inp = $("buy-gold-count");
        const limitPill = $("gold-buy-limit-pill");
        const kcEl = $("gold-calc-kc");
        const gainEl = $("gold-calc-gain");
        const buyBtn = $("btn-buy-gold");
        if (!inp || !limitPill || !kcEl || !gainEl) return;

        if (!acc) {
            limitPill.textContent = "0/5 lượt";
            kcEl.textContent = "0 KC";
            gainEl.textContent = "+0 Vàng";
            if (buyBtn) buyBtn.disabled = true;
            return;
        }

        const reqCount = Math.max(0, Number(inp.value) || 0);
        const calc = computeBuyGoldPreview(acc, reqCount);
        limitPill.textContent = `${calc.bought}/${calc.maxBuy} lượt`;
        limitPill.className = calc.remainSlots === 0 ? "badge badge-done" : "badge badge-off";

        kcEl.textContent = `${calc.kcCost.toLocaleString("vi-VN")} KC`;
        if (acc.last_checked_at && calc.kcCost > calc.curStone) {
            kcEl.style.color = "var(--ios-red)";
            kcEl.textContent += " (Thiếu KC)";
        } else {
            kcEl.style.color = "";
        }
        gainEl.textContent = `+${calc.baseGold.toLocaleString("vi-VN")} Vàng`;
        if (buyBtn) {
            buyBtn.disabled = calc.actualCount <= 0;
            buyBtn.textContent = calc.actualCount > 0 ? `Mua ${calc.actualCount} lần Vàng` : "Hết lượt mua";
        }
    }

    function computeBuySpPreview(acc, buyCount, spPerFrag) {
        const spInfo = getRealtimeAccountSp(acc);
        const curSp = spInfo.currentSp;
        const curStone = acc ? (Number(acc.last_stone) || 0) : 0;
        const bought = acc ? (Number(acc.last_sp_bought) || 0) : 0;
        const maxBuy = acc ? (Number(acc.last_sp_max_buy) || 5) : 5;
        const remainSlots = Math.max(0, maxBuy - bought);
        const actualCount = Math.min(Math.max(0, buyCount), remainSlots);

        let kcCost = 0;
        let addedSp = 0;
        for (let i = 1; i <= actualCount; i++) {
            const tierIdx = bought + i - 1;
            const tier = SP_BUY_TIERS[tierIdx];
            if (!tier) break;
            kcCost += tier.kc;
            addedSp += tier.sp;
        }

        const totalSp = curSp + addedSp;
        const estFrags = spPerFrag > 0 ? Math.floor(totalSp / spPerFrag) : 0;
        return { actualCount, remainSlots, kcCost, addedSp, totalSp, curStone, estFrags };
    }

    function updateSpCalculator() {
        const acc = getActiveAccount();
        const buyCount = Math.max(0, Number($("buy-sp-count").value) || 0);
        const spPerFrag = Math.max(1, Number($("sp-per-frag-input").value) || 8);
        const calc = computeBuySpPreview(acc, buyCount, spPerFrag);

        const kcEl = $("calc-kc-cost");
        kcEl.textContent = `${calc.kcCost.toLocaleString("vi-VN")} KC`;
        if (acc && acc.last_checked_at && calc.kcCost > calc.curStone) {
            kcEl.style.color = "var(--ios-red)";
            kcEl.textContent += " (Không đủ KC!)";
        } else {
            kcEl.style.color = "";
        }

        $("calc-added-sp").textContent = `+${calc.addedSp} SP`;
        $("calc-total-sp").textContent = `${calc.totalSp} SP`;
        $("calc-est-frags").textContent = `~${calc.estFrags} mảnh`;

        const runBtn = $("btn-run-action");
        if (calc.actualCount > 0) {
            runBtn.textContent = `⚡ Mua ${calc.actualCount} lượt (+${calc.addedSp} SP) & Chạy săn mảnh`;
        } else {
            runBtn.textContent = "▶ Chạy săn mảnh";
        }

        // Phân bổ số mảnh dự kiến theo thứ tự mục tiêu đang săn -> mảnh mặc định
        const forecastBox = $("sp-forecast-box");
        const forecastList = $("sp-forecast-list");
        let leftFrags = calc.estFrags;
        const rowsHtml = [];

        const pendingTargets = state.targets.filter((t) => (Number(t.current_qty) || 0) < (Number(t.target_qty) || 0));
        for (const t of pendingTargets) {
            const frag = state.catalogMap[t.fragment_id];
            const name = frag ? formatFragmentLabel(frag) : `Mảnh #${t.fragment_id}`;
            const q = frag ? (Number(frag.quality) || 1) : 1;
            const cur = Number(t.current_qty) || 0;
            const goal = Number(t.target_qty) || 0;
            const missing = Math.max(0, goal - cur);
            const gain = Math.min(missing, leftFrags);
            leftFrags -= gain;
            const afterQty = cur + gain;
            const doneMark = afterQty >= goal ? " ✓ Đủ" : "";

            rowsHtml.push(`
                <div class="forecast-item">
                    <div class="forecast-item-left">
                        ${renderFragmentThumb(t.fragment_id, q, "xs")}
                        <strong class="q-${q}">${escapeHtml(name)}</strong>
                    </div>
                    <span style="white-space:nowrap;">+${gain} → ${afterQty}/${goal}${doneMark}</span>
                </div>
            `);
        }

        if (leftFrags > 0 && state.defaults.length > 0) {
            const firstDef = state.defaults[0];
            const defFrag = state.catalogMap[firstDef.fragment_id];
            const defName = defFrag ? formatFragmentLabel(defFrag) : `Mảnh #${firstDef.fragment_id}`;
            const defQ = defFrag ? (Number(defFrag.quality) || 1) : 1;
            rowsHtml.push(`
                <div class="forecast-item">
                    <div class="forecast-item-left">
                        ${renderFragmentThumb(firstDef.fragment_id, defQ, "xs")}
                        <span class="muted">Dư → Mặc định (${escapeHtml(defName)}...)</span>
                    </div>
                    <span class="text-info" style="white-space:nowrap;"><strong>+${leftFrags} mảnh</strong></span>
                </div>
            `);
        }

        if (rowsHtml.length > 0) {
            forecastList.innerHTML = rowsHtml.join("");
            forecastBox.classList.remove("hidden");
        } else {
            forecastBox.classList.add("hidden");
        }
    }

    (function initSpBuyCollapsible() {
        const wrap = $("sp-buy-collapsible");
        const btn = $("btn-toggle-sp-buy");
        if (!wrap || !btn) return;
        const isDesktop = window.innerWidth >= 768 && !document.body.classList.contains("phone-portrait-locked");
        if (isDesktop) {
            wrap.classList.add("is-open");
            btn.setAttribute("aria-expanded", "true");
        }
        btn.addEventListener("click", () => {
            const open = wrap.classList.toggle("is-open");
            btn.setAttribute("aria-expanded", open ? "true" : "false");
        });
    })();

    $("btn-sp-dec").addEventListener("click", () => {
        const inp = $("buy-sp-count");
        inp.value = String(Math.max(0, (Number(inp.value) || 0) - 1));
        updateSpCalculator();
    });

    $("btn-sp-inc").addEventListener("click", () => {
        const inp = $("buy-sp-count");
        const maxVal = Number(inp.max);
        const nextVal = (Number(inp.value) || 0) + 1;
        inp.value = String(Number.isFinite(maxVal) && maxVal >= 0 ? Math.min(maxVal, nextVal) : nextVal);
        updateSpCalculator();
    });

    $("buy-sp-count").addEventListener("input", updateSpCalculator);
    $("sp-per-frag-input").addEventListener("input", updateSpCalculator);

    $("btn-gold-dec").addEventListener("click", () => {
        const inp = $("buy-gold-count");
        inp.value = String(Math.max(0, (Number(inp.value) || 0) - 1));
        updateGoldBuyPreview();
    });

    $("btn-gold-inc").addEventListener("click", () => {
        const inp = $("buy-gold-count");
        const maxVal = Number(inp.max);
        const nextVal = (Number(inp.value) || 0) + 1;
        inp.value = String(Number.isFinite(maxVal) && maxVal >= 0 ? Math.min(maxVal, nextVal) : nextVal);
        updateGoldBuyPreview();
    });

    $("buy-gold-count").addEventListener("input", updateGoldBuyPreview);

    if ($("btn-buy-gold")) $("btn-buy-gold").addEventListener("click", async () => {
        const acc = getActiveAccount();
        if (!acc) {
            showToast("Vui lòng chọn 1 tài khoản game trước!", true);
            return;
        }
        const reqCount = Math.max(0, Number($("buy-gold-count").value) || 0);
        const calc = computeBuyGoldPreview(acc, reqCount);
        if (calc.actualCount <= 0) {
            showToast("Số lượt mua vàng không hợp lệ hoặc đã hết lượt hôm nay!", true);
            return;
        }

        const ok = confirm(
            `Xác nhận mua ${calc.actualCount} lần Vàng cho [${acc.label}]?\n` +
            `• Tốn khoảng ${calc.kcCost.toLocaleString("vi-VN")} KC\n` +
            `• Nhận tối thiểu +${calc.baseGold.toLocaleString("vi-VN")} Vàng (chưa tính bạo kích)`
        );
        if (!ok) return;

        const btn = $("btn-buy-gold");
        const note = $("action-progress-note");
        const prevCheckedAt = acc.last_checked_at || "";

        btn.disabled = true;
        btn.textContent = "Đang mua...";
        note.textContent = `Đã gửi lệnh Mua ${calc.actualCount} lần Vàng cho [${acc.label}] — đang đợi cập nhật số Vàng & Phúc Lợi Ngày...`;
        note.classList.remove("hidden");

        try {
            await triggerGithubWorkflow({
                mode: "buy_gold",
                target_account_id: acc.id,
                buy_sp_count: "0",
                buy_gold_count: String(calc.actualCount),
                force_plunder: false
            });
            showToast(`Đã gửi lệnh Mua ${calc.actualCount} lần Vàng!`);

            clearInterval(state.checkingPollTimer);
            let tries = 0;
            state.checkingPollTimer = setInterval(async () => {
                tries++;
                fetchLatestGithubRunStatus();
                const { data } = await state.sb.from("game_accounts").select("*").eq("id", acc.id).single();
                if (data && data.last_checked_at && data.last_checked_at !== prevCheckedAt) {
                    clearInterval(state.checkingPollTimer);
                    await Promise.all([loadAccounts(), loadLogs()]);
                    note.classList.add("hidden");
                    showToast(`Đã mua Vàng xong! Hiện có ${(Number(data.last_gold) || 0).toLocaleString("vi-VN")} Vàng.`);
                    return;
                }
                if (tries >= 24) {
                    clearInterval(state.checkingPollTimer);
                    updateGoldBuyPreview();
                    note.textContent = "Hết thời gian chờ tự động — bấm Làm mới sau vài giây để cập nhật.";
                }
            }, 3000);
        } catch (err) {
            showToast(err.message, true);
            updateGoldBuyPreview();
            note.classList.add("hidden");
        }
    });

    $("gh-settings-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const now = new Date().toISOString();
        const rows = [
            { key: "github_owner", value: $("gh-owner").value.trim() || "hien-huynh", updated_at: now },
            { key: "github_repo", value: $("gh-repo").value.trim() || "auto-stamina", updated_at: now },
            { key: "github_workflow", value: $("gh-workflow").value.trim() || "stamina.yml", updated_at: now },
            { key: "github_pat", value: $("gh-pat").value.trim(), updated_at: now }
        ];
        const { error } = await state.sb.from("app_settings").upsert(rows, { onConflict: "key" });
        if (error) {
            showToast(`Lỗi lưu cấu hình GitHub: ${error.message}`, true);
            return;
        }
        await loadGhSettings();
        showToast("Đã lưu cấu hình GitHub Actions!");
        fetchLatestGithubRunStatus();
    });

    const GH_BOOT_AND_SYNC_SEC = 45; // 25s GitHub runner boot/checkout + 20s login & sync
    let _ghRunningPollTimer = null;

    function getActionEtaStorageKey() {
        const uid = (state.user && state.user.id) ? state.user.id : "anon";
        return `nro_action_eta_${uid}`;
    }

    function saveActionEta(estSec, mode) {
        try {
            localStorage.setItem(getActionEtaStorageKey(), JSON.stringify({
                startedAt: Date.now(),
                estSec: Math.max(30, Math.round(Number(estSec) || 60)),
                mode: String(mode || "normal")
            }));
        } catch (_e) {}
    }

    function loadActionEta() {
        try {
            const raw = localStorage.getItem(getActionEtaStorageKey());
            return raw ? JSON.parse(raw) : null;
        } catch (_e) {
            return null;
        }
    }

    function clearActionEta() {
        try { localStorage.removeItem(getActionEtaStorageKey()); } catch (_e) {}
    }

    function estimateWorkflowDurationSec(inputs = {}) {
        const mode = String(inputs.mode || "normal").trim().toLowerCase();
        const acc = getActiveAccount();

        if (mode === "check_sp") return 45;
        if (mode === "claim_free_sp") return 40;
        if (mode === "claim_daily") return 45;
        if (mode === "claim_daily_missions") return 42;
        if (mode === "buy_gold" || mode === "buy_sp_only") return 38;
        if (mode === "arena_normal" || mode === "arena_limited" || mode === "arena_kage") return 48;
        if (mode === "arena_all") return 55;

        if (mode === "sweep_san_bat") return GH_BOOT_AND_SYNC_SEC + 18;
        if (mode === "sweep_thi_luyen") return GH_BOOT_AND_SYNC_SEC + 28;
        if (mode === "sweep_vi_thu") return GH_BOOT_AND_SYNC_SEC + 22;
        if (mode === "sweep_tranh_ba") return GH_BOOT_AND_SYNC_SEC + 48;
        if (mode === "sweep_all") return GH_BOOT_AND_SYNC_SEC + 115;

        if (mode === "custom_tasks") {
            const keys = String(inputs.sweep_tasks || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
            const mapSec = {
                san_bat: 18,
                thi_luyen: 28,
                vi_thu: 22,
                tranh_ba: 48,
                arena: 28,
                arena_normal: 12,
                arena_limited: 12,
                arena_kage: 14
            };
            let sec = GH_BOOT_AND_SYNC_SEC;
            keys.forEach((k, idx) => {
                sec += (mapSec[k] || 15);
                if (idx > 0) sec += 3;
            });
            return sec;
        }

        if (mode === "ninja_mission") {
            let count = 5;
            let useGold = false;
            for (const part of String(inputs.sweep_tasks || "").split(",")) {
                const [k, v] = part.split("=").map((s) => String(s || "").trim().toLowerCase());
                if (k === "count") count = Math.max(1, Math.min(25, Number(v) || 5));
                if (k === "gold") useGold = (v === "1" || v === "true");
            }
            const secPerMission = useGold ? 16 : 14;
            return GH_BOOT_AND_SYNC_SEC + count * secPerMission;
        }

        if (mode === "lucky_wheel") {
            let count = 10;
            for (const part of String(inputs.sweep_tasks || "").split(",")) {
                const [k, v] = part.split("=").map((s) => String(s || "").trim().toLowerCase());
                if (k === "count") count = Math.max(1, Math.min(30, Number(v) || 10));
            }
            return Math.round(GH_BOOT_AND_SYNC_SEC + count * 1.4);
        }

        if (mode === "ninja_school") {
            let count = 50;
            for (const part of String(inputs.sweep_tasks || "").split(",")) {
                const [k, v] = part.split("=").map((s) => String(s || "").trim().toLowerCase());
                if (k === "count") count = Math.max(1, Math.min(100, Number(v) || 50));
            }
            return Math.round(GH_BOOT_AND_SYNC_SEC + count * 1.0);
        }

        if (mode === "afk_daily") {
            const raw = String(inputs.sweep_tasks || "").toLowerCase();
            if (raw.includes("guild_war_boss")) return GH_BOOT_AND_SYNC_SEC + 90;
            if (raw.includes("morning_daily")) return GH_BOOT_AND_SYNC_SEC + 480;
            if (raw.includes("final_sweep")) return GH_BOOT_AND_SYNC_SEC + 900;
            return GH_BOOT_AND_SYNC_SEC + 680;
        }

        if (mode === "noel_event") return 38;

        // hunt_only hoặc normal (dựa trên SP hiện tại + SP mua thêm: thực tế 2.0s/SP cho hunt_only, 2.35s/SP cho normal)
        const buyCount = Math.max(0, Number(inputs.buy_sp_count) || 0);
        const calc = computeBuySpPreview(acc, buyCount, 8);
        const totalSp = Math.max(0, Number(calc.totalSp) || 0);
        const ratePerSp = mode === "hunt_only" ? 2.0 : 2.35;
        const extraArena = mode === "normal" ? 20 : 0;
        return Math.round(GH_BOOT_AND_SYNC_SEC + extraArena + totalSp * ratePerSp);
    }

    function formatTimeHHMM(ms) {
        const d = new Date(ms);
        const hh = String(d.getHours()).padStart(2, "0");
        const mm = String(d.getMinutes()).padStart(2, "0");
        return `${hh}:${mm}`;
    }

    function renderRunningEtaPill(anchorStartMs, estSec) {
        const pill = $("gh-run-status-pill");
        if (!pill) return;
        const endMs = anchorStartMs + estSec * 1000;
        const remSec = Math.round((endMs - Date.now()) / 1000);
        const endStr = formatTimeHHMM(endMs);

        pill.classList.remove("hidden", "badge-done", "badge-pending", "badge-err", "badge-off");
        pill.classList.add("badge-pending");
        if (remSec > 45) {
            const remMin = Math.max(1, Math.round(remSec / 60));
            pill.textContent = `Actions: Đang chạy (ước tính ${remMin}p - ${endStr})`;
        } else if (remSec > 0) {
            pill.textContent = `Actions: Đang chạy (<1p - ${endStr})`;
        } else {
            pill.textContent = `Actions: Đang chạy (sắp xong - ~${endStr})`;
        }
    }

    function stopGhRunningPoll() {
        if (_ghRunningPollTimer) {
            clearInterval(_ghRunningPollTimer);
            _ghRunningPollTimer = null;
        }
    }

    function ensureGhRunningPoll() {
        if (_ghRunningPollTimer) return;
        _ghRunningPollTimer = setInterval(() => {
            fetchLatestGithubRunStatus();
        }, 15000);
    }

    async function triggerGithubWorkflow(inputs) {
        if (!state.sb) throw new Error("Chưa kết nối Supabase!");
        const estSec = estimateWorkflowDurationSec(inputs);
        const { data, error } = await state.sb.functions.invoke("github-actions", {
            body: { action: "dispatch", inputs }
        });
        if (error) {
            throw new Error(error.message || "Không gọi được dịch vụ kích hoạt GitHub Actions.");
        }
        if (data && data.error) {
            throw new Error(data.error);
        }
        saveActionEta(estSec, inputs && inputs.mode);
        renderRunningEtaPill(Date.now(), estSec);
        ensureGhRunningPoll();
    }

    async function fetchLatestGithubRunStatus() {
        const pill = $("gh-run-status-pill");
        if (!pill || !state.sb) return;
        try {
            const { data, error } = await state.sb.functions.invoke("github-actions", {
                body: { action: "status" }
            });
            if (error || !data || !data.run) return;
            const run = data.run;

            if (run.status === "in_progress" || run.status === "queued") {
                const runStartMs = Date.parse(run.created_at) || Date.now();
                const saved = loadActionEta();
                let estSec = 0;
                if (saved && saved.estSec > 0 && Math.abs(runStartMs - saved.startedAt) < 180000) {
                    estSec = saved.estSec;
                } else {
                    // Run chạy tự động từ cronjob (không bấm từ trình duyệt này) -> ước tính theo SP hiện có
                    estSec = estimateWorkflowDurationSec({ mode: "normal", buy_sp_count: "0" });
                }
                renderRunningEtaPill(runStartMs, estSec);
                ensureGhRunningPoll();
            } else {
                stopGhRunningPoll();
                clearActionEta();
                pill.classList.remove("hidden", "badge-done", "badge-pending", "badge-err", "badge-off");
                if (run.conclusion === "success") {
                    pill.classList.add("badge-done");
                    pill.textContent = "Actions: Hoàn tất";
                } else {
                    pill.classList.add("badge-err");
                    pill.textContent = `Actions: ${run.conclusion || run.status}`;
                }
            }
        } catch (_e) {}
    }

    $("btn-check-sp").addEventListener("click", async () => {
        const acc = getActiveAccount();
        if (!acc) return;

        const btn = $("btn-check-sp");
        const syncNinjaBtn = $("btn-sync-ninjas");
        const note = $("action-progress-note");
        const prevCheckedAt = acc.last_checked_at || "";

        btn.disabled = true;
        btn.textContent = "Đang kiểm tra...";
        if (syncNinjaBtn) {
            syncNinjaBtn.disabled = true;
            syncNinjaBtn.textContent = "Đang đồng bộ...";
        }
        note.textContent = "Đã gửi yêu cầu kiểm tra tới GitHub Actions — đang đợi kết quả (thường mất ~15-25 giây)...";
        note.classList.remove("hidden");

        try {
            await triggerGithubWorkflow({
                mode: "check_sp",
                target_account_id: acc.id,
                buy_sp_count: "0",
                force_plunder: false
            });
            showToast(`Đã gửi lệnh kiểm tra SP cho [${acc.label}]!`);

            clearInterval(state.checkingPollTimer);
            let tries = 0;
            state.checkingPollTimer = setInterval(async () => {
                tries++;
                fetchLatestGithubRunStatus();
                const { data } = await state.sb.from("game_accounts").select("*").eq("id", acc.id).single();
                if (data && data.last_checked_at && data.last_checked_at !== prevCheckedAt) {
                    clearInterval(state.checkingPollTimer);
                    state.rankingSimResults = Object.create(null);
                    state.rankingLoadedCacheKey = "";
                    state.rankingWorkerSyncedKeys = [];
                    state.rankingQueue = [];
                    await Promise.all([loadAccounts(), loadTargets(), loadGhSettings(), loadArenaTop20Entries()]);
                    renderActionCenter();
                    renderNinjaTab();
                    btn.disabled = false;
                    btn.textContent = "Kiểm tra";
                    if (syncNinjaBtn) {
                        syncNinjaBtn.disabled = false;
                        syncNinjaBtn.textContent = "Đồng bộ";
                    }
                    note.classList.add("hidden");
                    const st = data.last_arena_stats;
                    const arenaNote = st && st.normal
                        ? ` • Thường (${st.normal.total}/20), GH (${st.limited.total}/20), Kage (${st.kage.total}/20)`
                        : "";
                    const dw = data.last_daily_events;
                    const dailyNote = dw && Number(dw.claimable_count) > 0
                        ? ` • ${dw.claimable_count} Phúc Lợi chờ nhận`
                        : "";
                    const dmCount = dw && dw.daily_missions ? (Number(dw.daily_missions.claimable_count) || 0) : 0;
                    const missionNote = dmCount > 0 ? ` • ${dmCount} Nhiệm vụ chờ nhận` : "";
                    const goldStr = (Number(data.last_gold) || 0).toLocaleString("vi-VN");
                    showToast(`Đã cập nhật: ${data.last_sp} SP • ${goldStr} Vàng${arenaNote}${dailyNote}${missionNote}!`);
                    return;
                }
                if (tries >= 24) {
                    clearInterval(state.checkingPollTimer);
                    btn.disabled = false;
                    btn.textContent = "Kiểm tra";
                    if (syncNinjaBtn) {
                        syncNinjaBtn.disabled = false;
                        syncNinjaBtn.textContent = "Đồng bộ";
                    }
                    note.textContent = "Hết thời gian chờ tự động — bạn có thể bấm Làm mới sau vài giây.";
                }
            }, 3000);
        } catch (err) {
            showToast(err.message, true);
            btn.disabled = false;
            btn.textContent = "Kiểm tra";
            note.classList.add("hidden");
        }
    });

    $("btn-run-action").addEventListener("click", async () => {
        const acc = getActiveAccount();
        const onlyActive = $("chk-only-active-acc").checked;
        const forcePlunder = $("chk-force-plunder").checked;
        const buyCount = Math.max(0, Number($("buy-sp-count").value) || 0);

        if ((onlyActive || buyCount > 0) && !acc) {
            showToast("Vui lòng chọn 1 tài khoản game trước!", true);
            return;
        }

        const spPerFrag = Math.max(1, Number($("sp-per-frag-input").value) || 8);
        const calc = computeBuySpPreview(acc, buyCount, spPerFrag);
        if (calc.actualCount > 0) {
            const ok = confirm(`Xác nhận mua ${calc.actualCount} lượt Thể Lực (+${calc.addedSp} SP, tốn ${calc.kcCost} KC) cho [${acc.label}] rồi chạy săn mảnh?`);
            if (!ok) return;
        }

        const btn = $("btn-run-action");
        btn.disabled = true;
        try {
            await triggerGithubWorkflow({
                mode: forcePlunder ? "normal" : "hunt_only",
                target_account_id: (onlyActive || calc.actualCount > 0) ? acc.id : "",
                buy_sp_count: String(calc.actualCount),
                force_plunder: Boolean(forcePlunder)
            });
            $("buy-sp-count").value = "0";
            updateSpCalculator();
            showToast("Đã kích hoạt GitHub Actions chạy thành công!");
            setTimeout(fetchLatestGithubRunStatus, 3000);
        } catch (err) {
            showToast(err.message, true);
        } finally {
            btn.disabled = false;
        }
    });

    $("btn-run-arena").addEventListener("click", async () => {
        const acc = getActiveAccount();
        const onlyActive = $("chk-only-active-acc").checked;

        if (onlyActive && !acc) {
            showToast("Vui lòng chọn 1 tài khoản game trước!", true);
            return;
        }
        if (onlyActive && getTodayArenaStatus(acc).allDone) {
            showToast("Cả 3 Đấu Trường của tài khoản này đã đạt 20/20 hôm nay!", true);
            return;
        }

        const targetDesc = onlyActive ? `[${acc.label}]` : "tất cả tài khoản đang bật";
        if (!confirm(`Đánh 1 lượt cả 3 Đấu Trường (Thường + Giới Hạn + Kage, ưu tiên đội hình Thủ) cho ${targetDesc}?`)) {
            return;
        }

        const btn = $("btn-run-arena");
        const note = $("action-progress-note");
        btn.disabled = true;
        try {
            await triggerGithubWorkflow({
                mode: "arena_all",
                target_account_id: onlyActive ? acc.id : "",
                buy_sp_count: "0",
                force_plunder: false
            });
            note.textContent = `Đã gửi lệnh đánh 3 Đấu Trường cho ${targetDesc}! Kết quả từng đấu trường sẽ hiện trong tab Lịch sử Hoạt động.`;
            note.classList.remove("hidden");
            showToast("Đã kích hoạt Đánh 3 Đấu Trường!");
            setTimeout(fetchLatestGithubRunStatus, 3000);
        } catch (err) {
            showToast(err.message, true);
        } finally {
            btn.disabled = false;
        }
    });

    // =========================================================
    // TAB CÀN QUÉT HÀNG NGÀY (MULTI-SELECT + CHẠY / CHẠY TẤT CẢ)
    // =========================================================
    const SWEEP_TASK_ORDER = ["san_bat", "thi_luyen", "vi_thu", "tranh_ba", "arena_normal", "arena_limited", "arena_kage"];
    const SWEEP_TASK_NAMES = {
        san_bat: "Rừng Săn Bắt",
        thi_luyen: "Thí Luyện",
        vi_thu: "Vĩ Thú",
        tranh_ba: "Tranh Bá",
        arena_normal: "Đấu Trường Thường",
        arena_limited: "Đấu Trường Giới Hạn",
        arena_kage: "Lôi Đài Kage"
    };
    const selectedSweepSet = new Set();

    function syncSweepSelectionUI() {
        const acc = getActiveAccount();
        const onlyActive = $("chk-sweep-only-active") ? $("chk-sweep-only-active").checked : true;
        const arenaDone = onlyActive ? getTodayArenaStatus(acc) : { normal: false, limited: false, kage: false };
        const arenaMaxMap = {
            arena_normal: arenaDone.normal,
            arena_limited: arenaDone.limited,
            arena_kage: arenaDone.kage
        };

        for (const k of Object.keys(arenaMaxMap)) {
            if (arenaMaxMap[k]) selectedSweepSet.delete(k);
        }

        const count = selectedSweepSet.size;
        $("sweep-selected-count").textContent = String(count);

        const runBtn = $("btn-run-selected-sweeps");
        runBtn.disabled = count === 0;
        runBtn.textContent = count > 0 ? `Chạy (${count})` : "Chạy";

        const clearBtn = $("btn-clear-sweep-selected");
        if (count > 0) {
            clearBtn.classList.remove("hidden");
        } else {
            clearBtn.classList.add("hidden");
        }

        document.querySelectorAll("[data-sweep-task]").forEach((tile) => {
            const key = tile.dataset.sweepTask;
            const isMaxed = Boolean(arenaMaxMap[key]);
            tile.disabled = isMaxed;
            tile.classList.toggle("arena-maxed", isMaxed);
            const isSel = !isMaxed && selectedSweepSet.has(key);
            tile.classList.toggle("selected", isSel);
            const pill = tile.querySelector(".sweep-check-pill");
            if (pill) pill.textContent = isMaxed ? "Đã đủ 20/20" : (isSel ? "✓ Đã chọn" : "Chạm để chọn");
        });
    }

    document.querySelectorAll("[data-sweep-task]").forEach((tile) => {
        tile.addEventListener("click", () => {
            if (tile.disabled) return;
            const key = tile.dataset.sweepTask;
            if (!key) return;
            if (selectedSweepSet.has(key)) {
                selectedSweepSet.delete(key);
            } else {
                selectedSweepSet.add(key);
            }
            syncSweepSelectionUI();
        });
    });

    $("btn-clear-sweep-selected").addEventListener("click", () => {
        selectedSweepSet.clear();
        syncSweepSelectionUI();
    });

    async function dispatchSweepJob({ mode, sweepTasksCsv = "", labelDesc }) {
        const onlyActive = $("chk-sweep-only-active").checked;
        const acc = getActiveAccount();

        if (onlyActive && !acc) {
            showToast("Vui lòng chọn 1 tài khoản game trước!", true);
            return false;
        }

        const targetDesc = onlyActive ? `[${acc.label}]` : "tất cả tài khoản đang bật";
        if (!confirm(`Kích hoạt "${labelDesc}" cho ${targetDesc}?`)) return false;

        const controls = [
            $("btn-run-selected-sweeps"),
            $("btn-run-sweep-all"),
            $("btn-clear-sweep-selected"),
            ...document.querySelectorAll("[data-sweep-task]")
        ];
        controls.forEach((el) => { if (el) el.disabled = true; });
        const note = $("sweep-status-note");

        try {
            const inputs = {
                mode,
                target_account_id: onlyActive ? acc.id : "",
                buy_sp_count: "0",
                force_plunder: false
            };
            if (sweepTasksCsv) {
                inputs.sweep_tasks = sweepTasksCsv;
            }
            await triggerGithubWorkflow(inputs);
            note.textContent = `Đã gửi lệnh "${labelDesc}" cho ${targetDesc} tới GitHub Actions! Kết quả sẽ được ghi trong tab Lịch sử Hoạt động sau khi chạy xong.`;
            note.classList.remove("hidden");
            showToast(`Đã kích hoạt: ${labelDesc}!`);
            setTimeout(fetchLatestGithubRunStatus, 3000);
            return true;
        } catch (err) {
            showToast(err.message, true);
            return false;
        } finally {
            controls.forEach((el) => { if (el) el.disabled = false; });
            syncSweepSelectionUI();
        }
    }

    $("btn-run-selected-sweeps").addEventListener("click", async () => {
        const orderedKeys = SWEEP_TASK_ORDER.filter((k) => selectedSweepSet.has(k));
        if (orderedKeys.length === 0) return;

        const labelNames = orderedKeys.map((k) => SWEEP_TASK_NAMES[k] || k).join(" + ");
        const ok = await dispatchSweepJob({
            mode: "custom_tasks",
            sweepTasksCsv: orderedKeys.join(","),
            labelDesc: labelNames
        });
        if (ok) {
            selectedSweepSet.clear();
            syncSweepSelectionUI();
        }
    });

    $("btn-run-sweep-all").addEventListener("click", async () => {
        await dispatchSweepJob({
            mode: "sweep_all",
            labelDesc: "Càn Quét Tất Cả (Rừng + Thí Luyện + Vĩ Thú + Tranh Bá)"
        });
    });

    // =========================================================
    // NHIỆM VỤ NINJA (BÊN DƯỚI CÀN QUÉT — CHỈ VƯỢT ẢI A / S)
    // =========================================================
    function getTodayNinjaMissionStats() {
        const acc = getActiveAccount();
        const stats = acc && acc.last_arena_stats && typeof acc.last_arena_stats === "object" ? acc.last_arena_stats : null;
        const isToday = Boolean(stats && stats.date_vn === getTodayVnDateKey());
        const m = (isToday && stats.activities && stats.activities.ninja_mission) ? stats.activities.ninja_mission : null;
        if (!m) {
            return { synced: false, todayCount: 0, totalCount: 25, remain: 25, goldRefreshCount: 0, maxGoldRefresh: 20 };
        }
        const totalCount = Math.max(1, Number(m.totalCount) || 25);
        const todayCount = Math.min(totalCount, Math.max(0, Number(m.todayCount) || 0));
        return {
            synced: true,
            todayCount,
            totalCount,
            remain: Math.max(0, totalCount - todayCount),
            goldRefreshCount: Number(m.goldRefreshCount) || 0,
            maxGoldRefresh: Number(m.maxGoldRefresh) || 20
        };
    }

    function syncNinjaMissionUI() {
        const inp = $("mission-count-input");
        const pill = $("mission-count-pill");
        const donePill = $("mission-done-pill");
        const subEl = $("mission-live-sub");
        const btn = $("btn-run-ninja-mission");
        if (!inp) return;

        const m = getTodayNinjaMissionStats();
        inp.max = String(Math.max(1, m.remain));

        if (donePill) {
            donePill.textContent = m.synced ? `Đã làm ${m.todayCount}/${m.totalCount}` : `Chưa đồng bộ (--/${m.totalCount})`;
            donePill.className = (m.synced && m.remain === 0) ? "badge badge-done" : "badge badge-off";
        }
        if (subEl) {
            subEl.textContent = m.synced
                ? `Hôm nay đã làm ${m.todayCount}/${m.totalCount} ải (còn ${m.remain} lượt) • Làm mới Vàng: ${m.goldRefreshCount}/${m.maxGoldRefresh}`
                : "Bấm Kiểm tra để đồng bộ số lượt đã làm hôm nay • Chỉ đánh A / S";
        }

        if (m.synced && m.remain <= 0) {
            inp.value = "0";
            if (pill) {
                pill.textContent = `${m.totalCount}/${m.totalCount} (Xong)`;
                pill.className = "badge badge-done";
            }
            if (btn) {
                btn.disabled = true;
                btn.textContent = `Đã hoàn thành ${m.totalCount}/${m.totalCount} hôm nay`;
            }
            return;
        }

        const maxAdd = Math.max(1, m.remain);
        const addCount = Math.max(1, Math.min(maxAdd, Number(inp.value) || Math.min(5, maxAdd)));
        inp.value = String(addCount);
        const projected = Math.min(m.totalCount, m.todayCount + addCount);

        if (pill) {
            pill.textContent = m.synced
                ? `${m.todayCount} → ${projected} / ${m.totalCount}`
                : `+${addCount} / ${m.totalCount}`;
            pill.className = "badge badge-info";
        }
        if (btn) {
            btn.disabled = false;
            btn.textContent = m.synced
                ? `Chạy thêm +${addCount} ải (${m.todayCount} → ${projected}/${m.totalCount})`
                : `Chạy Nhiệm Vụ Ninja (+${addCount} ải)`;
        }
    }

    if ($("btn-mission-dec")) {
        $("btn-mission-dec").addEventListener("click", () => {
            const inp = $("mission-count-input");
            if (!inp) return;
            inp.value = String(Math.max(1, (Number(inp.value) || 1) - 1));
            syncNinjaMissionUI();
        });
    }

    if ($("btn-mission-inc")) {
        $("btn-mission-inc").addEventListener("click", () => {
            const inp = $("mission-count-input");
            if (!inp) return;
            const m = getTodayNinjaMissionStats();
            const maxAdd = Math.max(1, m.remain);
            inp.value = String(Math.min(maxAdd, (Number(inp.value) || 0) + 1));
            syncNinjaMissionUI();
        });
    }

    if ($("mission-count-input")) {
        $("mission-count-input").addEventListener("input", syncNinjaMissionUI);
        syncNinjaMissionUI();
    }

    if ($("btn-run-ninja-mission")) {
        $("btn-run-ninja-mission").addEventListener("click", async () => {
            const onlyActive = $("chk-sweep-only-active") ? $("chk-sweep-only-active").checked : true;
            const acc = getActiveAccount();
            if (onlyActive && !acc) {
                showToast("Vui lòng chọn 1 tài khoản game trước!", true);
                return;
            }

            const m = getTodayNinjaMissionStats();
            if (m.synced && m.remain <= 0) {
                showToast(`Hôm nay đã hoàn thành đủ ${m.totalCount}/${m.totalCount} Nhiệm Vụ Ninja rồi!`, true);
                return;
            }

            const count = Math.max(1, Math.min(Math.max(1, m.remain), Number($("mission-count-input").value) || 1));
            const projected = Math.min(m.totalCount, m.todayCount + count);
            const useGold = Boolean($("chk-mission-refresh-gold") && $("chk-mission-refresh-gold").checked);
            const useStone = Boolean($("chk-mission-refresh-stone") && $("chk-mission-refresh-stone").checked);
            const refreshDesc = [
                useGold ? "Vàng (50k)" : "",
                useStone ? "KC (30)" : ""
            ].filter(Boolean).join(" + ") || "Không làm mới";

            const targetDesc = onlyActive ? `[${acc.label}]` : "tất cả tài khoản đang bật";
            const ok = confirm(
                `Chạy thêm +${count} ải Nhiệm Vụ Ninja (${m.todayCount} → ${projected}/${m.totalCount}) cho ${targetDesc}?\n` +
                `• Chỉ đánh độ khó A hoặc S\n` +
                `• Auto làm mới khi gặp D/C/B: ${refreshDesc}`
            );
            if (!ok) return;

            const btn = $("btn-run-ninja-mission");
            const note = $("mission-status-note");
            btn.disabled = true;
            btn.textContent = "Đang gửi lệnh...";

            try {
                const payloadStr = `count=${count},gold=${useGold ? 1 : 0},stone=${useStone ? 1 : 0}`;
                await triggerGithubWorkflow({
                    mode: "ninja_mission",
                    target_account_id: onlyActive ? acc.id : "",
                    buy_sp_count: "0",
                    buy_gold_count: "0",
                    force_plunder: false,
                    sweep_tasks: payloadStr
                });
                if (note) {
                    note.textContent = `Đã gửi lệnh chạy thêm +${count} ải Nhiệm Vụ Ninja (${m.todayCount} → ${projected}/${m.totalCount} • Làm mới: ${refreshDesc}) cho ${targetDesc}!`;
                    note.classList.remove("hidden");
                }
                showToast(`Đã kích hoạt Nhiệm Vụ Ninja (+${count} ải)!`);
                setTimeout(fetchLatestGithubRunStatus, 3000);
            } catch (err) {
                showToast(err.message, true);
            } finally {
                btn.disabled = false;
                syncNinjaMissionUI();
            }
        });
    }

    // =========================================================
    // VÒNG QUAY (BÊN DƯỚI NHIỆM VỤ NINJA — 30 LƯỢT/NGÀY, DELAY 1s)
    // =========================================================
    function getTodayLuckyWheelStats() {
        const acc = getActiveAccount();
        const raw = acc && acc.last_lucky_spin && typeof acc.last_lucky_spin === "object" ? acc.last_lucky_spin : null;
        const todayKey = getTodayVnDateKey();
        if (!raw || raw.date_vn !== todayKey) {
            return { used: 0, max: 30, remain: 30, items: [], updatedAt: null };
        }
        const max = Math.max(1, Number(raw.max) || 30);
        const used = Math.min(max, Math.max(0, Number(raw.used) || 0));
        return {
            used,
            max,
            remain: Math.max(0, max - used),
            items: Array.isArray(raw.items) ? raw.items : [],
            updatedAt: raw.updated_at || null
        };
    }

    function renderLuckyWheelSection() {
        const inp = $("lucky-count-input");
        const donePill = $("lucky-done-pill");
        const countPill = $("lucky-count-pill");
        const btn = $("btn-run-lucky-wheel");
        const listEl = $("lucky-rewards-list");
        const dateEl = $("lucky-log-date");
        if (!inp) return;

        const st = getTodayLuckyWheelStats();
        inp.max = String(Math.max(1, st.remain));

        if (donePill) {
            donePill.textContent = `${st.used}/${st.max} lượt`;
            donePill.className = st.remain <= 0 ? "badge badge-done" : "badge badge-off";
        }
        if (dateEl) {
            dateEl.textContent = st.updatedAt ? formatDate(st.updatedAt) : getTodayVnDateKey();
        }
        if (listEl) {
            if (!st.items.length) {
                listEl.innerHTML = `<div class="lucky-log-empty">Chưa có vật phẩm quay hôm nay.</div>`;
            } else {
                listEl.innerHTML = st.items.map((it) => `
                    <div class="lucky-log-row">
                        <span class="lucky-log-name">${escapeHtml(it.name || "Vật phẩm")}</span>
                        <span class="lucky-log-qty">×${(Number(it.qty) || 1).toLocaleString("vi-VN")}</span>
                    </div>
                `).join("");
            }
        }

        if (st.remain <= 0) {
            inp.value = "0";
            if (countPill) {
                countPill.textContent = `${st.max}/${st.max} (Xong)`;
                countPill.className = "badge badge-done";
            }
            if (btn) {
                btn.disabled = true;
                btn.textContent = `Đã quay đủ ${st.max}/${st.max} lượt hôm nay`;
            }
            return;
        }

        const addCount = Math.max(1, Math.min(st.remain, Number(inp.value) || Math.min(10, st.remain)));
        inp.value = String(addCount);
        const projected = Math.min(st.max, st.used + addCount);
        if (countPill) {
            countPill.textContent = `${st.used} → ${projected} / ${st.max}`;
            countPill.className = "badge badge-info";
        }
        if (btn) {
            btn.disabled = false;
            btn.textContent = `Quay Vòng Quay (+${addCount} lượt)`;
        }
    }

    if ($("btn-lucky-dec")) {
        $("btn-lucky-dec").addEventListener("click", () => {
            const inp = $("lucky-count-input");
            if (!inp) return;
            inp.value = String(Math.max(1, (Number(inp.value) || 1) - 1));
            renderLuckyWheelSection();
        });
    }

    if ($("btn-lucky-inc")) {
        $("btn-lucky-inc").addEventListener("click", () => {
            const inp = $("lucky-count-input");
            if (!inp) return;
            const st = getTodayLuckyWheelStats();
            inp.value = String(Math.min(Math.max(1, st.remain), (Number(inp.value) || 0) + 1));
            renderLuckyWheelSection();
        });
    }

    if ($("lucky-count-input")) {
        $("lucky-count-input").addEventListener("input", renderLuckyWheelSection);
        renderLuckyWheelSection();
    }

    if ($("btn-run-lucky-wheel")) {
        $("btn-run-lucky-wheel").addEventListener("click", async () => {
            const onlyActive = $("chk-sweep-only-active") ? $("chk-sweep-only-active").checked : true;
            const acc = getActiveAccount();
            if (onlyActive && !acc) {
                showToast("Vui lòng chọn 1 tài khoản game trước!", true);
                return;
            }
            const st = getTodayLuckyWheelStats();
            if (st.remain <= 0) {
                showToast(`Hôm nay đã quay đủ ${st.max}/${st.max} lượt rồi!`, true);
                return;
            }
            const count = Math.max(1, Math.min(st.remain, Number($("lucky-count-input").value) || 1));
            const projected = Math.min(st.max, st.used + count);
            const targetDesc = onlyActive ? `[${acc.label}]` : "tất cả tài khoản đang bật";

            if (!confirm(`Quay Vòng Quay +${count} lượt (${st.used} → ${projected}/${st.max}) cho ${targetDesc}?`)) return;

            const btn = $("btn-run-lucky-wheel");
            const note = $("lucky-status-note");
            btn.disabled = true;
            btn.textContent = "Đang gửi lệnh...";

            try {
                await triggerGithubWorkflow({
                    mode: "lucky_wheel",
                    target_account_id: onlyActive ? acc.id : "",
                    buy_sp_count: "0",
                    buy_gold_count: "0",
                    force_plunder: false,
                    sweep_tasks: `count=${count},luckyId=9002,tab=2`
                });
                if (note) {
                    note.textContent = `Đã gửi lệnh Quay Vòng Quay (+${count} lượt) cho ${targetDesc}! Vật phẩm quay được sẽ hiện ngay bên dưới khi chạy xong.`;
                    note.classList.remove("hidden");
                }
                showToast(`Đã kích hoạt Vòng Quay (+${count} lượt)!`);
                setTimeout(fetchLatestGithubRunStatus, 3000);
            } catch (err) {
                showToast(err.message, true);
            } finally {
                btn.disabled = false;
                renderLuckyWheelSection();
            }
        });
    }

    // =========================================================
    // HỌC VIỆN BÍ KÍP NINJA (SCHOOL1 — 10.000 VÀNG/LẦN, MẶC ĐỊNH 50 LẦN)
    // =========================================================
    const SCHOOL1_GOLD_COST = 10000;
    const SCHOOL_GOAL_TARGET = 50;

    function getTodayNinjaSchoolStats() {
        const acc = getActiveAccount();
        const dw = acc && acc.last_daily_events && typeof acc.last_daily_events === "object" ? acc.last_daily_events : null;
        const todayKey = getTodayVnDateKey();
        const isToday = Boolean(dw && dw.date_vn === todayKey);
        const groups = (isToday && Array.isArray(dw.groups)) ? dw.groups : [];
        const schoolGroup = groups.find((g) => g && (Number(g.kind) === 1010 || /học viện/i.test(String(g.title || ""))));

        if (!schoolGroup || !Array.isArray(schoolGroup.items) || schoolGroup.items.length === 0) {
            return { synced: false, doneToday: 0, targetMax: SCHOOL_GOAL_TARGET, remainTo50: SCHOOL_GOAL_TARGET };
        }
        let doneToday = 0;
        let targetMax = SCHOOL_GOAL_TARGET;
        for (const it of schoolGroup.items) {
            const p = Number(it && it.process) || 0;
            const t = Number(it && it.target) || 0;
            if (p > doneToday) doneToday = p;
            if (t > targetMax) targetMax = t;
        }
        return {
            synced: true,
            doneToday,
            targetMax,
            remainTo50: Math.max(0, SCHOOL_GOAL_TARGET - doneToday)
        };
    }

    function renderNinjaSchoolSection() {
        const inp = $("school-count-input");
        const donePill = $("school-done-pill");
        const costPill = $("school-cost-pill");
        const subEl = $("school-live-sub");
        const btn = $("btn-run-ninja-school");
        const remainChip = $("btn-school-preset-remain");
        if (!inp) return;

        const st = getTodayNinjaSchoolStats();
        const count = Math.max(1, Math.min(100, Number(inp.value) || SCHOOL_GOAL_TARGET));
        inp.value = String(count);

        const totalGold = count * SCHOOL1_GOLD_COST;
        const goldStr = totalGold.toLocaleString("vi-VN");
        const acc = getActiveAccount();
        const curGold = acc ? (Number(acc.last_gold) || 0) : 0;
        const lowGold = Boolean(acc && curGold > 0 && curGold < totalGold);

        if (donePill) {
            if (!st.synced) {
                donePill.textContent = "Mốc 50 lần";
                donePill.className = "badge badge-off";
            } else if (st.doneToday >= SCHOOL_GOAL_TARGET) {
                donePill.textContent = `Đã học ${st.doneToday}/${st.targetMax} ✓`;
                donePill.className = "badge badge-done";
            } else {
                donePill.textContent = `Đã học ${st.doneToday}/${st.targetMax}`;
                donePill.className = "badge badge-off";
            }
        }

        if (subEl) {
            if (st.synced) {
                subEl.textContent = st.remainTo50 > 0
                    ? `Hôm nay đã học ${st.doneToday}/${st.targetMax} lần (còn ${st.remainTo50} lần để đủ mốc 50) • school1 10.000 Vàng/lần`
                    : `Hôm nay đã đạt ${st.doneToday}/${st.targetMax} lần (đủ mốc 50) • Vào tab Phúc Lợi để nhận thưởng`;
            } else {
                subEl.textContent = "Giáo trình cơ bản (school1) • Không tốn SP / KC • Tối ưu nhiệm vụ 50 lần";
            }
        }

        if (costPill) {
            const proj = st.synced ? ` • ${st.doneToday} → ${st.doneToday + count}` : "";
            costPill.textContent = `${goldStr} Vàng${proj}`;
            costPill.className = lowGold ? "badge badge-err" : "badge badge-info";
        }

        if (remainChip) {
            if (st.synced && st.remainTo50 > 0) {
                remainChip.disabled = false;
                remainChip.textContent = `Đủ 50 (+${st.remainTo50})`;
            } else if (st.synced && st.remainTo50 === 0) {
                remainChip.disabled = true;
                remainChip.textContent = "Đủ 50 ✓";
            } else {
                remainChip.disabled = false;
                remainChip.textContent = "Đủ mốc 50";
            }
        }

        document.querySelectorAll("[data-school-preset]").forEach((chip) => {
            const p = chip.dataset.schoolPreset;
            const targetVal = p === "remain" ? (st.synced ? st.remainTo50 : SCHOOL_GOAL_TARGET) : Number(p);
            chip.classList.toggle("is-active", !chip.disabled && targetVal > 0 && targetVal === count);
        });

        if (btn) {
            btn.textContent = `Học Bí Kíp ${count} lần (${goldStr} Vàng)`;
        }
    }

    if ($("btn-school-dec")) {
        $("btn-school-dec").addEventListener("click", () => {
            const inp = $("school-count-input");
            if (!inp) return;
            inp.value = String(Math.max(1, (Number(inp.value) || 1) - 1));
            renderNinjaSchoolSection();
        });
    }

    if ($("btn-school-inc")) {
        $("btn-school-inc").addEventListener("click", () => {
            const inp = $("school-count-input");
            if (!inp) return;
            inp.value = String(Math.min(100, (Number(inp.value) || 0) + 1));
            renderNinjaSchoolSection();
        });
    }

    if ($("school-count-input")) {
        $("school-count-input").addEventListener("input", renderNinjaSchoolSection);
        renderNinjaSchoolSection();
    }

    document.querySelectorAll("[data-school-preset]").forEach((chip) => {
        chip.addEventListener("click", () => {
            const inp = $("school-count-input");
            if (!inp || chip.disabled) return;
            const p = chip.dataset.schoolPreset;
            if (p === "remain") {
                const st = getTodayNinjaSchoolStats();
                inp.value = String(Math.max(1, st.synced ? st.remainTo50 : SCHOOL_GOAL_TARGET));
            } else {
                inp.value = String(Math.max(1, Math.min(100, Number(p) || SCHOOL_GOAL_TARGET)));
            }
            renderNinjaSchoolSection();
        });
    });

    if ($("btn-run-ninja-school")) {
        $("btn-run-ninja-school").addEventListener("click", async () => {
            const onlyActive = $("chk-sweep-only-active") ? $("chk-sweep-only-active").checked : true;
            const acc = getActiveAccount();
            if (onlyActive && !acc) {
                showToast("Vui lòng chọn 1 tài khoản game trước!", true);
                return;
            }

            const count = Math.max(1, Math.min(100, Number($("school-count-input").value) || SCHOOL_GOAL_TARGET));
            const totalGold = count * SCHOOL1_GOLD_COST;
            const goldStr = totalGold.toLocaleString("vi-VN");
            const targetDesc = onlyActive ? `[${acc.label}]` : "tất cả tài khoản đang bật";
            const lowGoldWarn = (onlyActive && acc && Number(acc.last_gold) > 0 && Number(acc.last_gold) < totalGold)
                ? `\n⚠️ Vàng hiện có (${Number(acc.last_gold).toLocaleString("vi-VN")}) ít hơn dự kiến — tool sẽ tự dừng an toàn khi hết Vàng.`
                : "";

            if (!confirm(
                `Auto học Học Viện Bí Kíp (school1 — 10.000 Vàng/lần) ${count} lần cho ${targetDesc}?\n` +
                `• Tổng chi phí dự kiến: ${goldStr} Vàng (0 SP, 0 KC)${lowGoldWarn}`
            )) {
                return;
            }

            const btn = $("btn-run-ninja-school");
            const note = $("school-status-note");
            const prevCheckedAt = acc ? (acc.last_checked_at || "") : "";
            btn.disabled = true;
            btn.textContent = "Đang gửi lệnh...";

            try {
                await triggerGithubWorkflow({
                    mode: "ninja_school",
                    target_account_id: onlyActive ? acc.id : "",
                    buy_sp_count: "0",
                    buy_gold_count: "0",
                    force_plunder: false,
                    sweep_tasks: `count=${count}`
                });
                if (note) {
                    note.textContent = `Đã gửi lệnh Học Viện Bí Kíp (${count} lần school1 • ${goldStr} Vàng) cho ${targetDesc}! Đang đợi đồng bộ lại Vàng & Phúc Lợi Ngày...`;
                    note.classList.remove("hidden");
                }
                showToast(`Đã kích hoạt Học Viện Bí Kíp (${count} lần school1)!`);
                setTimeout(fetchLatestGithubRunStatus, 3000);

                if (onlyActive && acc) {
                    clearInterval(state.checkingPollTimer);
                    let tries = 0;
                    state.checkingPollTimer = setInterval(async () => {
                        tries++;
                        fetchLatestGithubRunStatus();
                        const { data } = await state.sb.from("game_accounts").select("*").eq("id", acc.id).single();
                        if (data && data.last_checked_at && data.last_checked_at !== prevCheckedAt) {
                            clearInterval(state.checkingPollTimer);
                            await Promise.all([loadAccounts(), loadLogs()]);
                            if (note) note.classList.add("hidden");
                            showToast("Hoàn tất Học Viện Bí Kíp! Đã cập nhật Vàng & Phúc Lợi Ngày.");
                            return;
                        }
                        if (tries >= 45) {
                            clearInterval(state.checkingPollTimer);
                            if (note) note.textContent = "Hết thời gian chờ tự động — bấm Làm mới sau vài giây để xem kết quả.";
                        }
                    }, 3000);
                }
            } catch (err) {
                showToast(err.message, true);
            } finally {
                btn.disabled = false;
                renderNinjaSchoolSection();
            }
        });
    }

    // =========================================================
    // BƠM VÀNG LÍNH THUÊ GUILD (WORKFLOW RIÊNG 0 SP + KHUNG GIỜ VN)
    // =========================================================
    const HIRE_DEFAULT_ALLOWED_HOURS = [0, 1, 2, 3, 4, 5, 6, 12, 13, 14, 15, 16, 17, 22, 23];
    const HIRE_DEFAULT_MIN_GOLD = 1000000;
    let hireSelectedHours = new Set(HIRE_DEFAULT_ALLOWED_HOURS);

    function normalizeHireAllowedHours(raw) {
        if (!Array.isArray(raw)) return [...HIRE_DEFAULT_ALLOWED_HOURS];
        const set = new Set();
        for (const h of raw) {
            const n = Math.floor(Number(h));
            if (Number.isFinite(n) && n >= 0 && n <= 23) set.add(n);
        }
        return Array.from(set).sort((a, b) => a - b);
    }

    function getGuildHireConfig(accId) {
        const saved = (accId && state.hireTargetConfigMap && state.hireTargetConfigMap[accId]) || {};
        const rawMin = Number(saved.minCloneGold);
        return {
            enabled: Boolean(saved.enabled),
            ownerAccountId: String(saved.ownerAccountId || "").trim(),
            ownerPlayerId: Math.max(0, Math.floor(Number(saved.ownerPlayerId) || 0)),
            ownerName: String(saved.ownerName || "").trim(),
            allowedHours: normalizeHireAllowedHours(saved.allowedHours),
            minCloneGold: Number.isFinite(rawMin) && rawMin >= 0 ? Math.floor(rawMin) : HIRE_DEFAULT_MIN_GOLD,
            maxWaitSec: Number.isFinite(Number(saved.maxWaitSec)) ? Math.max(0, Math.min(600, Math.floor(Number(saved.maxWaitSec)))) : 240,
            autoRehireOwner: saved.autoRehireOwner !== undefined ? Boolean(saved.autoRehireOwner) : true
        };
    }

    async function saveGuildHireConfig(accId, nextCfg) {
        if (!accId || !state.sb) return false;
        const rawMin = Number(nextCfg.minCloneGold);
        const clean = {
            enabled: Boolean(nextCfg.enabled),
            ownerAccountId: String(nextCfg.ownerAccountId || "").trim(),
            ownerPlayerId: Math.max(0, Math.floor(Number(nextCfg.ownerPlayerId) || 0)),
            ownerName: String(nextCfg.ownerName || "").trim(),
            allowedHours: normalizeHireAllowedHours(nextCfg.allowedHours),
            minCloneGold: Number.isFinite(rawMin) && rawMin >= 0 ? Math.floor(rawMin) : HIRE_DEFAULT_MIN_GOLD,
            maxWaitSec: 240,
            autoRehireOwner: Boolean(nextCfg.autoRehireOwner && nextCfg.ownerAccountId)
        };
        state.hireTargetConfigMap[accId] = clean;
        const key = `hire_target_config_${accId}`;
        const { error } = await state.sb
            .from("app_settings")
            .upsert([{ key, value: JSON.stringify(clean), updated_at: new Date().toISOString() }], { onConflict: "key" });
        if (error) {
            showToast(`Lỗi lưu cấu hình Bơm Vàng: ${error.message}`, true);
            return false;
        }
        return true;
    }

    function renderHireHoursGrid() {
        const grid = $("hire-hours-grid");
        const summaryEl = $("hire-hours-summary");
        if (!grid) return;

        if (!grid.dataset.built) {
            grid.dataset.built = "1";
            let html = "";
            for (let h = 0; h < 24; h++) {
                const lbl = `${String(h).padStart(2, "0")}h`;
                html += `<button type="button" class="gold-pump-hour-btn" data-hour="${h}">${lbl}</button>`;
            }
            grid.innerHTML = html;
            grid.addEventListener("click", (e) => {
                const btn = e.target.closest(".gold-pump-hour-btn");
                if (!btn) return;
                const h = Number(btn.dataset.hour);
                if (!Number.isFinite(h)) return;
                if (hireSelectedHours.has(h)) hireSelectedHours.delete(h);
                else hireSelectedHours.add(h);
                renderHireHoursGrid();
            });
        }

        const btns = grid.querySelectorAll(".gold-pump-hour-btn");
        btns.forEach((btn) => {
            const h = Number(btn.dataset.hour);
            btn.classList.toggle("active", hireSelectedHours.has(h));
        });

        if (summaryEl) {
            const cnt = hireSelectedHours.size;
            summaryEl.textContent = cnt > 0 ? `Đã chọn ${cnt}/24 khung giờ (~${cnt * 2} chu kỳ/ngày)` : "Chưa chọn giờ nào";
        }
    }

    function updateHireRehireToggleAvailability() {
        const ownerSel = $("hire-owner-acc-select");
        const rehireChk = $("chk-hire-auto-rehire");
        const rehireRow = $("hire-rehire-row");
        if (!ownerSel || !rehireChk) return;
        const hasOwnerAcc = Boolean(ownerSel.value);
        rehireChk.disabled = !hasOwnerAcc;
        if (!hasOwnerAcc) rehireChk.checked = false;
        if (rehireRow) rehireRow.style.opacity = hasOwnerAcc ? "1" : "0.55";
    }

    function renderGuildHireSection() {
        const card = $("guild-hire-card");
        const masterChk = $("chk-hire-enabled");
        const badge = $("hire-config-badge");
        const hint = $("hire-config-hint");
        const fields = $("hire-config-fields");
        const ownerSel = $("hire-owner-acc-select");
        const nameInp = $("hire-owner-name-input");
        const pidInp = $("hire-owner-pid-input");
        const minGoldInp = $("hire-min-gold-input");
        const autoRehireChk = $("chk-hire-auto-rehire");
        const saveBtn = $("btn-save-hire-config");
        const runNowBtn = $("btn-run-gold-pump-now");
        if (!card || !masterChk) return;

        const acc = getActiveAccount();
        if (!acc) {
            masterChk.checked = false;
            masterChk.disabled = true;
            if (fields) fields.classList.add("hidden");
            if (badge) { badge.textContent = "Chưa có acc"; badge.className = "badge badge-off"; }
            return;
        }

        const cfg = getGuildHireConfig(acc.id);
        masterChk.disabled = false;
        masterChk.checked = cfg.enabled;

        if (badge) {
            badge.textContent = cfg.enabled ? "Đang bật" : "Đang tắt";
            badge.className = cfg.enabled ? "badge badge-done" : "badge badge-off";
        }
        if (hint) {
            if (cfg.enabled) {
                const targetTxt = cfg.ownerName || (cfg.ownerPlayerId ? `ID ${cfg.ownerPlayerId}` : "chưa chọn chủ lính");
                const rehireTxt = (cfg.autoRehireOwner && cfg.ownerAccountId) ? " • Tự log acc Chủ thu Vàng & đặt lại" : "";
                hint.textContent = `Đang bật cho [${acc.label}]: bơm Vàng (0 SP) cho [${targetTxt}] trong ${cfg.allowedHours.length} khung giờ VN${rehireTxt}.`;
            } else {
                hint.textContent = `Đang tắt cho [${acc.label}] — bật công tắc nếu đây là acc Clone dùng để bơm Vàng cho acc Chính.`;
            }
        }

        if (ownerSel) {
            const others = (state.accounts || []).filter((a) => a.id !== acc.id);
            ownerSel.innerHTML = `<option value="">— Nhập tay tên nhân vật / Player ID —</option>`
                + others.map((a) => `<option value="${escapeHtml(a.id)}">${escapeHtml(a.label)} (S${a.server_id})</option>`).join("");
            ownerSel.value = others.some((a) => a.id === cfg.ownerAccountId) ? cfg.ownerAccountId : "";
        }
        if (nameInp) nameInp.value = cfg.ownerName;
        if (pidInp) pidInp.value = cfg.ownerPlayerId > 0 ? String(cfg.ownerPlayerId) : "";
        if (minGoldInp) minGoldInp.value = String(cfg.minCloneGold);
        if (autoRehireChk) autoRehireChk.checked = Boolean(cfg.autoRehireOwner && ownerSel && ownerSel.value);

        hireSelectedHours = new Set(cfg.allowedHours);
        renderHireHoursGrid();

        if (saveBtn) saveBtn.disabled = false;
        if (runNowBtn) runNowBtn.disabled = false;
        if (fields) fields.classList.toggle("hidden", !cfg.enabled);
        updateHireRehireToggleAvailability();
    }

    if ($("hire-hours-presets")) {
        $("hire-hours-presets").addEventListener("click", (e) => {
            const btn = e.target.closest(".gold-pump-preset-btn");
            if (!btn) return;
            const preset = btn.dataset.preset;
            const clusters = {
                night: [0, 1, 2, 3, 4, 5, 6],
                noon: [12, 13, 14, 15, 16, 17],
                late: [22, 23]
            };
            if (clusters[preset]) {
                const arr = clusters[preset];
                const allOn = arr.every((h) => hireSelectedHours.has(h));
                arr.forEach((h) => {
                    if (allOn) hireSelectedHours.delete(h);
                    else hireSelectedHours.add(h);
                });
            } else if (preset === "default") {
                hireSelectedHours = new Set(HIRE_DEFAULT_ALLOWED_HOURS);
            } else if (preset === "all") {
                hireSelectedHours = new Set(Array.from({ length: 24 }, (_, i) => i));
            } else if (preset === "clear") {
                hireSelectedHours = new Set();
            }
            renderHireHoursGrid();
        });
    }

    if ($("chk-hire-enabled")) {
        $("chk-hire-enabled").addEventListener("change", async () => {
            const acc = getActiveAccount();
            if (!acc) return;
            const cfg = getGuildHireConfig(acc.id);
            cfg.enabled = $("chk-hire-enabled").checked;
            if (!cfg.enabled) {
                $("chk-hire-enabled").disabled = true;
                const ok = await saveGuildHireConfig(acc.id, cfg);
                $("chk-hire-enabled").disabled = false;
                renderGuildHireSection();
                if (ok) showToast(`Đã TẮT Bơm Vàng Guild cho [${acc.label}].`);
            } else {
                state.hireTargetConfigMap[acc.id] = cfg;
                renderGuildHireSection();
            }
        });
    }

    if ($("hire-owner-acc-select")) {
        $("hire-owner-acc-select").addEventListener("change", () => {
            const selId = $("hire-owner-acc-select").value;
            const nameInp = $("hire-owner-name-input");
            if (selId && nameInp && !nameInp.value.trim()) {
                const targetAcc = (state.accounts || []).find((a) => a.id === selId);
                if (targetAcc && targetAcc.label) {
                    nameInp.value = String(targetAcc.label).replace(/\s*[-–]\s*S\d+\s*$/i, "").trim();
                }
            }
            updateHireRehireToggleAvailability();
        });
    }

    function readGuildHireFormValues() {
        const enabled = Boolean($("chk-hire-enabled") && $("chk-hire-enabled").checked);
        const ownerAccountId = ($("hire-owner-acc-select") && $("hire-owner-acc-select").value) || "";
        const ownerName = ($("hire-owner-name-input") && $("hire-owner-name-input").value.trim()) || "";
        const ownerPlayerId = Math.max(0, Math.floor(Number($("hire-owner-pid-input") && $("hire-owner-pid-input").value) || 0));
        const rawMinGold = Number($("hire-min-gold-input") && $("hire-min-gold-input").value);
        const minCloneGold = Number.isFinite(rawMinGold) && rawMinGold >= 0 ? Math.floor(rawMinGold) : HIRE_DEFAULT_MIN_GOLD;
        const autoRehireOwner = Boolean($("chk-hire-auto-rehire") && $("chk-hire-auto-rehire").checked && ownerAccountId);
        const allowedHours = Array.from(hireSelectedHours).sort((a, b) => a - b);
        return { enabled, ownerAccountId, ownerPlayerId, ownerName, minCloneGold, autoRehireOwner, allowedHours };
    }

    if ($("btn-save-hire-config")) {
        $("btn-save-hire-config").addEventListener("click", async () => {
            const acc = getActiveAccount();
            if (!acc) return;
            const formVals = readGuildHireFormValues();

            if (formVals.enabled && !formVals.ownerName && !formVals.ownerPlayerId) {
                showToast("Hãy nhập Tên nhân vật hoặc Player ID của acc chủ lính!", true);
                return;
            }
            if (formVals.enabled && formVals.allowedHours.length === 0) {
                showToast("Hãy chọn ít nhất 1 khung giờ chạy!", true);
                return;
            }

            const btn = $("btn-save-hire-config");
            btn.disabled = true;
            btn.textContent = "Đang lưu...";
            try {
                const ok = await saveGuildHireConfig(acc.id, formVals);
                renderGuildHireSection();
                if (ok) {
                    showToast(`Đã lưu lịch Bơm Vàng Guild (${formVals.allowedHours.length} khung giờ) cho [${acc.label}]!`);
                }
            } finally {
                btn.disabled = false;
                btn.textContent = "Lưu cấu hình";
            }
        });
    }

    if ($("btn-run-gold-pump-now")) {
        $("btn-run-gold-pump-now").addEventListener("click", async () => {
            const acc = getActiveAccount();
            if (!acc || !state.sb) return;
            const formVals = readGuildHireFormValues();
            if (!formVals.ownerName && !formVals.ownerPlayerId) {
                showToast("Hãy chọn acc chủ lính hoặc nhập Tên / Player ID trước!", true);
                return;
            }

            const btn = $("btn-run-gold-pump-now");
            btn.disabled = true;
            btn.textContent = "Đang gửi lệnh...";
            try {
                const savedOk = await saveGuildHireConfig(acc.id, { ...formVals, enabled: true });
                if (!savedOk) return;
                renderGuildHireSection();

                const { data, error } = await state.sb.functions.invoke("github-actions", {
                    body: {
                        action: "dispatch",
                        workflow: "guild-gold-pump.yml",
                        inputs: { target_account_id: acc.id }
                    }
                });
                if (error || (data && data.error)) {
                    throw new Error((data && data.error) || (error && error.message) || "Không kích hoạt được workflow Bơm Vàng.");
                }
                showToast(`Đã kích hoạt Bơm & Thu Vàng ngay cho [${acc.label}] (bỏ qua lọc khung giờ)!`);
            } catch (err) {
                showToast(`Lỗi kích hoạt Bơm Vàng: ${err.message}`, true);
            } finally {
                btn.disabled = false;
                btn.textContent = "Bơm & Thu Vàng ngay";
            }
        });
    }

    // =========================================================
    // TỰ ĐỘNG HOÀN THÀNH NHIỆM VỤ HÀNG NGÀY (AFK FULL DAILY)
    // =========================================================
    const AFK_DAILY_DEFAULT_CONFIG = {
        enabled: false,
        buySp5: true,
        buyGold5: true,
        sweepAll: true,
        ninjaMission25: true,
        school50: true,
        freeBronzeBox: true,
        dailyMiscTasks: true,
        arena20: true,
        guildWar: true,
        crossBoss: true,
        huntFragments: true,
        noelEvent: true,
        autoClaim: true
    };

    function getAfkDailyConfig(accId) {
        const saved = (accId && state.afkDailyConfigMap && state.afkDailyConfigMap[accId]) || {};
        const out = { ...AFK_DAILY_DEFAULT_CONFIG };
        for (const k of Object.keys(AFK_DAILY_DEFAULT_CONFIG)) {
            if (saved[k] !== undefined) out[k] = Boolean(saved[k]);
        }
        return out;
    }

    async function saveAfkDailyConfig(accId, nextCfg) {
        if (!accId || !state.sb) return false;
        const clean = { ...AFK_DAILY_DEFAULT_CONFIG };
        for (const k of Object.keys(AFK_DAILY_DEFAULT_CONFIG)) {
            if (nextCfg[k] !== undefined) clean[k] = Boolean(nextCfg[k]);
        }
        state.afkDailyConfigMap[accId] = clean;
        const key = `afk_daily_config_${accId}`;
        const { error } = await state.sb
            .from("app_settings")
            .upsert([{ key, value: JSON.stringify(clean), updated_at: new Date().toISOString() }], { onConflict: "key" });
        if (error) {
            showToast(`Lỗi lưu cấu hình AFK Daily: ${error.message}`, true);
            return false;
        }
        return true;
    }

    const AFK_CRON_HOURS = [7, 8, 10, 12, 14, 16, 18, 19, 21, 22, 23];
    const AFK_CRON_MINUTES = [15];
    const afkCronState = {
        loaded: false,
        created: false,
        enabled: false,
        pendingSync: false,
        rateLimited: false,
        dbEnabledCount: 0,
        nextExecution: null,
        needsEdgeUpdate: false
    };

    function renderAfkCronMeta() {
        const metaEl = $("afk-cron-meta");
        if (!metaEl) return;
        if (afkCronState.needsEdgeUpdate) {
            metaEl.textContent = "⏳ Lịch cron-job.org AFK đang chờ cập nhật Edge Function cron-schedule trên Supabase.";
            return;
        }
        if (!afkCronState.loaded) {
            metaEl.textContent = "Đang đồng bộ lịch cron-job.org (AFK)...";
            return;
        }
        if (afkCronState.pendingSync) {
            metaEl.innerHTML = "⚠️ <b>cron-job.org đang tạm giới hạn API (429, reset 07:00 VN)</b> — cấu hình từng acc đã lưu trên Web, sẽ tự đồng bộ lại lịch ngay khi hết giới hạn.";
            return;
        }
        if (afkCronState.created && afkCronState.enabled) {
            const countTxt = afkCronState.dbEnabledCount > 0 ? ` (${afkCronState.dbEnabledCount} acc đang bật)` : "";
            if (afkCronState.nextExecution) {
                const nextTxt = formatDate(new Date(Number(afkCronState.nextExecution) * 1000).toISOString());
                metaEl.innerHTML = `cron-job.org AFK (11 ca :15 VN) đang bật${escapeHtml(countTxt)} • Lần chạy kế tiếp: <b>${escapeHtml(nextTxt)}</b>`;
            } else {
                metaEl.innerHTML = `cron-job.org AFK (11 ca :15 VN) <b>đang bật${escapeHtml(countTxt)}</b>`;
            }
        } else if (afkCronState.created && !afkCronState.enabled) {
            metaEl.textContent = "cron-job.org AFK đang TẮT — gạt bật công tắc ở trên để kích hoạt 11 ca tại phút :15.";
        } else {
            metaEl.textContent = "Chưa tạo lịch cron-job.org AFK — gạt bật công tắc ở trên để tự tạo 11 ca đúng giờ (:15 VN).";
        }
    }

    async function loadAfkCronSchedule(force = false) {
        if (!state.sb || !$("afk-daily-card")) return;
        renderAfkCronMeta();
        try {
            const { data, error } = await state.sb.functions.invoke("cron-schedule", {
                body: { action: "get_afk", force: Boolean(force) }
            });
            if (error || (data && data.error)) {
                const msg = String((data && data.error) || (error && error.message) || "");
                if (/action|unsupported|invalid/i.test(msg)) {
                    afkCronState.needsEdgeUpdate = true;
                }
                afkCronState.loaded = true;
                renderAfkCronMeta();
                return;
            }
            afkCronState.loaded = true;
            afkCronState.needsEdgeUpdate = false;
            afkCronState.created = Boolean(data && data.created);
            afkCronState.enabled = Boolean(data && data.enabled);
            afkCronState.pendingSync = Boolean(data && data.pendingSync);
            afkCronState.rateLimited = Boolean(data && data.rateLimited);
            afkCronState.dbEnabledCount = Number(data && data.dbEnabledCount) || 0;
            afkCronState.nextExecution = (data && data.nextExecution) || null;

            // Chỉ tự đồng bộ giờ khi không bị rate limit và không pendingSync
            const curHours = Array.isArray(data && data.hours) ? data.hours.map(Number).sort((a, b) => a - b) : [];
            const hoursMismatch = curHours.length !== AFK_CRON_HOURS.length
                || AFK_CRON_HOURS.some((h, i) => curHours[i] !== h);
            if (!afkCronState.rateLimited && !afkCronState.pendingSync && afkCronState.created && afkCronState.enabled && hoursMismatch) {
                await syncAfkCronSchedule(true);
                return;
            }
            renderAfkCronMeta();
        } catch (_e) {
            afkCronState.loaded = true;
            renderAfkCronMeta();
        }
    }

    async function syncAfkCronSchedule(shouldEnable) {
        if (!state.sb) return { ok: false, needsEdgeUpdate: false };
        try {
            const { data, error } = await state.sb.functions.invoke("cron-schedule", {
                body: {
                    action: "save_afk",
                    enabled: Boolean(shouldEnable),
                    hours: AFK_CRON_HOURS,
                    minutes: AFK_CRON_MINUTES
                }
            });
            if (error || (data && (data.error || data.ok === false))) {
                const msg = String((data && data.error) || (error && error.message) || "Lỗi đồng bộ cron-job.org");
                if (/action|unsupported|invalid/i.test(msg)) {
                    afkCronState.needsEdgeUpdate = true;
                    renderAfkCronMeta();
                    return { ok: false, needsEdgeUpdate: true, error: msg };
                }
                if (data && (data.pendingSync || data.rateLimited)) {
                    afkCronState.loaded = true;
                    afkCronState.pendingSync = true;
                    afkCronState.rateLimited = Boolean(data.rateLimited);
                    renderAfkCronMeta();
                }
                return { ok: false, needsEdgeUpdate: false, error: msg };
            }
            afkCronState.loaded = true;
            afkCronState.needsEdgeUpdate = false;
            afkCronState.created = Boolean(data && data.created);
            afkCronState.enabled = Boolean(data && data.enabled);
            afkCronState.pendingSync = Boolean(data && data.pendingSync);
            afkCronState.rateLimited = Boolean(data && data.rateLimited);
            afkCronState.dbEnabledCount = Number(data && data.dbEnabledCount) || 0;
            afkCronState.nextExecution = (data && data.nextExecution) || null;
            renderAfkCronMeta();
            return { ok: true, needsEdgeUpdate: false };
        } catch (err) {
            return { ok: false, needsEdgeUpdate: false, error: err && err.message ? err.message : String(err) };
        }
    }

    function renderAfkDailySection() {
        const card = $("afk-daily-card");
        const masterChk = $("chk-afk-daily-enabled");
        const badge = $("afk-daily-badge");
        const hint = $("afk-master-hint");
        const runBtn = $("btn-run-afk-now");
        const slotSel = $("afk-manual-slot-select");
        if (!card || !masterChk) return;

        const acc = getActiveAccount();
        const subInputs = card.querySelectorAll(".afk-sub-toggle");

        if (!acc) {
            masterChk.checked = false;
            masterChk.disabled = true;
            if (runBtn) runBtn.disabled = true;
            if (slotSel) slotSel.disabled = true;
            card.classList.remove("is-enabled");
            if (badge) {
                badge.textContent = "Chưa có acc";
                badge.className = "badge badge-off";
            }
            if (hint) hint.textContent = "Vui lòng chọn hoặc thêm tài khoản game trước";
            subInputs.forEach((inp) => { inp.disabled = true; });
            return;
        }

        const cfg = getAfkDailyConfig(acc.id);
        masterChk.disabled = false;
        masterChk.checked = cfg.enabled;
        if (runBtn) runBtn.disabled = false;
        if (slotSel) slotSel.disabled = false;

        card.classList.toggle("is-enabled", cfg.enabled);
        if (badge) {
            badge.textContent = cfg.enabled ? "Đang bật" : "Đang tắt";
            badge.className = cfg.enabled ? "badge badge-done" : "badge badge-off";
        }
        if (hint) {
            hint.textContent = cfg.enabled
                ? `Đang bật cho [${acc.label}] — cron-job.org kích hoạt đúng giờ phút :15 (11 ca/ngày)`
                : `Đang tắt cho [${acc.label}] — workflow afk-daily.yml sẽ bỏ qua tài khoản này`;
        }

        subInputs.forEach((inp) => {
            const key = inp.getAttribute("data-afk-key");
            inp.disabled = false;
            if (key && cfg[key] !== undefined) {
                inp.checked = Boolean(cfg[key]);
            }
        });
        renderAfkCronMeta();
    }

    const chkAfkMaster = $("chk-afk-daily-enabled");
    if (chkAfkMaster) {
        chkAfkMaster.addEventListener("change", async () => {
            const acc = getActiveAccount();
            if (!acc) return;
            const cfg = getAfkDailyConfig(acc.id);
            cfg.enabled = chkAfkMaster.checked;
            chkAfkMaster.disabled = true;
            const ok = await saveAfkDailyConfig(acc.id, cfg);
            let cronRes = { ok: false, needsEdgeUpdate: false };
            if (ok) {
                const anyEnabled = (state.accounts || []).some((a) => getAfkDailyConfig(a.id).enabled);
                cronRes = await syncAfkCronSchedule(anyEnabled);
            }
            chkAfkMaster.disabled = false;
            renderAfkDailySection();
            if (ok) {
                if (cronRes.ok) {
                    showToast(
                        cfg.enabled
                            ? `Đã BẬT AFK Full Daily & đồng bộ cron-job.org (11 ca :15 VN) cho [${acc.label}]!`
                            : `Đã TẮT AFK Full Daily & cập nhật cron-job.org cho [${acc.label}].`
                    );
                } else if (cronRes.needsEdgeUpdate) {
                    showToast("Đã lưu cấu hình AFK (cần cập nhật Edge Function cron-schedule trên Supabase để đồng bộ cron-job.org).", true);
                } else {
                    showToast(
                        cfg.enabled
                            ? `Đã lưu BẬT AFK cho [${acc.label}] (lỗi cron-job.org: ${cronRes.error || "kiểm tra lại"}).`
                            : `Đã lưu TẮT AFK cho [${acc.label}].`,
                        Boolean(cronRes.error)
                    );
                }
            }
        });
    }

    document.querySelectorAll(".afk-sub-toggle").forEach((inp) => {
        inp.addEventListener("change", async () => {
            const acc = getActiveAccount();
            if (!acc) return;
            const key = inp.getAttribute("data-afk-key");
            if (!key) return;
            const cfg = getAfkDailyConfig(acc.id);
            cfg[key] = inp.checked;
            inp.disabled = true;
            const ok = await saveAfkDailyConfig(acc.id, cfg);
            inp.disabled = false;
            renderAfkDailySection();
            if (ok) showToast("Đã cập nhật tùy chọn AFK Full Daily!");
        });
    });

    const btnAfkToggleDetails = $("btn-afk-toggle-details");
    if (btnAfkToggleDetails) {
        btnAfkToggleDetails.addEventListener("click", () => {
            const box = $("afk-details-box");
            if (!box) return;
            const isHidden = box.classList.toggle("hidden");
            btnAfkToggleDetails.setAttribute("aria-expanded", String(!isHidden));
            btnAfkToggleDetails.textContent = isHidden ? "Tùy chỉnh & Lịch 11 ca ▾" : "Thu gọn ▴";
        });
    }

    const btnRunAfkNow = $("btn-run-afk-now");
    if (btnRunAfkNow) {
        btnRunAfkNow.addEventListener("click", async () => {
            const acc = getActiveAccount();
            if (!acc) return showToast("Vui lòng chọn tài khoản trước.", true);
            const slotSel = $("afk-manual-slot-select");
            const slotVal = slotSel ? slotSel.value : "auto";
            const slotText = slotSel && slotSel.selectedOptions[0] ? slotSel.selectedOptions[0].textContent : slotVal;

            if (!confirm(`Chạy ngay phiên AFK Daily cho [${acc.label}]?\n• Ca chọn: ${slotText}`)) {
                return;
            }

            const note = $("afk-status-note");
            const prevCheckedAt = acc.last_checked_at || "";
            btnRunAfkNow.disabled = true;
            btnRunAfkNow.textContent = "Đang gửi...";

            try {
                await triggerGithubWorkflow({
                    mode: "afk_daily",
                    target_account_id: acc.id,
                    buy_sp_count: "0",
                    buy_gold_count: "0",
                    force_plunder: false,
                    sweep_tasks: `slot=${slotVal}`
                });
                if (note) {
                    note.textContent = `Đã gửi lệnh chạy AFK Daily (${slotText}) cho [${acc.label}]! Đang chạy trên GitHub Actions...`;
                    note.classList.remove("hidden");
                }
                showToast(`Đã kích hoạt AFK Daily (${slotVal})!`);
                setTimeout(fetchLatestGithubRunStatus, 3000);

                clearInterval(state.checkingPollTimer);
                let tries = 0;
                state.checkingPollTimer = setInterval(async () => {
                    tries++;
                    fetchLatestGithubRunStatus();
                    const { data } = await state.sb.from("game_accounts").select("*").eq("id", acc.id).single();
                    if (data && data.last_checked_at && data.last_checked_at !== prevCheckedAt) {
                        clearInterval(state.checkingPollTimer);
                        await Promise.all([loadAccounts(), loadLogs()]);
                        if (note) note.classList.add("hidden");
                        showToast("Hoàn tất phiên AFK Daily! Đã cập nhật số liệu mới nhất.");
                        return;
                    }
                    if (tries >= 80) {
                        clearInterval(state.checkingPollTimer);
                        if (note) note.textContent = "Phiên AFK có thể đang chờ hồi chiêu Đấu Trường — bấm Làm mới sau vài phút để xem kết quả.";
                    }
                }, 4000);
            } catch (err) {
                showToast(err.message, true);
            } finally {
                btnRunAfkNow.disabled = false;
                btnRunAfkNow.textContent = "Chạy ngay";
            }
        });
    }

    // =========================================================
    // SỰ KIỆN WEB NOEL (ĐIỂM DANH, CHIA SẺ FB, PASS WEB, QUAY)
    // =========================================================
    const NOEL_ACTION_LABELS = {
        daily_all: "Nhận tất cả Noel hôm nay (Điểm danh + Chia sẻ FB + PASS WEB)",
        checkin: "Điểm danh Noel (+1 lượt miễn phí)",
        share: "Chia sẻ Facebook (+1 lượt miễn phí, không cần share thật)",
        pass: "Điểm danh PASS WEB 14 ngày",
        spin1: "Quay 1 lượt Vòng Quay Noel",
        spin10: "Quay 10 lượt Vòng Quay Noel",
        sync: "Đồng bộ trạng thái sự kiện Noel"
    };

    function renderNoelEventSection() {
        const card = $("noel-event-card");
        if (!card) return;
        const acc = getActiveAccount();
        const spinsPill = $("noel-spins-pill");
        const subNote = $("noel-sub-note");
        const stCheckin = $("noel-st-checkin");
        const stShare = $("noel-st-share");
        const stPass = $("noel-st-pass");
        const chipCheckin = $("noel-chip-checkin");
        const chipShare = $("noel-chip-share");
        const chipPass = $("noel-chip-pass");
        const rewardsEl = $("noel-last-rewards");
        const actionBtns = card.querySelectorAll("[data-noel-action]");

        if (!acc) {
            if (spinsPill) spinsPill.textContent = "-- lượt quay";
            if (stCheckin) stCheckin.textContent = "Chưa chọn acc";
            if (stShare) stShare.textContent = "Chưa chọn acc";
            if (stPass) stPass.textContent = "--/14 ngày";
            if (rewardsEl) rewardsEl.classList.add("hidden");
            actionBtns.forEach((b) => { b.disabled = true; });
            return;
        }

        const st = state.noelEventStatusMap && state.noelEventStatusMap[acc.id];
        actionBtns.forEach((b) => { b.disabled = false; });

        if (!st) {
            if (spinsPill) {
                spinsPill.textContent = "-- lượt quay";
                spinsPill.className = "badge badge-off";
            }
            if (stCheckin) stCheckin.textContent = "Chưa đồng bộ";
            if (stShare) stShare.textContent = "Chưa đồng bộ";
            if (stPass) stPass.textContent = "--/14 ngày";
            if (chipCheckin) chipCheckin.classList.remove("is-done");
            if (chipShare) chipShare.classList.remove("is-done");
            if (chipPass) chipPass.classList.remove("is-done");
            if (rewardsEl) rewardsEl.classList.add("hidden");
            return;
        }

        const spinsLeft = Number(st.spins_left) || 0;
        const passCount = Number(st.pass_count) || 0;
        const passTotal = Number(st.pass_total) || 14;
        const checkinDone = Boolean(st.checkin_done);
        const shareDone = Boolean(st.share_done);
        const passTodayDone = Boolean(st.pass_today_done);

        if (spinsPill) {
            spinsPill.textContent = `${spinsLeft.toLocaleString("vi-VN")} lượt quay`;
            spinsPill.className = spinsLeft > 0 ? "badge badge-done" : "badge badge-off";
        }
        if (subNote && st.updated_at) {
            const charTxt = st.player_name ? `${st.player_name} (${st.player_server || ""})` : acc.label;
            subNote.textContent = `Nhân vật: ${charTxt} • Cập nhật lúc ${formatDate(st.updated_at)}`;
        }
        if (stCheckin) stCheckin.textContent = checkinDone ? "Đã nhận ✓" : "Chưa nhận";
        if (stShare) stShare.textContent = shareDone ? "Đã nhận ✓" : "Chưa nhận";
        if (stPass) stPass.textContent = `${passCount}/${passTotal}${passTodayDone ? " ✓" : ""}`;

        if (chipCheckin) chipCheckin.classList.toggle("is-done", checkinDone);
        if (chipShare) chipShare.classList.toggle("is-done", shareDone);
        if (chipPass) chipPass.classList.toggle("is-done", passTodayDone);

        const btnSpin1 = $("btn-noel-spin1");
        const btnSpin10 = $("btn-noel-spin10");
        if (btnSpin1) btnSpin1.disabled = spinsLeft < 1;
        if (btnSpin10) btnSpin10.disabled = spinsLeft < 10;

        if (rewardsEl) {
            const rew = Array.isArray(st.last_rewards) ? st.last_rewards.filter(Boolean) : [];
            if (rew.length > 0) {
                rewardsEl.textContent = `Quà lần gần nhất: ${rew.join(" • ")}`;
                rewardsEl.classList.remove("hidden");
            } else {
                rewardsEl.classList.add("hidden");
            }
        }
    }

    const noelCardEl = $("noel-event-card");
    if (noelCardEl) {
        noelCardEl.addEventListener("click", async (e) => {
            const btn = e.target.closest("[data-noel-action]");
            if (!btn || btn.disabled) return;
            const acc = getActiveAccount();
            if (!acc) return showToast("Vui lòng chọn tài khoản trước.", true);

            const action = String(btn.getAttribute("data-noel-action") || "daily_all").trim().toLowerCase();
            const labelText = NOEL_ACTION_LABELS[action] || action;
            if (action !== "sync") {
                if (!confirm(`Thực hiện "${labelText}" cho tài khoản [${acc.label}]?`)) return;
            }

            const note = $("noel-status-note");
            const allBtns = noelCardEl.querySelectorAll("[data-noel-action]");
            const prevCheckedAt = acc.last_checked_at || "";
            const origText = btn.textContent;
            allBtns.forEach((b) => { b.disabled = true; });
            btn.textContent = "Đang gửi...";

            try {
                await triggerGithubWorkflow({
                    mode: "noel_event",
                    target_account_id: acc.id,
                    buy_sp_count: "0",
                    buy_gold_count: "0",
                    force_plunder: false,
                    sweep_tasks: `action=${action}`
                });
                if (note) {
                    note.textContent = `Đã gửi lệnh "${labelText}" cho [${acc.label}]! Đang đợi đồng bộ kết quả từ web sự kiện Noel...`;
                    note.classList.remove("hidden");
                }
                showToast(`Đã gửi lệnh Sự kiện Noel (${action})!`);
                setTimeout(fetchLatestGithubRunStatus, 3000);

                clearInterval(state.checkingPollTimer);
                let tries = 0;
                state.checkingPollTimer = setInterval(async () => {
                    tries++;
                    fetchLatestGithubRunStatus();
                    const { data } = await state.sb.from("game_accounts").select("*").eq("id", acc.id).single();
                    if (data && data.last_checked_at && data.last_checked_at !== prevCheckedAt) {
                        clearInterval(state.checkingPollTimer);
                        await Promise.all([loadGhSettings(), loadAccounts(), loadLogs()]);
                        renderNoelEventSection();
                        if (note) note.classList.add("hidden");
                        showToast("Hoàn tất Sự kiện Noel! Đã cập nhật lượt quay & trạng thái mới nhất.");
                        return;
                    }
                    if (tries >= 35) {
                        clearInterval(state.checkingPollTimer);
                        if (note) note.textContent = "Hết thời gian chờ tự động — bấm Làm mới sau vài giây để xem kết quả.";
                    }
                }, 3000);
            } catch (err) {
                showToast(err.message, true);
            } finally {
                btn.textContent = origText;
                renderNoelEventSection();
            }
        });
    }

    // =========================================================
    // LỊCH CHẠY TỰ ĐỘNG (CRON-JOB.ORG QUA EDGE FUNCTION)
    // =========================================================
    const cronState = {
        loaded: false,
        created: false,
        enabled: false,
        hours: new Set([1, 3, 7, 11, 15, 19]),
        minute: 0,
        nextExecution: null,
        lastExecution: null
    };

    function renderCronHoursGrid() {
        const grid = $("cron-hours-grid");
        const countEl = $("cron-hours-count");
        if (!grid) return;
        const html = [];
        for (let h = 0; h < 24; h++) {
            const sel = cronState.hours.has(h) ? " is-selected" : "";
            const lbl = `${String(h).padStart(2, "0")}h`;
            html.push(`<button type="button" class="cron-hour-btn${sel}" data-cron-hour="${h}">${lbl}</button>`);
        }
        grid.innerHTML = html.join("");
        if (countEl) countEl.textContent = `${cronState.hours.size} giờ/ngày`;
    }

    function applyCronResponseToUI(data) {
        if (!data) return;
        cronState.loaded = true;
        cronState.created = Boolean(data.created);
        cronState.enabled = Boolean(data.enabled);
        cronState.hours = new Set(Array.isArray(data.hours) ? data.hours.map(Number).filter((n) => n >= 0 && n <= 23) : []);
        cronState.minute = Array.isArray(data.minutes) && data.minutes.length > 0 ? (Number(data.minutes[0]) || 0) : 0;
        cronState.nextExecution = data.nextExecution || null;
        cronState.lastExecution = data.lastExecution || null;

        const chk = $("chk-cron-enabled");
        if (chk) chk.checked = cronState.enabled;

        const badge = $("cron-status-badge");
        if (badge) {
            if (!cronState.created) {
                badge.textContent = "Chưa tạo lịch";
                badge.className = "badge badge-off";
            } else if (cronState.enabled) {
                badge.textContent = "Đang bật";
                badge.className = "badge badge-done";
            } else {
                badge.textContent = "Đang tắt";
                badge.className = "badge badge-off";
            }
        }

        const minSel = $("cron-minute-select");
        if (minSel) {
            const minStr = String(cronState.minute);
            if (![...minSel.options].some((o) => o.value === minStr)) {
                const opt = document.createElement("option");
                opt.value = minStr;
                opt.textContent = `:${minStr.padStart(2, "0")}`;
                minSel.appendChild(opt);
            }
            minSel.value = minStr;
        }

        const metaEl = $("cron-meta-info");
        if (metaEl) {
            if (data && data.notice) {
                metaEl.textContent = data.notice;
            } else if (!cronState.created) {
                metaEl.textContent = "Tài khoản của bạn chưa có lịch chạy tự động. Hãy bật công tắc, chọn các khung giờ mong muốn rồi bấm Lưu lịch chạy.";
            } else if (!cronState.enabled) {
                metaEl.textContent = "Lịch chạy tự động đang TẮT. Bật công tắc ở góc trên rồi bấm Lưu để kích hoạt lại.";
            } else {
                const nextTxt = cronState.nextExecution
                    ? formatDate(new Date(Number(cronState.nextExecution) * 1000).toISOString())
                    : "Đang hoạt động theo khung giờ đã chọn";
                metaEl.innerHTML = `Lần chạy kế tiếp: <b>${escapeHtml(nextTxt)}</b> (giờ Việt Nam)`;
            }
        }

        renderCronHoursGrid();
    }

    async function loadCronSchedule(force = false) {
        if (!state.sb || !$("cron-schedule-card")) return;
        const badge = $("cron-status-badge");
        if (badge && !cronState.loaded) badge.textContent = "Đang tải...";
        try {
            const { data, error } = await state.sb.functions.invoke("cron-schedule", {
                body: { action: "get", force: Boolean(force) }
            });
            if (error || (data && (data.error || data.ok === false))) {
                const msg = (data && data.error) || (error && error.message) || "Không tải được lịch chạy";
                if ($("cron-meta-info")) $("cron-meta-info").textContent = msg;
                if (badge) badge.textContent = "Lỗi tải";
                return;
            }
            applyCronResponseToUI(data);
        } catch (err) {
            if ($("cron-meta-info")) $("cron-meta-info").textContent = err.message;
        }
    }

    if ($("cron-hours-grid")) {
        renderCronHoursGrid();
        $("cron-hours-grid").addEventListener("click", (e) => {
            const btn = e.target.closest("[data-cron-hour]");
            if (!btn) return;
            const h = Number(btn.dataset.cronHour);
            if (cronState.hours.has(h)) {
                cronState.hours.delete(h);
            } else {
                cronState.hours.add(h);
            }
            renderCronHoursGrid();
        });
    }

    if ($("btn-reload-cron-schedule")) {
        $("btn-reload-cron-schedule").addEventListener("click", async () => {
            await loadCronSchedule(true);
            showToast("Đã tải lại lịch chạy mới nhất!");
        });
    }

    if ($("btn-save-cron-schedule")) {
        $("btn-save-cron-schedule").addEventListener("click", async () => {
            const enabled = Boolean($("chk-cron-enabled") && $("chk-cron-enabled").checked);
            const hours = Array.from(cronState.hours).sort((a, b) => a - b);
            const minute = Number($("cron-minute-select") ? $("cron-minute-select").value : 0) || 0;

            if (hours.length === 0) {
                showToast("Hãy chọn ít nhất 1 khung giờ chạy (00h – 23h)!", true);
                return;
            }

            const btn = $("btn-save-cron-schedule");
            btn.disabled = true;
            btn.textContent = "Đang lưu...";

            try {
                const { data, error } = await state.sb.functions.invoke("cron-schedule", {
                    body: {
                        action: "save",
                        enabled,
                        hours,
                        minutes: [minute]
                    }
                });
                if (error || (data && (data.error || data.ok === false))) {
                    throw new Error((data && data.error) || (error && error.message) || "Lưu lịch chạy thất bại");
                }
                applyCronResponseToUI(data);
                showToast(enabled ? `Đã lưu lịch chạy tự động (${hours.length} khung giờ/ngày)!` : "Đã lưu trạng thái TẮT lịch chạy tự động!");
            } catch (err) {
                showToast(err.message, true);
            } finally {
                btn.disabled = false;
                btn.textContent = "Lưu lịch chạy";
            }
        });
    }

    // =========================================================
    // TAB PHÚC LỢI NGÀY (NHẬN THƯỞNG DAILY)
    // =========================================================
    const REWARD_ICON_MAP = {
        "vàng": "assets/zones/gold.webp",
        "kc": "assets/zones/kc.webp",
        "sp": "assets/zones/sp.webp",
        "thẻ càn quét": "assets/zones/sweep_ticket.webp",
        "kẹo": "assets/items/keo.webp",
        "tem": "assets/items/tem.webp",
        "búp bê": "assets/items/bup_be.webp",
        "huân chương": "assets/items/huan_chuong.webp",
        "xương thú lớn": "assets/items/xuong_thu_lon.webp",
        "xương thần": "assets/items/xuong_than.webp",
        "thâm ý nhẫn thuật": "assets/items/tham_y.webp",
        "bí kíp ninja": "assets/items/bi_kip.webp"
    };

    function formatCompactQty(qtyStr) {
        const clean = String(qtyStr || "").replace(/[.,\s]/g, "");
        const num = Number(clean);
        if (!Number.isFinite(num) || num <= 0) return qtyStr;
        if (num >= 1000000 && num % 1000000 === 0) return `${num / 1000000}M`;
        if (num >= 10000 && num % 1000 === 0) return `${num / 1000}K`;
        return num.toLocaleString("vi-VN");
    }

    function renderRewardPillHtml(rawLabel) {
        const text = String(rawLabel || "").trim();
        let name = "";
        let qty = "";

        const mMul = text.match(/^(.+?)\s*[×x]\s*([\d.,]+)$/i);
        if (mMul) {
            name = mMul[1].trim();
            qty = mMul[2].trim();
        } else {
            const mCur = text.match(/^([\d.,]+)\s+(.+)$/);
            if (mCur) {
                qty = mCur[1].trim();
                name = mCur[2].trim();
            }
        }

        const iconSrc = name ? REWARD_ICON_MAP[name.toLowerCase()] : "";
        if (iconSrc && qty) {
            return `
                <span class="reward-pill" title="${escapeHtml(text)}">
                    <img src="${iconSrc}" alt="${escapeHtml(name)}" class="reward-pill-icon" loading="lazy" />
                    <span>×${escapeHtml(formatCompactQty(qty))}</span>
                </span>
            `;
        }
        return `<span class="reward-pill no-icon">${escapeHtml(text)}</span>`;
    }

    function getDailyGroupVisual(group) {
        const kind = Number(group && group.kind) || 0;
        const title = String((group && group.title) || "").toLowerCase();

        if (kind === 1080 || kind === 3035 || /7d|login|đăng nhập|điểm danh/.test(title)) {
            return { icon: "assets/zones/sign_in.webp", theme: "theme-signin" };
        }
        if (kind === 1070 || kind === 1030 || /vàng|gold/.test(title)) {
            return { icon: "assets/zones/gold.webp", theme: "theme-gold" };
        }
        if (kind === 1060 || /kim cương|\bkc\b/.test(title)) {
            return { icon: "assets/zones/kc.webp", theme: "theme-kc" };
        }
        if (kind === 1020 || /thể lực|\bsp\b/.test(title)) {
            return { icon: "assets/zones/sp.webp", theme: "theme-sp" };
        }
        if (kind === 1040 || /lôi đài|kage/.test(title)) {
            return { icon: "assets/zones/kage.webp", theme: "theme-kage" };
        }
        if (kind === 1000 || /giới hạn/.test(title)) {
            return { icon: "assets/zones/arena.webp", theme: "theme-limited" };
        }
        if (kind === 1050 || /đấu trường/.test(title)) {
            return { icon: "assets/zones/arena.webp", theme: "theme-arena" };
        }
        if (kind === 1010 || /học viện/.test(title)) {
            return { icon: "assets/zones/school.webp", theme: "theme-school" };
        }
        return { icon: "assets/zones/activity.webp", theme: "theme-default" };
    }

    function syncToggleAllDailyBtn() {
        const btn = $("btn-toggle-all-daily-groups");
        if (!btn) return;
        const cards = Array.from(document.querySelectorAll(".daily-group-card"));
        if (cards.length === 0) {
            btn.disabled = true;
            btn.textContent = "Mở tất cả";
            return;
        }
        btn.disabled = false;
        const allOpen = cards.every((c) => c.classList.contains("is-open"));
        btn.textContent = allOpen ? "Thu gọn" : "Mở tất cả";
    }

    function getActiveDailyWelfareData(acc) {
        if (!acc || !acc.last_daily_events || typeof acc.last_daily_events !== "object") {
            return null;
        }
        const dw = acc.last_daily_events;
        if (!Array.isArray(dw.groups)) return null;
        return dw;
    }

    function syncDailySelectionUI(acc) {
        const dw = getActiveDailyWelfareData(acc);
        const claimableIds = new Set();
        if (dw) {
            for (const g of dw.groups) {
                for (const item of (g.items || [])) {
                    if (item.canClaim ?? item.can_claim) claimableIds.add(Number(item.id));
                }
            }
        }
        // Dọn các ID không còn ở trạng thái nhận được
        for (const id of Array.from(state.selectedDailyIds)) {
            if (!claimableIds.has(id)) state.selectedDailyIds.delete(id);
        }

        const selCount = state.selectedDailyIds.size;
        const countEl = $("daily-selected-count");
        if (countEl) countEl.textContent = String(selCount);

        const claimSelBtn = $("btn-claim-selected-daily");
        if (claimSelBtn) {
            claimSelBtn.disabled = selCount === 0;
            claimSelBtn.textContent = selCount > 0 ? `Nhận đã chọn (${selCount})` : "Nhận đã chọn";
        }

        const claimAllBtn = $("btn-claim-all-daily");
        if (claimAllBtn) {
            const totalClaimable = claimableIds.size;
            claimAllBtn.textContent = totalClaimable > 0 ? `Nhận tất cả (${totalClaimable})` : "Nhận tất cả";
        }

        const clearBtn = $("btn-clear-daily-selected");
        if (clearBtn) {
            clearBtn.classList.toggle("hidden", selCount === 0);
        }

        document.querySelectorAll("[data-daily-event-id]").forEach((row) => {
            const eid = Number(row.dataset.dailyEventId);
            const isSel = state.selectedDailyIds.has(eid);
            row.classList.toggle("selected", isSel);
            const circle = row.querySelector(".daily-select-circle");
            if (circle) circle.textContent = isSel ? "✓" : "";
        });
    }

    const FREE_SP_SLOT_DEFS = [
        { key: "12", short: "12h–14h", label: "12:00 – 14:00", sp: 120, startHour: 12, endHour: 14 },
        { key: "18", short: "18h–20h", label: "18:00 – 20:00", sp: 60, startHour: 18, endHour: 20 },
        { key: "21", short: "21h–24h", label: "21:00 – 24:00", sp: 60, startHour: 21, endHour: 24 }
    ];

    function getVnHourNow() {
        const vn = new Date(Date.now() + 7 * 60 * 60 * 1000);
        return vn.getUTCHours();
    }

    function getFreeSpSlotsForAccount(acc) {
        const todayVn = getTodayVnDateKey();
        const vnHour = getVnHourNow();
        const dw = getActiveDailyWelfareData(acc);
        const freeSp = dw && dw.free_sp && dw.free_sp.date_vn === todayVn ? dw.free_sp : null;
        const claimedMap = Object.create(null);
        if (freeSp && Array.isArray(freeSp.slots)) {
            for (const s of freeSp.slots) {
                if (s && s.key) claimedMap[String(s.key)] = Boolean(s.claimed);
            }
        }
        return FREE_SP_SLOT_DEFS.map((def) => {
            const claimed = Boolean(claimedMap[def.key]);
            const isOpen = vnHour >= def.startHour && vnHour < def.endHour;
            const isPast = vnHour >= def.endHour;
            const canClaim = isOpen && !claimed;
            let stateText = "Chưa tới giờ";
            let cls = "";
            if (claimed) {
                stateText = "✓ Đã nhận";
                cls = "is-claimed";
            } else if (isOpen) {
                stateText = "Đang mở!";
                cls = "is-open";
            } else if (isPast) {
                stateText = "Đã qua";
                cls = "is-past";
            }
            return { ...def, claimed, isOpen, isPast, canClaim, stateText, cls };
        });
    }

    function renderFreeSpWidgets(acc) {
        const slots = getFreeSpSlotsForAccount(acc);
        const openSlot = slots.find((s) => s.canClaim) || null;
        const slotsHtml = slots.map((s) => `
            <div class="free-sp-slot ${s.cls}">
                <span class="free-sp-slot-time">${s.short}</span>
                <span class="free-sp-slot-val">+${s.sp} SP</span>
                <span class="free-sp-slot-state">${s.stateText}</span>
            </div>
        `).join("");

        const heroSlots = $("free-sp-hero-slots");
        const dailySlots = $("free-sp-daily-slots");
        if (heroSlots) heroSlots.innerHTML = slotsHtml;
        if (dailySlots) dailySlots.innerHTML = slotsHtml;

        const btnHero = $("btn-claim-free-sp-hero");
        const btnDaily = $("btn-claim-free-sp-daily");
        const label = openSlot ? `Nhận +${openSlot.sp} SP` : "Nhận SP";
        if (btnHero) {
            btnHero.disabled = !acc || !openSlot;
            btnHero.textContent = label;
            btnHero.className = openSlot ? "btn btn-primary btn-sm" : "btn btn-tinted btn-sm";
        }
        if (btnDaily) {
            btnDaily.disabled = !acc || !openSlot;
            btnDaily.textContent = openSlot ? `Nhận +${openSlot.sp} SP` : "Ngoài khung giờ";
        }
        return openSlot;
    }

    const DAILY_MISSION_ICON_MAP = {
        0: "assets/zones/kc.webp",
        1: "assets/zones/kc.webp",
        2: "assets/items/bi_kip.webp",
        3: "assets/zones/nhiem_vu.webp",
        4: "assets/zones/nhiem_vu.webp",
        5: "assets/zones/nhiem_vu.webp",
        6: "assets/zones/thi_luyen.webp",
        7: "assets/items/tham_y.webp",
        8: "assets/zones/arena.webp",
        9: "assets/zones/san_bat.webp",
        10: "assets/zones/vi_thu.webp",
        11: "assets/zones/tranh_ba.webp",
        13: "assets/zones/sweep_ticket.webp",
        14: "assets/zones/gold.webp",
        15: "assets/zones/school.webp",
        16: "assets/zones/lang_mua.webp",
        18: "assets/zones/vi_thu.webp",
        19: "assets/zones/kc.webp",
        20: "assets/zones/kage.webp",
        21: "assets/zones/kc.webp",
        23: "assets/zones/kc.webp",
        24: "assets/zones/kc.webp",
        25: "assets/zones/kc.webp",
        26: "assets/zones/kc.webp",
        27: "assets/zones/kc.webp"
    };

    function getActiveDailyMissionsData(acc) {
        if (!acc || !acc.last_daily_events || typeof acc.last_daily_events !== "object") {
            return null;
        }
        const dm = acc.last_daily_events.daily_missions;
        if (!dm || typeof dm !== "object" || !Array.isArray(dm.items)) return null;
        return dm;
    }

    function syncDailyMissionsSelectionUI(acc) {
        const dm = getActiveDailyMissionsData(acc);
        const claimableIds = new Set();
        if (dm) {
            for (const item of dm.items) {
                if (item && (item.canClaim ?? item.can_claim)) {
                    claimableIds.add(Number(item.task_type));
                }
            }
        }
        for (const id of Array.from(state.selectedDailyMissionIds)) {
            if (!claimableIds.has(id)) state.selectedDailyMissionIds.delete(id);
        }

        const selCount = state.selectedDailyMissionIds.size;
        const countEl = $("daily-missions-selected-count");
        if (countEl) countEl.textContent = String(selCount);

        const claimSelBtn = $("btn-claim-selected-daily-missions");
        if (claimSelBtn) {
            claimSelBtn.disabled = selCount === 0;
            claimSelBtn.textContent = selCount > 0 ? `Nhận đã chọn (${selCount})` : "Nhận đã chọn";
        }

        const claimAllBtn = $("btn-claim-all-daily-missions");
        if (claimAllBtn) {
            const totalClaimable = claimableIds.size;
            claimAllBtn.disabled = !acc || (dm !== null && totalClaimable === 0);
            claimAllBtn.textContent = totalClaimable > 0 ? `Nhận tất cả (${totalClaimable})` : "Nhận tất cả";
        }

        const clearBtn = $("btn-clear-daily-missions-selected");
        if (clearBtn) {
            clearBtn.classList.toggle("hidden", selCount === 0);
        }

        document.querySelectorAll("[data-daily-mission-type]").forEach((row) => {
            const tid = Number(row.dataset.dailyMissionType);
            const isSel = !Number.isNaN(tid) && state.selectedDailyMissionIds.has(tid);
            row.classList.toggle("selected", isSel);
            const circle = row.querySelector(".daily-select-circle");
            if (circle) circle.textContent = isSel ? "✓" : "";
        });
    }

    function renderDailyMissions(acc) {
        const listEl = $("daily-missions-list");
        const badgeEl = $("daily-missions-badge");
        const hintEl = $("daily-missions-hint");
        const cardEl = $("daily-missions-card");
        const toggleBtn = $("btn-toggle-daily-missions");
        if (!listEl) return 0;

        const dm = getActiveDailyMissionsData(acc);
        if (!acc || !dm) {
            if (badgeEl) {
                badgeEl.className = "badge badge-off";
                badgeEl.textContent = "Chưa đồng bộ";
            }
            if (hintEl) {
                hintEl.textContent = "Bấm Cập nhật hoặc Kiểm tra để tải tiến độ Nhiệm Vụ Hàng Ngày từ game";
            }
            listEl.innerHTML = `
                <div class="empty-state">
                    Chưa có dữ liệu Nhiệm Vụ Hàng Ngày. Hãy bấm <strong>Cập nhật</strong> để lấy danh sách nhiệm vụ từ game.
                </div>
            `;
            if (cardEl) {
                const isOpen = state.dailyMissionsOpen !== null ? state.dailyMissionsOpen : true;
                cardEl.classList.toggle("is-open", isOpen);
                if (toggleBtn) toggleBtn.setAttribute("aria-expanded", String(isOpen));
            }
            syncDailyMissionsSelectionUI(acc);
            return 0;
        }

        const items = dm.items || [];
        const claimableCount = Number(dm.claimable_count) || items.filter((x) => Boolean(x.canClaim ?? x.can_claim)).length;
        const claimedCount = Number(dm.claimed_count) || items.filter((x) => Boolean(x.hasReceived ?? x.has_received)).length;
        const totalCount = items.length;
        const updatedText = dm.updated_at ? `Cập nhật lúc ${formatDate(dm.updated_at)}` : "";

        if (badgeEl) {
            if (claimableCount > 0) {
                badgeEl.className = "badge badge-done";
                badgeEl.textContent = `${claimableCount} chờ nhận`;
            } else if (totalCount > 0 && claimedCount === totalCount) {
                badgeEl.className = "badge badge-off";
                badgeEl.textContent = `Xong ${claimedCount}/${totalCount}`;
            } else {
                badgeEl.className = "badge badge-off";
                badgeEl.textContent = `${claimedCount}/${totalCount} đã nhận`;
            }
        }
        if (hintEl) {
            hintEl.textContent = `${claimedCount}/${totalCount} đã nhận${claimableCount > 0 ? ` • ${claimableCount} sẵn sàng nhận` : ""}${updatedText ? ` • ${updatedText}` : ""}`;
        }

        if (cardEl) {
            const isOpen = state.dailyMissionsOpen !== null ? state.dailyMissionsOpen : (claimableCount > 0 || totalCount > 0);
            cardEl.classList.toggle("is-open", isOpen);
            if (toggleBtn) toggleBtn.setAttribute("aria-expanded", String(isOpen));
        }

        if (items.length === 0) {
            listEl.innerHTML = `<div class="empty-state">Hiện chưa có nhiệm vụ hàng ngày nào mở khóa.</div>`;
            syncDailyMissionsSelectionUI(acc);
            return 0;
        }

        listEl.innerHTML = items.map((item) => {
            const tid = Number(item.task_type);
            const prog = Number(item.progress) || 0;
            const target = Math.max(1, Number(item.target) || 1);
            const pct = Math.min(100, Math.round((prog / target) * 100));
            const isClaimable = Boolean(item.canClaim ?? item.can_claim);
            const isClaimed = Boolean(item.hasReceived ?? item.has_received);
            const isSel = isClaimable && state.selectedDailyMissionIds.has(tid);
            const iconSrc = DAILY_MISSION_ICON_MAP[tid] || "assets/zones/nhiem_vu.webp";

            const rowCls = isClaimable
                ? `daily-item-row daily-mission-row claimable${isSel ? " selected" : ""}`
                : (isClaimed ? "daily-item-row daily-mission-row claimed" : "daily-item-row daily-mission-row locked");

            const rewardsHtml = (Array.isArray(item.rewards) ? item.rewards : [])
                .map((r) => renderRewardPillHtml(r))
                .join("");

            const progressText = (item.isCard || tid === 13)
                ? (isClaimed ? "Đã nhận hôm nay" : "Sẵn sàng nhận")
                : `${prog.toLocaleString("vi-VN")} / ${target.toLocaleString("vi-VN")}`;

            let sideHtml = "";
            if (isClaimable) {
                sideHtml = `
                    <span class="daily-select-circle">${isSel ? "✓" : ""}</span>
                    <span class="badge badge-done">Nhận</span>
                `;
            } else if (isClaimed) {
                sideHtml = `<span class="badge badge-off">Đã nhận</span>`;
            } else {
                sideHtml = `<span class="badge badge-pending">Chưa đạt</span>`;
            }

            return `
                <div class="${rowCls}" ${isClaimable ? `data-daily-mission-type="${tid}"` : ""}>
                    <span class="daily-mission-icon-wrap">
                        <img src="${iconSrc}" alt="" loading="lazy" />
                    </span>
                    <div class="daily-item-main">
                        <div class="daily-mission-title">${escapeHtml(item.name || `Nhiệm vụ #${tid}`)}</div>
                        ${item.intro ? `<div class="daily-mission-intro">${escapeHtml(item.intro)}</div>` : ""}
                        <div class="daily-item-progress-line">
                            <div class="daily-mini-bar">
                                <div class="daily-mini-bar-fill ${pct >= 100 || isClaimed ? "done" : ""}" style="width:${isClaimed ? 100 : pct}%"></div>
                            </div>
                            <span>${progressText}</span>
                        </div>
                        ${rewardsHtml ? `<div class="daily-rewards-row">${rewardsHtml}</div>` : ""}
                    </div>
                    <div class="daily-item-side">${sideHtml}</div>
                </div>
            `;
        }).join("");

        syncDailyMissionsSelectionUI(acc);
        return claimableCount;
    }

    function renderDailyWelfare(acc) {
        const listEl = $("daily-welfare-list");
        const badgeEl = $("daily-claimable-badge");
        const dotEl = $("tab-daily-dot");
        const hintEl = $("daily-account-hint");
        const openFreeSp = renderFreeSpWidgets(acc);
        const missionClaimable = renderDailyMissions(acc);
        if (!listEl) return;

        const dw = getActiveDailyWelfareData(acc);
        if (!acc || !dw) {
            if (badgeEl) {
                if (missionClaimable > 0) {
                    badgeEl.className = "badge badge-done";
                    badgeEl.textContent = `${missionClaimable} có thể nhận`;
                } else {
                    badgeEl.className = "badge badge-off";
                    badgeEl.textContent = "Chưa đồng bộ";
                }
            }
            if (dotEl) dotEl.classList.toggle("hidden", !openFreeSp && missionClaimable <= 0);
            listEl.innerHTML = `
                <div class="card">
                    <div class="empty-state">
                        Chưa có dữ liệu Phúc Lợi Ngày. Hãy bấm <strong>Cập nhật</strong> hoặc <strong>Kiểm tra</strong> để lấy danh sách từ game.
                    </div>
                </div>
            `;
            syncDailySelectionUI(null);
            return;
        }

        const welfareClaimable = Number(dw.claimable_count) || 0;
        const totalClaimable = welfareClaimable + missionClaimable;
        const totalCount = Number(dw.total_count) || 0;
        const updatedText = dw.updated_at ? `Cập nhật lúc ${formatDate(dw.updated_at)}` : "";

        if (hintEl) {
            hintEl.textContent = `${acc.label} (Server ${acc.server_id}) • ${updatedText || "Chỉ hiển thị mục Phúc Lợi Ngày"}`;
        }

        if (badgeEl) {
            if (totalClaimable > 0) {
                badgeEl.className = "badge badge-done";
                badgeEl.textContent = `${totalClaimable} có thể nhận`;
            } else {
                badgeEl.className = "badge badge-off";
                badgeEl.textContent = totalCount > 0 ? "Đã nhận hết" : "Không có mục";
            }
        }
        if (dotEl) {
            dotEl.classList.toggle("hidden", totalClaimable <= 0 && !openFreeSp);
        }

        if (!dw.groups || dw.groups.length === 0) {
            listEl.innerHTML = `
                <div class="card">
                    <div class="empty-state">Hiện không có hoạt động Phúc Lợi Ngày nào đang mở.</div>
                </div>
            `;
            syncDailySelectionUI(acc);
            return;
        }

        const sortedGroups = dw.groups.slice().sort((a, b) => {
            const ac = (Number(a.claimable) || 0) > 0 ? 1 : 0;
            const bc = (Number(b.claimable) || 0) > 0 ? 1 : 0;
            if (bc !== ac) return bc - ac;
            return (Number(b.sort) || 0) - (Number(a.sort) || 0);
        });

        listEl.innerHTML = sortedGroups.map((g) => {
            const items = Array.isArray(g.items) ? g.items : [];
            const gClaimable = items.filter((x) => Boolean(x.canClaim ?? x.can_claim)).length;
            const gClaimed = items.filter((x) => Boolean(x.hasReceived ?? x.has_received)).length;
            const visual = getDailyGroupVisual(g);
            const gKey = String(g.kind);
            if (!(gKey in state.dailyOpenState)) {
                state.dailyOpenState[gKey] = gClaimable > 0;
            }
            const isOpen = Boolean(state.dailyOpenState[gKey]);

            const groupBadge = gClaimable > 0
                ? `<span class="badge badge-done">${gClaimable} chờ nhận</span>`
                : (gClaimed === items.length && items.length > 0
                    ? `<span class="badge badge-off">Xong ${gClaimed}/${items.length}</span>`
                    : `<span class="badge badge-off">${gClaimed}/${items.length}</span>`);
            const subText = gClaimable > 0
                ? `${gClaimable} mốc sẵn sàng nhận • ${gClaimed}/${items.length} đã nhận`
                : `${gClaimed}/${items.length} mốc đã nhận`;

            const rowsHtml = items.map((item) => {
                const eid = Number(item.id);
                const proc = Number(item.process) || 0;
                const target = Math.max(1, Number(item.target) || 1);
                const pct = Math.min(100, Math.round((proc / target) * 100));
                const isClaimable = Boolean(item.canClaim ?? item.can_claim);
                const isClaimed = Boolean(item.hasReceived ?? item.has_received);
                const isSel = isClaimable && state.selectedDailyIds.has(eid);

                const rowCls = isClaimable
                    ? `daily-item-row claimable${isSel ? " selected" : ""}`
                    : (isClaimed ? "daily-item-row claimed" : "daily-item-row locked");

                const rewardsHtml = (Array.isArray(item.rewards) ? item.rewards : [])
                    .map((r) => renderRewardPillHtml(r))
                    .join("");

                let sideHtml = "";
                if (isClaimable) {
                    sideHtml = `
                        <span class="daily-select-circle">${isSel ? "✓" : ""}</span>
                        <span class="badge badge-done">Nhận</span>
                    `;
                } else if (isClaimed) {
                    sideHtml = `<span class="badge badge-off">Đã nhận</span>`;
                } else {
                    sideHtml = `<span class="badge badge-pending">Chưa đạt</span>`;
                }

                return `
                    <div class="${rowCls}" ${isClaimable ? `data-daily-event-id="${eid}"` : ""}>
                        <div class="daily-item-main">
                            <div class="daily-item-head-line">
                                <span class="daily-milestone-tag">Mốc ${target.toLocaleString("vi-VN")}</span>
                                <span class="daily-item-intro">${escapeHtml(item.intro || `Mốc #${eid}`)}</span>
                            </div>
                            <div class="daily-item-progress-line">
                                <div class="daily-mini-bar">
                                    <div class="daily-mini-bar-fill ${pct >= 100 ? "done" : ""}" style="width:${pct}%"></div>
                                </div>
                                <span>${proc.toLocaleString("vi-VN")} / ${target.toLocaleString("vi-VN")}</span>
                            </div>
                            ${rewardsHtml ? `<div class="daily-rewards-row">${rewardsHtml}</div>` : ""}
                        </div>
                        <div class="daily-item-side">${sideHtml}</div>
                    </div>
                `;
            }).join("");

            return `
                <div class="daily-group-card ${visual.theme}${isOpen ? " is-open" : ""}" data-daily-group-kind="${escapeHtml(gKey)}">
                    <button type="button" class="daily-group-toggle" data-toggle-daily-kind="${escapeHtml(gKey)}" aria-expanded="${isOpen}">
                        <div class="daily-group-left">
                            <span class="daily-group-art">
                                <img src="${visual.icon}" alt="" loading="lazy" />
                            </span>
                            <div class="daily-group-titles">
                                <h2 class="daily-group-title">${escapeHtml(g.title || `Nhóm #${g.kind}`)}</h2>
                                <span class="daily-group-sub">${subText}</span>
                            </div>
                        </div>
                        <div class="daily-group-right">
                            ${groupBadge}
                            <span class="daily-chevron" aria-hidden="true">›</span>
                        </div>
                    </button>
                    <div class="daily-group-body">
                        <div class="daily-items-list">${rowsHtml}</div>
                    </div>
                </div>
            `;
        }).join("");

        syncDailySelectionUI(acc);
        syncToggleAllDailyBtn();
    }

    $("daily-welfare-list").addEventListener("click", (e) => {
        const toggleBtn = e.target.closest("[data-toggle-daily-kind]");
        if (toggleBtn) {
            const gKey = toggleBtn.dataset.toggleDailyKind;
            const card = toggleBtn.closest(".daily-group-card");
            if (card && gKey) {
                const nextOpen = !card.classList.contains("is-open");
                card.classList.toggle("is-open", nextOpen);
                toggleBtn.setAttribute("aria-expanded", String(nextOpen));
                state.dailyOpenState[gKey] = nextOpen;
                syncToggleAllDailyBtn();
            }
            return;
        }

        const row = e.target.closest("[data-daily-event-id]");
        if (!row) return;
        const eid = Number(row.dataset.dailyEventId);
        if (!eid) return;
        if (state.selectedDailyIds.has(eid)) {
            state.selectedDailyIds.delete(eid);
        } else {
            state.selectedDailyIds.add(eid);
        }
        syncDailySelectionUI(getActiveAccount());
    });

    $("btn-toggle-all-daily-groups").addEventListener("click", () => {
        const cards = Array.from(document.querySelectorAll(".daily-group-card"));
        if (cards.length === 0) return;
        const shouldOpen = !cards.every((c) => c.classList.contains("is-open"));
        for (const card of cards) {
            const gKey = card.dataset.dailyGroupKind;
            card.classList.toggle("is-open", shouldOpen);
            const btn = card.querySelector("[data-toggle-daily-kind]");
            if (btn) btn.setAttribute("aria-expanded", String(shouldOpen));
            if (gKey) state.dailyOpenState[gKey] = shouldOpen;
        }
        syncToggleAllDailyBtn();
    });

    $("btn-clear-daily-selected").addEventListener("click", () => {
        state.selectedDailyIds.clear();
        syncDailySelectionUI(getActiveAccount());
    });

    $("btn-refresh-daily-game").addEventListener("click", () => {
        const checkBtn = $("btn-check-sp");
        if (checkBtn && !checkBtn.disabled) {
            checkBtn.click();
            const note = $("daily-status-note");
            if (note) {
                note.textContent = "Đang gọi GitHub Actions cập nhật Phúc Lợi Ngày mới nhất (~15-25 giây)...";
                note.classList.remove("hidden");
                setTimeout(() => note.classList.add("hidden"), 25000);
            }
        }
    });

    async function dispatchClaimDaily(eventIdsCsv, labelDesc) {
        const onlyActive = $("chk-daily-only-active").checked;
        const acc = getActiveAccount();

        if (onlyActive && !acc) {
            showToast("Vui lòng chọn 1 tài khoản game trước!", true);
            return;
        }
        if (onlyActive && getTodayArenaStatus(acc).allDone) {
            showToast("Cả 3 Đấu Trường của tài khoản này đã đạt 20/20 hôm nay!", true);
            return;
        }

        const targetDesc = onlyActive ? `[${acc.label}]` : "tất cả tài khoản đang bật";
        if (!confirm(`Kích hoạt "${labelDesc}" cho ${targetDesc}?`)) return;

        const btnSel = $("btn-claim-selected-daily");
        const btnAll = $("btn-claim-all-daily");
        const note = $("daily-status-note");
        const prevCheckedAt = acc ? (acc.last_checked_at || "") : "";

        btnSel.disabled = true;
        btnAll.disabled = true;
        note.textContent = `Đã gửi lệnh "${labelDesc}" cho ${targetDesc} — đang đợi đồng bộ kết quả...`;
        note.classList.remove("hidden");

        try {
            await triggerGithubWorkflow({
                mode: "claim_daily",
                target_account_id: onlyActive ? acc.id : "",
                buy_sp_count: "0",
                daily_event_ids: eventIdsCsv,
                force_plunder: false
            });
            state.selectedDailyIds.clear();
            showToast(`Đã kích hoạt: ${labelDesc}!`);
            setTimeout(fetchLatestGithubRunStatus, 3000);

            if (onlyActive && acc) {
                clearInterval(state.checkingPollTimer);
                let tries = 0;
                state.checkingPollTimer = setInterval(async () => {
                    tries++;
                    fetchLatestGithubRunStatus();
                    const { data } = await state.sb.from("game_accounts").select("*").eq("id", acc.id).single();
                    if (data && data.last_checked_at && data.last_checked_at !== prevCheckedAt) {
                        clearInterval(state.checkingPollTimer);
                        await Promise.all([loadAccounts(), loadLogs()]);
                        note.classList.add("hidden");
                        showToast("Đã nhận thưởng Phúc Lợi Ngày và cập nhật lại trạng thái!");
                        return;
                    }
                    if (tries >= 24) {
                        clearInterval(state.checkingPollTimer);
                        note.textContent = "Hết thời gian chờ tự động — bấm Làm mới sau vài giây để xem kết quả.";
                    }
                }, 3000);
            }
        } catch (err) {
            showToast(err.message, true);
            note.classList.add("hidden");
        } finally {
            btnAll.disabled = false;
            syncDailySelectionUI(getActiveAccount());
        }
    }

    $("btn-claim-selected-daily").addEventListener("click", async () => {
        const ids = Array.from(state.selectedDailyIds);
        if (ids.length === 0) return;
        await dispatchClaimDaily(ids.join(","), `Nhận ${ids.length} mốc Phúc Lợi Ngày đã chọn`);
    });

    $("btn-claim-all-daily").addEventListener("click", async () => {
        await dispatchClaimDaily("", "Nhận tất cả Phúc Lợi Ngày có thể nhận");
    });

    async function dispatchClaimFreeSp() {
        const acc = getActiveAccount();
        if (!acc) {
            showToast("Vui lòng chọn 1 tài khoản game trước!", true);
            return;
        }
        const slots = getFreeSpSlotsForAccount(acc);
        const openSlot = slots.find((s) => s.canClaim);
        if (!openSlot) {
            showToast("Hiện chưa tới khung giờ nhận SP miễn phí (12h–14h, 18h–20h, 21h–24h) hoặc bạn đã nhận rồi!", true);
            return;
        }

        const btnHero = $("btn-claim-free-sp-hero");
        const btnDaily = $("btn-claim-free-sp-daily");
        const note1 = $("action-progress-note");
        const note2 = $("daily-status-note");
        const prevCheckedAt = acc.last_checked_at || "";

        if (btnHero) { btnHero.disabled = true; btnHero.textContent = "Đang nhận..."; }
        if (btnDaily) { btnDaily.disabled = true; btnDaily.textContent = "Đang nhận..."; }
        const msg = `Đang gọi GitHub Actions nhận +${openSlot.sp} SP miễn phí (${openSlot.label}) cho [${acc.label}]...`;
        if (note1) { note1.textContent = msg; note1.classList.remove("hidden"); }
        if (note2) { note2.textContent = msg; note2.classList.remove("hidden"); }

        try {
            await triggerGithubWorkflow({
                mode: "claim_free_sp",
                target_account_id: acc.id,
                buy_sp_count: "0",
                force_plunder: false
            });
            showToast(`Đã gửi lệnh nhận +${openSlot.sp} SP miễn phí (${openSlot.label})!`);
            setTimeout(fetchLatestGithubRunStatus, 3000);

            clearInterval(state.checkingPollTimer);
            let tries = 0;
            state.checkingPollTimer = setInterval(async () => {
                tries++;
                fetchLatestGithubRunStatus();
                const { data } = await state.sb.from("game_accounts").select("*").eq("id", acc.id).single();
                if (data && data.last_checked_at && data.last_checked_at !== prevCheckedAt) {
                    clearInterval(state.checkingPollTimer);
                    await Promise.all([loadAccounts(), loadLogs()]);
                    if (note1) note1.classList.add("hidden");
                    if (note2) note2.classList.add("hidden");
                    showToast(`Đã nhận SP miễn phí xong! Hiện có ${data.last_sp} SP.`);
                    return;
                }
                if (tries >= 24) {
                    clearInterval(state.checkingPollTimer);
                    renderFreeSpWidgets(getActiveAccount());
                    if (note1) note1.textContent = "Hết thời gian chờ tự động — bấm Làm mới sau vài giây.";
                    if (note2) note2.textContent = "Hết thời gian chờ tự động — bấm Làm mới sau vài giây.";
                }
            }, 3000);
        } catch (err) {
            showToast(err.message, true);
            renderFreeSpWidgets(getActiveAccount());
            if (note1) note1.classList.add("hidden");
            if (note2) note2.classList.add("hidden");
        }
    }

    if ($("btn-claim-free-sp-hero")) $("btn-claim-free-sp-hero").addEventListener("click", dispatchClaimFreeSp);

    // =========================================================
    // NHIỆM VỤ HÀNG NGÀY (DAILY MISSIONS — NHẬN THƯỞNG)
    // =========================================================
    if ($("btn-toggle-daily-missions")) {
        $("btn-toggle-daily-missions").addEventListener("click", () => {
            const card = $("daily-missions-card");
            const btn = $("btn-toggle-daily-missions");
            if (!card) return;
            const nextOpen = !card.classList.contains("is-open");
            card.classList.toggle("is-open", nextOpen);
            if (btn) btn.setAttribute("aria-expanded", String(nextOpen));
            state.dailyMissionsOpen = nextOpen;
        });
    }

    if ($("daily-missions-list")) {
        $("daily-missions-list").addEventListener("click", (e) => {
            const row = e.target.closest("[data-daily-mission-type]");
            if (!row) return;
            const raw = row.dataset.dailyMissionType;
            if (raw === undefined || raw === "") return;
            const tid = Number(raw);
            if (!Number.isInteger(tid) || tid < 0) return;
            if (state.selectedDailyMissionIds.has(tid)) {
                state.selectedDailyMissionIds.delete(tid);
            } else {
                state.selectedDailyMissionIds.add(tid);
            }
            syncDailyMissionsSelectionUI(getActiveAccount());
        });
    }

    if ($("btn-clear-daily-missions-selected")) {
        $("btn-clear-daily-missions-selected").addEventListener("click", () => {
            state.selectedDailyMissionIds.clear();
            syncDailyMissionsSelectionUI(getActiveAccount());
        });
    }

    if ($("btn-refresh-daily-missions")) {
        $("btn-refresh-daily-missions").addEventListener("click", () => {
            const checkBtn = $("btn-check-sp");
            if (checkBtn && !checkBtn.disabled) {
                checkBtn.click();
                const note = $("daily-missions-status-note");
                if (note) {
                    note.textContent = "Đang gọi GitHub Actions cập nhật Nhiệm Vụ Hàng Ngày mới nhất (~15-25 giây)...";
                    note.classList.remove("hidden");
                    setTimeout(() => note.classList.add("hidden"), 25000);
                }
            }
        });
    }

    async function dispatchClaimDailyMissions(taskTypesCsv, labelDesc) {
        const onlyActive = $("chk-daily-only-active") ? $("chk-daily-only-active").checked : true;
        const acc = getActiveAccount();

        if (onlyActive && !acc) {
            showToast("Vui lòng chọn 1 tài khoản game trước!", true);
            return;
        }

        const targetDesc = onlyActive ? `[${acc.label}]` : "tất cả tài khoản đang bật";
        if (!confirm(`Kích hoạt "${labelDesc}" cho ${targetDesc}?`)) return;

        const btnSel = $("btn-claim-selected-daily-missions");
        const btnAll = $("btn-claim-all-daily-missions");
        const note = $("daily-missions-status-note");
        const prevCheckedAt = acc ? (acc.last_checked_at || "") : "";

        if (btnSel) btnSel.disabled = true;
        if (btnAll) btnAll.disabled = true;
        if (note) {
            note.textContent = `Đã gửi lệnh "${labelDesc}" cho ${targetDesc} — đang đợi đồng bộ kết quả...`;
            note.classList.remove("hidden");
        }

        try {
            await triggerGithubWorkflow({
                mode: "claim_daily_missions",
                target_account_id: onlyActive ? acc.id : "",
                buy_sp_count: "0",
                daily_event_ids: taskTypesCsv,
                force_plunder: false
            });
            state.selectedDailyMissionIds.clear();
            showToast(`Đã kích hoạt: ${labelDesc}!`);
            setTimeout(fetchLatestGithubRunStatus, 3000);

            if (onlyActive && acc) {
                clearInterval(state.checkingPollTimer);
                let tries = 0;
                state.checkingPollTimer = setInterval(async () => {
                    tries++;
                    fetchLatestGithubRunStatus();
                    const { data } = await state.sb.from("game_accounts").select("*").eq("id", acc.id).single();
                    if (data && data.last_checked_at && data.last_checked_at !== prevCheckedAt) {
                        clearInterval(state.checkingPollTimer);
                        await Promise.all([loadAccounts(), loadLogs()]);
                        if (note) note.classList.add("hidden");
                        showToast("Đã nhận thưởng Nhiệm Vụ Hàng Ngày và cập nhật lại trạng thái!");
                        return;
                    }
                    if (tries >= 24) {
                        clearInterval(state.checkingPollTimer);
                        if (note) note.textContent = "Hết thời gian chờ tự động — bấm Làm mới sau vài giây để xem kết quả.";
                    }
                }, 3000);
            }
        } catch (err) {
            showToast(err.message, true);
            if (note) note.classList.add("hidden");
        } finally {
            syncDailyMissionsSelectionUI(getActiveAccount());
        }
    }

    if ($("btn-claim-selected-daily-missions")) {
        $("btn-claim-selected-daily-missions").addEventListener("click", async () => {
            const ids = Array.from(state.selectedDailyMissionIds);
            if (ids.length === 0) return;
            await dispatchClaimDailyMissions(ids.join(","), `Nhận ${ids.length} Nhiệm Vụ Hàng Ngày đã chọn`);
        });
    }

    if ($("btn-claim-all-daily-missions")) {
        $("btn-claim-all-daily-missions").addEventListener("click", async () => {
            await dispatchClaimDailyMissions("", "Nhận tất cả Nhiệm Vụ Hàng Ngày đã hoàn thành");
        });
    }

    // =========================================================
    // TAB NINJA & 6 Ô THUẬT -> ĐƯA VÀO HÀNG ĐỢI SĂN MẢNH
    // =========================================================
    const NINJA_QUALITY_INFO = {
        1:  { label: "Hạ Nhẫn",           tier: "white" },
        2:  { label: "Trung Nhẫn",        tier: "green" },
        3:  { label: "Trung Nhẫn +1",     tier: "green" },
        4:  { label: "Thượng Nhẫn",       tier: "blue" },
        5:  { label: "Thượng Nhẫn +1",    tier: "blue" },
        6:  { label: "Thượng Nhẫn +2",    tier: "blue" },
        7:  { label: "Kage",              tier: "purple" },
        8:  { label: "Kage +1",           tier: "purple" },
        9:  { label: "Kage +2",           tier: "purple" },
        10: { label: "Kage +3",           tier: "purple" },
        11: { label: "Lục Đạo",           tier: "gold" },
        12: { label: "Thức Tỉnh",         tier: "orange" },
        13: { label: "Thức Tỉnh +1",      tier: "orange" },
        14: { label: "Thức Tỉnh +2",      tier: "orange" },
        15: { label: "Siêu Thức Tỉnh +1", tier: "red" },
        16: { label: "Siêu Thức Tỉnh +2", tier: "red" },
        17: { label: "Siêu Thức Tỉnh +3", tier: "red" }
    };

    function getNinjaStatic() {
        return window.NINJA_STATIC_DATA || { heroes: {}, qualities: {}, equips: {} };
    }

    function getNinjaQualityMeta(q) {
        const qNum = Math.max(1, Number(q) || 1);
        const found = NINJA_QUALITY_INFO[qNum];
        if (found) return { q: qNum, label: `${found.label} (Bậc ${qNum})`, shortLabel: found.label, tier: found.tier };
        return { q: qNum, label: `Bậc ${qNum}`, shortLabel: `Bậc ${qNum}`, tier: qNum >= 15 ? "red" : "orange" };
    }

    function getNinjaHeadUrl(heroId, quality) {
        const st = getNinjaStatic();
        const hCfg = st.heroes[String(heroId)];
        let iconStr = hCfg && hCfg.icon ? String(hCfg.icon) : String(heroId);
        if (Number(quality) >= 12 && /^\d+$/.test(iconStr)) {
            iconStr = String(Number(iconStr) + 1);
        }
        return {
            primary: `assets/heroes/head_${iconStr}.webp`,
            fallback: hCfg && hCfg.icon ? `assets/heroes/head_${hCfg.icon}.webp` : "assets/app-icon.webp",
            frame: `assets/heroes/hq_${Math.max(1, Math.min(18, Number(quality) || 1))}.webp`
        };
    }

    function getEquipIconUrl(equipCfg) {
        const imgId = equipCfg && equipCfg.img ? equipCfg.img : "20001";
        return `assets/equips/equip_${imgId}.webp`;
    }

    function getActiveAccountHerosSnapshot(acc) {
        if (!acc) return null;
        const fromCol = (acc.last_heros && Array.isArray(acc.last_heros.heros)) ? acc.last_heros : null;
        const fromSettings = state.accountHerosMap[acc.id] || null;
        if (fromCol && fromSettings) {
            return String(fromCol.updated_at || "") >= String(fromSettings.updated_at || "") ? fromCol : fromSettings;
        }
        return fromCol || fromSettings || null;
    }

    function isSnapshotHeroExpFull(hero, teamLv) {
        const tLv = Number(teamLv) || 0;
        if (tLv <= 0 || !hero) return false;
        const lv = Number(hero.lv) || 0;
        if (lv < tLv) return false;
        const maxExp = Number(hero.maxExp) || 0;
        const exp = Number(hero.exp) || 0;
        if (maxExp > 0) return exp >= maxExp;
        return false;
    }

    function getAccountExpHeroIds(acc) {
        if (!acc || !Array.isArray(acc.exp_hero_ids)) return [];
        const out = [];
        const seen = new Set();
        for (const raw of acc.exp_hero_ids) {
            const id = Number(raw) || 0;
            if (id > 0 && !seen.has(id)) {
                seen.add(id);
                out.push(id);
                if (out.length >= 5) break;
            }
        }
        return out;
    }

    let _expQueueSaveTimer = null;
    async function saveAccountExpHeroIds(acc, nextIds) {
        if (!acc || !acc.id) return;
        const clean = nextIds.map((x) => Number(x) || 0).filter(Boolean).slice(0, 5);
        acc.exp_hero_ids = clean;
        renderExpHeroQueueSection();

        const saveEl = $("exp-queue-save-state");
        if (saveEl) {
            saveEl.textContent = "Đang lưu...";
            saveEl.style.color = "var(--ios-blue)";
            saveEl.classList.remove("hidden");
        }

        const { error } = await state.sb
            .from("game_accounts")
            .update({ exp_hero_ids: clean })
            .eq("id", acc.id);

        if (error) {
            if (saveEl) {
                saveEl.textContent = "Lỗi lưu!";
                saveEl.style.color = "var(--ios-red)";
            }
            showToast(`Lỗi lưu hàng đợi EXP: ${error.message}`, true);
            return;
        }

        if (saveEl) {
            saveEl.textContent = "✓ Đã lưu";
            saveEl.style.color = "var(--ios-green)";
            clearTimeout(_expQueueSaveTimer);
            _expQueueSaveTimer = setTimeout(() => {
                saveEl.classList.add("hidden");
            }, 2000);
        }
    }

    function getSnapshotHeroExpBar(hero, teamLv) {
        const exp = Math.max(0, Number(hero && hero.exp) || 0);
        const maxExp = Math.max(0, Number(hero && hero.maxExp) || 0);
        const isFull = isSnapshotHeroExpFull(hero, teamLv);
        if (maxExp > 0) {
            const pct = isFull ? 100 : Math.min(100, Math.round((exp / maxExp) * 100));
            const title = `EXP: ${exp.toLocaleString("vi-VN")} / ${maxExp.toLocaleString("vi-VN")} (${pct}%)`;
            return {
                isFull,
                pct,
                label: isFull ? "FULL" : `${pct}%`,
                title
            };
        }
        return {
            isFull,
            pct: isFull ? 100 : 0,
            label: isFull ? "FULL" : "--",
            title: "Bấm Đồng bộ để cập nhật thanh EXP"
        };
    }

    function renderExpHeroQueueSection() {
        const slotsEl = $("exp-queue-slots");
        const pickerEl = $("exp-hero-picker-grid");
        const countBadge = $("exp-queue-count-badge");
        const clearBtn = $("btn-clear-exp-queue");
        if (!slotsEl || !pickerEl) return;

        const acc = getActiveAccount();
        const snap = getActiveAccountHerosSnapshot(acc);
        const queueIds = getAccountExpHeroIds(acc);

        if (countBadge) countBadge.textContent = `${queueIds.length}/5 tướng`;
        if (clearBtn) clearBtn.classList.toggle("hidden", queueIds.length === 0);

        if (!acc || !snap || !Array.isArray(snap.heros) || snap.heros.length === 0) {
            slotsEl.innerHTML = Array.from({ length: 5 }, (_, i) => `
                <div class="exp-slot-item is-empty"><span class="exp-slot-empty-num">+${i + 1}</span></div>
            `).join("");
            pickerEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Chưa có dữ liệu Ninja. Hãy bấm <b>Đồng bộ</b> ở góc trên để tải danh sách tướng.</div>`;
            return;
        }

        const st = getNinjaStatic();
        const teamLv = Number(acc.last_team_lv) || 0;
        const heroById = Object.create(null);
        for (const h of snap.heros) heroById[Number(h.id)] = h;

        // 1. Render 5 ô hàng đợi nhận EXP
        const slotHtml = [];
        for (let i = 0; i < 5; i++) {
            const hid = queueIds[i];
            const h = hid ? heroById[hid] : null;
            if (!h) {
                slotHtml.push(`<div class="exp-slot-item is-empty"><span class="exp-slot-empty-num">+${i + 1}</span></div>`);
                continue;
            }
            const hCfg = st.heroes[String(h.id)];
            const name = hCfg ? hCfg.name : `Ninja #${h.id}`;
            const urls = getNinjaHeadUrl(h.id, h.q);
            const expBar = getSnapshotHeroExpBar(h, teamLv);
            slotHtml.push(`
                <button type="button" class="exp-slot-item" data-exp-remove="${h.id}" title="Bấm để bỏ ${escapeHtml(name)} khỏi hàng đợi • ${escapeHtml(expBar.title)}">
                    <div class="exp-slot-avatar">
                        <img class="ninja-avatar-img" src="${urls.primary}" alt="${escapeHtml(name)}" loading="lazy" onerror="this.onerror=null;this.src='${urls.fallback}';" />
                        <img class="ninja-avatar-frame" src="${urls.frame}" alt="" loading="lazy" onerror="this.style.display='none'" />
                        <span class="ninja-lv-pill">Lv.${Number(h.lv) || 1}</span>
                        ${expBar.isFull ? `<span class="exp-full-pill">FULL</span>` : ""}
                        <span class="exp-slot-remove">×</span>
                    </div>
                    <span class="exp-slot-name">${escapeHtml(name)}</span>
                    <div class="exp-mini-bar"><div class="exp-mini-fill${expBar.isFull ? " is-full" : ""}" style="width:${expBar.pct}%"></div></div>
                    <span class="exp-mini-pct${expBar.isFull ? " is-full" : ""}">${expBar.label}</span>
                </button>
            `);
        }
        slotsEl.innerHTML = slotHtml.join("");

        // 2. Render danh sách full tướng bên dưới
        const kw = ($("exp-hero-search") ? $("exp-hero-search").value : "").trim().toLowerCase();
        const filterMode = $("exp-hero-filter") ? $("exp-hero-filter").value : "not_full";
        const orderMap = new Map();
        queueIds.forEach((id, idx) => orderMap.set(id, idx + 1));

        const sortedHeros = snap.heros.slice().sort((a, b) => {
            const fullA = isSnapshotHeroExpFull(a, teamLv) ? 1 : 0;
            const fullB = isSnapshotHeroExpFull(b, teamLv) ? 1 : 0;
            if (fullA !== fullB) return fullA - fullB;
            const lvDiff = (Number(b.lv) || 0) - (Number(a.lv) || 0);
            if (lvDiff !== 0) return lvDiff;
            const qDiff = (Number(b.q) || 0) - (Number(a.q) || 0);
            if (qDiff !== 0) return qDiff;
            return (Number(a.id) || 0) - (Number(b.id) || 0);
        });

        const filtered = sortedHeros.filter((h) => {
            const hCfg = st.heroes[String(h.id)];
            const name = hCfg ? hCfg.name : `Ninja #${h.id}`;
            if (kw && !name.toLowerCase().includes(kw) && !String(h.id).includes(kw)) return false;
            if (filterMode === "not_full" && isSnapshotHeroExpFull(h, teamLv) && !orderMap.has(Number(h.id))) {
                return false;
            }
            return true;
        });

        if (filtered.length === 0) {
            pickerEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Không có tướng nào khớp bộ lọc.</div>`;
            return;
        }

        pickerEl.innerHTML = filtered.map((h) => {
            const hCfg = st.heroes[String(h.id)];
            const name = hCfg ? hCfg.name : `Ninja #${h.id}`;
            const urls = getNinjaHeadUrl(h.id, h.q);
            const orderNo = orderMap.get(Number(h.id)) || 0;
            const expBar = getSnapshotHeroExpBar(h, teamLv);
            return `
                <button type="button" class="exp-picker-card${orderNo ? " is-selected" : ""}${expBar.isFull ? " is-full-exp" : ""}" data-exp-pick="${h.id}" title="${escapeHtml(name)} • ${escapeHtml(expBar.title)}">
                    <div class="exp-picker-avatar">
                        <img class="ninja-avatar-img" src="${urls.primary}" alt="${escapeHtml(name)}" loading="lazy" onerror="this.onerror=null;this.src='${urls.fallback}';" />
                        <img class="ninja-avatar-frame" src="${urls.frame}" alt="" loading="lazy" onerror="this.style.display='none'" />
                        <span class="ninja-lv-pill">Lv.${Number(h.lv) || 1}</span>
                        ${orderNo ? `<span class="exp-order-pill">#${orderNo}</span>` : ""}
                        ${expBar.isFull ? `<span class="exp-full-pill">FULL</span>` : ""}
                    </div>
                    <span class="exp-picker-name">${escapeHtml(name)}</span>
                    <div class="exp-mini-bar"><div class="exp-mini-fill${expBar.isFull ? " is-full" : ""}" style="width:${expBar.pct}%"></div></div>
                    <span class="exp-mini-pct${expBar.isFull ? " is-full" : ""}">${expBar.label}</span>
                </button>
            `;
        }).join("");
    }

    function getAccountUpgradeQueue(acc) {
        if (!acc || !Array.isArray(acc.upgrade_hero_queue)) return [];
        const out = [];
        const seen = new Set();
        for (const raw of acc.upgrade_hero_queue) {
            const heroId = Number(raw && (raw.hero_id || raw.id)) || 0;
            const steps = Math.max(0, Number(raw && raw.steps) || 0);
            if (heroId > 0 && steps > 0 && !seen.has(heroId)) {
                seen.add(heroId);
                out.push({
                    hero_id: heroId,
                    steps,
                    added_at: (raw && raw.added_at) || new Date().toISOString()
                });
            }
        }
        return out;
    }

    async function saveAccountUpgradeQueue(acc, nextQueue, toastMsg = "") {
        if (!acc || !acc.id) return false;
        const clean = (Array.isArray(nextQueue) ? nextQueue : [])
            .map((x) => ({
                hero_id: Number(x && (x.hero_id || x.id)) || 0,
                steps: Math.max(1, Math.min(15, Number(x && x.steps) || 1)),
                added_at: (x && x.added_at) || new Date().toISOString()
            }))
            .filter((x) => x.hero_id > 0);

        acc.upgrade_hero_queue = clean;
        renderNinjaTab();
        if (state.selectedNinjaId) updateNinjaDetailUpgradeBox(state.selectedNinjaId);

        const { error } = await state.sb
            .from("game_accounts")
            .update({ upgrade_hero_queue: clean })
            .eq("id", acc.id);

        if (error) {
            showToast(`Lỗi lưu ưu tiên tăng bậc: ${error.message}`, true);
            return false;
        }
        if (toastMsg) showToast(toastMsg);
        return true;
    }

    function updateNinjaDetailUpgradeBox(heroId) {
        const acc = getActiveAccount();
        const statusPill = $("ninja-upgrade-status-pill");
        const stepsInput = $("ninja-upg-steps");
        const saveBtn = $("btn-save-ninja-upgrade");
        const removeBtn = $("btn-remove-ninja-upgrade");
        if (!statusPill || !stepsInput || !saveBtn || !removeBtn) return;

        const queue = getAccountUpgradeQueue(acc);
        const found = queue.find((x) => x.hero_id === Number(heroId));
        if (found) {
            statusPill.textContent = `Đang ưu tiên: +${found.steps} bậc`;
            statusPill.className = "badge badge-info";
            stepsInput.value = String(found.steps);
            saveBtn.textContent = `Cập nhật (+${found.steps} bậc)`;
            removeBtn.classList.remove("hidden");
        } else {
            statusPill.textContent = "Chưa đặt";
            statusPill.className = "badge badge-off";
            stepsInput.value = "1";
            saveBtn.textContent = "Tăng bậc Ninja";
            removeBtn.classList.add("hidden");
        }
    }

    function renderNinjaTab() {
        renderExpHeroQueueSection();
        const gridEl = $("ninjas-grid");
        const badgeEl = $("ninja-count-badge");
        const hintEl = $("ninja-account-hint");
        if (!gridEl) return;

        const acc = getActiveAccount();
        if (!acc) {
            if (badgeEl) badgeEl.textContent = "0 Ninja";
            if (hintEl) hintEl.textContent = "Chưa chọn tài khoản";
            gridEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Hãy thêm và chọn tài khoản game trước.</div>`;
            return;
        }

        const snap = getActiveAccountHerosSnapshot(acc);
        if (!snap || !Array.isArray(snap.heros) || snap.heros.length === 0) {
            if (badgeEl) badgeEl.textContent = "Chưa đồng bộ";
            if (hintEl) hintEl.textContent = `${acc.label} (S${acc.server_id}) • Bấm Đồng bộ hoặc Kiểm tra để tải danh sách Ninja`;
            gridEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Chưa có dữ liệu Ninja cho <b>${escapeHtml(acc.label)}</b>.<br/>Hãy bấm nút <b>Đồng bộ</b> ở góc trên (hoặc nút Kiểm tra ở tab Săn Mảnh) để tải toàn bộ Ninja về.</div>`;
            return;
        }

        const st = getNinjaStatic();
        const upgradeQueue = getAccountUpgradeQueue(acc);
        const upgradeMap = new Map(upgradeQueue.map((x) => [x.hero_id, x.steps]));
        const upgStripEl = $("ninja-upgrade-queue-strip");
        if (upgStripEl) {
            if (upgradeQueue.length > 0) {
                upgStripEl.classList.remove("hidden");
                upgStripEl.innerHTML = `<span class="ninja-upg-strip-lbl">Ưu tiên tăng bậc:</span>` + upgradeQueue.map((item) => {
                    const hCfg = st.heroes[String(item.hero_id)];
                    const nm = hCfg ? hCfg.name : `Ninja #${item.hero_id}`;
                    return `<button type="button" class="ninja-upg-chip" data-upg-open="${item.hero_id}">${escapeHtml(nm)} <b>+${item.steps} bậc</b> <span class="ninja-upg-chip-x" data-upg-del="${item.hero_id}">×</span></button>`;
                }).join("");
            } else {
                upgStripEl.classList.add("hidden");
                upgStripEl.innerHTML = "";
            }
        }
        const kw = ($("ninja-search-input") ? $("ninja-search-input").value : "").trim().toLowerCase();
        const filterMode = $("ninja-filter-select") ? $("ninja-filter-select").value : "all";

        const heros = snap.heros.slice().sort((a, b) => {
            const qDiff = (Number(b.q) || 0) - (Number(a.q) || 0);
            if (qDiff !== 0) return qDiff;
            const lvDiff = (Number(b.lv) || 0) - (Number(a.lv) || 0);
            if (lvDiff !== 0) return lvDiff;
            return (Number(a.id) || 0) - (Number(b.id) || 0);
        });

        if (badgeEl) badgeEl.textContent = `${heros.length} Ninja`;
        if (hintEl) {
            const timeTxt = snap.updated_at ? ` • Cập nhật ${formatDate(snap.updated_at)}` : "";
            hintEl.textContent = `${acc.label} (S${acc.server_id})${timeTxt}`;
        }

        const filtered = heros.filter((h) => {
            const hCfg = st.heroes[String(h.id)];
            const name = hCfg ? hCfg.name : `Ninja #${h.id}`;
            if (kw && !name.toLowerCase().includes(kw) && !String(h.id).includes(kw)) return false;
            const learned = Array.isArray(h.eq) ? h.eq.reduce((s, v) => s + (Number(v) ? 1 : 0), 0) : 0;
            const hasSlots = Boolean(st.qualities[`${h.id}_${h.q}`]);
            if (filterMode === "missing" && (!hasSlots || learned >= 6)) return false;
            if (filterMode === "full" && learned < 6) return false;
            return true;
        });

        if (filtered.length === 0) {
            gridEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Không có Ninja nào khớp bộ lọc.</div>`;
            return;
        }

        gridEl.innerHTML = filtered.map((h) => {
            const hCfg = st.heroes[String(h.id)];
            const name = hCfg ? hCfg.name : `Ninja #${h.id}`;
            const qMeta = getNinjaQualityMeta(h.q);
            const urls = getNinjaHeadUrl(h.id, h.q);
            const learned = Array.isArray(h.eq) ? h.eq.reduce((s, v) => s + (Number(v) ? 1 : 0), 0) : 0;
            const hasSlots = Boolean(st.qualities[`${h.id}_${h.q}`]);
            const eqBadge = hasSlots ? `${learned}/6` : "MAX";
            const eqDoneCls = (!hasSlots || learned >= 6) ? "done" : "";
            const upgSteps = upgradeMap.get(Number(h.id)) || 0;

            return `
                <button type="button" class="ninja-card nq-tier-${qMeta.tier}" data-ninja-id="${h.id}">
                    <div class="ninja-avatar-wrap">
                        <img class="ninja-avatar-img" src="${urls.primary}" alt="${escapeHtml(name)}" loading="lazy" onerror="this.onerror=null;this.src='${urls.fallback}';" />
                        <img class="ninja-avatar-frame" src="${urls.frame}" alt="" loading="lazy" onerror="this.style.display='none'" />
                        <span class="ninja-lv-pill">Lv.${Number(h.lv) || 1}</span>
                        ${upgSteps > 0 ? `<span class="ninja-upg-badge">▲+${upgSteps}</span>` : ""}
                        <span class="ninja-eq-count ${eqDoneCls}">${eqBadge}</span>
                    </div>
                    <div class="ninja-name">${escapeHtml(name)}</div>
                    <div class="ninja-rank-pill nq-pill-${qMeta.tier}">${escapeHtml(qMeta.shortLabel)}</div>
                </button>
            `;
        }).join("");
    }

    function openNinjaDetailModal(heroId) {
        const acc = getActiveAccount();
        const snap = getActiveAccountHerosSnapshot(acc);
        if (!acc || !snap || !Array.isArray(snap.heros)) return;

        const hero = snap.heros.find((x) => Number(x.id) === Number(heroId));
        if (!hero) return;
        state.selectedNinjaId = Number(hero.id);

        const st = getNinjaStatic();
        const hCfg = st.heroes[String(hero.id)];
        const name = hCfg ? hCfg.name : `Ninja #${hero.id}`;
        const qMeta = getNinjaQualityMeta(hero.q);
        const urls = getNinjaHeadUrl(hero.id, hero.q);

        const heroInfoEl = $("ninja-modal-hero-info");
        if (heroInfoEl) {
            heroInfoEl.innerHTML = `
                <div class="ninja-avatar-wrap" style="margin-bottom:0;width:58px;height:58px;">
                    <img class="ninja-avatar-img" src="${urls.primary}" alt="" onerror="this.onerror=null;this.src='${urls.fallback}';" />
                    <img class="ninja-avatar-frame" src="${urls.frame}" alt="" onerror="this.style.display='none'" />
                    <span class="ninja-lv-pill">Lv.${Number(hero.lv) || 1}</span>
                </div>
                <div class="ninja-modal-hero-meta">
                    <div class="ninja-modal-hero-title">${escapeHtml(name)}</div>
                    <div><span class="ninja-rank-pill nq-pill-${qMeta.tier}">${escapeHtml(qMeta.label)}</span></div>
                </div>
            `;
        }

        const slotIds = st.qualities[`${hero.id}_${hero.q}`] || [];
        const slotsEl = $("ninja-modal-slots");
        const bagItems = snap.items || {};
        const bagEquips = snap.equips || {};
        const queuedSet = new Set(
            (state.targets || [])
                .filter((t) => Number(t.current_qty) < Number(t.target_qty))
                .map((t) => Number(t.fragment_id))
        );

        if (!slotIds.length) {
            slotsEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Ninja này đã đạt bậc tối đa!</div>`;
        } else {
            slotsEl.innerHTML = slotIds.map((eid, idx) => {
                const learned = Boolean(hero.eq && Number(hero.eq[idx]) === 1);
                const eqCfg = st.equips[String(eid)] || { name: `Thuật #${eid}`, img: "20001", q: 1, lv: 1, fid: 0, famt: 0 };
                const eqIcon = getEquipIconUrl(eqCfg);

                if (learned) {
                    return `
                        <div class="ninja-slot-tile learned">
                            <div class="ninja-slot-box q-ring-${eqCfg.q || 1}">
                                <img src="${eqIcon}" alt="${escapeHtml(eqCfg.name)}" loading="lazy" onerror="this.style.opacity='0.25'" />
                                <span class="ninja-slot-check">✓</span>
                            </div>
                            <div class="ninja-slot-name">${escapeHtml(eqCfg.name)}</div>
                        </div>
                    `;
                }

                const huntFragId = eqCfg.fid > 0 ? Number(eqCfg.fid) : Number(eid);
                const isQueued = queuedSet.has(huntFragId);
                const haveFull = Number(bagEquips[String(eid)]) || 0;
                const haveFrag = eqCfg.fid > 0 ? (Number(bagItems[String(eqCfg.fid)]) || 0) : 0;
                const canCraftNow = haveFull > 0 || (eqCfg.fid > 0 && eqCfg.famt > 0 && haveFrag >= eqCfg.famt);

                let tagHtml = "";
                if (isQueued) {
                    tagHtml = `<span class="ninja-slot-tag">Đang săn</span>`;
                } else if (canCraftNow) {
                    tagHtml = `<span class="ninja-slot-tag ready">Đủ mảnh</span>`;
                }

                return `
                    <button type="button" class="ninja-slot-tile missing" data-slot-idx="${idx}" data-equip-id="${eid}">
                        ${tagHtml}
                        <div class="ninja-slot-box ninja-slot-plus-box">+</div>
                        <div class="ninja-slot-name">${escapeHtml(eqCfg.name)}</div>
                    </button>
                `;
            }).join("");
        }

        $("ninja-detail-modal").classList.remove("hidden");
        updateNinjaDetailUpgradeBox(hero.id);
    }

    function openNinjaQueuePopup(equipId, slotIdx) {
        const acc = getActiveAccount();
        const snap = getActiveAccountHerosSnapshot(acc);
        if (!acc || !snap) return;

        const st = getNinjaStatic();
        const eqCfg = st.equips[String(equipId)];
        if (!eqCfg) return;

        const isFragBased = Number(eqCfg.fid) > 0;
        const huntId = isFragBased ? Number(eqCfg.fid) : Number(equipId);
        const needForOne = isFragBased ? Math.max(1, Number(eqCfg.famt) || 1) : 1;
        const haveInBag = isFragBased
            ? (Number((snap.items || {})[String(eqCfg.fid)]) || 0)
            : (Number((snap.equips || {})[String(equipId)]) || 0);
        const haveFullEquip = Number((snap.equips || {})[String(equipId)]) || 0;

        const existingTarget = (state.targets || []).find((t) => Number(t.fragment_id) === huntId);
        let suggestedQty = needForOne;
        if (existingTarget && Number(existingTarget.target_qty) >= needForOne) {
            suggestedQty = Number(existingTarget.target_qty) + needForOne;
        } else if (haveInBag >= needForOne) {
            suggestedQty = haveInBag + needForOne;
        }

        state.pendingQueueSlot = {
            equipId: Number(equipId),
            slotIdx: Number(slotIdx),
            eqCfg,
            isFragBased,
            huntId,
            haveInBag,
            existingTarget
        };

        const fragCat = state.catalogMap[huntId];
        const fragTitle = isFragBased
            ? (fragCat ? formatFragmentLabel(fragCat) : `${eqCfg.name} (Mảnh)`)
            : `${eqCfg.name} (Rơi trực tiếp)`;

        const fullNote = (isFragBased && haveFullEquip > 0)
            ? `<div style="color:#16a34a;font-weight:700;">✓ Trong túi đang có sẵn ${haveFullEquip} thuật hoàn chỉnh!</div>`
            : "";
        const queueNote = existingTarget
            ? `<div style="color:#0284c7;font-weight:600;">Đang có trong hàng đợi: ${existingTarget.current_qty}/${existingTarget.target_qty} mảnh</div>`
            : "";

        $("ninja-queue-body").innerHTML = `
            <div class="ninja-queue-equip-card">
                <img src="${getEquipIconUrl(eqCfg)}" alt="${escapeHtml(eqCfg.name)}" onerror="this.src='${getFragmentIconUrl(huntId)}'" />
                <div class="ninja-queue-meta">
                    <strong style="font-size:0.92rem;">${escapeHtml(eqCfg.name)}</strong>
                    <span class="muted">Yêu cầu Ninja Lv.${eqCfg.lv || 1} • ${escapeHtml(fragTitle)}</span>
                    <span>Trong túi hiện có: <b>${haveInBag} / ${needForOne}</b> ${isFragBased ? "mảnh" : "thuật"}</span>
                    ${fullNote}
                    ${queueNote}
                </div>
            </div>
        `;

        $("nq-target-qty").value = String(suggestedQty);
        $("nq-min-drop").value = String(existingTarget ? (Number(existingTarget.min_drop) || 1) : 1);
        $("ninja-queue-modal").classList.remove("hidden");
    }

    if ($("ninja-search-input")) $("ninja-search-input").addEventListener("input", renderNinjaTab);
    if ($("ninja-filter-select")) $("ninja-filter-select").addEventListener("change", renderNinjaTab);
    if ($("exp-hero-search")) $("exp-hero-search").addEventListener("input", renderExpHeroQueueSection);
    if ($("exp-hero-filter")) $("exp-hero-filter").addEventListener("change", renderExpHeroQueueSection);

    if ($("btn-toggle-exp-section")) {
        $("btn-toggle-exp-section").addEventListener("click", () => {
            const wrap = $("exp-hero-card");
            const btn = $("btn-toggle-exp-section");
            if (!wrap || !btn) return;
            const open = wrap.classList.toggle("is-open");
            btn.setAttribute("aria-expanded", open ? "true" : "false");
        });
    }

    if ($("btn-toggle-ninja-list")) {
        $("btn-toggle-ninja-list").addEventListener("click", () => {
            const wrap = $("ninja-list-collapsible");
            const btn = $("btn-toggle-ninja-list");
            if (!wrap || !btn) return;
            const open = wrap.classList.toggle("is-open");
            btn.setAttribute("aria-expanded", open ? "true" : "false");
        });
    }

    if ($("btn-clear-exp-queue")) {
        $("btn-clear-exp-queue").addEventListener("click", () => {
            const acc = getActiveAccount();
            if (!acc) return;
            saveAccountExpHeroIds(acc, []);
        });
    }

    if ($("exp-queue-slots")) {
        $("exp-queue-slots").addEventListener("click", (e) => {
            const btn = e.target.closest("[data-exp-remove]");
            if (!btn) return;
            const acc = getActiveAccount();
            if (!acc) return;
            const hid = Number(btn.dataset.expRemove);
            const cur = getAccountExpHeroIds(acc);
            saveAccountExpHeroIds(acc, cur.filter((id) => id !== hid));
        });
    }

    if ($("exp-hero-picker-grid")) {
        $("exp-hero-picker-grid").addEventListener("click", (e) => {
            const btn = e.target.closest("[data-exp-pick]");
            if (!btn) return;
            const acc = getActiveAccount();
            if (!acc) return;
            const hid = Number(btn.dataset.expPick);
            const cur = getAccountExpHeroIds(acc);
            if (cur.includes(hid)) {
                saveAccountExpHeroIds(acc, cur.filter((id) => id !== hid));
            } else {
                if (cur.length >= 5) {
                    showToast("Hàng đợi đã đủ 5/5 tướng — bấm vào tướng ở hàng trên để bỏ bớt!", true);
                    return;
                }
                saveAccountExpHeroIds(acc, [...cur, hid]);
            }
        });
    }
    if ($("btn-sync-ninjas")) {
        $("btn-sync-ninjas").addEventListener("click", () => {
            const checkBtn = $("btn-check-sp");
            if (checkBtn && !checkBtn.disabled) {
                checkBtn.click();
            } else {
                showToast("Đang đồng bộ hoặc chưa chọn tài khoản!", true);
            }
        });
    }

    if ($("ninjas-grid")) {
        $("ninjas-grid").addEventListener("click", (e) => {
            const card = e.target.closest("[data-ninja-id]");
            if (!card) return;
            openNinjaDetailModal(Number(card.dataset.ninjaId));
        });
    }

    if ($("ninja-upgrade-queue-strip")) {
        $("ninja-upgrade-queue-strip").addEventListener("click", (e) => {
            const delEl = e.target.closest("[data-upg-del]");
            if (delEl) {
                e.stopPropagation();
                const acc = getActiveAccount();
                if (!acc) return;
                const hid = Number(delEl.dataset.upgDel);
                const next = getAccountUpgradeQueue(acc).filter((x) => x.hero_id !== hid);
                saveAccountUpgradeQueue(acc, next, "Đã hủy ưu tiên tăng bậc!");
                return;
            }
            const openEl = e.target.closest("[data-upg-open]");
            if (openEl) {
                openNinjaDetailModal(Number(openEl.dataset.upgOpen));
            }
        });
    }

    if ($("btn-upg-step-dec")) {
        $("btn-upg-step-dec").addEventListener("click", () => {
            const inp = $("ninja-upg-steps");
            if (!inp) return;
            inp.value = String(Math.max(1, (Number(inp.value) || 1) - 1));
        });
    }

    if ($("btn-upg-step-inc")) {
        $("btn-upg-step-inc").addEventListener("click", () => {
            const inp = $("ninja-upg-steps");
            if (!inp) return;
            inp.value = String(Math.min(15, (Number(inp.value) || 1) + 1));
        });
    }

    if ($("btn-save-ninja-upgrade")) {
        $("btn-save-ninja-upgrade").addEventListener("click", async () => {
            const acc = getActiveAccount();
            const hid = Number(state.selectedNinjaId) || 0;
            if (!acc || !hid) return;
            const steps = Math.max(1, Math.min(15, Number($("ninja-upg-steps").value) || 1));
            const st = getNinjaStatic();
            const hCfg = st.heroes[String(hid)];
            const name = hCfg ? hCfg.name : `Ninja #${hid}`;

            const cur = getAccountUpgradeQueue(acc);
            const idx = cur.findIndex((x) => x.hero_id === hid);
            if (idx >= 0) {
                cur[idx].steps = steps;
            } else {
                cur.push({ hero_id: hid, steps, added_at: new Date().toISOString() });
            }
            await saveAccountUpgradeQueue(acc, cur, `Đã ưu tiên tăng +${steps} bậc cho ${name}!`);
        });
    }

    if ($("btn-remove-ninja-upgrade")) {
        $("btn-remove-ninja-upgrade").addEventListener("click", async () => {
            const acc = getActiveAccount();
            const hid = Number(state.selectedNinjaId) || 0;
            if (!acc || !hid) return;
            const next = getAccountUpgradeQueue(acc).filter((x) => x.hero_id !== hid);
            await saveAccountUpgradeQueue(acc, next, "Đã hủy ưu tiên tăng bậc cho Ninja này!");
        });
    }

    if ($("ninja-modal-slots")) {
        $("ninja-modal-slots").addEventListener("click", (e) => {
            const slotBtn = e.target.closest("[data-equip-id]");
            if (!slotBtn) return;
            openNinjaQueuePopup(Number(slotBtn.dataset.equipId), Number(slotBtn.dataset.slotIdx));
        });
    }

    const closeNinjaDetailModal = () => $("ninja-detail-modal") && $("ninja-detail-modal").classList.add("hidden");
    const closeNinjaQueueModal = () => {
        if ($("ninja-queue-modal")) $("ninja-queue-modal").classList.add("hidden");
        state.pendingQueueSlot = null;
    };

    if ($("btn-close-ninja-modal")) $("btn-close-ninja-modal").addEventListener("click", closeNinjaDetailModal);
    if ($("ninja-detail-modal")) {
        $("ninja-detail-modal").addEventListener("click", (e) => {
            if (e.target === $("ninja-detail-modal")) closeNinjaDetailModal();
        });
    }

    if ($("btn-close-queue-modal")) $("btn-close-queue-modal").addEventListener("click", closeNinjaQueueModal);
    if ($("btn-cancel-queue-modal")) $("btn-cancel-queue-modal").addEventListener("click", closeNinjaQueueModal);
    if ($("ninja-queue-modal")) {
        $("ninja-queue-modal").addEventListener("click", (e) => {
            if (e.target === $("ninja-queue-modal")) closeNinjaQueueModal();
        });
    }

    if ($("ninja-queue-form")) {
        $("ninja-queue-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const pending = state.pendingQueueSlot;
            if (!pending || !state.activeAccountId) return;

            const target_qty = Math.max(1, Number($("nq-target-qty").value) || 1);
            const min_drop = Math.max(1, Number($("nq-min-drop").value) || 1);
            const btn = $("btn-submit-queue-modal");
            btn.disabled = true;
            btn.textContent = "Đang thêm...";

            try {
                // Nếu là thuật rơi trực tiếp (chưa có trong fragment_catalog), tự động bổ sung vào fragment_catalog trước để thỏa khóa ngoại
                if (!state.catalogMap[pending.huntId]) {
                    const catPayload = {
                        id: pending.huntId,
                        name: pending.eqCfg.name,
                        drop_chapters: Array.isArray(pending.eqCfg.drops) ? pending.eqCfg.drops : [],
                        story_chapters: [],
                        quality: Number(pending.eqCfg.q) || 1,
                        merge_equip_id: pending.equipId,
                        forge_amount: 1
                    };
                    const { error: catErr } = await state.sb.from("fragment_catalog").upsert([catPayload], { onConflict: "id" });
                    if (catErr) throw catErr;
                    await loadCatalog();
                }

                const maxOrder = (state.targets || []).reduce((m, t) => Math.max(m, Number(t.sort_order) || 0), 0);
                const payload = {
                    account_id: state.activeAccountId,
                    fragment_id: pending.huntId,
                    target_qty,
                    current_qty: pending.haveInBag,
                    min_drop,
                    sort_order: pending.existingTarget ? pending.existingTarget.sort_order : (maxOrder + 1),
                    updated_at: new Date().toISOString()
                };

                const { error } = await state.sb
                    .from("hunt_targets")
                    .upsert([payload], { onConflict: "account_id,fragment_id" });
                if (error) throw error;

                await loadTargets();
                showToast(`Đã đưa [${pending.eqCfg.name}] (Mục tiêu: ${target_qty}) vào hàng đợi săn mảnh!`);
                closeNinjaQueueModal();
                if (state.selectedNinjaId) openNinjaDetailModal(state.selectedNinjaId);
            } catch (err) {
                showToast(`Lỗi thêm vào hàng đợi: ${err.message}`, true);
            } finally {
                btn.disabled = false;
                btn.textContent = "+ Đưa vào hàng đợi";
            }
        });
    }
    $("btn-claim-free-sp-daily").addEventListener("click", dispatchClaimFreeSp);

    // =========================================================
    // TAB BXH TOP 20: ENGINE THẬT TRONG WEB WORKER + XẾP ĐỘI HÌNH THỦ
    // =========================================================
    async function loadArenaTop20Entries() {
        state.rankingEntriesByMode = { normal: [], limited: [] };
        if (!state.sb || !state.activeAccountId) return;
        const { data, error } = await state.sb
            .from("arena_top20_entries")
            .select("*")
            .eq("account_id", state.activeAccountId)
            .order("rank", { ascending: true });
        if (error || !Array.isArray(data)) return;
        for (const row of data) {
            if (row.mode === "normal") state.rankingEntriesByMode.normal.push(row);
            else if (row.mode === "limited") state.rankingEntriesByMode.limited.push(row);
        }
    }

    function getWorkerPoolSize() {
        const cores = Number(navigator.hardwareConcurrency) || 4;
        const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || "");
        const maxPool = isMobile ? 4 : 6;
        return Math.max(2, Math.min(maxPool, cores - 1));
    }

    function ensureBattleWorkerPool() {
        if (state.rankingWorkerPool.length > 0) return state.rankingWorkerPool;
        if (window.location && window.location.protocol === "file:") {
            const prog = $("rank-sim-progress");
            const txt = $("rank-sim-progress-text");
            if (prog && txt) {
                prog.classList.remove("hidden");
                txt.textContent = "Trình duyệt chặn Web Worker khi mở trực tiếp file:// — hãy mở qua http://localhost hoặc GitHub Pages.";
            }
            return null;
        }
        try {
            const size = getWorkerPoolSize();
            const pool = [];
            for (let i = 0; i < size; i++) {
                const w = new Worker("engine/battleWorker.js?v=4");
                w.onmessage = (ev) => handleBattleWorkerMessage(ev.data || {}, i);
                w.onerror = (err) => {
                    console.error(`[WORKER-${i}-ERR]`, err);
                    const prog = $("rank-sim-progress");
                    const txt = $("rank-sim-progress-text");
                    if (prog && txt) {
                        prog.classList.remove("hidden");
                        txt.textContent = `Lỗi Battle Engine Worker: ${err.message || "không tải được"}`;
                    }
                };
                pool.push(w);
            }
            state.rankingWorkerPool = pool;
            state.rankingWorkerSyncedKeys = new Array(size).fill("");
            return pool;
        } catch (err) {
            const prog = $("rank-sim-progress");
            const txt = $("rank-sim-progress-text");
            if (prog && txt) {
                prog.classList.remove("hidden");
                txt.textContent = `Không khởi tạo được Web Worker: ${err.message || err}`;
            }
            return null;
        }
    }

    function getActiveRankingLineupIds(acc, mode) {
        const custom = state.rankingCustomLineup[mode];
        if (Array.isArray(custom) && custom.length > 0) return custom.slice(0, 5);

        const bs = acc && acc.last_battle_state && typeof acc.last_battle_state === "object" ? acc.last_battle_state : null;
        if (bs) {
            const defKey = mode === "limited" ? "limited_def_ids" : "normal_def_ids";
            if (Array.isArray(bs[defKey]) && bs[defKey].length > 0) return bs[defKey].slice(0, 5);
        }
        const top20 = acc && acc.last_arena_top20 && acc.last_arena_top20[mode];
        if (top20 && Array.isArray(top20.my_heros) && top20.my_heros.length > 0) {
            return top20.my_heros.map((h) => Number(h.id)).filter((x) => x > 0).slice(0, 5);
        }
        return state.rankingHeroCatalog.slice(0, 5).map((h) => h.id);
    }

    function getRankingHeroByIdMap() {
        const map = Object.create(null);
        for (const h of state.rankingHeroCatalog) map[h.id] = h;
        return map;
    }

    function sortIdsFrontToBack(ids) {
        const map = getRankingHeroByIdMap();
        return ids.slice().sort((a, b) => {
            const ha = map[a];
            const hb = map[b];
            const tpA = ha ? (Number(ha.targetPoint) || 0) : 0;
            const tpB = hb ? (Number(hb.targetPoint) || 0) : 0;
            if (tpA !== tpB) return tpA - tpB;
            return a - b;
        });
    }

    function normalizePlayerName(str) {
        return String(str || "")
            .replace(/[\u200B-\u200D\uFEFF\u3164\u00A0\s]+/g, "")
            .toLowerCase();
    }

    function isOpponentMe(opp, acc, modeData, myPlayerId) {
        if (!opp) return false;
        const fid = Number(opp.fighter_id) || 0;
        if (myPlayerId > 0 && fid === myPlayerId) return true;
        const myRank = Number(modeData && modeData.my_rank) || 0;
        if (myRank > 0 && Number(opp.rank) === myRank) return true;
        const oppNameNorm = normalizePlayerName(opp.player_name || opp.name);
        const accLabelBase = normalizePlayerName(String((acc && acc.label) || "").split("-")[0]);
        const myPower = Number(modeData && modeData.my_power) || 0;
        const oppPower = Number(opp.fight_value || opp.power) || 0;
        if (oppNameNorm && accLabelBase && oppNameNorm === accLabelBase && (myPower <= 0 || Math.abs(oppPower - myPower) <= 5000)) {
            return true;
        }
        return false;
    }

    function buildSmartPriorityQueue(entries, myRank, myPlayerId, acc, modeData) {
        const list = (Array.isArray(entries) ? entries : []).slice();
        const anchor = myRank > 0 ? myRank : 15;
        list.sort((a, b) => {
            const ra = Number(a.rank) || 99;
            const rb = Number(b.rank) || 99;
            const aAbove = ra < anchor ? 0 : 1;
            const bAbove = rb < anchor ? 0 : 1;
            if (aAbove !== bAbove) return aAbove - bAbove;
            const distA = Math.abs(ra - anchor);
            const distB = Math.abs(rb - anchor);
            if (distA !== distB) return distA - distB;
            return ra - rb;
        });
        return list.filter((opp) => !isOpponentMe(opp, acc, modeData, myPlayerId));
    }

    function dispatchNextFromQueue(workerIdx, reqId) {
        if (reqId !== state.rankingWorkerReqId) return;
        const nextTask = state.rankingQueue.shift();
        if (!nextTask) return;
        const w = state.rankingWorkerPool[workerIdx];
        if (!w) return;

        const needSync = state.rankingWorkerSyncedKeys[workerIdx] !== nextTask.accKey;
        if (needSync) state.rankingWorkerSyncedKeys[workerIdx] = nextTask.accKey;

        w.postMessage({
            type: "simulate_one",
            reqId,
            workerIdx,
            battleState: needSync ? nextTask.battleState : null,
            attackHeroIds: nextTask.attackHeroIds,
            opponent: nextTask.opponent,
            trials: nextTask.trials,
            adaptive: nextTask.adaptive,
            seedSalt: nextTask.seedSalt
        });
    }

    const RANK_SIM_CACHE_PREFIX = "nro_rank_sim_v4|";

    function getRankingSimCacheKey(acc, mode) {
        if (!acc || !acc.id) return "";
        const raw = acc.last_arena_top20 || {};
        const upd = String(raw.updated_at || "");
        const ids = sortIdsFrontToBack(getActiveRankingLineupIds(acc, mode)).join(",");
        const selVal = $("rank-trials-select") ? $("rank-trials-select").value : "adaptive";
        return `${RANK_SIM_CACHE_PREFIX}${acc.id}|${mode}|${upd}|${ids}|${selVal}`;
    }

    function restoreRankingSimCache(acc, mode) {
        const key = getRankingSimCacheKey(acc, mode);
        if (!key) return false;
        if (state.rankingLoadedCacheKey === key) return true;
        state.rankingLoadedCacheKey = key;
        state.rankingSimResults = Object.create(null);
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return false;
            const parsed = JSON.parse(raw);
            if (parsed && parsed.results && typeof parsed.results === "object") {
                state.rankingSimResults = parsed.results;
                if (Number(parsed.myTeamPower) > 0) state.rankingSimPower = Number(parsed.myTeamPower);
                return true;
            }
        } catch (_e) {}
        return false;
    }

    function saveRankingSimCache(acc, mode) {
        const key = getRankingSimCacheKey(acc, mode);
        if (!key) return;
        try {
            localStorage.setItem(key, JSON.stringify({
                results: state.rankingSimResults,
                myTeamPower: state.rankingSimPower,
                savedAt: Date.now()
            }));
            // Dọn cache cũ nếu vượt quá 12 bản lưu
            const allKeys = [];
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.startsWith(RANK_SIM_CACHE_PREFIX)) {
                    let ts = 0;
                    try { ts = Number(JSON.parse(localStorage.getItem(k) || "{}").savedAt) || 0; } catch (_e) {}
                    allKeys.push({ k, ts });
                }
            }
            if (allKeys.length > 12) {
                allKeys.sort((a, b) => a.ts - b.ts);
                for (let i = 0; i < allKeys.length - 12; i++) {
                    localStorage.removeItem(allKeys[i].k);
                }
            }
        } catch (_e) {}
    }

    function triggerRealEngineSimulation(acc, forceReinit = false, forceClearCache = false) {
        if (!acc) return;
        const mode = state.rankingMode;
        const bs = acc.last_battle_state && typeof acc.last_battle_state === "object" ? acc.last_battle_state : null;
        const entries = state.rankingEntriesByMode[mode] || [];
        if (!bs || !bs.herosObj || Object.keys(bs.herosObj).length === 0 || entries.length === 0) {
            return;
        }

        const pool = ensureBattleWorkerPool();
        if (!pool || pool.length === 0) return;

        const accKey = `${acc.id}_${bs.updated_at || ""}`;
        if (forceReinit) state.rankingWorkerSyncedKeys = new Array(pool.length).fill("");

        const reqId = ++state.rankingWorkerReqId;
        const cacheKey = getRankingSimCacheKey(acc, mode);
        if (forceClearCache) {
            state.rankingSimResults = Object.create(null);
            state.rankingLoadedCacheKey = cacheKey;
            try { if (cacheKey) localStorage.removeItem(cacheKey); } catch (_e) {}
        } else {
            restoreRankingSimCache(acc, mode);
        }

        // Đảm bảo Worker #0 dựng Hero Catalog cho popup Xếp đội hình nếu chưa có
        if (state.rankingHeroCatalog.length === 0 || forceReinit) {
            state.rankingWorkerSyncedKeys[0] = accKey;
            pool[0].postMessage({ type: "init_account", reqId, battleState: bs });
        }

        const atkIds = getActiveRankingLineupIds(acc, mode);
        const selVal = $("rank-trials-select") ? $("rank-trials-select").value : "adaptive";
        const adaptive = selVal === "adaptive";
        const trials = adaptive ? 15 : (Number(selVal) || 10);
        const rawTop = acc.last_arena_top20 || {};
        const modeData = rawTop[mode] || {};
        const myPlayerId = Number(rawTop.my_player_id || (bs.playerAttr && (bs.playerAttr.player_id || bs.playerAttr.id)) || 0);
        const myRank = Number(modeData.my_rank || 0);

        for (const opp of entries) {
            if (isOpponentMe(opp, acc, modeData, myPlayerId)) {
                state.rankingSimResults[opp.rank] = { rank: opp.rank, fighter_id: opp.fighter_id, wins: trials, total: trials, winRate: 100, elapsedMs: 0, ok: true, isMe: true };
            }
        }

        // Chỉ đưa vào hàng đợi những đối thủ CHƯA có trong cache (hỗ trợ resume khi chấm dở!)
        const allOrdered = buildSmartPriorityQueue(entries, myRank, myPlayerId, acc, modeData);
        const missingOpps = allOrdered.filter((opp) => !(state.rankingSimResults[opp.rank] && state.rankingSimResults[opp.rank].ok));

        if (missingOpps.length === 0) {
            const prog = $("rank-sim-progress");
            if (prog) prog.classList.add("hidden");
            const seedInfo = $("rank-seed-info");
            if (seedInfo) seedInfo.textContent = "Đã nạp từ cache (Engine thật • Auto Skill)";
            renderRankingTab(acc, false);
            return;
        }

        state.rankingQueue = missingOpps.map((opponent) => ({
            accKey,
            battleState: bs,
            attackHeroIds: atkIds,
            opponent,
            trials,
            adaptive,
            seedSalt: state.rankingSeedOffset
        }));
        state.rankingDoneCount = allOrdered.length - missingOpps.length;
        state.rankingTotalCount = allOrdered.length;
        state.rankingSimStartedAt = performance.now();

        const prog = $("rank-sim-progress");
        const progTxt = $("rank-sim-progress-text");
        const progFill = $("rank-sim-progress-fill");
        const initPct = state.rankingTotalCount > 0 ? Math.max(5, Math.round((state.rankingDoneCount / state.rankingTotalCount) * 100)) : 5;
        if (prog) prog.classList.remove("hidden");
        if (progTxt) progTxt.textContent = `Đang chấm song song ${pool.length} luồng (ưu tiên quanh hạng #${myRank || "?"}): ${state.rankingDoneCount}/${state.rankingTotalCount}...`;
        if (progFill) progFill.style.width = `${initPct}%`;

        for (let i = 0; i < pool.length; i++) {
            dispatchNextFromQueue(i, reqId);
        }
    }

    function handleBattleWorkerMessage(msg, workerIdx = 0) {
        if (msg.type === "status") {
            const txt = $("rank-sim-progress-text");
            if (txt && msg.text) txt.textContent = msg.text;
            return;
        }

        if (msg.type === "account_ready") {
            state.rankingHeroCatalog = Array.isArray(msg.heroCatalog) ? msg.heroCatalog : [];
            renderRankingTab(getActiveAccount(), false);
            return;
        }

        if (msg.type === "sim_one_done" && msg.entry) {
            if (msg.myTeamPower > 0) state.rankingSimPower = msg.myTeamPower;

            if (msg.isDeep) {
                state.rankingSimResults[msg.entry.rank] = msg.entry;
                saveRankingSimCache(getActiveAccount(), state.rankingMode);
                const prog = $("rank-sim-progress");
                if (prog) prog.classList.add("hidden");
                renderRankingTab(getActiveAccount(), false);
                showToast(`Chấm kỹ Top #${msg.entry.rank}: ${msg.entry.winRate}% (${msg.entry.wins}/${msg.entry.total} trận)!`);
                return;
            }

            if (msg.reqId && msg.reqId !== state.rankingWorkerReqId) return;

            state.rankingSimResults[msg.entry.rank] = msg.entry;
            saveRankingSimCache(getActiveAccount(), state.rankingMode);
            state.rankingDoneCount++;
            const pct = state.rankingTotalCount > 0 ? Math.round((state.rankingDoneCount / state.rankingTotalCount) * 100) : 100;
            const prog = $("rank-sim-progress");
            const progTxt = $("rank-sim-progress-text");
            const progFill = $("rank-sim-progress-fill");

            if (state.rankingDoneCount >= state.rankingTotalCount) {
                if (prog) prog.classList.add("hidden");
                const totalSec = ((performance.now() - state.rankingSimStartedAt) / 1000).toFixed(1);
                const seedInfo = $("rank-seed-info");
                if (seedInfo) seedInfo.textContent = `Engine thật (${state.rankingWorkerPool.length} luồng • Auto Skill) • ${totalSec}s`;
            } else {
                if (progTxt) progTxt.textContent = `Đang chấm song song ${state.rankingWorkerPool.length} luồng: ${state.rankingDoneCount}/${state.rankingTotalCount} đối thủ...`;
                if (progFill) progFill.style.width = `${pct}%`;
                dispatchNextFromQueue(workerIdx, msg.reqId);
            }
            renderRankingTab(getActiveAccount(), false);
            return;
        }

        if (msg.type === "error") {
            const prog = $("rank-sim-progress");
            const progTxt = $("rank-sim-progress-text");
            if (prog) prog.classList.remove("hidden");
            if (progTxt) progTxt.textContent = `Lỗi Battle Engine: ${msg.error}`;
        }
    }

    function renderMiniHeroStrip(heros) {
        const list = Array.isArray(heros) ? heros.slice(0, 5) : [];
        if (list.length === 0) {
            return `<span class="muted">Chưa có đội hình</span>`;
        }
        const st = getNinjaStatic();
        return `<div class="rank-hero-strip">${list.map((h) => {
            const urls = getNinjaHeadUrl(h.id, h.q);
            const hCfg = st.heroes[String(h.id)];
            const title = `${hCfg ? hCfg.name : `#${h.id}`} • Lv.${h.lv || 1} • Bậc ${h.q || 1}`;
            return `
                <div class="rank-mini-hero" title="${escapeHtml(title)}">
                    <img class="rh-head" src="${urls.primary}" onerror="this.onerror=null;this.src='${urls.fallback}'" alt="" loading="lazy" />
                    <img class="rh-frame" src="${urls.frame}" onerror="this.style.display='none'" alt="" loading="lazy" />
                    <span class="rh-lv">${h.lv || 1}</span>
                </div>
            `;
        }).join("")}</div>`;
    }

    function renderRankingTab(acc, autoTriggerSim = true) {
        const listEl = $("ranking-top20-list");
        const myTeamEl = $("rank-my-team-row");
        const myRankPill = $("rank-my-rank-pill");
        const updLbl = $("rank-updated-label");
        const teamTitleEl = $("rank-team-title");
        const resetBtn = $("btn-reset-lineup-def");
        const openPickerBtn = $("btn-open-lineup-picker");
        const kpiBeat = $("rank-kpi-beatable");
        const kpiTarget = $("rank-kpi-target");
        const kpiAvg = $("rank-kpi-avgwr");
        if (!listEl) return;

        document.querySelectorAll("[data-rank-mode]").forEach((btn) => {
            btn.classList.toggle("active", btn.dataset.rankMode === state.rankingMode);
        });

        const mode = state.rankingMode;
        const raw = acc && acc.last_arena_top20 && typeof acc.last_arena_top20 === "object"
            ? acc.last_arena_top20
            : null;
        const modeData = raw && raw[mode] ? raw[mode] : null;
        const dbEntries = state.rankingEntriesByMode[mode] || [];
        const top20 = modeData && Array.isArray(modeData.top20) ? modeData.top20 : [];
        const hasBattleState = Boolean(acc && acc.last_battle_state && acc.last_battle_state.herosObj && Object.keys(acc.last_battle_state.herosObj).length > 0);

        if (openPickerBtn) openPickerBtn.disabled = !acc || !hasBattleState;

        if (!acc || !raw || top20.length === 0) {
            if (myRankPill) myRankPill.textContent = "Hạng --";
            if (updLbl) updLbl.textContent = "Bấm Cập nhật BXH để tải Top 20 từ game";
            if (myTeamEl) myTeamEl.innerHTML = `<span class="muted">Chưa có dữ liệu đội hình thủ</span>`;
            if (kpiBeat) kpiBeat.textContent = "--/20";
            if (kpiTarget) kpiTarget.textContent = "--";
            if (kpiAvg) kpiAvg.textContent = "--%";
            listEl.innerHTML = `
                <div class="card">
                    <div class="empty-state">
                        Chưa có dữ liệu BXH Top 20 cho đấu trường này.<br/>Hãy bấm <strong>Cập nhật BXH</strong> để đồng bộ từ game.
                    </div>
                </div>
            `;
            return;
        }

        const myPlayerId = Number(raw.my_player_id) || 0;
        const myRank = Number(modeData.my_rank) || 0;
        const isCustomLineup = Array.isArray(state.rankingCustomLineup[mode]) && state.rankingCustomLineup[mode].length > 0;
        if (teamTitleEl) {
            teamTitleEl.textContent = isCustomLineup ? "Đội hình thử nghiệm (đang chấm)" : "Đội hình Thủ hiện tại của bạn";
        }
        if (resetBtn) resetBtn.classList.toggle("hidden", !isCustomLineup);

        const heroMap = getRankingHeroByIdMap();
        const activeIds = sortIdsFrontToBack(getActiveRankingLineupIds(acc, mode));
        let displayMyHeros = activeIds.map((hid) => {
            if (heroMap[hid]) return heroMap[hid];
            const fromSummary = (modeData.my_heros || []).find((x) => Number(x.id) === hid);
            if (fromSummary) return fromSummary;
            return { id: hid, lv: 1, q: 1, star: 1, power: 0 };
        });
        if (displayMyHeros.length === 0) displayMyHeros = Array.isArray(modeData.my_heros) ? modeData.my_heros : [];

        const catalogPower = activeIds.reduce((s, id) => s + (heroMap[id] ? (Number(heroMap[id].power) || 0) : 0), 0);
        const serverMyPower = Number(modeData.my_power) || 0;
        const myPower = !isCustomLineup
            ? (serverMyPower > 0 ? serverMyPower : (catalogPower > 0 ? catalogPower : state.rankingSimPower))
            : (catalogPower > 0 ? catalogPower : (state.rankingSimPower > 0 ? state.rankingSimPower : serverMyPower));

        if (myRankPill) myRankPill.textContent = myRank > 0 ? `Hạng #${myRank}` : "Ngoài Top";
        if (updLbl) updLbl.textContent = raw.updated_at ? `Cập nhật lúc ${formatDate(raw.updated_at)}` : "";
        if (myTeamEl) {
            myTeamEl.innerHTML = `
                ${renderMiniHeroStrip(displayMyHeros)}
                <span class="rank-my-power">LC ${myPower.toLocaleString("vi-VN")}</span>
            `;
        }

        // Nạp kết quả đã lưu trong localStorage (0ms) nếu khớp BXH + đội hình + số trận
        restoreRankingSimCache(acc, mode);

        // Chỉ khởi chạy Web Worker khi tab BXH đang mở và còn đối thủ chưa có trong cache
        const isRankTabOpen = Boolean($("tab-ranking") && $("tab-ranking").classList.contains("active"));
        const hasRealEntries = dbEntries.length > 0 && hasBattleState;
        const missingCount = hasRealEntries
            ? dbEntries.filter((opp) => !isOpponentMe(opp, acc, modeData, myPlayerId) && !(state.rankingSimResults[opp.rank] && state.rankingSimResults[opp.rank].ok)).length
            : 0;
        if (hasRealEntries && missingCount === 0) {
            const seedInfo = $("rank-seed-info");
            if (seedInfo && !seedInfo.textContent.includes("s")) {
                seedInfo.textContent = "Đã lưu cache (Engine thật • Auto Skill)";
            }
        }
        if (autoTriggerSim && isRankTabOpen && hasRealEntries && missingCount > 0) {
            triggerRealEngineSimulation(acc, false, false);
        }

        let beatableCount = 0;
        let highestBeatableRank = 0;
        let wrSum = 0;
        let evaluatedCount = 0;

        const cardsHtml = top20.map((opp) => {
            const isMe = isOpponentMe(opp, acc, modeData, myPlayerId);
            const realSim = state.rankingSimResults[opp.rank] || null;
            const hasResult = isMe || Boolean(realSim && realSim.ok);
            const wr = isMe ? 100 : (realSim ? realSim.winRate : null);
            const wins = isMe ? (realSim ? realSim.total : 15) : (realSim ? realSim.wins : 0);
            const total = realSim ? realSim.total : (Number($("rank-trials-select") ? $("rank-trials-select").value : 15) || 15);
            const powerDiff = myPower - (Number(opp.power) || 0);

            if (!isMe && hasResult && wr !== null) {
                evaluatedCount++;
                wrSum += wr;
                if (wr >= 50) {
                    beatableCount++;
                    if (highestBeatableRank === 0 || opp.rank < highestBeatableRank) {
                        highestBeatableRank = opp.rank;
                    }
                }
            }

            const medalCls = opp.rank === 1 ? "top-1" : (opp.rank === 2 ? "top-2" : (opp.rank === 3 ? "top-3" : ""));
            const wrTier = isMe ? "me" : (!hasResult ? "pending" : (wr >= 70 ? "high" : (wr >= 45 ? "mid" : "low")));
            const cardCls = isMe ? "is-me" : (hasResult ? `win-${wrTier}` : "");
            const barColor = wrTier === "high" ? "#03a10e" : (wrTier === "mid" ? "#f59e0b" : "#e30000");
            const pillText = isMe ? "Bạn" : (hasResult ? `${wr}%` : (hasRealEntries ? "..." : "Cần ĐB"));
            const pDiffStr = powerDiff >= 0
                ? `<strong class="text-success">+${powerDiff.toLocaleString("vi-VN")}</strong>`
                : `<strong class="text-danger">${powerDiff.toLocaleString("vi-VN")}</strong>`;

            return `
                <div class="rank-opp-card ${cardCls}" data-rank-card="${opp.rank}">
                    <div class="rank-opp-top">
                        <div class="rank-opp-left">
                            <span class="rank-medal ${medalCls}">#${opp.rank}</span>
                            <div class="rank-opp-info">
                                <div class="rank-opp-name">${escapeHtml(opp.name)}${isMe ? " (Bạn)" : ""}</div>
                                <div class="rank-opp-meta">
                                    <span>Lv.${opp.lv || "?"}</span>
                                    <span>•</span>
                                    <span>LC ${(Number(opp.power) || 0).toLocaleString("vi-VN")}</span>
                                </div>
                            </div>
                        </div>
                        <span class="winrate-pill ${wrTier}">${pillText}</span>
                    </div>
                    <div class="rank-opp-bottom">
                        ${renderMiniHeroStrip(opp.heros)}
                    </div>
                    <div class="rank-opp-detail">
                        <div class="rank-detail-grid">
                            <div class="rank-detail-item">Engine thật: <strong>${hasResult ? `${wins}/${total} thắng` : "Đang chấm..."}</strong></div>
                            <div class="rank-detail-item">Chênh LC: ${pDiffStr}</div>
                            <div class="rank-detail-item">Chế độ: <strong>Auto Skill (100% Server)</strong></div>
                            <div class="rank-detail-item">Thời gian: <strong>${realSim ? `${realSim.elapsedMs}ms` : "-"}</strong></div>
                        </div>
                        <div class="rank-wr-bar">
                            <div class="rank-wr-fill" style="width:${hasResult ? wr : 0}%;background:${barColor}"></div>
                        </div>
                        ${!isMe && hasRealEntries ? `<button type="button" class="btn btn-tinted btn-sm" style="margin-top:8px;width:100%;" data-sim-deep-rank="${opp.rank}">Chấm kỹ 25 trận riêng người này</button>` : ""}
                    </div>
                </div>
            `;
        }).join("");

        const avgWr = evaluatedCount > 0 ? Math.round(wrSum / evaluatedCount) : null;
        if (kpiBeat) kpiBeat.textContent = evaluatedCount > 0 ? `${beatableCount}/${evaluatedCount}` : "--/20";
        if (kpiTarget) kpiTarget.textContent = evaluatedCount > 0 ? (highestBeatableRank > 0 ? `Top #${highestBeatableRank}` : (myRank > 0 ? `#${myRank}` : "Chưa đủ")) : "--";
        if (kpiAvg) kpiAvg.textContent = avgWr !== null ? `${avgWr}%` : "--%";
        listEl.innerHTML = cardsHtml;
    }

    // =========================================================
    // POPUP XẾP ĐỘI HÌNH THỦ (MÔ PHỎNG PKTEAMSET TRONG GAME)
    // =========================================================
    function openLineupPickerModal() {
        const acc = getActiveAccount();
        if (!acc) return;
        const bs = acc.last_battle_state;
        if (!bs || !bs.herosObj || Object.keys(bs.herosObj).length === 0) {
            showToast("Chưa có dữ liệu đội hình — hãy bấm Cập nhật BXH trước!", true);
            return;
        }

        if (state.rankingHeroCatalog.length === 0) {
            const pool = ensureBattleWorkerPool();
            if (!pool || !pool[0]) {
                showToast("Hãy mở qua http://localhost hoặc GitHub Pages để dùng Battle Engine!", true);
                return;
            }
            const reqId = ++state.rankingWorkerReqId;
            state.rankingWorkerSyncedKeys[0] = `${acc.id}_${bs.updated_at || ""}`;
            pool[0].postMessage({ type: "init_account", reqId, battleState: bs });
            showToast("Đang nạp danh sách Ninja từ Battle Engine (~2 giây)...");
            setTimeout(() => {
                if (state.rankingHeroCatalog.length > 0) openLineupPickerModal();
            }, 1800);
            return;
        }

        state.lpTroopFilter = 0;
        state.lpDraftIds = sortIdsFrontToBack(getActiveRankingLineupIds(acc, state.rankingMode));

        const subEl = $("lp-mode-subtitle");
        if (subEl) {
            subEl.textContent = state.rankingMode === "limited"
                ? "Đấu Trường Giới Hạn • Chọn tối đa 5 Ninja hợp lệ"
                : "Đấu Trường Thường • Chọn tối đa 5 Ninja";
        }
        renderLineupPickerModal();
        $("lineup-picker-modal").classList.remove("hidden");
    }

    function closeLineupPickerModal() {
        $("lineup-picker-modal").classList.add("hidden");
    }

    function getLimitedAllowedSet(acc) {
        if (state.rankingMode !== "limited") return null;
        const bs = acc && acc.last_battle_state;
        const arr = (bs && Array.isArray(bs.limited_hero_ids) && bs.limited_hero_ids.length > 0)
            ? bs.limited_hero_ids
            : (acc && acc.last_arena_top20 && acc.last_arena_top20.limited && acc.last_arena_top20.limited.limited_hero_ids);
        if (!Array.isArray(arr) || arr.length === 0) return null;
        return new Set(arr.map(Number));
    }

    function renderLineupPickerModal() {
        const acc = getActiveAccount();
        const gridEl = $("lp-hero-grid");
        const slotsEl = $("lp-selected-slots");
        const powerEl = $("lp-total-power");
        const okBtn = $("btn-lp-confirm");
        if (!gridEl || !slotsEl) return;

        document.querySelectorAll("[data-lp-troop]").forEach((btn) => {
            btn.classList.toggle("active", Number(btn.dataset.lpTroop) === state.lpTroopFilter);
        });

        const allowedSet = getLimitedAllowedSet(acc);
        const selectedSet = new Set(state.lpDraftIds);
        const filtered = state.rankingHeroCatalog.filter((h) => {
            if (state.lpTroopFilter > 0 && Number(h.troop) !== state.lpTroopFilter) return false;
            return true;
        });

        gridEl.innerHTML = filtered.map((h) => {
            const isSel = selectedSet.has(h.id);
            const isBanned = Boolean(allowedSet && !allowedSet.has(h.id));
            const urls = getNinjaHeadUrl(h.id, h.q);
            return `
                <button type="button" class="lp-hero-tile ${isSel ? "selected" : ""} ${isBanned ? "banned" : ""}" data-lp-hero-id="${h.id}" title="${escapeHtml(`${h.name} • Lv.${h.lv} • LC ${h.power.toLocaleString("vi-VN")}`)}">
                    <img class="lp-head" src="${urls.primary}" onerror="this.onerror=null;this.src='${urls.fallback}'" alt="" loading="lazy" />
                    <img class="lp-frame" src="${urls.frame}" onerror="this.style.display='none'" alt="" loading="lazy" />
                    ${h.beastTag ? `<span class="lp-beast-tag">${escapeHtml(h.beastTag)}</span>` : ""}
                    <span class="lp-lv-badge">${h.lv}</span>
                    ${isSel ? `<span class="lp-check-mark">✓</span>` : ""}
                    ${isBanned ? `<span class="lp-banned-tag">Cấm</span>` : ""}
                </button>
            `;
        }).join("");

        const heroMap = getRankingHeroByIdMap();
        const sortedDraft = sortIdsFrontToBack(state.lpDraftIds);
        state.lpDraftIds = sortedDraft;

        let totalPower = 0;
        const slotHtml = [];
        for (let i = 0; i < 5; i++) {
            const hid = sortedDraft[i];
            const h = hid ? heroMap[hid] : null;
            if (h) {
                totalPower += Number(h.power) || 0;
                const urls = getNinjaHeadUrl(h.id, h.q);
                slotHtml.push(`
                    <button type="button" class="lp-slot-box filled" data-lp-remove-id="${h.id}" title="Bấm để bỏ ${escapeHtml(h.name)}">
                        <img class="lp-head" src="${urls.primary}" onerror="this.onerror=null;this.src='${urls.fallback}'" alt="" />
                        <img class="lp-frame" src="${urls.frame}" onerror="this.style.display='none'" alt="" />
                        ${h.beastTag ? `<span class="lp-beast-tag">${escapeHtml(h.beastTag)}</span>` : ""}
                        <span class="lp-lv-badge">${h.lv}</span>
                    </button>
                `);
            } else {
                slotHtml.push(`<div class="lp-slot-box">${i + 1}</div>`);
            }
        }
        slotsEl.innerHTML = slotHtml.join("");
        if (powerEl) powerEl.textContent = totalPower.toLocaleString("vi-VN");
        if (okBtn) okBtn.disabled = sortedDraft.length === 0;
    }

    document.querySelectorAll("[data-rank-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
            state.rankingMode = btn.dataset.rankMode || "normal";
            state.rankingSimResults = Object.create(null);
            renderRankingTab(getActiveAccount(), true);
        });
    });

    if ($("btn-resim-ranking")) {
        $("btn-resim-ranking").addEventListener("click", () => {
            state.rankingSeedOffset++;
            const acc = getActiveAccount();
            triggerRealEngineSimulation(acc, false, true);
            renderRankingTab(acc, false);
        });
    }

    if ($("rank-trials-select")) {
        $("rank-trials-select").addEventListener("change", () => {
            state.rankingSimResults = Object.create(null);
            const acc = getActiveAccount();
            renderRankingTab(acc, false);
            triggerRealEngineSimulation(acc, false);
        });
    }

    if ($("btn-open-lineup-picker")) {
        $("btn-open-lineup-picker").addEventListener("click", openLineupPickerModal);
    }

    if ($("btn-reset-lineup-def")) {
        $("btn-reset-lineup-def").addEventListener("click", () => {
            state.rankingCustomLineup[state.rankingMode] = null;
            state.rankingSimResults = Object.create(null);
            const acc = getActiveAccount();
            renderRankingTab(acc, false);
            triggerRealEngineSimulation(acc, false);
            showToast("Đã quay về đội hình Thủ gốc và chấm lại BXH!");
        });
    }

    if ($("btn-close-lp-modal")) $("btn-close-lp-modal").addEventListener("click", closeLineupPickerModal);
    if ($("lineup-picker-modal")) {
        $("lineup-picker-modal").addEventListener("click", (e) => {
            if (e.target === $("lineup-picker-modal")) closeLineupPickerModal();
        });
    }

    document.querySelectorAll("[data-lp-troop]").forEach((btn) => {
        btn.addEventListener("click", () => {
            state.lpTroopFilter = Number(btn.dataset.lpTroop) || 0;
            renderLineupPickerModal();
        });
    });

    if ($("lp-hero-grid")) {
        $("lp-hero-grid").addEventListener("click", (e) => {
            const tile = e.target.closest("[data-lp-hero-id]");
            if (!tile) return;
            if (tile.classList.contains("banned")) {
                showToast("Ninja này bị cấm trong Đấu Trường Giới Hạn hôm nay!", true);
                return;
            }
            const hid = Number(tile.dataset.lpHeroId);
            const idx = state.lpDraftIds.indexOf(hid);
            if (idx >= 0) {
                state.lpDraftIds.splice(idx, 1);
            } else {
                if (state.lpDraftIds.length >= 5) {
                    showToast("Đội hình đã đủ 5 Ninja! Bấm vào 1 ô phía dưới để bỏ bớt trước.", true);
                    return;
                }
                state.lpDraftIds.push(hid);
            }
            renderLineupPickerModal();
        });
    }

    if ($("lp-selected-slots")) {
        $("lp-selected-slots").addEventListener("click", (e) => {
            const slot = e.target.closest("[data-lp-remove-id]");
            if (!slot) return;
            const hid = Number(slot.dataset.lpRemoveId);
            state.lpDraftIds = state.lpDraftIds.filter((x) => x !== hid);
            renderLineupPickerModal();
        });
    }

    if ($("btn-lp-reset")) {
        $("btn-lp-reset").addEventListener("click", () => {
            const acc = getActiveAccount();
            state.rankingCustomLineup[state.rankingMode] = null;
            state.lpDraftIds = sortIdsFrontToBack(getActiveRankingLineupIds(acc, state.rankingMode));
            renderLineupPickerModal();
        });
    }

    if ($("btn-lp-confirm")) {
        $("btn-lp-confirm").addEventListener("click", () => {
            if (state.lpDraftIds.length === 0) return;
            state.rankingCustomLineup[state.rankingMode] = sortIdsFrontToBack(state.lpDraftIds);
            closeLineupPickerModal();
            state.rankingSimResults = Object.create(null);
            const acc = getActiveAccount();
            renderRankingTab(acc, false);
            triggerRealEngineSimulation(acc, false);
            showToast("Đã cập nhật đội hình thử nghiệm — đang chấm lại BXH bằng Engine thật!");
        });
    }

    if ($("ranking-top20-list")) {
        $("ranking-top20-list").addEventListener("click", (e) => {
            const deepBtn = e.target.closest("[data-sim-deep-rank]");
            if (deepBtn) {
                e.stopPropagation();
                const rk = Number(deepBtn.dataset.simDeepRank);
                const acc = getActiveAccount();
                const entries = state.rankingEntriesByMode[state.rankingMode] || [];
                const opp = entries.find((x) => Number(x.rank) === rk);
                if (!acc || !opp) return;
                const pool = ensureBattleWorkerPool();
                if (!pool || !pool[0]) {
                    showToast("Hãy mở qua http://localhost hoặc GitHub Pages để chấm Battle Engine!", true);
                    return;
                }
                const bs = acc.last_battle_state;
                const accKey = `${acc.id}_${(bs && bs.updated_at) || ""}`;
                const needSync = state.rankingWorkerSyncedKeys[0] !== accKey;
                if (needSync) state.rankingWorkerSyncedKeys[0] = accKey;
                const reqId = ++state.rankingWorkerReqId;
                const prog = $("rank-sim-progress");
                const progTxt = $("rank-sim-progress-text");
                const progFill = $("rank-sim-progress-fill");
                if (prog) prog.classList.remove("hidden");
                if (progTxt) progTxt.textContent = `Đang chấm kỹ 25 trận vs Top #${rk} [${opp.player_name}]...`;
                if (progFill) progFill.style.width = "50%";
                pool[0].postMessage({
                    type: "simulate_one",
                    reqId,
                    workerIdx: 0,
                    isDeep: true,
                    battleState: needSync ? bs : null,
                    attackHeroIds: getActiveRankingLineupIds(acc, state.rankingMode),
                    opponent: opp,
                    trials: 25,
                    adaptive: false,
                    seedSalt: ++state.rankingSeedOffset
                });
                return;
            }
            const card = e.target.closest("[data-rank-card]");
            if (card) card.classList.toggle("expanded");
        });
    }

    if ($("btn-refresh-ranking")) {
        $("btn-refresh-ranking").addEventListener("click", () => {
            const checkBtn = $("btn-check-sp");
            if (checkBtn && !checkBtn.disabled) {
                checkBtn.click();
                showToast("Đang gọi GitHub Actions cập nhật BXH Top 20 mới nhất...");
            }
        });
    }

    initMobilePortraitLock();
    bootstrap();
})();
