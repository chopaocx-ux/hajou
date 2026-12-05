/* 破錠 — 武装の見た目・演出 */
window.HWeapons = (function () {
  const ICONS = {
    driver: `<g fill="currentColor"><rect x="20" y="34" width="24" height="10" rx="2"/><rect x="26" y="12" width="12" height="22" rx="3"/><path d="M22 8 h20 l-4 8 h-12 z" opacity=".85"/></g>`,
    bar: `<path d="M8 36 L44 12 l6 10 L14 46 z"/><rect x="38" y="24" width="18" height="7" rx="1.5" transform="rotate(-38 44 28)"/><rect x="46" y="30" width="10" height="22" rx="2" fill="#f66" opacity=".9"/>`,
    hammer: `<rect x="6" y="14" width="34" height="16" rx="4"/><rect x="28" y="22" width="10" height="34" rx="2"/><circle cx="48" cy="22" r="5" fill="#5ef"/>`,
    wedge: `<path d="M16 8 h14 l18 48 h-46 z"/><path d="M22 20 l4 28 M30 16 l6 32" stroke="#fff" stroke-width="1.5" opacity=".4" fill="none"/>`,
    drill: `<rect x="24" y="6" width="16" height="14" rx="2"/><path d="M32 20 v8 l-6 28 l6 4 l6 -4 l-6 -28z" fill="currentColor"/>`,
    jack: `<rect x="8" y="30" width="48" height="8" rx="2"/><rect x="14" y="16" width="10" height="30"/><rect x="40" y="10" width="10" height="36"/><rect x="6" y="8" width="52" height="6" rx="1"/>`,
    press: `<rect x="6" y="6" width="52" height="8"/><rect x="26" y="14" width="12" height="18"/><rect x="12" y="32" width="40" height="12" rx="2" fill="#aaf"/><rect x="6" y="46" width="52" height="8"/>`,
    torch: `<path d="M28 38 c-2 -14 14 -18 18 -34 c-12 10 -14 14 -10 26 c-8 -4 -12 0 -14 8 c6 4 10 6 14 0z" fill="#f84"/><rect x="26" y="38" width="12" height="18" rx="2"/>`,
    ram: `<rect x="4" y="28" width="42" height="16" rx="5"/><rect x="44" y="24" width="16" height="24" rx="4"/>`,
    line: `<rect x="4" y="18" width="14" height="30" rx="2" fill="#8af"/><rect x="25" y="18" width="14" height="30" rx="2"/><rect x="46" y="18" width="14" height="30" rx="2"/>`,
    fork: `<rect x="28" y="22" width="8" height="34" rx="2"/><path d="M18 8 v20 M32 6 v18 M46 8 v20" stroke="currentColor" stroke-width="4" fill="none"/>`,
    crew: `<path d="M10 50 h44 l-8 -22 h-28 l-12 8 l-12 -8 h-28 z" fill="currentColor"/><rect x="26" y="18" width="12" height="28" fill="#f44"/>`,
  };

  const COLORS = {
    driver: "#9ae8ff", bar: "#ff8866", hammer: "#88aaff", wedge: "#c8d0e8",
    drill: "#ffe0a0", jack: "#ff9955", press: "#aaccff", torch: "#ff6622",
    ram: "#d0d8e8", line: "#66aaff", fork: "#c9b6ff", crew: "#ff4444",
  };

  const SFX = {
    driver: "w_driver", bar: "w_bar", hammer: "w_hammer", wedge: "w_wedge",
    drill: "w_drill", jack: "w_jack", press: "w_press", torch: "w_torch",
    ram: "w_ram", line: "w_line", fork: "w_fork", crew: "w_crew",
  };

  function svgFallback(id) {
    const body = ICONS[id] || ICONS.driver;
    return `<svg class="tool-ico weapon-ico" viewBox="0 0 64 64" aria-hidden="true">${body}</svg>`;
  }

  function icon(id) {
    const src = "assets/weapons/" + id + ".png";
    return `<span class="weapon-ico-wrap"><img class="tool-ico weapon-ico" src="${src}" alt="" loading="lazy" onerror="this.classList.add('broken')">${svgFallback(id)}</span>`;
  }

  function sfx(id) { return SFX[id] || "w_driver"; }
  function color(id) { return COLORS[id] || "#d7e4ff"; }

  function bestId(tools) {
    const D = window.HData;
    for (let i = D.TOOLS.length - 1; i >= 0; i--) {
      if ((tools[D.TOOLS[i].id] || 0) > 0) return D.TOOLS[i].id;
    }
    return null;
  }

  function playAttack(layer, id, x, y, opt) {
    if (!layer) return;
    const power = (opt && opt.power) || 1;
    const el = document.createElement("div");
    const kind = id || "fist";
    el.className = "atk atk-" + kind;
    el.style.left = Math.round(x) + "px";
    el.style.top = Math.round(y) + "px";
    el.style.setProperty("--pow", String(power));
    el.style.setProperty("--atk", (opt && opt.color) || color(id) || "#d7e4ff");
    if (id) {
      const img = document.createElement("img");
      img.className = "atk-weapon";
      img.alt = "";
      img.src = "assets/weapons/" + id + ".png";
      el.appendChild(img);
      const vfx = document.createElement("img");
      vfx.className = "atk-vfx";
      vfx.alt = "";
      vfx.src = "assets/vfx/" + id + ".gif?t=" + Date.now();
      vfx.onerror = () => vfx.remove();
      el.appendChild(vfx);
    } else {
      const fist = document.createElement("i");
      fist.className = "atk-fist";
      el.appendChild(fist);
    }
    const flash = document.createElement("i");
    flash.className = "atk-flash";
    el.appendChild(flash);
    const arc = document.createElement("i");
    arc.className = "atk-arc";
    el.appendChild(arc);
    layer.appendChild(el);
    const alive = layer.querySelectorAll(".atk");
    for (let i = 0; i < alive.length - 5; i++) alive[i].remove();
    setTimeout(() => el.remove(), 620);
  }

  return { icon, svgFallback, sfx, color, bestId, playAttack };
})();