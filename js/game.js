/* 破錠 — 進行、入力、表示 */
(function () {
  const D = window.HData;
  const UI = D.SCREEN_UI;
  const SAVE_KEY = "hajou-v1";
  const COST_R = 1.15;
  const TUNE = {
    pryTime: 0.64,
    comboStep: 0.11,
    comboCap: 8,
    rhythmMin: 90,
    rhythmMax: 260,
    rhythmBonus: 1.32,
    partReward: 0.16,
    layerBonus: 0.5,
    offlineEff: 0.68,
    offlineCap: 8 * 3600,
    flashDur: 7,
    flashCost: 14,
    flashCd: 16,
    flashDmg: 2.15,
    camCd: 22,
    camCost: 8,
    perfect: 0.9,
    perfectBonus: 1.7,
    genHp: 8,
    minLayerSeconds: 11,
    battRegen: 0.12,
  };

  const $ = (id) => document.getElementById(id);
  const screen = $("screen");
  const lockEl = $("lock");
  const hintEl = $("hint");
  const toolsBtn = $("toolsBtn");
  const dealDot = $("dealDot");
  const sheetBody = $("sheetBody");
  const floats = $("floats");
  const toasts = $("toasts");
  const live = $("live");
  const fxCanvas = $("fx");
  const fxCtx = fxCanvas.getContext("2d");
  const wfxLayer = $("wfxLayer");

  const UNITS = ["", "万", "億", "兆", "京", "垓", "秭", "穣", "溝", "澗", "正", "載"];

  let meta, run, fx;
  let combo = 0;
  let lastHitAt = 0;
  let holding = false;
  let holdStart = 0;
  let visualPry = 0;
  let pointer = { x: 0, y: 0 };
  let shopOpen = false;
  let tab = "tools";
  let qtyMode = 1;
  let logMode = "codex";
  let pickMut = "none";
  let buffs = [];
  let holdTarget = "lock";
  let wfxT = 0;
  let uiWipedLayer = false;
  let sheetDirty = true;
  let cpsVis = 0;
  let cpsVisT = 0;
  let lastTs = 0;
  let hiddenAt = 0;
  let eraseArm = 0;
  let saveT = 0;
  let hudT = 0;
  let shopT = 0;
  let sheetHold = false;
  let particles = [];
  let viewW = 1;
  let viewH = 1;
  let reduceMotion = false;

  function defaultMeta() {
    return {
      marks: 0,
      spent: 0,
      tree: {},
      achievements: {},
      codex: {},
      settings: { sfx: true, shake: true, haptic: true },
      tutorial: 0,
      play: 0,
      stats: {
        clicks: 0, layers: 0, gen: 0, combo: 0, perfects: 0, prestiges: 0, offlines: 0, parts: 0,
        clock: 0, mutaClears: 0, bulks: 0, prys: 0,
        uiBreaks: 0, uiWipes: 0, uiFlash: 0, uiCam: 0,
      },
      lifetimeForce: 0,
    };
  }

  function defaultRun() {
    const tools = {};
    D.TOOLS.forEach((t) => { tools[t.id] = 0; });
    return {
      force: 0,
      totalForce: 0,
      layer: 0,
      gen: 0,
      tools,
      upgrades: {},
      clicks: 0,
      mutator: "none",
      parts: [],
      layerMax: 1,
      battery: 84,
      started: false,
      ui: {},
    };
  }

  function fill(dst, src) {
    if (!src || typeof src !== "object") return;
    Object.keys(src).forEach((k) => {
      const sv = src[k];
      if (Array.isArray(sv)) dst[k] = sv;
      else if (sv && typeof sv === "object") {
        if (!dst[k] || typeof dst[k] !== "object" || Array.isArray(dst[k])) dst[k] = {};
        fill(dst[k], sv);
      } else dst[k] = sv;
    });
  }

  function mut() {
    return D.MUTATORS.find((m) => m.id === run.mutator) || D.MUTATORS[0];
  }

  function clearedCount() {
    return run.gen * 12 + run.layer;
  }

  function layerDef() {
    return D.LAYERS[run.layer];
  }

  function layerTitle() {
    const n = layerDef().name;
    return run.gen > 0 ? "第" + (run.gen + 1) + "世代の" + n : n;
  }

  function milestoneText(i) {
    const bits = [];
    if (i % 4 === 0) bits.push("全体 ×1.8");
    else if (i % 2 === 1) bits.push("打撃 ×1.5");
    else bits.push("武装 ×1.45");
    if (i % 3 === 0) bits.push("部位 ×1.25");
    return bits.join(" / ");
  }

  function applyFx(box, f) {
    if (!f) return;
    if (f.click) box.click *= f.click;
    if (f.cps) box.cps *= f.cps;
    if (f.global) box.global *= f.global;
    if (f.pry) box.pry *= f.pry;
    if (f.part) box.part *= f.part;
    if (f.comboAdd) box.comboAdd += f.comboAdd;
    if (f.comboPow) box.comboPow *= f.comboPow;
    if (f.flash) box.flash *= f.flash;
    if (f.cam) box.cam *= f.cam;
    if (f.offline) box.offline *= f.offline;
    if (f.golden) box.golden *= f.golden;
    if (f.hp) box.hp *= f.hp;
    if (f.tool) box.tool[f.tool] = (box.tool[f.tool] || 1) * f.mult;
    if (f.uiPart) box.uiPart *= f.uiPart;
    if (f.uiClick) box.uiClick *= f.uiClick;
  }

  function achCount() {
    return Object.keys(meta.achievements).length;
  }

  function markMult() {
    const m = meta.marks || 0;
    return 1 + m * 0.1 + Math.pow(m, 1.15) * 0.03;
  }

  function recalc() {
    const box = {
      click: 1, cps: 1, global: 1, pry: 1, part: 1,
      comboAdd: 0, comboPow: 1, flash: 1, cam: 1, offline: 1,
      golden: 1, hp: 1, offlineAdd: 0, tool: {}, uiPart: 1, uiClick: 1,
    };
    const c = clearedCount();
    for (let i = 1; i <= c; i++) {
      if (i % 4 === 0) box.global *= 1.8;
      else if (i % 2 === 1) box.click *= 1.5;
      else box.cps *= 1.45;
      if (i % 3 === 0) box.part *= 1.25;
    }
    D.UPGRADES.forEach((u) => {
      if (run.upgrades[u.id]) applyFx(box, u.fx);
    });
    D.TREE.forEach((node) => {
      const rank = meta.tree[node.id] || 0;
      if (!rank) return;
      if (node.key === "click") box.click *= Math.pow(node.val, rank);
      else if (node.key === "cps") box.cps *= Math.pow(node.val, rank);
      else if (node.key === "pry") box.pry *= Math.pow(node.val, rank);
      else if (node.key === "combo") box.comboAdd += node.val * rank;
      else if (node.key === "offline") box.offlineAdd += node.val * rank;
      else if (node.key === "flash") box.flash *= Math.pow(node.val, rank);
      else if (node.key === "cam") box.cam *= Math.pow(node.val, rank);
      else if (node.key === "part") box.part *= Math.pow(node.val, rank);
      else if (node.key === "hp") box.hp *= Math.max(0.5, 1 - node.val * rank);
      else if (node.key === "uiClick") box.uiClick *= Math.pow(node.val, rank);
    });
    box.global *= markMult();
    box.global *= 1 + achCount() * 0.005;
    box.hp = Math.max(0.45, box.hp);
    box.part *= mut().part || 1;
    fx = box;
  }

  function rawCps() {
    let s = 0;
    D.TOOLS.forEach((t) => {
      s += (run.tools[t.id] || 0) * t.cps * (fx.tool[t.id] || 1);
    });
    return s;
  }

  function cps() {
    return rawCps() * fx.cps * fx.global;
  }

  function baseClick() {
    return fx.click * fx.global;
  }

  function buffOn(id) {
    const now = performance.now();
    return buffs.some((b) => b.id === id && b.until > now);
  }

  function buffMult() {
    let m = 1;
    if (buffOn("oil")) m *= 1.85;
    if (buffOn("alarm")) m *= 3;
    return m;
  }

  function flashOn() {
    return window.HScreen.flashLit();
  }

  function hpLeft() {
    return run.parts.reduce((s, p) => s + Math.max(0, p.hp), 0);
  }

  function hpRatio() {
    return run.layerMax > 0 ? Math.max(0, hpLeft() / run.layerMax) : 0;
  }

  function targetPart() {
    if (flashOn()) {
      const w = run.parts.find((p) => p.weak && !p.broken);
      if (w) return w;
    }
    return run.parts.find((p) => !p.broken) || null;
  }

  function focusId() {
    if (mut().blind && !flashOn()) return null;
    const t = targetPart();
    return t ? t.id : null;
  }

  function focusLabel() {
    const aim = window.HScreen.getAim();
    if (aim !== "lock") {
      const nm = window.HScreen.focusName(UI);
      return "画面 " + nm;
    }
    if (mut().blind && !flashOn()) return "狙い 不明";
    const t = targetPart();
    if (!t) return "外れた";
    return (t.weak && flashOn() ? "急所 " : "狙い ") + t.name;
  }

  function buildParts() {
    recalc();
    const m = mut();
    let parts = layerDef().parts.map((p) => ({ ...p }));
    if (m.extra) {
      parts.push({ id: "pinA", name: "補強ピン", w: 0.55, extra: true });
      parts.push({ id: "pinB", name: "控えピン", w: 0.55, extra: true });
    }
    if (run.gen > 0 && parts.length > 1) {
      const n = run.gen % parts.length;
      parts = parts.slice(n).concat(parts.slice(0, n));
    }
    const sumW = parts.reduce((s, p) => s + p.w, 0) || 1;
    const designed = D.BASE_HP[run.layer] * Math.pow(TUNE.genHp, run.gen) * m.hp * fx.hp;
    const dps = Math.max(cps(), baseClick() * 1.15);
    const minimum = dps * (TUNE.minLayerSeconds + run.layer * 0.7) * m.hp;
    const total = Math.max(80, designed, minimum);
    parts.forEach((p) => {
      p.max = total * (p.w / sumW);
      p.hp = p.max;
      p.broken = false;
    });
    run.parts = parts;
    run.layerMax = total;
    window.HScreen.build(run, total, UI);
    uiWipedLayer = false;
  }

  function addForce(n) {
    if (!(n > 0) || !isFinite(n)) return;
    run.force += n;
    run.totalForce += n;
    meta.lifetimeForce += n;
  }

  function applyDamage(amount, opt) {
    const maxClears = opt && opt.maxClears != null ? opt.maxClears : 8;
    let left = amount;
    let clears = 0;
    const breaks = [];
    const info = [];
    let guard = 0;
    while (left > 1e-6 && clears < maxClears && guard++ < 4000) {
      const t = targetPart();
      if (!t) break;
      if (!(t.hp > 0)) {
        t.hp = 0;
        t.broken = true;
        continue;
      }
      if (t.hp > left) {
        t.hp -= left;
        left = 0;
      } else {
        left -= t.hp;
        t.hp = 0;
        t.broken = true;
        addForce(t.max * TUNE.partReward * fx.part);
        breaks.push(t);
        meta.stats.parts++;
        if (!run.parts.some((p) => !p.broken)) {
          const name = layerTitle();
          const type = layerDef().type;
          addForce(run.layerMax * TUNE.layerBonus);
          meta.codex[type] = (meta.codex[type] || 0) + 1;
          meta.stats.layers++;
          if (mut().id !== "none") meta.stats.mutaClears++;
          const prevGen = run.gen;
          run.layer++;
          if (run.layer >= 12) {
            run.layer = 0;
            run.gen++;
            if (run.gen > meta.stats.gen) meta.stats.gen = run.gen;
          }
          const milestone = milestoneText(clearedCount());
          info.push({ name, milestone, genUp: run.gen > prevGen });
          clears++;
          buildParts();
        }
      }
    }
    return { clears, breaks, info };
  }

  function mountLock() {
    window.HLocks.mount(lockEl, layerDef().type, run.parts, "L");
    applyTheme();
    renderPips();
  }

  function onResult(result, punch) {
    if (result.clears > 0) {
      const last = result.info[result.info.length - 1];
    window.HScreen.restoreLayer(run, run.layerMax, UI);
      uiWipedLayer = false;
      mountLock();
      announce(last.genUp ? "第" + (run.gen + 1) + "世代" : last.name, last.genUp ? "世代が進んだ" : "外れた");
      toast(last.name + "が外れた");
      if (last.milestone) toast(last.milestone);
      window.HAudio.play("layer");
      shake(14);
      buzz([18, 36, 18, 36]);
      burstAt(lockCenter(), 28, "#fff", 220);
      checkAch();
      save();
    } else if (result.breaks.length) {
      result.breaks.forEach((b) => window.HLocks.eject(lockEl, b.id));
      window.HAudio.play("part");
      shake(8);
      buzz([10, 28, 12]);
      const c = lockCenter();
      burstAt(c, 16, "#ffd78a", 180);
      if (result.breaks.length === 1) {
        floatText(result.breaks[0].name, "part", c.x, c.y);
      } else {
        floatText(result.breaks.length + "箇所", "part", c.x, c.y);
      }
      checkAch();
    }
    if (punch) {
      const c = pointer.x ? pointer : lockCenter();
      floatText((punch.perfect ? "決め " : punch.rhythm ? "拍 " : "") + format(punch.amount), punch.perfect ? "perfect" : "", c.x, c.y - 10);
      burstAt(c, punch.perfect ? 18 : 8, punch.perfect ? "#fff6d0" : "#d7e4ff", punch.perfect ? 260 : 140);
      shake(punch.perfect ? 11 : punch.charge > 0.2 ? 7 : 3.5);
      const wid = window.HWeapons.dominant(run.tools, fx.tool);
      if (punch.manual) window.HAudio.play(window.HWeapons.sfx(wid));
      else window.HAudio.play(punch.perfect ? "perfect" : punch.charge > 0.2 ? "pry" : "tap");
      buzz(punch.perfect ? [12, 20, 12] : 8);
      const t = targetPart();
      if (t) {
        const g = lockEl.querySelector(`[data-part="${t.id}"]`);
        if (g) {
          g.classList.add("hit");
          setTimeout(() => g.classList.remove("hit"), 90);
        }
      }
    }
    if (result.clears > 0) sheetDirty = true;
  }

  function onUiBreaks(breaks) {
    breaks.forEach((b) => {
      meta.stats.uiBreaks++;
      if (b.id === "flash") meta.stats.uiFlash++;
      if (b.id === "camera") meta.stats.uiCam++;
      addForce(b.max * 0.1 * (fx.uiPart || 1));
      toast(b.name + "が壊れた");
      window.HAudio.play("ui");
      const node = document.getElementById(UI.find((d) => d.id === b.id).el);
      const r = node ? node.getBoundingClientRect() : lockEl.getBoundingClientRect();
      const a = screen.getBoundingClientRect();
      burstAt({ x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height / 2 }, 10, "#ffd0a0", 160);
      window.HScreen.hitFlash(b.id, UI);
    });
    if (!uiWipedLayer && window.HScreen.allBroken()) {
      uiWipedLayer = true;
      meta.stats.uiWipes++;
      addForce(run.layerMax * 0.08);
      toast("画面が全面崩壊");
    }
    checkAch();
  }

  function produce(n, punch, opt) {
    if (!(n > 0) || !isFinite(n)) return;
    addForce(n);
    const aim = window.HScreen.getAim();
    let toUi = n * 0.2;
    let toLock = n * 0.8;
    if (aim !== "lock") {
      toUi = n * (fx.uiClick || 1) * buffMult();
      toLock = n * 0.22;
    }
    const uiRes = window.HScreen.applyDamage(toUi, aim);
    window.HScreen.syncRun(run);
    if (uiRes.breaks.length) onUiBreaks(uiRes.breaks);
    window.HScreen.splash(n * 0.06);
    window.HScreen.paint(UI);
    const result = applyDamage(toLock, opt);
    onResult(result, punch);
  }

  function strike(charge) {
    run.started = true;
    const now = performance.now();
    const dt = now - lastHitAt;
    const win = mut().comboWindow || 900;
    if (lastHitAt && dt < win && dt > 20) combo++;
    else combo = 0;
    const rhythm = combo > 0 && dt >= TUNE.rhythmMin && dt <= TUNE.rhythmMax;
    lastHitAt = now;
    if (combo > meta.stats.combo) meta.stats.combo = combo;
    const perfect = charge >= TUNE.perfect;
    const chargeMul = charge < 0.12 ? 1 : (1 + charge * 4 * fx.pry) * (perfect ? TUNE.perfectBonus : 1);
    let flashMul = 1;
    if (flashOn()) flashMul = mut().blind ? 2.7 : TUNE.flashDmg;
    else if (mut().blind) flashMul = 0.82;
    const cap = TUNE.comboCap + fx.comboAdd;
    let cMul = 1 + Math.min(combo, cap) * TUNE.comboStep * fx.comboPow * (mut().comboPower || 1);
    if (buffOn("rhythm")) cMul *= 1.45;
    const amount = baseClick() * chargeMul * flashMul * cMul * (rhythm ? TUNE.rhythmBonus : 1) * buffMult();
    meta.stats.clicks++;
    run.clicks++;
    if (charge >= 0.12) meta.stats.prys++;
    if (perfect) meta.stats.perfects++;
    if (meta.tutorial < 1 && meta.stats.clicks >= 3 && run.clicks >= 3) meta.tutorial = 1;
    produce(amount, { amount, perfect, rhythm, charge, manual: true });
    updateHint();
    checkAch();
  }

  function format(n) {
    if (!isFinite(n)) return "∞";
    const sign = n < 0 ? "-" : "";
    n = Math.abs(n);
    if (n < 1000) {
      const r = Math.round(n * 10) / 10;
      return sign + String(r).replace(/\.0$/, "");
    }
    if (n < 10000) return sign + Math.floor(n).toLocaleString("ja-JP");
    let u = 0;
    while (n >= 10000 && u < UNITS.length - 1) {
      n /= 10000;
      u++;
    }
    const digits = n >= 100 ? 0 : n >= 10 ? 1 : 2;
    let s = n.toFixed(digits).replace(/\.0+$/, "").replace(/(\.\d)0$/, "$1");
    return sign + s + UNITS[u];
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  function bulkCost(base, owned, count) {
    if (count <= 0) return Infinity;
    const a = base * Math.pow(COST_R, owned);
    if (!isFinite(a)) return Infinity;
    if (count === 1) return a;
    return a * (Math.pow(COST_R, count) - 1) / (COST_R - 1);
  }

  function maxAfford(base, owned, money) {
    const a = base * Math.pow(COST_R, owned);
    if (!(money >= a) || !isFinite(a) || a <= 0) return 0;
    let n = Math.floor(Math.log((money * (COST_R - 1)) / a + 1) / Math.log(COST_R));
    if (!isFinite(n) || n < 1) n = 1;
    let guard = 0;
    while (n > 0 && bulkCost(base, owned, n) > money && guard++ < 8) n--;
    guard = 0;
    while (bulkCost(base, owned, n + 1) <= money && n < 100000 && guard++ < 8) n++;
    return n;
  }

  function toolVisible(i) {
    if (i < 3) return true;
    const prev = D.TOOLS[i - 1];
    if ((run.tools[prev.id] || 0) >= 1) return true;
    if (run.totalForce >= D.TOOLS[i].cost * 0.12) return true;
    return false;
  }

  function reqMet(req) {
    if (!req) return true;
    if (req.clicks && meta.stats.clicks < req.clicks) return false;
    if (req.have && !run.upgrades[req.have]) return false;
    if (req.clears != null && clearedCount() < req.clears) return false;
    if (req.gen != null && run.gen < req.gen) return false;
    if (req.parts && meta.stats.parts < req.parts) return false;
    if (req.tool && (run.tools[req.tool] || 0) < req.n) return false;
    return true;
  }

  function reqHint(req) {
    if (!req) return "";
    if (req.have) return "前の強化が必要";
    if (req.clicks) return "打撃 " + req.clicks;
    if (req.clears) return "突破 " + req.clears + "層";
    if (req.gen) return "第" + (req.gen + 1) + "世代";
    if (req.parts) return "部位 " + req.parts;
    if (req.tool) {
      const t = D.TOOLS.find((x) => x.id === req.tool);
      return (t ? t.name : "武装") + " ×" + req.n;
    }
    return "";
  }

  function buyTool(id) {
    const tool = D.TOOLS.find((t) => t.id === id);
    if (!tool) return;
    const owned = run.tools[id] || 0;
    const n = qtyMode === "max" ? maxAfford(tool.cost, owned, run.force) : qtyMode;
    const cost = bulkCost(tool.cost, owned, n);
    if (n < 1 || !(run.force >= cost)) {
      window.HAudio.play("deny");
      return;
    }
    run.force -= cost;
    run.tools[id] = owned + n;
    if (n >= 10) meta.stats.bulks++;
    if (meta.tutorial < 2) meta.tutorial = 2;
    recalc();
    window.HAudio.play(window.HWeapons.sfx(id));
    updateHint();
    sheetDirty = true;
    checkAch();
    save();
  }

  function buyUpgrade(id) {
    const u = D.UPGRADES.find((x) => x.id === id);
    if (!u || run.upgrades[id] || !reqMet(u.req) || !(run.force >= u.cost)) {
      window.HAudio.play("deny");
      return;
    }
    run.force -= u.cost;
    run.upgrades[id] = 1;
    recalc();
    window.HAudio.play("buy");
    toast(u.name);
    sheetDirty = true;
    checkAch();
    save();
  }

  function treeCost(node) {
    const rank = meta.tree[node.id] || 0;
    if (rank >= node.max) return Infinity;
    return Math.ceil(node.base * Math.pow(node.growth, rank));
  }

  function buyTree(id) {
    const node = D.TREE.find((t) => t.id === id);
    if (!node) return;
    const cost = treeCost(node);
    const avail = meta.marks - meta.spent;
    if (!(avail >= cost)) {
      window.HAudio.play("deny");
      return;
    }
    meta.spent += cost;
    meta.tree[id] = (meta.tree[id] || 0) + 1;
    recalc();
    window.HAudio.play("buy");
    sheetDirty = true;
    save();
  }

  function previewMarks() {
    const c = clearedCount();
    if (c < 1) return 0;
    return Math.max(1, Math.floor(Math.pow(c, 1.62) * (mut().mark || 1)));
  }

  function doPrestige() {
    const gain = previewMarks();
    if (clearedCount() < 3 || gain < 1) return;
    meta.marks += gain;
    meta.stats.prestiges++;
    const next = defaultRun();
    next.mutator = pickMut || "none";
    next.tools.driver = meta.tree.starter || 0;
    run = next;
    combo = 0;
    buffs = [];
    buildParts();
    mountLock();
    toast("解除痕 +" + format(gain));
    window.HAudio.play("layer");
    sheetDirty = true;
    checkAch();
    save();
    updateHint();
  }

  function metricValue(metric) {
    switch (metric) {
      case "clicks": return meta.stats.clicks;
      case "layers": return meta.stats.layers;
      case "gen": return Math.max(meta.stats.gen || 0, run.gen);
      case "toolKinds": return D.TOOLS.filter((t) => (run.tools[t.id] || 0) > 0).length;
      case "toolMax": return D.TOOLS.reduce((m, t) => Math.max(m, run.tools[t.id] || 0), 0);
      case "combo": return meta.stats.combo;
      case "force": return meta.lifetimeForce;
      case "codex": return Object.keys(meta.codex).length;
      case "uiBreaks": return meta.stats.uiBreaks || 0;
      case "uiWipes": return meta.stats.uiWipes || 0;
      case "uiFlash": return meta.stats.uiFlash || 0;
      case "uiCam": return meta.stats.uiCam || 0;
      default: return meta.stats[metric] || 0;
    }
  }

  function checkAch() {
    let got = 0;
    D.ACHIEVEMENTS.forEach((a) => {
      if (meta.achievements[a.id]) return;
      if (metricValue(a.metric) >= a.goal) {
        meta.achievements[a.id] = 1;
        toast("実績 " + a.name);
        got++;
      }
    });
    if (got) {
      recalc();
      sheetDirty = true;
    }
  }

  function hasDeal() {
    for (let i = 0; i < D.TOOLS.length; i++) {
      if (!toolVisible(i)) continue;
      const t = D.TOOLS[i];
      if (run.force >= t.cost * Math.pow(COST_R, run.tools[t.id] || 0)) return true;
    }
    return D.UPGRADES.some((u) => !run.upgrades[u.id] && reqMet(u.req) && run.force >= u.cost);
  }

  function applyTheme() {
    const pal = D.PALETTES[layerDef().type];
    screen.style.setProperty("--w1", pal[0]);
    screen.style.setProperty("--w2", pal[1]);
    screen.style.setProperty("--w3", pal[2]);
    screen.style.setProperty("--w4", pal[3]);
    screen.style.setProperty("--accent", pal[4]);
    screen.style.setProperty("--genhue", run.gen * 10 + "deg");
    const ratio = hpRatio();
    screen.classList.toggle("critical", ratio > 0 && ratio < 0.2);
  }

  function renderPips() {
    const box = $("pips");
    box.replaceChildren();
    for (let i = 0; i < 12; i++) {
      const el = document.createElement("i");
      if (i < run.layer) el.className = "on";
      else if (i === run.layer) el.className = "now";
      box.appendChild(el);
    }
  }

  function updateHint() {
    if (meta.tutorial >= 2) {
      hintEl.hidden = true;
      toolsBtn.classList.remove("pulse");
      return;
    }
    hintEl.hidden = false;
    if (meta.tutorial >= 1) {
      hintEl.innerHTML = "下の武装で、手を増やす";
      toolsBtn.classList.add("pulse");
    } else {
      hintEl.textContent = "タップで叩く · 長押しでこじる";
      toolsBtn.classList.remove("pulse");
    }
  }

  function paintHud() {
    const ratio = hpRatio();
    $("hpFill").style.setProperty("--hp", ratio.toFixed(4));
    $("hp").classList.toggle("low", ratio < 0.28);
    $("genLabel").textContent = "第" + (run.gen + 1) + "世代";
    $("layerLabel").textContent = layerDef().name;
    $("focusLabel").textContent = focusLabel();
    $("forceLabel").textContent = "破力 " + format(run.force);
    const c = cps() * buffMult();
    $("cpsLabel").textContent = (c > 0 ? "+" + format(c) : "0") + "/秒";
    $("comboLabel").textContent = combo >= 1 ? "×" + (combo + 1) : "";
    const wm = $("watermark");
    wm.textContent = combo >= 3 ? String(combo + 1) : "";
    wm.classList.toggle("show", combo >= 3);
    const now = performance.now();
    if (lastHitAt && now - lastHitAt > (mut().comboWindow || 900)) combo = 0;
    const names = buffs.filter((b) => b.until > now).map((b) => b.name);
    if (flashOn()) names.push("照射");
    $("buffs").textContent = names.join("  ");
    const batt = window.HScreen.byId("battery");
    const pct = batt && batt.max > 0 ? Math.round((batt.hp / batt.max) * 100) : 84;
    $("battPct").textContent = batt && batt.broken ? "0%" : pct + "%";
    $("battPct").className = pct < 15 ? "low" : pct < 35 ? "mid" : "";
    const fill = $("battFill");
    fill.setAttribute("width", String(Math.max(0.4, 20 * pct / 100)));
    screen.classList.toggle("aim-ui", window.HScreen.getAim() !== "lock");
    screen.classList.toggle("aim-lock", window.HScreen.getAim() === "lock");
    $("cone").classList.toggle("on", flashOn());
    $("flashlight").classList.toggle("lit", flashOn());
    window.HScreen.paint(UI);
    screen.classList.toggle("critical", ratio > 0 && ratio < 0.2);
    const charge = holding ? Math.min(1, (now - holdStart) / (TUNE.pryTime * 1000)) : visualPry;
    lockEl.style.setProperty("--charge", charge.toFixed(3));
    lockEl.classList.toggle("perfect", holding && charge >= TUNE.perfect);
    dealDot.hidden = !hasDeal();
    syncShopNumbers();
    lockEl.setAttribute("aria-label", layerTitle() + " 残り " + Math.round(ratio * 100) + "%");
    if (shopOpen) {
      $("sheetForce").textContent = format(run.force);
      $("sheetCps").textContent = "+" + format(c) + "/秒";
    }
  }

  function cdFrac(readyAt, total) {
    const left = (readyAt - Date.now()) / 1000;
    if (left <= 0) return 0;
    return Math.min(1, left / total);
  }

  function syncLock() {
    const dmg = 1 - hpRatio();
    window.HLocks.frame(lockEl, {
      parts: run.parts,
      pry: holding ? Math.min(1, (performance.now() - holdStart) / (TUNE.pryTime * 1000)) : visualPry,
      dmg,
      focusId: focusId(),
      time: performance.now() / 1000,
    });
  }

  function toast(text) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = text;
    toasts.appendChild(el);
    while (toasts.children.length > 3) toasts.firstChild.remove();
    setTimeout(() => el.remove(), 2400);
    live.textContent = text;
  }

  function announce(title, sub) {
    const el = document.createElement("div");
    el.className = "announce";
    el.innerHTML = `<span>${esc(sub || "")}</span><b>${esc(title)}</b>`;
    screen.appendChild(el);
    setTimeout(() => el.remove(), 760);
  }

  function floatText(text, cls, x, y) {
    const el = document.createElement("div");
    el.className = "floater " + (cls || "");
    el.textContent = text;
    el.style.left = Math.round(x) + "px";
    el.style.top = Math.round(y) + "px";
    floats.appendChild(el);
    while (floats.children.length > 16) floats.firstChild.remove();
    setTimeout(() => el.remove(), 720);
  }

  function shake(power) {
    if (!meta.settings.shake || reduceMotion) return;
    screen.style.setProperty("--sx", ((Math.random() * 2 - 1) * power).toFixed(1) + "px");
    screen.style.setProperty("--sy", ((Math.random() * 2 - 1) * power * 0.55).toFixed(1) + "px");
    screen.classList.remove("shaking");
    void screen.offsetWidth;
    screen.classList.add("shaking");
  }

  function buzz(pat) {
    if (!meta.settings.haptic || !navigator.vibrate) return;
    navigator.vibrate(pat);
  }

  function lockCenter() {
    const a = screen.getBoundingClientRect();
    const b = lockEl.getBoundingClientRect();
    return { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2 };
  }

  function relPoint(e) {
    const a = screen.getBoundingClientRect();
    return { x: e.clientX - a.left, y: e.clientY - a.top };
  }

  function burstAt(p, n, color, speed) {
    for (let i = 0; i < n && particles.length < 150; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.8);
      particles.push({
        x: p.x, y: p.y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - speed * 0.15,
        life: 0.35 + Math.random() * 0.4,
        age: 0,
        size: 1.4 + Math.random() * 2.2,
        color,
        g: 380,
        kind: "spark",
      });
    }
  }

  function spawnKind(kind) {
    const c = lockCenter();
    const x = c.x + (Math.random() - 0.5) * 80;
    const y = c.y + 30;
    if (kind === "sand") {
      particles.push({ x, y, vx: (Math.random() - 0.5) * 30, vy: 40, life: 0.8, age: 0, size: 2, color: "#e6c98a", g: 520, kind: "sand" });
    } else {
      particles.push({ x, y: y - 40, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 40, life: 0.7, age: 0, size: 2, color: "#ff8a3c", g: -20, kind: "ember" });
    }
  }

  function drawParticles(dt) {
    const step = Math.min(dt, 0.05);
    fxCtx.clearRect(0, 0, viewW, viewH);
    particles = particles.filter((p) => p.age < p.life);
    particles.forEach((p) => {
      p.age += step;
      p.vy += p.g * step;
      p.x += p.vx * step;
      p.y += p.vy * step;
      const a = 1 - p.age / p.life;
      fxCtx.globalAlpha = Math.max(0, a);
      fxCtx.strokeStyle = p.color;
      fxCtx.fillStyle = p.color;
      fxCtx.lineWidth = p.size;
      if (p.kind === "sand") {
        fxCtx.fillRect(p.x, p.y, p.size, p.size);
      } else {
        fxCtx.beginPath();
        fxCtx.moveTo(p.x, p.y);
        fxCtx.lineTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02);
        fxCtx.stroke();
      }
    });
    fxCtx.globalAlpha = 1;
  }

  function resizeCanvas() {
    const r = screen.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    viewW = Math.max(1, r.width);
    viewH = Math.max(1, r.height);
    fxCanvas.width = Math.floor(viewW * dpr);
    fxCanvas.height = Math.floor(viewH * dpr);
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function renderSheet() {
    if (!shopOpen) return;
    const y = sheetBody.scrollTop;
    if (tab === "tools") sheetBody.innerHTML = renderTools();
    else if (tab === "up") sheetBody.innerHTML = renderUps();
    else if (tab === "marks") sheetBody.innerHTML = renderMarks();
    else sheetBody.innerHTML = renderLog();
    sheetBody.scrollTop = y;
    sheetDirty = false;
  }

  function qtyHtml() {
    const opts = [["1", 1], ["10", 10], ["100", 100], ["最大", "max"]];
    return `<div class="qty">${opts.map(([label, v]) => `<button type="button" data-act="qty" data-id="${v}" class="${qtyMode === v || String(qtyMode) === String(v) ? "on" : ""}">${label}</button>`).join("")}</div>`;
  }

  function syncShopNumbers() {
    if (!shopOpen || sheetDirty) return;
    if (tab === "tools") {
      sheetBody.querySelectorAll('[data-act="tool"]').forEach((row) => {
        const tool = D.TOOLS.find((t) => t.id === row.dataset.id);
        if (!tool) return;
        const owned = run.tools[tool.id] || 0;
        const want = qtyMode === "max" ? maxAfford(tool.cost, owned, run.force) : qtyMode;
        const cost = bulkCost(tool.cost, owned, Math.max(1, want));
        row.classList.toggle("afford", want >= 1 && run.force + 1e-6 >= cost);
        const price = row.querySelector(".price");
        const html = "×" + Math.max(want, 0) + "<small>" + format(cost) + "</small>";
        if (price.innerHTML !== html) price.innerHTML = html;
        const sub = row.querySelector(".sub");
        const each = owned * tool.cps * (fx.tool[tool.id] || 1) * fx.cps * fx.global;
        const subText = "所持 " + owned + " · +" + format(each) + "/秒";
        if (sub && sub.textContent !== subText) sub.textContent = subText;
        const bar = row.querySelector(".bar > i");
        if (bar) {
          const one = tool.cost * Math.pow(COST_R, owned);
          const pct = Math.max(0, Math.min(100, (run.force / one) * 100));
          bar.style.width = pct.toFixed(1) + "%";
        }
      });
    } else if (tab === "up") {
      sheetBody.querySelectorAll('[data-act="up"]').forEach((row) => {
        const u = D.UPGRADES.find((x) => x.id === row.dataset.id);
        if (u) row.classList.toggle("afford", run.force >= u.cost);
      });
    }
  }

  function renderTools() {
    const rows = D.TOOLS.map((t, i) => {
      if (!toolVisible(i)) return "";
      const owned = run.tools[t.id] || 0;
      const want = qtyMode === "max" ? maxAfford(t.cost, owned, run.force) : qtyMode;
      const cost = bulkCost(t.cost, owned, Math.max(1, want));
      const afford = want >= 1 && run.force + 1e-6 >= cost;
      const one = t.cost * Math.pow(COST_R, owned);
      const pct = Math.max(0, Math.min(100, run.force / one * 100));
      const each = owned * t.cps * (fx.tool[t.id] || 1) * fx.cps * fx.global;
      return `<button type="button" class="row ${afford ? "afford" : ""}" data-act="tool" data-id="${t.id}">
        <span class="ico">${window.HWeapons.icon(t.id)}</span>
        <span>
          <span class="name">${esc(t.name)}</span>
          <span class="term">${esc(t.term)}</span>
          <span class="line">${esc(t.line)}</span>
          <span class="sub">所持 ${owned} · +${format(each)}/秒</span>
          <span class="bar"><i style="width:${pct.toFixed(1)}%"></i></span>
        </span>
        <span class="price">×${Math.max(want, 0)}<small>${format(cost)}</small></span>
      </button>`;
    }).join("");
    return `<div class="help">画面をタップして狙いを変える。長押しでこじる。武装は自動で錠と画面を削る。</div>${qtyHtml()}${rows}`;
  }

  function renderUps() {
    const list = D.UPGRADES.filter((u) => !run.upgrades[u.id] && reqMet(u.req))
      .sort((a, b) => a.cost - b.cost);
    if (!list.length) return `<p class="note">次の強化は、もう少し先。</p>`;
    return list.map((u) => {
      const afford = run.force >= u.cost;
      const ico = u.fx && u.fx.tool ? window.HLocks.icon(u.fx.tool) : `<svg class="tool-ico" viewBox="0 0 64 64" fill="currentColor"><path d="M32 6 l6 18 h18 l-14 11 5 19 -15 -10 -15 10 5 -19 -14 -11 h18 z"/></svg>`;
      return `<button type="button" class="row ${afford ? "afford" : ""}" data-act="up" data-id="${u.id}">
        <span class="ico">${ico}</span>
        <span><span class="name">${esc(u.name)}</span><span class="line">${esc(u.desc)}</span></span>
        <span class="price">${format(u.cost)}</span>
      </button>`;
    }).join("");
  }

  function renderMarks() {
    const avail = meta.marks - meta.spent;
    const gain = previewMarks();
    const ready = clearedCount() >= 3 && gain >= 1;
    const tree = D.TREE.map((node) => {
      const rank = meta.tree[node.id] || 0;
      const cost = treeCost(node);
      const maxed = rank >= node.max;
      const afford = !maxed && avail >= cost;
      return `<button type="button" class="row ${afford ? "afford" : ""}" data-act="tree" data-id="${node.id}">
        <span class="ico"><svg class="tool-ico" viewBox="0 0 64 64" fill="currentColor"><circle cx="32" cy="32" r="10"/><path d="M32 8 v12 M32 44 v12 M8 32 h12 M44 32 h12" stroke="currentColor" stroke-width="4" fill="none"/></svg></span>
        <span><span class="name">${esc(node.name)}</span><span class="line">${esc(node.desc)}</span><span class="tree-rank">${rank}/${node.max}</span></span>
        <span class="price">${maxed ? "満" : format(cost) + "痕"}</span>
      </button>`;
    }).join("");
    const muta = D.MUTATORS.map((m) => `<button type="button" data-act="mut" data-id="${m.id}" class="${pickMut === m.id ? "on" : ""}">${esc(m.name)}</button>`).join("");
    const picked = D.MUTATORS.find((m) => m.id === pickMut) || D.MUTATORS[0];
    return `<p class="note">解除痕 ${format(meta.marks)}（手持ち ${format(avail)}）<br>補正 ×${markMult().toFixed(2)} · 実績 ×${(1 + achCount() * 0.005).toFixed(2)}<br>今の掟: ${esc(mut().name)}</p>
      ${tree}
      <p class="note">初期化すると、この周の武装と破力は戻る。痕と図鑑は残る。<br>次に入る痕 +${ready ? format(gain) : "0"}。3層を外すと初期化できる。</p>
      <div class="muta">${muta}</div>
      <p class="note">${esc(picked.desc)}</p>
      <button type="button" class="primary" data-act="prestige" ${ready ? "" : "disabled"}>初期化</button>`;
  }

  function renderLog() {
    const switcher = `<div class="qty">
      <button type="button" data-act="logmode" data-id="codex" class="${logMode === "codex" ? "on" : ""}">図鑑</button>
      <button type="button" data-act="logmode" data-id="ach" class="${logMode === "ach" ? "on" : ""}">実績</button>
    </div>`;
    if (logMode === "ach") {
      const rows = D.ACHIEVEMENTS.map((a) => {
        const got = !!meta.achievements[a.id];
        const cur = Math.min(a.goal, metricValue(a.metric));
        const name = !got && a.secret ? "未" : a.name;
        const desc = !got && a.secret ? (a.hint || "") : a.desc;
        const pct = Math.min(100, (cur / a.goal) * 100);
        return `<div class="row ach ${got ? "" : "locked"}"><span><span class="name">${esc(name)}</span><span class="line">${esc(desc)}</span><span class="meter"><i style="width:${pct}%"></i></span></span></div>`;
      }).join("");
      return `${switcher}<p class="note">実績 ${achCount()}/${D.ACHIEVEMENTS.length} · 補正は少しずつ全体に乗る<br>プレイ ${formatTime(meta.play)} · 累計破力 ${format(meta.lifetimeForce)}</p>${rows}`;
    }
    const cells = D.LAYERS.map((layer, i) => {
      const n = meta.codex[layer.type] || 0;
      if (!n) return `<div class="cell locked"><div class="nm">未</div><div>第${i + 1}層</div></div>`;
      return `<div class="cell" data-codex="${i}"><div class="mini"></div><div>${esc(layer.name)} · ${n}</div></div>`;
    }).join("");
    return `${switcher}<div class="codex">${cells}</div>`;
  }

  function formatTime(sec) {
    sec = Math.floor(sec || 0);
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (h > 0) return h + "時間" + m + "分";
    return m + "分";
  }

  function hydrateCodex() {
    if (tab !== "log" || logMode !== "codex" || !shopOpen) return;
    sheetBody.querySelectorAll("[data-codex]").forEach((cell) => {
      const i = Number(cell.dataset.codex);
      const layer = D.LAYERS[i];
      const mini = cell.querySelector(".mini");
      if (!mini || mini.querySelector("svg")) return;
      const parts = layer.parts.map((p) => ({ ...p, hp: p.w, max: p.w, broken: false }));
      window.HLocks.mount(mini, layer.type, parts, "c" + i);
    });
  }

  function openShop() {
    shopOpen = true;
    screen.classList.add("shop-open");
    toolsBtn.querySelector(".label").textContent = "閉じる";
    sheetDirty = true;
    renderSheet();
    hydrateCodex();
  }

  function closeShop() {
    shopOpen = false;
    screen.classList.remove("shop-open");
    $("sheet").style.transform = "";
    toolsBtn.querySelector(".label").textContent = "武装";
  }

  function toggleShop() {
    if (shopOpen) closeShop();
    else openShop();
  }

  function tickProd(dt) {
    const gain = cps() * dt * buffMult();
    if (gain > 0) {
      produce(gain, null);
      cpsVis += gain;
    }
  }

  function applyOffline(dt) {
    recalc();
    const cap = TUNE.offlineCap + (fx.offlineAdd || 0);
    const t = Math.min(Math.max(0, dt), cap);
    const amount = cps() * t * Math.min(1, TUNE.offlineEff * fx.offline);
    if (!(amount > 0)) return;
    produce(amount, null, { maxClears: 3 });
    meta.stats.offlines++;
    let msg = "留守のあいだに " + format(amount) + " 破力";
    toast(msg);
    checkAch();
    save();
  }

  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, savedAt: Date.now(), meta, run }));
    } catch (e) { /* プライベートモードなどは諦める */ }
  }

  function load() {
    meta = defaultMeta();
    run = defaultRun();
    let offline = 0;
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return 0;
      const data = JSON.parse(raw);
      if (data.meta) fill(meta, data.meta);
      if (data.run) fill(run, data.run);
      if (data.savedAt) offline = (Date.now() - data.savedAt) / 1000;
    } catch (e) {
      meta = defaultMeta();
      run = defaultRun();
    }
    if (!run.tools) run.tools = {};
    D.TOOLS.forEach((t) => {
      if (typeof run.tools[t.id] !== "number" || run.tools[t.id] < 0) run.tools[t.id] = 0;
    });
    if (!run.upgrades) run.upgrades = {};
    if (!run.ui || typeof run.ui !== "object") run.ui = {};
    if (!Array.isArray(run.parts)) run.parts = [];
    if (!D.MUTATORS.some((m) => m.id === run.mutator)) run.mutator = "none";
    run.battery = Math.max(0, Math.min(100, run.battery || 0));
    run.layer = Math.max(0, Math.min(11, run.layer | 0));
    run.gen = Math.max(0, run.gen | 0);
    return offline;
  }

  function tickClock() {
    const d = new Date();
    const days = ["日曜日", "月曜日", "火曜日", "水曜日", "木曜日", "金曜日", "土曜日"];
    $("dateLabel").textContent = (d.getMonth() + 1) + "月" + d.getDate() + "日 " + days[d.getDay()];
    $("timeLabel").textContent = d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0");
  }

  function syncSettings() {
    $("optSfx").classList.toggle("on", meta.settings.sfx);
    $("optShake").classList.toggle("on", meta.settings.shake);
    $("optHaptic").classList.toggle("on", meta.settings.haptic);
    window.HAudio.setOn(meta.settings.sfx);
  }

  function beginHold(e) {
    if (shopOpen) return;
    holding = true;
    holdStart = performance.now();
    if (e) pointer = relPoint(e);
    window.HAudio.unlock();
  }

  function endHold() {
    if (!holding) return;
    holding = false;
    const charge = Math.min(1, (performance.now() - holdStart) / (TUNE.pryTime * 1000));
    visualPry = charge;
    strike(charge);
  }

  function step(dt) {
    if (dt > 0 && dt <= 5) meta.play += dt;
    buffs = buffs.filter((b) => b.until > performance.now());
    if (holding) visualPry = Math.min(1, (performance.now() - holdStart) / (TUNE.pryTime * 1000));
    else visualPry += (0 - visualPry) * Math.min(1, dt * 10);

    tickProd(dt);
    wfxT += dt;
    const rate = cps() * buffMult();
    if (rate > 0 && wfxT > 0.42) {
      const wid = window.HWeapons.dominant(run.tools, fx.tool);
      const c = lockCenter();
      window.HWeapons.spawnWfx(wfxLayer, wid, c.x, c.y - 8);
      if (Math.random() < 0.28) window.HAudio.play(window.HWeapons.sfx(wid));
      wfxT = 0;
    }
    cpsVisT += dt;
    if (cpsVisT > 0.55 && cpsVis > 0.05) {
      const c = lockCenter();
      floatText("+" + format(cpsVis), "auto", c.x + 30, c.y + 20);
      cpsVis = 0;
      cpsVisT = 0;
      if (Math.random() < 0.8) burstAt(c, 3, "#ffffff", 60);
    }
    const type = layerDef().type;
    if (type === "wall" && hpRatio() < 0.9 && Math.random() < dt * 5) spawnKind("ember");
    if (type === "sand" && run.parts.some((p) => p.id.startsWith("slat") && (p.broken || p.hp / p.max < 0.75)) && Math.random() < dt * 8) spawnKind("sand");
    if (holding && Math.random() < dt * 18) burstAt(pointer.x ? pointer : lockCenter(), 1, "#ffd9a0", 80);

    drawParticles(dt);
    syncLock();
    hudT += dt;
    if (hudT > 0.08) {
      paintHud();
      hudT = 0;
    }
    if (shopOpen && sheetDirty && !sheetHold) {
      renderSheet();
      hydrateCodex();
    }
    saveT += dt;
    if (saveT > 8) {
      save();
      saveT = 0;
    }
  }

  function frame(now) {
    if (!lastTs) lastTs = now;
    let dt = (now - lastTs) / 1000;
    lastTs = now;
    if (dt < 0) dt = 0;
    if (dt > 5) applyOffline(dt);
    else if (dt > 0) step(dt);
    requestAnimationFrame(frame);
  }

  function boot() {
    reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const offline = load();
    pickMut = run.mutator || "none";
    if (!run.parts.length || run.parts.some((p) => !(p.max > 0))) buildParts();
    else {
      recalc();
      window.HScreen.build(run, run.layerMax, UI);
    }
    if (meta.stats.clicks >= 3 && meta.tutorial < 1) meta.tutorial = 1;
    if (D.TOOLS.some((t) => (run.tools[t.id] || 0) > 0) && meta.tutorial < 2) meta.tutorial = 2;
    window.HScreen.setAim("lock");
    mountLock();
    tickClock();
    syncSettings();
    updateHint();
    paintHud();
    resizeCanvas();
    if (offline > 8) applyOffline(offline);
    requestAnimationFrame(frame);
  }

  function bindUiTarget(def) {
    const el = $(def.el);
    if (!el) return;
    el.addEventListener("pointerdown", (e) => {
      if (shopOpen) return;
      const p = window.HScreen.byId(def.id);
      if (p && p.broken) return;
      e.preventDefault();
      window.HScreen.setAim(def.id);
      holdTarget = def.id;
      if (def.id === "clock") {
        meta.stats.clock++;
        window.HAudio.play("tick");
        checkAch();
      }
      el.setPointerCapture(e.pointerId);
      beginHold(e);
    });
    el.addEventListener("pointerup", (e) => {
      pointer = relPoint(e);
      endHold();
    });
    el.addEventListener("pointercancel", endHold);
  }
  UI.forEach(bindUiTarget);

  lockEl.addEventListener("pointerdown", (e) => {
    if (shopOpen) return;
    e.preventDefault();
    window.HScreen.setAim("lock");
    holdTarget = "lock";
    lockEl.setPointerCapture(e.pointerId);
    beginHold(e);
  });
  lockEl.addEventListener("pointerup", (e) => {
    pointer = relPoint(e);
    endHold();
  });
  lockEl.addEventListener("pointercancel", endHold);
  lockEl.addEventListener("contextmenu", (e) => e.preventDefault());

  toolsBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    window.HAudio.unlock();
    toggleShop();
  });
  $("scrim").addEventListener("pointerdown", () => closeShop());

  $("tabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]");
    if (!b) return;
    tab = b.dataset.tab;
    $("tabs").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    sheetDirty = true;
    renderSheet();
    hydrateCodex();
  });

  sheetBody.addEventListener("pointerdown", () => { sheetHold = true; });
  window.addEventListener("pointerup", () => { sheetHold = false; });
  window.addEventListener("pointercancel", () => { sheetHold = false; });

  sheetBody.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const act = b.dataset.act;
    const id = b.dataset.id;
    if (act === "qty") {
      qtyMode = id === "max" ? "max" : Number(id);
      sheetDirty = true;
      renderSheet();
    } else if (act === "tool") buyTool(id);
    else if (act === "up") buyUpgrade(id);
    else if (act === "tree") buyTree(id);
    else if (act === "mut") {
      pickMut = id;
      sheetDirty = true;
      renderSheet();
    } else if (act === "prestige") doPrestige();
    else if (act === "logmode") {
      logMode = id;
      sheetDirty = true;
      renderSheet();
      hydrateCodex();
    }
  });

  $("optSfx").addEventListener("click", () => {
    meta.settings.sfx = !meta.settings.sfx;
    syncSettings();
    save();
  });
  $("optShake").addEventListener("click", () => {
    meta.settings.shake = !meta.settings.shake;
    syncSettings();
    save();
  });
  $("optHaptic").addEventListener("click", () => {
    meta.settings.haptic = !meta.settings.haptic;
    syncSettings();
    save();
  });
  $("optErase").addEventListener("click", () => {
    if (Date.now() - eraseArm < 2500) {
      localStorage.removeItem(SAVE_KEY);
      location.reload();
    } else {
      eraseArm = Date.now();
      $("optErase").textContent = "消す";
      setTimeout(() => { $("optErase").textContent = "消去"; }, 2500);
    }
  });

  let drag = null;
  $("grab").addEventListener("pointerdown", (e) => {
    drag = { y: e.clientY, dy: 0 };
    $("grab").setPointerCapture(e.pointerId);
  });
  $("grab").addEventListener("pointermove", (e) => {
    if (!drag) return;
    drag.dy = Math.max(0, e.clientY - drag.y);
    $("sheet").style.transform = "translateY(" + drag.dy + "px)";
  });
  $("grab").addEventListener("pointerup", () => {
    if (!drag) return;
    $("sheet").style.transform = "";
    if (drag.dy > 64) closeShop();
    drag = null;
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
      if (e.repeat) return;
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
      e.preventDefault();
      if (!holding && !shopOpen) beginHold();
    } else if (e.code === "KeyF") {
      window.HScreen.setAim("flash");
      holdTarget = "flash";
    } else if (e.code === "KeyC") {
      window.HScreen.setAim("camera");
      holdTarget = "camera";
    } else if (e.code === "KeyE") toggleShop();
    else if (e.code === "Escape" && shopOpen) closeShop();
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === "Space") {
      e.preventDefault();
      endHold();
    }
  });
  window.addEventListener("resize", resizeCanvas);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      hiddenAt = Date.now();
      save();
    } else if (hiddenAt) {
      const dt = (Date.now() - hiddenAt) / 1000;
      hiddenAt = 0;
      lastTs = performance.now();
      if (dt > 5) applyOffline(dt);
    }
  });
  window.addEventListener("beforeunload", save);
  if (window.ResizeObserver) new ResizeObserver(resizeCanvas).observe(screen);

  const debug = new URLSearchParams(location.search).get("debug") === "1";
  if (debug) {
    const bar = document.createElement("div");
    bar.style.cssText = "position:fixed;top:8px;left:8px;z-index:80;display:flex;gap:6px;flex-wrap:wrap";
    const mk = (label, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.style.cssText = "background:#fff;color:#111;border:0;border-radius:8px;padding:6px 8px";
      b.addEventListener("click", fn);
      bar.appendChild(b);
    };
    mk("+破力", () => { addForce(Math.max(1000, cps() * 120 + baseClick() * 80)); paintHud(); });
    mk("層スキップ", () => {
      const left = hpLeft();
      produce(left + 1, null);
      paintHud();
    });
    mk("初期化解放", () => {
      run.layer = 3;
      buildParts();
      mountLock();
      paintHud();
    });
    document.body.appendChild(bar);
    window.HAJOU = { get meta() { return meta; }, get run() { return run; }, get fx() { return fx; } };
  }

  boot();
})();
