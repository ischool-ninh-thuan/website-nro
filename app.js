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
    // TABS
    // =========================================================
    document.querySelectorAll(".tab-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
            document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
            btn.classList.add("active");
            $(`tab-${btn.dataset.tab}`).classList.add("active");
        });
    });

    // =========================================================
    // LOAD DATA FROM SUPABASE
    // =========================================================
    async function loadAllData() {
        await Promise.all([loadCatalog(), loadAccounts(), loadGhSettings()]);
        await Promise.all([loadTargets(), loadDefaults(), loadLogs()]);
        renderActionCenter();
        fetchLatestGithubRunStatus();
    }

    async function loadGhSettings() {
        const { data, error } = await state.sb.from("app_settings").select("*");
        if (error) return;
        const map = Object.create(null);
        for (const r of (data || [])) map[r.key] = r.value;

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
        $("catalog-target-hint").textContent = curAcc
            ? `Áp dụng cho: ${curAcc.label} (Server ${curAcc.server_id}) • Chạm vào mảnh để chọn`
            : "Chạm vào mảnh bên dưới để chọn nhiều mảnh cùng lúc";
        $("sweep-account-hint").textContent = curAcc
            ? `Tài khoản đang chọn: ${curAcc.label} (Server ${curAcc.server_id}) • Dùng trực tiếp Sweep của game`
            : "Hãy thêm tài khoản game ở tab Tài khoản Game";

        logSel.innerHTML = `<option value="all">Tất cả tài khoản</option>` + state.accounts
            .map((a) => `<option value="${a.id}">${escapeHtml(a.label)} (S${a.server_id})</option>`)
            .join("");
        logSel.value = prevLogFilter;
    }

    $("active-account-select").addEventListener("change", async (e) => {
        state.activeAccountId = e.target.value;
        renderAccountSelectors();
        renderActionCenter();
        await Promise.all([loadTargets(), loadDefaults()]);
    });

    $("logs-account-filter").addEventListener("change", loadLogs);
    $("btn-refresh").addEventListener("click", loadAllData);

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
    }

    function renderTargetsTable() {
        const tbody = $("targets-tbody");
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
            tbody.innerHTML = `<tr><td colspan="9" class="muted" style="text-align:center;">Chưa có mục tiêu nào cho tài khoản này.</td></tr>`;
            return;
        }

        tbody.innerHTML = state.targets.map((t, idx) => {
            const frag = state.catalogMap[t.fragment_id];
            const name = frag ? frag.name : `Mảnh #${t.fragment_id}`;
            const qClass = frag ? `q-${frag.quality}` : "";
            const cur = Number(t.current_qty) || 0;
            const goal = Number(t.target_qty) || 0;
            const minDrop = Math.max(1, Number(t.min_drop) || 1);
            const missing = Math.max(0, goal - cur);
            const pct = goal > 0 ? Math.min(100, Math.round((cur / goal) * 100)) : 100;
            const isDone = missing === 0;

            return `
                <tr>
                    <td data-label="Thứ tự"><strong>#${idx + 1}</strong></td>
                    <td data-label="Tên mảnh thuật" class="${qClass}"><strong>${escapeHtml(name)}</strong></td>
                    <td data-label="Hiện có">${cur}</td>
                    <td data-label="Mục tiêu">
                        <input type="number" min="1" class="qty-inline" value="${goal}" data-target-qty="${t.id}" />
                    </td>
                    <td data-label="Min/trận">
                        <input type="number" min="1" max="5" class="qty-inline" value="${minDrop}" data-target-min="${t.id}" />
                    </td>
                    <td data-label="Còn thiếu"><strong>${missing}</strong></td>
                    <td data-label="Tiến độ">
                        <div class="progress-wrap">
                            <div class="progress-bar">
                                <div class="progress-fill ${isDone ? "done" : ""}" style="width:${pct}%"></div>
                            </div>
                            <span class="muted">${pct}%</span>
                        </div>
                    </td>
                    <td data-label="Trạng thái">
                        <span class="badge ${isDone ? "badge-done" : "badge-pending"}">
                            ${isDone ? "Hoàn thành" : "Đang tìm"}
                        </span>
                    </td>
                    <td data-label="Thao tác" class="actions-cell">
                        <button class="btn btn-outline btn-sm" data-move-target="${t.id}" data-dir="-1" ${idx === 0 ? "disabled" : ""}>↑</button>
                        <button class="btn btn-outline btn-sm" data-move-target="${t.id}" data-dir="1" ${idx === state.targets.length - 1 ? "disabled" : ""}>↓</button>
                        <button class="btn btn-outline btn-sm" data-save-target="${t.id}">Cập nhật</button>
                        <button class="btn btn-danger-outline btn-sm" data-del-target="${t.id}">Xóa</button>
                    </td>
                </tr>
            `;
        }).join("");
    }

    function renderCatalogTable() {
        const keyword = $("catalog-search").value.trim().toLowerCase();
        const qFilter = $("catalog-quality-filter").value;

        const filtered = state.catalog.filter((c) => {
            if (qFilter !== "all" && String(c.quality) !== qFilter) return false;
            if (keyword && !c.name.toLowerCase().includes(keyword) && !String(c.id).includes(keyword)) return false;
            return true;
        });

        const tbody = $("catalog-tbody");
        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td class="muted" style="text-align:center;">Không có dữ liệu mảnh thuật phù hợp.</td></tr>`;
            return;
        }

        tbody.innerHTML = filtered.map((c) => {
            const isSelected = Boolean(state.selectedCatalogIds[c.id]);
            return `
                <tr class="catalog-row ${isSelected ? "selected" : ""}" data-select-id="${c.id}">
                    <td class="catalog-cell q-${c.quality}"><strong>${escapeHtml(formatFragmentLabel(c))}</strong></td>
                </tr>
            `;
        }).join("");
        updateCatalogActionBar();
    }

    function updateCatalogActionBar() {
        const count = Object.keys(state.selectedCatalogIds).filter((k) => state.selectedCatalogIds[k]).length;
        $("catalog-selected-count").textContent = count;
        $("btn-bulk-add-targets").disabled = count === 0;
        $("btn-bulk-add-defaults").disabled = count === 0;
        if (count > 0) {
            $("btn-clear-selected").classList.remove("hidden");
        } else {
            $("btn-clear-selected").classList.add("hidden");
        }
    }

    function renderDefaultsTable() {
        const tbody = $("defaults-tbody");
        if (state.defaults.length === 0) {
            tbody.innerHTML = `<tr><td colspan="4" class="muted" style="text-align:center;">Chưa có mảnh mặc định nào cho tài khoản này.</td></tr>`;
            return;
        }

        tbody.innerHTML = state.defaults.map((d, idx) => {
            const frag = state.catalogMap[d.fragment_id];
            const label = frag ? formatFragmentLabel(frag) : `Mảnh #${d.fragment_id}`;
            const qClass = frag ? `q-${frag.quality}` : "";
            const minDrop = Math.max(1, Number(d.min_drop) || 1);
            return `
                <tr>
                    <td data-label="Thứ tự"><strong>#${idx + 1}</strong></td>
                    <td data-label="Tên mảnh thuật" class="${qClass}"><strong>${escapeHtml(label)}</strong></td>
                    <td data-label="Min/trận">
                        <input type="number" min="1" max="5" class="qty-inline" value="${minDrop}" data-default-min="${d.id}" />
                    </td>
                    <td data-label="Thao tác" class="actions-cell">
                        <button class="btn btn-outline btn-sm" data-move-default="${d.id}" data-dir="-1" ${idx === 0 ? "disabled" : ""}>↑</button>
                        <button class="btn btn-outline btn-sm" data-move-default="${d.id}" data-dir="1" ${idx === state.defaults.length - 1 ? "disabled" : ""}>↓</button>
                        <button class="btn btn-outline btn-sm" data-save-default="${d.id}">Lưu</button>
                        <button class="btn btn-danger-outline btn-sm" data-del-default="${d.id}">Xóa</button>
                    </td>
                </tr>
            `;
        }).join("");
    }

    $("catalog-search").addEventListener("input", renderCatalogTable);
    $("catalog-quality-filter").addEventListener("change", renderCatalogTable);

    function renderAccountsTable() {
        const tbody = $("accounts-tbody");
        if (state.accounts.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" class="muted" style="text-align:center;">Chưa có tài khoản game nào.</td></tr>`;
            return;
        }

        tbody.innerHTML = state.accounts.map((a) => `
            <tr>
                <td data-label="Tên gợi nhớ"><strong>${escapeHtml(a.label)}</strong></td>
                <td data-label="Username">${escapeHtml(a.game_user)}</td>
                <td data-label="Server">Server ${a.server_id}</td>
                <td data-label="Trạng thái Auto">
                    <span class="badge ${a.is_active ? "badge-done" : "badge-off"}">
                        ${a.is_active ? "Đang bật" : "Tạm tắt"}
                    </span>
                </td>
                <td data-label="Thao tác" class="actions-cell">
                    <button class="btn btn-outline btn-sm" data-edit-acc="${a.id}">Sửa</button>
                    <button class="btn btn-danger-outline btn-sm" data-del-acc="${a.id}">Xóa</button>
                </td>
            </tr>
        `).join("");
    }

    function renderLogsTable() {
        const tbody = $("logs-tbody");
        if (state.logs.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" class="muted" style="text-align:center;">Chưa có phiên Auto Stamina nào được ghi nhận.</td></tr>`;
            return;
        }

        tbody.innerHTML = state.logs.map((l) => {
            const collectedArr = Array.isArray(l.collected) ? l.collected : [];
            const collectedText = collectedArr.length > 0
                ? collectedArr.map((x) => `${x.name || x.fragment_id}: +${x.gained}`).join(", ")
                : "Không có";
            const badgeClass = l.status === "success" ? "badge-done" : (l.status === "error" ? "badge-err" : "badge-pending");

            return `
                <tr>
                    <td data-label="Thời gian">${formatDate(l.started_at)}</td>
                    <td data-label="Tài khoản"><strong>${escapeHtml(l.account_label || "-")}</strong></td>
                    <td data-label="Server">${l.server_id ? `Server ${l.server_id}` : "-"}</td>
                    <td data-label="Thể lực (SP)">${l.sp_before ?? "-"} → ${l.sp_after ?? "-"}</td>
                    <td data-label="Mảnh thu thập">${escapeHtml(collectedText)}</td>
                    <td data-label="Trạng thái"><span class="badge ${badgeClass}">${escapeHtml(l.status)}</span></td>
                    <td data-label="Ghi chú">${escapeHtml(l.summary || "-")}</td>
                </tr>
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

    $("catalog-tbody").addEventListener("click", (e) => {
        const row = e.target.closest("tr[data-select-id]");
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

    $("btn-clear-selected").addEventListener("click", () => {
        state.selectedCatalogIds = Object.create(null);
        renderCatalogTable();
    });

    $("btn-bulk-add-targets").addEventListener("click", async () => {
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
            btn.textContent = "+ Thêm mục tiêu";
            updateCatalogActionBar();
        }
    });

    $("btn-bulk-add-defaults").addEventListener("click", async () => {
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
            btn.textContent = "+ Đặt mặc định";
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
    // sau đó cộng tự động +1 SP cho mỗi phút đã trôi qua.
    function getRealtimeAccountSp(acc) {
        if (!acc) return { baseSp: 0, elapsedMin: 0, currentSp: 0, baseTimeIso: null, sourceLabel: "" };

        let baseSp = Number(acc.last_sp) || 0;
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

        const elapsedMin = baseTimeMs > 0
            ? Math.max(0, Math.floor((Date.now() - baseTimeMs) / 60000))
            : 0;
        const currentSp = baseSp + elapsedMin;

        return { baseSp, elapsedMin, currentSp, baseTimeIso, sourceLabel };
    }

    function ensureSpRealtimeTicker() {
        if (state.spTickTimer) return;
        state.spTickTimer = setInterval(() => {
            if (state.user && state.activeAccountId) {
                renderActionCenter();
            }
        }, 15000);
    }

    function renderActionCenter() {
        const acc = getActiveAccount();
        const statusEl = $("sp-status-summary");
        if (!acc) {
            statusEl.textContent = "Chưa có tài khoản game — hãy thêm tài khoản trước.";
            $("btn-check-sp").disabled = true;
            $("btn-run-action").disabled = true;
            updateSpCalculator();
            return;
        }

        $("btn-check-sp").disabled = false;
        $("btn-run-action").disabled = false;
        ensureSpRealtimeTicker();

        const spInfo = getRealtimeAccountSp(acc);
        const stone = Number(acc.last_stone) || 0;
        const bought = Number(acc.last_sp_bought) || 0;
        const maxBuy = Number(acc.last_sp_max_buy) || 5;

        const spDisplay = spInfo.elapsedMin > 0
            ? `~${spInfo.currentSp} SP (gốc ${spInfo.baseSp} +${spInfo.elapsedMin}p)`
            : `${spInfo.currentSp} SP`;
        const sourceStr = spInfo.baseTimeIso
            ? ` • ${spInfo.sourceLabel} lúc ${formatDate(spInfo.baseTimeIso)}`
            : " • Chưa có dữ liệu SP";

        statusEl.textContent = `${spDisplay} • ${bought}/${maxBuy} lượt mua • ${stone.toLocaleString("vi-VN")} KC${sourceStr}`;

        const remainSlots = Math.max(0, maxBuy - bought);
        const inp = $("buy-sp-count");
        inp.max = String(remainSlots);
        if (Number(inp.value) > remainSlots) inp.value = String(remainSlots);
        if (Number(inp.value) < 0) inp.value = "0";

        updateSpCalculator();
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
            kcEl.style.color = "#f87171";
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
            const name = frag ? frag.name : `Mảnh #${t.fragment_id}`;
            const qClass = frag ? `q-${frag.quality}` : "";
            const cur = Number(t.current_qty) || 0;
            const goal = Number(t.target_qty) || 0;
            const missing = Math.max(0, goal - cur);
            const gain = Math.min(missing, leftFrags);
            leftFrags -= gain;
            const afterQty = cur + gain;
            const doneMark = afterQty >= goal ? " ✓ Đủ" : "";

            rowsHtml.push(`
                <div class="forecast-item">
                    <span class="${qClass}"><strong>${escapeHtml(name)}</strong></span>
                    <span>+${gain} mảnh → ${afterQty}/${goal}${doneMark}</span>
                </div>
            `);
        }

        if (leftFrags > 0 && state.defaults.length > 0) {
            const firstDef = state.defaults[0];
            const defFrag = state.catalogMap[firstDef.fragment_id];
            const defName = defFrag ? formatFragmentLabel(defFrag) : `Mảnh #${firstDef.fragment_id}`;
            rowsHtml.push(`
                <div class="forecast-item">
                    <span class="muted">Dư chuyển sang Mảnh mặc định (${escapeHtml(defName)}...)</span>
                    <span class="text-info"><strong>+${leftFrags} mảnh</strong></span>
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

    async function triggerGithubWorkflow(inputs) {
        const { owner, repo, workflow, pat } = state.ghSettings;
        if (!pat) {
            document.querySelector('.tab-btn[data-tab="accounts"]').click();
            $("gh-settings-details").open = true;
            $("gh-pat").focus();
            throw new Error("Chưa nhập GitHub PAT! Hãy dán Fine-grained PAT vào mục Cài đặt GitHub Actions.");
        }

        const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/workflows/${encodeURIComponent(workflow)}/dispatches`;
        const res = await fetch(url, {
            method: "POST",
            headers: {
                Accept: "application/vnd.github+json",
                Authorization: `Bearer ${pat}`,
                "Content-Type": "application/json",
                "X-GitHub-Api-Version": "2022-11-28"
            },
            body: JSON.stringify({ ref: "main", inputs })
        });

        if (!res.ok) {
            const errTxt = await res.text();
            throw new Error(`GitHub API lỗi HTTP ${res.status}: ${errTxt}`);
        }
    }

    async function fetchLatestGithubRunStatus() {
        const pill = $("gh-run-status-pill");
        const { owner, repo, workflow, pat } = state.ghSettings;
        if (!pat) {
            pill.classList.add("hidden");
            return;
        }
        try {
            const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/workflows/${encodeURIComponent(workflow)}/runs?per_page=1`;
            const res = await fetch(url, {
                headers: {
                    Accept: "application/vnd.github+json",
                    Authorization: `Bearer ${pat}`,
                    "X-GitHub-Api-Version": "2022-11-28"
                }
            });
            if (!res.ok) return;
            const json = await res.json();
            const run = json && Array.isArray(json.workflow_runs) ? json.workflow_runs[0] : null;
            if (!run) return;

            pill.classList.remove("hidden", "badge-done", "badge-pending", "badge-err", "badge-off");
            if (run.status === "in_progress" || run.status === "queued") {
                pill.classList.add("badge-pending");
                pill.textContent = "Actions: Đang chạy...";
            } else if (run.conclusion === "success") {
                pill.classList.add("badge-done");
                pill.textContent = "Actions: Hoàn tất";
            } else {
                pill.classList.add("badge-err");
                pill.textContent = `Actions: ${run.conclusion || run.status}`;
            }
        } catch (_e) {}
    }

    $("btn-check-sp").addEventListener("click", async () => {
        const acc = getActiveAccount();
        if (!acc) return;

        const btn = $("btn-check-sp");
        const note = $("action-progress-note");
        const prevCheckedAt = acc.last_checked_at || "";

        btn.disabled = true;
        btn.textContent = "Đang kiểm tra...";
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
                    await Promise.all([loadAccounts(), loadTargets()]);
                    btn.disabled = false;
                    btn.textContent = "Kiểm tra";
                    note.classList.add("hidden");
                    showToast(`Đã cập nhật: ${data.last_sp} SP • ${data.last_sp_bought}/${data.last_sp_max_buy} lượt mua!`);
                    return;
                }
                if (tries >= 24) {
                    clearInterval(state.checkingPollTimer);
                    btn.disabled = false;
                    btn.textContent = "Kiểm tra";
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
                mode: "normal",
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
    // TAB CÀN QUÉT HÀNG NGÀY (RỪNG / THÍ LUYỆN / VĨ THÚ / TRANH BÁ)
    // =========================================================
    const SWEEP_LABELS = {
        sweep_all: "Càn Quét Tất Cả",
        sweep_san_bat: "Càn Quét Rừng Săn Bắt",
        sweep_thi_luyen: "Càn Quét Thí Luyện",
        sweep_vi_thu: "Càn Quét Vĩ Thú",
        sweep_tranh_ba: "Càn Quét Tranh Bá",
        arena_all: "Đánh 3 Đấu Trường (Thường + Giới Hạn + Kage)"
    };

    document.querySelectorAll("[data-sweep-mode]").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const mode = btn.dataset.sweepMode;
            const onlyActive = $("chk-sweep-only-active").checked;
            const acc = getActiveAccount();

            if (onlyActive && !acc) {
                showToast("Vui lòng chọn 1 tài khoản game trước!", true);
                return;
            }

            const label = SWEEP_LABELS[mode] || mode;
            const targetDesc = onlyActive ? `[${acc.label}]` : "tất cả tài khoản đang bật";
            if (!confirm(`Kích hoạt "${label}" cho ${targetDesc}?`)) return;

            const allSweepBtns = document.querySelectorAll("[data-sweep-mode]");
            allSweepBtns.forEach((b) => { b.disabled = true; });
            const note = $("sweep-status-note");

            try {
                await triggerGithubWorkflow({
                    mode,
                    target_account_id: onlyActive ? acc.id : "",
                    buy_sp_count: "0",
                    force_plunder: false
                });
                note.textContent = `Đã gửi lệnh "${label}" cho ${targetDesc} tới GitHub Actions! Kết quả sẽ được ghi trong tab Lịch sử Hoạt động sau khi chạy xong.`;
                note.classList.remove("hidden");
                showToast(`Đã kích hoạt ${label}!`);
                setTimeout(fetchLatestGithubRunStatus, 3000);
            } catch (err) {
                showToast(err.message, true);
            } finally {
                allSweepBtns.forEach((b) => { b.disabled = false; });
            }
        });
    });

    bootstrap();
})();
