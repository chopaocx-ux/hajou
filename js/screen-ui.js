/* 破錠 — ロック画面上部品の破壊 */
window.HScreen = (function () {
  const $ = (id) => document.getElementById(id);

  let parts = [];
  let aim = "lock";

  function elFor(def) {
    if (def.el) return $(def.el);
    return null;
  }

  function build(run, layerHp, defs, opt) {
    const fresh = !!(opt && opt.fresh);
    const sumW = defs.reduce((s, d) => s + d.w, 0) || 1;
    const pool = Math.max(40, layerHp * 0.38);
    parts = defs.map((d) => {
      const max = pool * (d.w / sumW);
      const old = fresh ? null : ((run.ui && run.ui[d.id]) || null);
      let broken = false;
      let hp = max;
      if (old) {
        broken = !!old.broken || !(old.hp > 0);
        if (!broken && old.max > 0) hp = max * Math.max(0, Math.min(1, old.hp / old.max));
        else if (broken) hp = 0;
      }
      return {
        id: d.id,
        name: d.name,
        el: d.el,
        max,
        hp,
        broken,
      };
    });
    run.ui = {};
    parts.forEach((p) => {
      run.ui[p.id] = { hp: p.hp, max: p.max, broken: p.broken };
    });
    paint(defs);
  }

  function restoreLayer(run, layerHp, defs) {
    (defs || []).forEach((d) => {
      const node = d.el ? $(d.el) : null;
      if (!node) return;
      node.classList.remove("ui-gone", "ui-weak", "ui-jolt");
      delete node.dataset.shattered;
    });
    if (run) run.ui = {};
    build(run, layerHp, defs, { fresh: true });
  }

  function alive() {
    return parts.filter((p) => !p.broken && p.hp > 0);
  }

  function byId(id) {
    return parts.find((p) => p.id === id) || null;
  }

  function syncRun(run) {
    if (!run.ui) run.ui = {};
    parts.forEach((p) => {
      run.ui[p.id] = { hp: p.hp, max: p.max, broken: p.broken };
    });
  }

  function applyDamage(amount, targetId) {
    const breaks = [];
    let left = amount;
    const hit = (p) => {
      if (!p || p.broken || !(p.hp > 0)) return;
      if (p.hp > left) {
        p.hp -= left;
        left = 0;
      } else {
        left -= p.hp;
        p.hp = 0;
        p.broken = true;
        breaks.push(p);
      }
    };
    if (targetId && targetId !== "lock") {
      hit(byId(targetId));
    } else {
      const live = alive();
      if (live.length) hit(live[Math.floor(Math.random() * live.length)]);
    }
    return { breaks, left };
  }

  function splash(amount) {
    const live = alive();
    if (!live.length) return { breaks: [], spent: 0 };
    let left = amount;
    const breaks = [];
    while (left > 1e-6 && live.length) {
      const p = live[Math.floor(Math.random() * live.length)];
      const chunk = Math.min(left, amount / Math.max(1, live.length) + 1);
      if (p.hp > chunk) p.hp -= chunk;
      else {
        left -= p.hp;
        p.hp = 0;
        p.broken = true;
        breaks.push(p);
        live.splice(live.indexOf(p), 1);
        continue;
      }
      left -= chunk;
    }
    return { breaks, spent: amount - left };
  }

  function paint(defs) {
    (defs || []).forEach((d) => {
      const p = byId(d.id);
      const node = elFor(d);
      if (!node || !p) return;
      const ratio = p.max > 0 ? Math.max(0, p.hp / p.max) : 0;
      node.style.setProperty("--uhp", ratio.toFixed(3));
      node.classList.toggle("ui-gone", p.broken);
      node.classList.toggle("ui-weak", !p.broken && ratio < 0.28);
      if (!p.broken) delete node.dataset.shattered;
      node.setAttribute("aria-disabled", p.broken ? "true" : "false");
    });
  }

  function flashLit() {
    const f = byId("flash");
    if (!f) return false;
    return f.broken || (f.max > 0 && f.hp / f.max < 0.32);
  }

  function jolt(id, defs) {
    const def = defs.find((d) => d.id === id);
    const node = def ? elFor(def) : null;
    if (!node || node.classList.contains("ui-gone")) return;
    node.classList.remove("ui-jolt");
    void node.offsetWidth;
    node.classList.add("ui-jolt");
    setTimeout(() => node.classList.remove("ui-jolt"), 180);
  }

  function setAim(id) {
    aim = id || "lock";
  }

  function getAim() {
    return aim;
  }

  function focusName(defs) {
    if (aim === "lock") return null;
    const d = defs.find((x) => x.id === aim);
    const p = byId(aim);
    if (!p || p.broken) return "外れた";
    return d ? d.name : p.name;
  }

  function allBroken() {
    return parts.length > 0 && parts.every((p) => p.broken);
  }

  function partsList() {
    return parts;
  }

  return {
    build,
    restoreLayer,
    applyDamage,
    splash,
    paint,
    syncRun,
    flashLit,
    jolt,
    setAim,
    getAim,
    focusName,
    allBroken,
    alive,
    byId,
    partsList,
  };
})();