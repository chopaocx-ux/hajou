/* 破錠 — 進行、入力、表示 */
(function () {
  const D = window.HData;
  const UI = D.SCREEN_UI;
  const SAVE_KEY = "hajou-v1";
  const SAVE_VER = 2;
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
    minLayerSeconds: 0,
    battRegen: 0.12,
  };
  const CARRY_CAP = 3;
  const SHARD_CAP = 16;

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
  let optOpen = false;
  let saveBlocked = false;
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
      settings: { sfx: true, shake: true, haptic: true, volume: 0.8 },
      tutorial: 0,
      play: 0,
      stats: {
        clicks: 0, layers: 0, gen: 0, combo: 0, perfects: 0, prestiges: 0, offlines: 0, parts: 0,
        clock: 0, mutaClears: 0, bulks: 0, prys: 0, switches: 0,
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
      weapon: null,
      upgrades: {},
      clicks: 0,
      mutator: "none",
      parts: [],
      layerMax: 1,
      battery: 84,
      started: false,
      ui: {},
      finaleArmed: false,
      finaleLeft: 0,
      ended: false,
      notifs: null,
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

  function unlocked(id) {
    return (run.tools[id] || 0) > 0;
  }

  function bestWeapon() {
    return window.HWeapons.bestId(run.tools);
  }

  function selectedId() {
    if (run.weapon && unlocked(run.weapon)) return run.weapon;
    return bestWeapon();
  }

  function weaponDef() {
    const id = selectedId();
    return id ? D.TOOLS.find((t) => t.id === id) : null;
  }

  function weaponMul() {
    const w = weaponDef();
    if (!w || !(w.pow > 0)) return 1;
    return w.pow * (fx.tool[w.id] || 1) * (fx.cps || 1);
  }

  function baseClick() {
    const n = weaponMul() * (fx.click || 1) * (fx.global || 1);
    return n > 0 && isFinite(n) ? n : 1;
  }

  function weaponLabel() {
    const w = weaponDef();
    return w ? w.name : "素手";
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

  function strikeLock(charge) {
    const pry = fx.pry || 1;
    const perfect = charge >= TUNE.perfect;
    const chargeMul = charge < 0.12 ? 1 : (1 + charge * 4 * pry) * (perfect ? TUNE.perfectBonus : 1);
    return baseClick() * chargeMul * 0.8;
  }

  function weaponIndex() {
    const id = selectedId();
    if (!id) return -1;
    return D.TOOLS.findIndex((t) => t.id === id);
  }

  function designedHp() {
    const tap = Math.max(1e-9, strikeLock(0));
    const pry = Math.max(tap * 2, strikeLock(1));
    const depth = clearedCount();
    let blows = 1.7;
    if (depth === 1) blows = 2.55;
    else if (depth === 2) blows = 2.9;
    else if (depth >= 3) blows = 3.2 + Math.min(0.55, (depth - 3) * 0.012);
    const wi = weaponIndex();
    if (wi >= 8) blows *= Math.pow(0.72, wi - 7);
    if (run.finaleArmed) blows = Math.min(blows, 0.48);
    const tex = 1 + (run.layer % 4) * 0.035;
    let hp = pry * blows * tex;
    let floorTaps = depth <= 0 ? 12 : 18;
    if (wi >= 8) floorTaps *= Math.pow(0.72, wi - 7);
    if (run.finaleArmed) floorTaps = Math.min(floorTaps, 2.4);
    hp = Math.max(hp, tap * floorTaps);
    hp *= (mut().hp || 1) * (fx.hp || 1);
    if (!(hp > 0) || !isFinite(hp)) return 12;
    return hp;
  }

  function retuneLayer() {
    if (!run.parts.length || !(run.layerMax > 0)) return;
    const designed = designedHp();
    const ratio = run.layerMax / designed;
    if (ratio > 0.55 && ratio < 1.8) return;
    const left = hpLeft();
    if (ratio < 0.55 && left / run.layerMax < 0.2) return;
    const scale = designed / run.layerMax;
    run.parts.forEach((p) => {
      p.max *= scale;
      p.hp = p.broken ? 0 : p.hp * scale;
    });
    run.layerMax = designed;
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

  function rollLayerParts() {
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
    const total = designedHp();
    parts.forEach((p) => {
      p.max = total * (p.w / sumW);
      p.hp = p.max;
      p.broken = false;
    });
    run.parts = parts;
    run.layerMax = total;
  }

  function buildParts() {
    rollLayerParts();
    window.HScreen.build(run, run.layerMax, UI, { fresh: true });
    rollNotifs();
    uiWipedLayer = false;
  }

  function allWeapons() {
    return D.TOOLS.every((t) => unlocked(t.id));
  }

  function armFinale(announceIt) {
    if (!allWeapons() || run.ended || run.finaleArmed) return;
    run.finaleArmed = true;
    run.finaleLeft = 4;
    recalc();
    retuneLayer();
    window.HScreen.build(run, run.layerMax, UI, { fresh: false });
    if (announceIt) toast("画面が軋む");
  }

  function hasLivingLock() {
    return run.parts.some((p) => !p.broken && p.hp > 0);
  }

  function clearLayerState() {
    const name = layerTitle();
    const type = layerDef().type;
    addForce(run.layerMax * TUNE.layerBonus);
    meta.codex[type] = (meta.codex[type] || 0) + 1;
    meta.stats.layers++;
    if (mut().id !== "none") meta.stats.mutaClears++;
    const prevGen = run.gen;
    if (run.finaleArmed && allWeapons()) {
      run.finaleLeft = Math.max(0, (run.finaleLeft || 1) - 1);
      if (run.finaleLeft <= 0) {
        run.ended = true;
        if (run.gen + 1 > meta.stats.gen) meta.stats.gen = run.gen + 1;
        return { name, milestone: "", genUp: true, ended: true };
      }
    }
    run.layer++;
    if (run.layer >= 12) {
      run.layer = 0;
      run.gen++;
      if (run.gen > meta.stats.gen) meta.stats.gen = run.gen;
    }
    const info = { name, milestone: milestoneText(clearedCount()), genUp: run.gen > prevGen, ended: false };
    rollLayerParts();
    return info;
  }

  function salvageStuck() {
    if (run.ended) return false;
    if (hasLivingLock() && lockEl.querySelector("svg")) return false;
    const hadBrokenUi = window.HScreen.partsList().some((p) => p.broken);
    let info = null;
    if (!hasLivingLock() && run.parts.length) info = clearLayerState();
    if (run.ended) {
      shatterLockWhole();
      lockEl.innerHTML = "";
      showEnding(false);
      save();
      return true;
    }
    if (!hasLivingLock()) rollLayerParts();
    mountLock();
    window.HScreen.restoreLayer(run, run.layerMax, UI);
    window.HScreen.setAim("lock");
    if (info || hadBrokenUi) rollNotifs();
    if (info) {
      lockEl.classList.remove("assemble");
      void lockEl.offsetWidth;
      lockEl.classList.add("assemble");
      announce(info.genUp ? "第" + (run.gen + 1) + "世代" : info.name, info.genUp ? "世代が進んだ" : "外れた");
      toast(info.name + "が外れた");
      if (info.milestone) toast(info.milestone);
      save();
    }
    return true;
  }

  function addForce(n) {
    if (!(n > 0) || !isFinite(n)) return;
    run.force += n;
    run.totalForce += n;
    meta.lifetimeForce += n;
  }

  function applyDamage(amount) {
    let left = amount;
    let clears = 0;
    const breaks = [];
    const info = [];
    let guard = 0;
    const cap = run.finaleArmed ? 2 : CARRY_CAP;
    while (left > 1e-6 && clears < cap && !run.ended && guard++ < 48) {
      const t = targetPart();
      if (!t || !(t.hp > 0)) {
        if (t) {
          t.hp = 0;
          t.broken = true;
        }
        if (!hasLivingLock()) {
          if (!run.parts.length) break;
          info.push(clearLayerState());
          clears++;
          continue;
        }
        if (!t) break;
        continue;
      }
      if (t.hp > left) {
        t.hp -= left;
        left = 0;
      } else {
        left -= t.hp;
        t.hp = 0;
        t.broken = true;
        addForce(t.max * TUNE.partReward * (fx.part || 1));
        breaks.push(t);
        meta.stats.parts++;
        if (!hasLivingLock()) {
          info.push(clearLayerState());
          clears++;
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

  function trimFx(sel, cap) {
    const nodes = wfxLayer.querySelectorAll(sel);
    for (let i = 0; i < nodes.length - cap; i++) nodes[i].remove();
  }

  function shatterBox(rect, color) {
    if (!rect || rect.width < 1) return;
    const host = screen.getBoundingClientRect();
    const cx = rect.left - host.left + rect.width / 2;
    const cy = rect.top - host.top + rect.height / 2;
    const n = Math.min(12, 6 + Math.round((rect.width * rect.height) / 2800));
    for (let i = 0; i < n && particles.length < 80; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 180 + Math.random() * 380;
      particles.push({
        x: cx + (Math.random() - 0.5) * rect.width * 0.7,
        y: cy + (Math.random() - 0.5) * rect.height * 0.7,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 220,
        life: 0.48 + Math.random() * 0.38,
        age: 0,
        size: 3,
        w: 7 + Math.random() * 16,
        h: 5 + Math.random() * 12,
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 16,
        color: color || "#e8eef8",
        g: 1100,
        kind: "shard",
      });
    }
    burstAt({ x: cx, y: cy }, 10, "#fff", 220);
    if (wfxLayer.querySelectorAll(".break-ring").length >= 5) return;
    const ring = document.createElement("i");
    ring.className = "break-ring";
    ring.style.left = cx + "px";
    ring.style.top = cy + "px";
    wfxLayer.appendChild(ring);
    setTimeout(() => ring.remove(), 480);
  }

  function shatterElement(node) {
    if (!node || node.dataset.shattered) return;
    const rect = node.getBoundingClientRect();
    node.dataset.shattered = "1";
    node.classList.add("ui-gone");
    if (rect.width < 2 || rect.height < 2) return;
    const accent = getComputedStyle(screen).getPropertyValue("--accent").trim() || "#ffd0a8";
    trimFx(".shatter-shard", SHARD_CAP);
    const budget = SHARD_CAP - wfxLayer.querySelectorAll(".shatter-shard").length;
    if (budget < 2 || reduceMotion) {
      shatterBox(rect, accent);
      return;
    }
    const host = screen.getBoundingClientRect();
    const cols = Math.min(3, Math.max(2, Math.round(rect.width / 52)));
    const rows = Math.min(2, Math.max(1, Math.round(rect.height / 40)));
    let left = budget;
    for (let y = 0; y < rows && left > 0; y++) {
      for (let x = 0; x < cols && left > 0; x++) {
        const shard = node.cloneNode(true);
        shard.removeAttribute("id");
        shard.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
        shard.classList.remove("ui-jolt", "ui-hit", "ui-gone", "ui-weak");
        shard.classList.add("shatter-shard");
        shard.style.left = (rect.left - host.left) + "px";
        shard.style.top = (rect.top - host.top) + "px";
        shard.style.width = rect.width + "px";
        shard.style.height = rect.height + "px";
        const cw = 100 / cols;
        const ch = 100 / rows;
        shard.style.clipPath = "inset(" + (y * ch).toFixed(2) + "% " + ((cols - 1 - x) * cw).toFixed(2) + "% " + ((rows - 1 - y) * ch).toFixed(2) + "% " + (x * cw).toFixed(2) + "%)";
        const dx = (x - (cols - 1) / 2) * (36 + Math.random() * 40);
        const dy = -30 - Math.random() * 80 + y * 18;
        shard.style.setProperty("--dx", dx.toFixed(0) + "px");
        shard.style.setProperty("--dy", (dy + 140).toFixed(0) + "px");
        shard.style.setProperty("--rot", ((Math.random() * 120) - 60).toFixed(0) + "deg");
        wfxLayer.appendChild(shard);
        setTimeout(() => shard.remove(), 820);
        left--;
      }
    }
    shatterBox(rect, accent);
    trimFx(".shatter-shard", SHARD_CAP);
  }

  function shatterLockWhole() {
    const rect = lockEl.getBoundingClientRect();
    const html = lockEl.innerHTML;
    if (rect.width > 2) shatterBox(rect, "#e7eef8");
    if (!html || reduceMotion || rect.width < 2) return;
    wfxLayer.querySelectorAll(".lock-ghost").forEach((n) => n.remove());
    const host = screen.getBoundingClientRect();
    const ghost = document.createElement("div");
    ghost.className = "lock-ghost";
    ghost.style.left = (rect.left - host.left) + "px";
    ghost.style.top = (rect.top - host.top) + "px";
    ghost.style.width = rect.width + "px";
    ghost.style.height = rect.height + "px";
    ghost.innerHTML = html;
    wfxLayer.appendChild(ghost);
    setTimeout(() => ghost.remove(), 520);
  }

  function collapsePart(partId) {
    const box = window.HLocks.eject(lockEl, partId);
    if (box) shatterBox(box, "#d5dde6");
  }

  function presentProgress(infoList) {
    const list = (infoList || []).filter(Boolean);
    const last = list[list.length - 1];
    shatterLockWhole();
    if (run.ended) {
      lockEl.innerHTML = "";
      showEnding(false);
      window.HAudio.play("break");
      shake(18);
      buzz([20, 40, 20, 50]);
      checkAch();
      save();
      sheetDirty = true;
      return;
    }
    window.HScreen.restoreLayer(run, run.layerMax, UI);
    uiWipedLayer = false;
    window.HScreen.setAim("lock");
    rollNotifs();
    mountLock();
    lockEl.classList.remove("assemble");
    void lockEl.offsetWidth;
    lockEl.classList.add("assemble");
    if (last) {
      announce(last.genUp ? "第" + (run.gen + 1) + "世代" : last.name, last.genUp ? "世代が進んだ" : "外れた");
      toast(last.name + "が外れた");
      if (last.milestone) toast(last.milestone);
    }
    window.HAudio.play("layer");
    shake(16);
    buzz([18, 36, 18, 36]);
    burstAt(lockCenter(), 16, "#fff", 220);
    checkAch();
    save();
    sheetDirty = true;
  }

  function onResult(result, punch) {
    if (result.clears > 0) {
      presentProgress(result.info);
    } else if (result.breaks.length) {
      result.breaks.forEach((b) => collapsePart(b.id));
      window.HAudio.play("break");
      shake(10);
      buzz([12, 30, 14]);
      const c = lockCenter();
      if (result.breaks.length === 1) floatText(result.breaks[0].name, "part", c.x, c.y);
      else floatText(result.breaks.length + "箇所", "part", c.x, c.y);
      checkAch();
    }
    if (punch) {
      const c = pointer.x ? pointer : lockCenter();
      const wid = selectedId();
      floatText((punch.perfect ? "決め " : punch.rhythm ? "拍 " : "") + format(punch.amount), punch.perfect ? "perfect" : "", c.x, c.y - 18);
      window.HWeapons.playAttack(wfxLayer, wid, c.x, c.y, {
        power: punch.perfect ? 1.35 : punch.charge > 0.2 ? 1.12 : 1,
        color: wid ? window.HWeapons.color(wid) : "#d7e4ff",
      });
      if (wid) window.HAudio.play(window.HWeapons.sfx(wid));
      else window.HAudio.play(punch.perfect ? "perfect" : punch.charge > 0.2 ? "pry" : "tap");
      const kick = punch.perfect ? 12 : punch.charge > 0.2 ? 8 : 5;
      shake(kick);
      screen.classList.remove("recoil");
      void screen.offsetWidth;
      screen.classList.add("recoil");
      lockEl.classList.remove("jolted");
      void lockEl.offsetWidth;
      lockEl.classList.add("jolted");
      buzz(punch.perfect ? [14, 22, 12] : 10);
      burstAt(c, punch.perfect ? 14 : 8, wid ? window.HWeapons.color(wid) : "#d7e4ff", punch.perfect ? 240 : 150);
    }
  }

  function onUiBreaks(breaks) {
    breaks.forEach((b) => {
      meta.stats.uiBreaks++;
      if (b.id === "flash") meta.stats.uiFlash++;
      if (b.id === "camera") meta.stats.uiCam++;
      addForce(b.max * 0.1 * (fx.uiPart || 1));
      toast(b.name + "が壊れた");
      window.HAudio.play("break");
      const node = document.getElementById(UI.find((d) => d.id === b.id).el);
      if (node) shatterElement(node);
      shake(9);
    });
    if (!uiWipedLayer && window.HScreen.allBroken()) {
      uiWipedLayer = true;
      meta.stats.uiWipes++;
      addForce(run.layerMax * 0.08);
      toast("画面が全面崩壊");
    }
    checkAch();
  }

  function pickFresh(list, prev) {
    if (!list || !list.length) return "";
    if (list.length === 1) return list[0];
    let i = Math.floor(Math.random() * list.length);
    if (list[i] === prev) i = (i + 1) % list.length;
    return list[i];
  }

  function applyNotifs(n) {
    if (!n) return;
    const head = $("notifHead");
    if (head) head.textContent = n.head || "";
    [
      ["card0Title", n.mTitle], ["card0Body", n.mBody], ["card0Time", n.mTime],
      ["card1Title", n.aTitle], ["card1Body", n.aBody], ["card1Time", n.aTime],
      ["card2Title", n.cTitle], ["card2Body", n.cBody], ["card2Time", n.cTime],
    ].forEach(([id, text]) => {
      const el = $(id);
      if (el) el.textContent = text || "";
    });
  }

  function rollNotifs() {
    const N = D.NOTIFS;
    if (!N) return;
    const prev = run.notifs || {};
    const mTime = pickFresh(N.times, prev.mTime);
    let aTime = pickFresh(N.times, mTime);
    if (aTime === mTime) aTime = pickFresh(N.times, aTime);
    run.notifs = {
      head: pickFresh(N.head, prev.head),
      mTitle: pickFresh(N.messageTitle, prev.mTitle),
      mBody: pickFresh(N.message, prev.mBody),
      mTime,
      aTitle: pickFresh(N.mailTitle, prev.aTitle),
      aBody: pickFresh(N.mail, prev.aBody),
      aTime,
      cTitle: pickFresh(N.calTitle, prev.cTitle),
      cBody: pickFresh(N.calendar, prev.cBody),
      cTime: pickFresh(N.calWhen, prev.cTime),
    };
    applyNotifs(run.notifs);
  }

  function showEnding(immediate) {
    run.ended = true;
    screen.classList.add("ended");
    if (shopOpen) closeShop();
    const reveal = () => {
      if (!run.ended) return;
      const el = $("ending");
      if (el) el.hidden = false;
    };
    if (immediate || reduceMotion) reveal();
    else setTimeout(reveal, 420);
  }

  function produce(n, punch) {
    if (run.ended) return;
    if (!(n > 0) || !isFinite(n)) return;
    let aim = window.HScreen.getAim();
    if (aim !== "lock") {
      const aimed = window.HScreen.byId(aim);
      if (!aimed || aimed.broken) {
        aim = "lock";
        window.HScreen.setAim("lock");
      }
    }
    addForce(n);
    const hitPart = aim === "lock" ? targetPart() : null;
    let toUi = n * 0.2;
    let toLock = n * 0.8;
    if (aim !== "lock") {
      toUi = n * (fx.uiClick || 1) * buffMult();
      toLock = n * 0.22;
    }
    const uiRes = window.HScreen.applyDamage(toUi, aim);
    const splashRes = window.HScreen.splash(n * 0.06);
    const uiBreaks = uiRes.breaks.slice();
    splashRes.breaks.forEach((b) => {
      if (!uiBreaks.some((x) => x.id === b.id)) uiBreaks.push(b);
    });
    window.HScreen.syncRun(run);
    if (aim !== "lock") {
      const live = window.HScreen.byId(aim);
      if (live && !live.broken) window.HScreen.jolt(aim, UI);
    } else if (hitPart && !hitPart.broken) {
      window.HLocks.dent(lockEl, hitPart.id);
    }
    if (uiBreaks.length) onUiBreaks(uiBreaks);
    window.HScreen.paint(UI);
    const result = applyDamage(toLock);
    onResult(result, punch);
  }

  function strike(charge) {
    if (run.ended) return;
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
    if (unlocked(D.TOOLS[i].id)) return true;
    if (i === 0) return true;
    return unlocked(D.TOOLS[i - 1].id);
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
      return (t ? t.name : "武装") + "の解除";
    }
    return "";
  }

  function unlockTool(id) {
    const i = D.TOOLS.findIndex((t) => t.id === id);
    if (i < 0 || unlocked(id)) return;
    if (i > 0 && !unlocked(D.TOOLS[i - 1].id)) {
      window.HAudio.play("deny");
      return;
    }
    const tool = D.TOOLS[i];
    if (!(run.force >= tool.cost)) {
      window.HAudio.play("deny");
      return;
    }
    run.force -= tool.cost;
    run.tools[id] = 1;
    run.weapon = id;
    if (allWeapons()) armFinale(true);
    if (meta.tutorial < 2) meta.tutorial = 2;
    recalc();
    window.HAudio.play(window.HWeapons.sfx(id));
    toast(tool.name);
    updateHint();
    sheetDirty = true;
    checkAch();
    save();
  }

  function pickWeapon(id) {
    if (!unlocked(id)) {
      window.HAudio.play("deny");
      return;
    }
    if (selectedId() === id) return;
    run.weapon = id;
    meta.stats.switches = (meta.stats.switches || 0) + 1;
    window.HAudio.play(window.HWeapons.sfx(id));
    sheetDirty = true;
    checkAch();
    save();
    const c = lockCenter();
    window.HWeapons.playAttack(wfxLayer, id, c.x, c.y, { power: 0.85, color: window.HWeapons.color(id) });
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
    screen.classList.remove("ended");
    const endEl = $("ending");
    if (endEl) endEl.hidden = true;
    const next = defaultRun();
    next.mutator = pickMut || "none";
    const ranks = Math.max(0, meta.tree.starter || 0);
    for (let i = 0; i < ranks && i < D.TOOLS.length; i++) next.tools[D.TOOLS[i].id] = 1;
    if (ranks > 0) next.weapon = D.TOOLS[Math.min(ranks, D.TOOLS.length) - 1].id;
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
      case "toolKinds": return D.TOOLS.filter((t) => unlocked(t.id)).length;
      case "toolMax": return D.TOOLS.filter((t) => unlocked(t.id)).length;
      case "switches": return meta.stats.switches || 0;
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
      if (unlocked(D.TOOLS[i].id)) continue;
      if (i > 0 && !unlocked(D.TOOLS[i - 1].id)) continue;
      if (run.force >= D.TOOLS[i].cost) return true;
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
      hintEl.textContent = "下の武装から、使うものを選ぶ";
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
    $("cpsLabel").textContent = weaponLabel();
    syncDock();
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
      $("sheetCps").textContent = "打撃 " + format(baseClick() * buffMult());
    }
  }

  function syncDock() {
    const dock = $("weaponDock");
    if (!dock) return;
    const id = selectedId() || "";
    if (dock.dataset.id === id) return;
    dock.dataset.id = id;
    dock.hidden = false;
    if (!id) {
      dock.innerHTML = `<i class="atk-fist"></i>`;
      dock.style.color = "#d7e4ff";
      return;
    }
    dock.innerHTML = window.HWeapons.icon(id);
    dock.style.color = window.HWeapons.color(id);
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
    for (let i = 0; i < n && particles.length < 100; i++) {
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
      if (p.kind === "shard") {
        p.rot += (p.vr || 0) * step;
        fxCtx.save();
        fxCtx.translate(p.x, p.y);
        fxCtx.rotate(p.rot || 0);
        fxCtx.fillRect(-(p.w || 8) / 2, -(p.h || 6) / 2, p.w || 8, p.h || 6);
        fxCtx.restore();
      } else if (p.kind === "sand") {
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

  function hitOf(tool) {
    return tool.pow * (fx.tool[tool.id] || 1) * fx.cps * fx.click * fx.global;
  }

  function syncShopNumbers() {
    if (!shopOpen || sheetDirty) return;
    if (tab === "tools") {
      const sel = selectedId();
      sheetBody.querySelectorAll('[data-act="unlock"]').forEach((row) => {
        const tool = D.TOOLS.find((t) => t.id === row.dataset.id);
        if (!tool) return;
        row.classList.toggle("afford", run.force + 1e-6 >= tool.cost);
        const bar = row.querySelector(".bar > i");
        if (bar) {
          const pct = Math.max(0, Math.min(100, (run.force / tool.cost) * 100));
          bar.style.width = pct.toFixed(1) + "%";
        }
        const wait = row.querySelector(".wait");
        if (wait) {
          const remain = tool.cost - run.force;
          wait.textContent = remain > 1e-6 ? "あと " + format(remain) : "解除できる";
        }
      });
      sheetBody.querySelectorAll('[data-act="pick"]').forEach((row) => {
        row.classList.toggle("on", row.dataset.id === sel);
        const price = row.querySelector(".price");
        if (price) price.textContent = row.dataset.id === sel ? "選択中" : "選択";
      });
    } else if (tab === "up") {
      sheetBody.querySelectorAll('[data-act="up"]').forEach((row) => {
        const u = D.UPGRADES.find((x) => x.id === row.dataset.id);
        if (u) row.classList.toggle("afford", run.force >= u.cost);
      });
    }
  }

  function renderTools() {
    const sel = selectedId();
    const rows = D.TOOLS.map((t, i) => {
      if (!toolVisible(i)) return "";
      const own = unlocked(t.id);
      const dmg = format(hitOf(t));
      if (own) {
        const on = sel === t.id;
        return `<button type="button" class="row weapon-pick ${on ? "on" : ""}" data-act="pick" data-id="${t.id}">
          <span class="ico">${window.HWeapons.icon(t.id)}</span>
          <span>
            <span class="name">${esc(t.name)}</span>
            <span class="term">${esc(t.term)}</span>
            <span class="line">${esc(t.line)}</span>
            <span class="sub">打撃 ${dmg}</span>
          </span>
          <span class="price">${on ? "選択中" : "選択"}</span>
        </button>`;
      }
      const afford = run.force + 1e-6 >= t.cost;
      const pct = Math.max(0, Math.min(100, run.force / t.cost * 100));
      return `<button type="button" class="row ${afford ? "afford" : ""}" data-act="unlock" data-id="${t.id}">
        <span class="ico">${window.HWeapons.icon(t.id)}</span>
        <span>
          <span class="name">${esc(t.name)}</span>
          <span class="term">${esc(t.term)}</span>
          <span class="line">${esc(t.line)}</span>
          <span class="sub">打撃 ${dmg} · <span class="wait">${run.force + 1e-6 >= t.cost ? "解除できる" : "あと " + format(Math.max(0, t.cost - run.force))}</span></span>
          <span class="bar"><i style="width:${pct.toFixed(1)}%"></i></span>
        </span>
        <span class="price">${format(t.cost)}</span>
      </button>`;
    }).join("");
    return `<div class="help">解除した武装を選ぶ。選んだ武装で叩く。</div>${rows}`;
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

  function applyOffline(dt) {
    if (run.ended) return;
    recalc();
    const cap = TUNE.offlineCap + (fx.offlineAdd || 0);
    const t = Math.min(Math.max(0, dt), cap);
    const amount = baseClick() * t * 0.05 * Math.min(1, TUNE.offlineEff * fx.offline);
    if (!(amount > 1)) return;
    addForce(amount);
    meta.stats.offlines++;
    toast("留守の衝撃 " + format(amount));
    checkAch();
    save();
  }

  function save() {
    if (saveBlocked) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ v: SAVE_VER, savedAt: Date.now(), meta, run }));
    } catch (e) { /* プライベートモードなどは諦める */ }
  }

  function isLegacySave(data) {
    if (!data || data.v !== SAVE_VER) return true;
    const tools = data.run && data.run.tools;
    if (tools && typeof tools === "object") {
      const ids = Object.keys(tools);
      for (let i = 0; i < ids.length; i++) {
        if (tools[ids[i]] > 1) return true;
      }
    }
    const ups = data.run && data.run.upgrades;
    if (ups && typeof ups === "object") {
      const ids = Object.keys(ups);
      for (let i = 0; i < ids.length; i++) {
        if (typeof ups[ids[i]] === "number" && ups[ids[i]] > 1) return true;
      }
    }
    return false;
  }

  function adoptSettings(s) {
    if (!s || typeof s !== "object") return;
    ["sfx", "shake", "haptic"].forEach((k) => {
      if (typeof s[k] === "boolean") meta.settings[k] = s[k];
    });
  }

  function sanitizeRun() {
    if (!run.tools || typeof run.tools !== "object" || Array.isArray(run.tools)) run.tools = {};
    D.TOOLS.forEach((t) => {
      run.tools[t.id] = run.tools[t.id] > 0 ? 1 : 0;
    });
    if (!run.upgrades || typeof run.upgrades !== "object" || Array.isArray(run.upgrades)) run.upgrades = {};
    if (!run.weapon || !unlocked(run.weapon)) run.weapon = bestWeapon();
    if (typeof run.ended !== "boolean") run.ended = false;
    if (typeof run.finaleArmed !== "boolean") run.finaleArmed = false;
    if (typeof run.finaleLeft !== "number" || run.finaleLeft < 0) run.finaleLeft = 0;
    if (!run.ended && allWeapons()) {
      if (!run.finaleArmed) {
        run.finaleArmed = true;
        run.finaleLeft = 4;
      } else if (!(run.finaleLeft > 0)) {
        run.finaleLeft = Math.max(2, Math.min(4, 12 - (run.layer | 0)));
      }
    }
    if (!run.ui || typeof run.ui !== "object" || Array.isArray(run.ui)) run.ui = {};
    if (!Array.isArray(run.parts)) run.parts = [];
    if (!D.MUTATORS.some((m) => m.id === run.mutator)) run.mutator = "none";
    run.force = run.force > 0 && isFinite(run.force) ? run.force : 0;
    run.battery = Math.max(0, Math.min(100, Number(run.battery) || 0));
    run.layer = Math.max(0, Math.min(11, run.layer | 0));
    run.gen = Math.max(0, run.gen | 0);
  }

  function load() {
    meta = defaultMeta();
    run = defaultRun();
    let offline = 0;
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return 0;
      const data = JSON.parse(raw);
      if (isLegacySave(data)) {
        adoptSettings(data && data.meta && data.meta.settings);
        return 0;
      }
      if (data.meta) fill(meta, data.meta);
      if (data.run) fill(run, data.run);
      if (data.savedAt) offline = Math.max(0, (Date.now() - data.savedAt) / 1000);
    } catch (e) {
      meta = defaultMeta();
      run = defaultRun();
      return 0;
    }
    sanitizeRun();
    if (!meta.settings || typeof meta.settings !== "object") meta.settings = { sfx: true, shake: true, haptic: true };
    ["sfx", "shake", "haptic"].forEach((k) => {
      if (typeof meta.settings[k] !== "boolean") meta.settings[k] = true;
    });
    return offline;
  }

  function tickClock() {
    const d = new Date();
    const days = ["日曜日", "月曜日", "火曜日", "水曜日", "木曜日", "金曜日", "土曜日"];
    $("dateLabel").textContent = (d.getMonth() + 1) + "月" + d.getDate() + "日 " + days[d.getDay()];
    $("timeLabel").textContent = d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0");
  }

  function syncSettings() {
    if (typeof meta.settings.volume !== "number" || !isFinite(meta.settings.volume)) meta.settings.volume = 0.8;
    meta.settings.volume = Math.max(0, Math.min(1, meta.settings.volume));
    const pct = Math.round(meta.settings.volume * 100);
    $("optSfx").classList.toggle("on", meta.settings.sfx);
    $("optShake").classList.toggle("on", meta.settings.shake);
    $("optHaptic").classList.toggle("on", meta.settings.haptic);
    $("optVol").value = String(pct);
    $("volPct").textContent = pct + "%";
    window.HAudio.setOn(meta.settings.sfx);
    window.HAudio.setVolume(meta.settings.volume);
  }

  function beginHold(e) {
    if (run.ended || shopOpen) return;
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

    const type = layerDef().type;
    if (type === "wall" && hpRatio() < 0.9 && Math.random() < dt * 5) spawnKind("ember");
    if (type === "sand" && run.parts.some((p) => p.id.startsWith("slat") && (p.broken || p.hp / p.max < 0.75)) && Math.random() < dt * 8) spawnKind("sand");
    if (holding && Math.random() < dt * 18) burstAt(pointer.x ? pointer : lockCenter(), 1, "#ffd9a0", 80);

    salvageStuck();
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
      retuneLayer();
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
    salvageStuck();
    if (!run.notifs) rollNotifs();
    else applyNotifs(run.notifs);
    if (run.ended) showEnding(true);
    requestAnimationFrame(frame);
    save();
  }

  function bindUiTarget(def) {
    const el = $(def.el);
    if (!el) return;
    el.addEventListener("pointerdown", (e) => {
      if (run.ended || shopOpen) return;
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
    if (run.ended || shopOpen) return;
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

  screen.addEventListener("pointerdown", (e) => {
    if (e.target.closest("#optBtn")) return;
    if (optOpen && !e.target.closest("#optPanel")) {
      optOpen = false;
      $("optPanel").hidden = true;
      return;
    }
    if (e.target.closest("#optPanel, #optVol, .vol-box, #toolsBtn, #sheet, #scrim")) return;
    if (run.ended || shopOpen) return;
    if (e.target.closest("#lock")) return;
    const ui = e.target.closest(".ui-target");
    if (ui && !ui.classList.contains("ui-gone")) {
      const def = UI.find((d) => d.el === ui.id);
      const part = def && window.HScreen.byId(def.id);
      if (!part || !part.broken) return;
    }
    e.preventDefault();
    window.HScreen.setAim("lock");
    holdTarget = "lock";
    try { screen.setPointerCapture(e.pointerId); } catch (err) { /* すでに離れている */ }
    beginHold(e);
  });

  toolsBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (run.ended) return;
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
  window.addEventListener("pointerup", () => {
    sheetHold = false;
    if (holding) endHold();
  });
  window.addEventListener("pointercancel", () => {
    sheetHold = false;
    if (holding) endHold();
  });
  window.addEventListener("blur", () => {
    if (holding) endHold();
  });

  sheetBody.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const act = b.dataset.act;
    const id = b.dataset.id;
    if (act === "qty") {
      qtyMode = id === "max" ? "max" : Number(id);
      sheetDirty = true;
      renderSheet();
    } else if (act === "unlock") unlockTool(id);
    else if (act === "pick") pickWeapon(id);
    else if (act === "tool") unlockTool(id);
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

  function setVolFromSlider() {
    const pct = Number($("optVol").value);
    if (!isFinite(pct)) return;
    meta.settings.volume = Math.max(0, Math.min(1, pct / 100));
    $("volPct").textContent = Math.round(pct) + "%";
    window.HAudio.unlock();
    window.HAudio.setVolume(meta.settings.volume);
  }
  $("optVol").addEventListener("input", setVolFromSlider);
  $("optVol").addEventListener("change", () => {
    setVolFromSlider();
    save();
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
      saveBlocked = true;
      try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* そのまま読み直す */ }
      location.reload();
    } else {
      eraseArm = Date.now();
      $("optErase").textContent = "確認";
      setTimeout(() => { $("optErase").textContent = "リセット"; }, 2500);
    }
  });
  $("optBtn").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    window.HAudio.unlock();
    optOpen = !optOpen;
    $("optPanel").hidden = !optOpen;
  });
  $("optPanel").addEventListener("pointerdown", (e) => e.stopPropagation());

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
    if (run.ended && (e.code === "Space" || e.code === "KeyF" || e.code === "KeyC" || e.code === "KeyE")) {
      e.preventDefault();
      return;
    }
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
    }     else if (e.code === "KeyE") toggleShop();
    else if (e.code === "Escape") {
      if (optOpen) {
        optOpen = false;
        $("optPanel").hidden = true;
      } else if (shopOpen) closeShop();
    }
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
    mk("+破力", () => { addForce(Math.max(1000, baseClick() * 80)); paintHud(); });
    mk("層スキップ", () => {
      const left = hpLeft();
      produce(left / 0.8 + baseClick(), null);
      paintHud();
    });
    mk("結末手前", () => {
      D.TOOLS.forEach((t) => { run.tools[t.id] = 1; });
      run.weapon = D.TOOLS[D.TOOLS.length - 1].id;
      run.gen = Math.max(1, run.gen);
      run.layer = 11;
      run.finaleArmed = true;
      run.finaleLeft = 1;
      run.ended = false;
      screen.classList.remove("ended");
      const endEl = $("ending");
      if (endEl) endEl.hidden = true;
      recalc();
      buildParts();
      mountLock();
      paintHud();
      sheetDirty = true;
    });
    mk("初期化解放", () => {
      run.layer = 3;
      buildParts();
      mountLock();
      paintHud();
    });
    document.body.appendChild(bar);
    window.HAJOU = {
      get meta() { return meta; },
      get run() { return run; },
      get fx() { return fx; },
      designedHp,
      baseClick,
    };
  }

  boot();
})();
