(() => {
    const QUALITY_NAMES = {
        1: "Trắng",
        2: "Lục",
        3: "Lam",
        4: "Tím",
        5: "Vàng",
        6: "Đỏ"
    };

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
        logs: []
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
        await Promise.all([loadCatalog(), loadAccounts()]);
        await Promise.all([loadTargets(), loadDefaults(), loadLogs()]);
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
        renderLogsTable();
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

        logSel.innerHTML = `<option value="all">Tất cả tài khoản</option>` + state.accounts
            .map((a) => `<option value="${a.id}">${escapeHtml(a.label)} (S${a.server_id})</option>`)
            .join("");
        logSel.value = prevLogFilter;
    }

    $("active-account-select").addEventListener("change", async (e) => {
        state.activeAccountId = e.target.value;
        renderAccountSelectors();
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
                await loadTargets();
            }
        }
    });

    bootstrap();
})();
