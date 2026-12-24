/* ============================================================================
   WEB WORKER: REAL GAME BATTLE ENGINE (BattleManager.shared().runOutBattle())
   Chạy trực tiếp trên trình duyệt — Auto xài skill 100% giống Server Đấu Trường
   ============================================================================ */

(function initHeadlessCocosShim() {
    function makeClassExtend() {
        let initializing = false;
        function Class() {}
        Class.extend = function (prop) {
            const _super = this.prototype;
            initializing = true;
            const prototype = Object.create(_super);
            initializing = false;
            for (const name in prop) {
                prototype[name] = (typeof prop[name] === "function" && typeof _super[name] === "function")
                    ? (function (fnName, fn) {
                        return function () {
                            const tmp = this._super;
                            this._super = _super[fnName];
                            const ret = fn.apply(this, arguments);
                            this._super = tmp;
                            return ret;
                        };
                    })(name, prop[name])
                    : prop[name];
            }
            function SubClass() {
                if (!initializing && this.ctor) this.ctor.apply(this, arguments);
            }
            SubClass.prototype = prototype;
            SubClass.prototype.constructor = SubClass;
            SubClass.extend = Class.extend;
            return SubClass;
        };
        return Class;
    }

    const BaseClass = makeClassExtend();
    const noop = () => {};
    let noopProxy;
    noopProxy = new Proxy(noop, {
        get: (_t, k) => {
            if (k === "extend") return BaseClass.extend;
            if (k === Symbol.toPrimitive) return () => 0;
            return noopProxy;
        },
        apply: () => noopProxy,
        construct: () => noopProxy
    });

    const colorFn = (r, g, b, a) => ({ r, g, b, a });
    colorFn.WHITE = { r: 255, g: 255, b: 255, a: 255 };
    colorFn.BLACK = { r: 0, g: 0, b: 0, a: 255 };

    const ccBase = {
        Class: BaseClass,
        Node: BaseClass,
        Layer: BaseClass,
        Scene: BaseClass,
        Sprite: BaseClass,
        SpriteFrame: BaseClass,
        log: noop,
        warn: noop,
        error: noop,
        rect: (x, y, w, h) => ({ x: x || 0, y: y || 0, width: w || 0, height: h || 0 }),
        rectContainsPoint: (rect, pt) => Boolean(rect && pt && pt.x >= rect.x && pt.x <= rect.x + rect.width && pt.y >= rect.y && pt.y <= rect.y + rect.height),
        rectGetMinX: (rect) => (rect ? rect.x : 0),
        rectGetMinY: (rect) => (rect ? rect.y : 0),
        rectGetMaxX: (rect) => (rect ? rect.x + rect.width : 0),
        rectGetMaxY: (rect) => (rect ? rect.y + rect.height : 0),
        p: (x, y) => ({ x: x || 0, y: y || 0 }),
        pAdd: (a, b) => ({ x: (a ? a.x : 0) + (b ? b.x : 0), y: (a ? a.y : 0) + (b ? b.y : 0) }),
        pSub: (a, b) => ({ x: (a ? a.x : 0) - (b ? b.x : 0), y: (a ? a.y : 0) - (b ? b.y : 0) }),
        pDistance: (a, b) => Math.hypot((a ? a.x : 0) - (b ? b.x : 0), (a ? a.y : 0) - (b ? b.y : 0)),
        size: (w, h) => ({ width: w || 0, height: h || 0 }),
        color: colorFn,
        hexToColor: () => ({ r: 255, g: 255, b: 255, a: 255 }),
        sys: { isNative: false, os: "web", localStorage: { getItem: () => null, setItem: noop } },
        director: {
            getWinSize: () => ({ width: 1136, height: 640 }),
            getRunningScene: () => noopProxy,
            getScheduler: () => ({ scheduleUpdateForTarget: noop, unscheduleUpdateForTarget: noop })
        },
        loader: { loadTxt: noop, loadJs: noop, cache: {} },
        spriteFrameCache: noopProxy,
        textureCache: noopProxy,
        audioEngine: noopProxy
    };
    ccBase.Node.create = () => noopProxy;

    self.window = self;
    self.cc = new Proxy(ccBase, {
        get(target, prop) {
            if (prop in target) return target[prop];
            return noopProxy;
        }
    });
    self.ccui = new Proxy({}, { get: () => noopProxy });
    self.h5_language = "vn";
    self.resource_language = [];
    self.MUL_LANGUAGE = true;
    self.LANSTR = new Proxy({}, { get: (_t, k) => String(k) });
    self.WINSIZE = { width: 1136, height: 640 };
    self.BATTLE_POSITION = { x: -390.5, y: 250 };
    self.res = {};
    self.resPlist = {};
    self.MapRes = {};
    self.UiRes = {};
    self.LandingRes = {};
    self.gameColor = { orange: {}, gold: {} };
    self.Delgate = new Proxy({}, { get: () => ({}) });
    self.EventConst = new Proxy({}, { get: (_t, k) => String(k) });
    self.EventDispatcher = { shared: () => ({ addListener: noop, removeListenerByDelgate: noop, dispatchEvent: noop }) };
    self.Netty = { shared: () => ({ sendPackage: noop }) };
    self.Loading = { add: noop, remove: noop };
    self.NumUnit = new Proxy({}, { get: () => noopProxy });
    self.juggler = { add: noop, remove: noop, delayCall: noop };
    self.Cache = { getServerTime: () => Date.now(), FAIL: 0, FAIl: 0, WIN_STAR: 1, WIN_WORD: 2 };
    self.BaseLayer = BaseClass.extend({});
    self.MAINSCENE = {};
})();

let engineReady = false;
let engineInitPromise = null;

const BEAST_SHORT_TAGS = {
    1: "Nhất", 2: "Nhị", 3: "Tam", 4: "Tứ", 5: "Ngũ", 6: "Lục", 7: "Thất", 8: "Bát", 9: "Cửu",
    30001: "Nhất", 30002: "Nhị", 30003: "Tam", 30004: "Tứ", 30005: "Ngũ",
    30006: "Lục", 30007: "Thất", 30008: "Bát", 30009: "Cửu"
};

async function ensureEngineLoaded() {
    if (engineReady) return;
    if (engineInitPromise) return engineInitPromise;

    engineInitPromise = (async () => {
        importScripts("./game.js");
        try {
            importScripts("./nrpatch.js");
        } catch (_e) {
            // Bỏ qua phần UI DOM của nrpatch trong worker headless
        }
        const cfgRes = await fetch("./config.json");
        if (!cfgRes.ok) throw new Error(`Không tải được engine/config.json (HTTP ${cfgRes.status})`);
        const rawText = await cfgRes.text();
        self.Config.initData(rawText);
        // Tối ưu CPU: bỏ mã hóa chuỗi chống hack zip_deflate/zip_inflate trong RAM (kết quả toán học giữ nguyên 100%)
        self.zip_deflate = (e) => Number(e) || 0;
        self.zip_inflate = (e) => Number(e) || 0;
        if (!self.BATTLE_POSITION) self.BATTLE_POSITION = { x: -390.5, y: 250 };
        if (!self.WINSIZE) self.WINSIZE = { width: 1136, height: 640 };
        engineReady = true;
    })();
    return engineInitPromise;
}

function getHeroTargetPoint(heroId) {
    try {
        if (self.Config && self.Config.skill && self.Config.skill[heroId]) {
            return Number(self.Config.skill[heroId].getValByKey("target_point")) || 0;
        }
    } catch (_e) {}
    return 0;
}

function sortArenaLineupFrontToBack(heros) {
    return heros.slice().sort((a, b) => {
        const idA = (a && a.config && Number(a.config.id)) || Number(a && a.id) || 0;
        const idB = (b && b.config && Number(b.config.id)) || Number(b && b.id) || 0;
        const tpA = getHeroTargetPoint(idA);
        const tpB = getHeroTargetPoint(idB);
        if (tpA !== tpB) return tpA > tpB ? 1 : -1;
        return idA - idB;
    });
}

function getHeroFightPower(h) {
    if (!h) return 0;
    try {
        if (typeof h.getPower === "function") {
            const p = Number(h.getPower());
            if (Number.isFinite(p) && p > 0) return Math.round(p);
        }
        if (typeof h.fight_value === "number" && h.fight_value > 0) return Math.round(h.fight_value);
        if (typeof h.power === "number" && h.power > 0) return Math.round(h.power);
    } catch (_e) {}
    return 0;
}

function syncBattleState(battleState) {
    const gp = self.gamePlayer;
    gp.onReset();
    gp.getHeros = [];
    gp.unGetHeros = [];
    gp.tactics = [];
    gp.items = [];
    gp.equips = [];
    gp.ninjaTools = [];

    const playerAttr = (battleState && battleState.playerAttr) || {};
    gp.id = Number(playerAttr.player_id || playerAttr.id) || gp.id;
    gp.team_lv = Number(playerAttr.team_lv) || 1;
    gp.vip_lv = Number(playerAttr.vip_lv) || 0;
    gp.gold = Number(playerAttr.gold) || 0;
    gp.stone = Number(playerAttr.stone) || 0;

    const bagData = (battleState && battleState.bagData) || {};
    for (const k in (bagData.equip || {})) gp.updateEquip(bagData.equip[k]);
    for (const k in (bagData.ninja_tools || {})) gp.updateNinjaTool(bagData.ninja_tools[k]);

    if (Array.isArray(battleState && battleState.secretsArr) && typeof gp.loadTactics === "function") {
        gp.loadTactics(battleState.secretsArr);
    }

    const herosObj = (battleState && battleState.herosObj) || {};
    const catalog = [];

    for (const hidKey in herosObj) {
        const rawH = herosObj[hidKey];
        const cfg = self.Config.hero[hidKey];
        if (!rawH || !cfg) continue;

        const h = new self.Hero(cfg);
        h.has_awake = rawH.has_awake ? 1 : 0;
        h.initUpdate(rawH);
        h.status = self.Hero.HERO_HAD;
        h.idle = rawH.status;
        gp.getHeros.push(h);

        const idNum = Number(cfg.id) || Number(hidKey);
        const beastId = Number(rawH.beast || rawH.beast_id || (h.beast && (h.beast.id || h.beast)) || 0);
        const troop = Number(cfg.type) || 2; // 1=Trước, 2=Giữa, 3=Sau
        catalog.push({
            id: idNum,
            name: String(cfg.name || `#${idNum}`),
            lv: Number(h.level || rawH.lv || rawH.level) || 1,
            q: Number((h.quality && h.quality.quality) || rawH.quality) || 1,
            star: Number(h.star || rawH.star) || 1,
            power: getHeroFightPower(h),
            troop,
            targetPoint: getHeroTargetPoint(idNum),
            beastId,
            beastTag: BEAST_SHORT_TAGS[beastId] || ""
        });
    }

    gp.getHeros.sort((a, b) => (a.quality.quality < b.quality.quality ? 1 : (a.quality.quality > b.quality.quality ? -1 : 0)));
    catalog.sort((a, b) => {
        if (b.power !== a.power) return b.power - a.power;
        if (b.q !== a.q) return b.q - a.q;
        if (b.lv !== a.lv) return b.lv - a.lv;
        return a.id - b.id;
    });
    return catalog;
}

function buildEnemyHerosFromRaw(rawDefHeros) {
    let arr = [];
    if (Array.isArray(rawDefHeros)) {
        arr = rawDefHeros;
    } else if (typeof rawDefHeros === "string" && rawDefHeros.trim().startsWith("[")) {
        try {
            const parsed = JSON.parse(rawDefHeros);
            if (Array.isArray(parsed)) arr = parsed;
        } catch (_e) {}
    }

    const out = [];
    for (const item of arr) {
        if (!item || typeof item !== "object") continue;
        const hid = Number(item.hero_id || item.id) || 0;
        const cfg = self.Config && self.Config.hero ? self.Config.hero[hid] : null;
        if (!cfg) continue;
        const r = new self.Hero(cfg);
        if (item.hasOwnProperty("has_awake")) r.has_awake = item.has_awake ? 1 : 0;
        r.initUpdate(item);
        r.status = self.Hero.HERO_HAD;
        out.push(r);
    }
    return out;
}

// Chạy giả lập N trận Đấu Trường chuẩn (khóa Auto _runningout = 1 khớp 100% cơ chế ArenaFight của Server)
// Hỗ trợ adaptive (dừng sớm): nếu 5 trận đầu thắng trắng 5/5 hoặc thua trắng 0/5 thì dừng ngay; kèo cân mới chạy đủ maxTrials.
function simulateArenaMatchReal(atkHerosRaw, defHerosRaw, trials = 15, seedSalt = 1, adaptive = false) {
    if (!Array.isArray(atkHerosRaw) || atkHerosRaw.length === 0 || !Array.isArray(defHerosRaw) || defHerosRaw.length === 0) {
        return { wins: 0, total: 0, winRate: 0, elapsedMs: 0, ok: false };
    }

    const atkSorted = sortArenaLineupFrontToBack(atkHerosRaw);
    const defSorted = sortArenaLineupFrontToBack(defHerosRaw);
    const maxTotal = Math.max(1, Math.min(100, Number(trials) || 15));
    const quickStopAt = adaptive ? Math.min(5, maxTotal) : 0;
    const t0 = performance.now();
    let wins = 0;
    let played = 0;
    let earlyStopped = false;

    try {
        for (let i = 1; i <= maxTotal; i++) {
            let uid = 0;
            const bm = new self.BattleModle();
            bm.attackGroup = [];
            bm.defenceGroup = [];

            for (let a = 0; a < atkSorted.length; a++) {
                const hc = atkSorted[a];
                const u = new self.BattleUnit(hc, hc.maxhp, 0);
                u.id = ++uid;
                bm.attackGroup.push(u);
            }
            bm.attackGroupBackup = bm.attackGroup.slice(0);

            for (let d = 0; d < defSorted.length; d++) {
                const fc = defSorted[d];
                const du = new self.BattleUnit(fc, fc.maxhp, 0);
                du.id = ++uid;
                du.isMonster = true;
                du.isboss = false;
                bm.defenceGroup.push(du);
            }
            if (typeof self.collectBattleModel === "function") self.collectBattleModel(bm);

            const seed = (Math.imul(i + seedSalt * 97, 2654435761) ^ ((Math.random() * 0x7fffffff) | 0)) >>> 0;
            if (typeof self.BattleManager.destroyInstance === "function") self.BattleManager.destroyInstance();
            const bmg = self.BattleManager.shared();
            bmg.init();
            bmg.openlog = false;
            bmg.beginWithModle(bm, false, seed);
            bmg.runOutBattle();

            if (bm.result) wins++;
            played = i;

            if (quickStopAt > 0 && i === quickStopAt && (wins === 0 || wins === quickStopAt)) {
                earlyStopped = true;
                break;
            }
        }
    } catch (err) {
        return { wins: 0, total: played || maxTotal, winRate: 0, elapsedMs: Math.round(performance.now() - t0), ok: false, error: String(err && err.message ? err.message : err) };
    } finally {
        try { if (typeof self.BattleManager.destroyInstance === "function") self.BattleManager.destroyInstance(); } catch (_e) {}
    }

    const total = played || maxTotal;
    return {
        wins,
        total,
        winRate: Math.round((wins / total) * 100),
        elapsedMs: Math.round(performance.now() - t0),
        earlyStopped,
        ok: true
    };
}

let activeRunToken = 0;

self.onmessage = async (ev) => {
    const msg = ev.data || {};
    try {
        if (msg.type === "init_account") {
            self.postMessage({ type: "status", text: "Đang nạp Battle Engine của game..." });
            await ensureEngineLoaded();
            const catalog = syncBattleState(msg.battleState || {});
            self.postMessage({
                type: "account_ready",
                reqId: msg.reqId,
                heroCatalog: catalog
            });
            return;
        }

        if (msg.type === "simulate_top20") {
            const myToken = ++activeRunToken;
            await ensureEngineLoaded();
            if (msg.battleState) {
                syncBattleState(msg.battleState);
            }

            const heroById = Object.create(null);
            for (const h of (self.gamePlayer.getHeros || [])) {
                heroById[String(Number(h.config ? h.config.id : h.id))] = h;
            }
            const atkIds = Array.isArray(msg.attackHeroIds) ? msg.attackHeroIds : [];
            const atkHeros = [];
            for (const rawId of atkIds) {
                const h = heroById[String(Number(rawId))];
                if (h && atkHeros.length < 5) atkHeros.push(h);
            }
            const myTeamPower = atkHeros.reduce((s, h) => s + getHeroFightPower(h), 0);

            const opponents = Array.isArray(msg.opponents) ? msg.opponents : [];
            const trials = Math.max(5, Math.min(100, Number(msg.trials) || 25));
            const seedSalt = Number(msg.seedSalt) || 1;
            const myPlayerId = Number(msg.myPlayerId) || 0;

            const results = [];
            const tAll = performance.now();

            for (let i = 0; i < opponents.length; i++) {
                await new Promise((r) => setTimeout(r, 0));
                if (myToken !== activeRunToken) return; // Có yêu cầu mới -> hủy lượt cũ ngay lập tức
                const opp = opponents[i];
                const isMe = myPlayerId > 0 && Number(opp.fighter_id) === myPlayerId;
                let sim;
                if (isMe) {
                    sim = { wins: trials, total: trials, winRate: 100, elapsedMs: 0, ok: true, isMe: true };
                } else {
                    const defHeros = buildEnemyHerosFromRaw(opp.raw_def_heros);
                    sim = simulateArenaMatchReal(atkHeros, defHeros, trials, seedSalt + opp.rank);
                }
                const entryRes = {
                    rank: Number(opp.rank),
                    fighter_id: Number(opp.fighter_id),
                    ...sim
                };
                results.push(entryRes);
                self.postMessage({
                    type: "sim_progress",
                    reqId: msg.reqId,
                    done: i + 1,
                    total: opponents.length,
                    myTeamPower,
                    entry: entryRes
                });
            }

            if (myToken !== activeRunToken) return;
            self.postMessage({
                type: "sim_done",
                reqId: msg.reqId,
                myTeamPower,
                totalElapsedMs: Math.round(performance.now() - tAll),
                results
            });
            return;
        }

        if (msg.type === "simulate_one") {
            await ensureEngineLoaded();
            if (msg.battleState) syncBattleState(msg.battleState);

            const heroById = Object.create(null);
            for (const h of (self.gamePlayer.getHeros || [])) {
                heroById[String(Number(h.config ? h.config.id : h.id))] = h;
            }
            const atkHeros = [];
            for (const rawId of (Array.isArray(msg.attackHeroIds) ? msg.attackHeroIds : [])) {
                const h = heroById[String(Number(rawId))];
                if (h && atkHeros.length < 5) atkHeros.push(h);
            }
            const myTeamPower = atkHeros.reduce((s, h) => s + getHeroFightPower(h), 0);
            const opp = msg.opponent;
            const trials = Math.max(5, Math.min(50, Number(msg.trials) || 15));
            const adaptive = Boolean(msg.adaptive);
            const defHeros = buildEnemyHerosFromRaw(opp && opp.raw_def_heros);
            const sim = simulateArenaMatchReal(atkHeros, defHeros, trials, (Number(msg.seedSalt) || 1) + Number(opp.rank || 1), adaptive);
            self.postMessage({
                type: "sim_one_done",
                reqId: msg.reqId,
                workerIdx: msg.workerIdx,
                isDeep: Boolean(msg.isDeep),
                myTeamPower,
                entry: {
                    rank: Number(opp.rank),
                    fighter_id: Number(opp.fighter_id),
                    ...sim
                }
            });
        }
    } catch (err) {
        self.postMessage({
            type: "error",
            reqId: msg.reqId,
            error: String(err && err.message ? err.message : err)
        });
    }
};
