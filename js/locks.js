/* 破錠 — 錠前のベクター。部位は data-part で駆動する */
window.HLocks = (function () {
  function defs(id) {
    const g = (name, stops) => {
      const body = stops.map((s) => `<stop offset="${s[0]}" stop-color="${s[1]}"/>`).join("");
      return `<linearGradient id="${id}-${name}" x1="0" y1="0" x2="1" y2="1">${body}</linearGradient>`;
    };
    return `<defs>
      ${g("steel", [["0%", "#f7f9fc"], ["38%", "#d5dbe3"], ["52%", "#8e9bab"], ["100%", "#566270"]])}
      ${g("steelV", [["0%", "#f4f7fb"], ["40%", "#c3ccd6"], ["100%", "#667484"]])}
      ${g("dark", [["0%", "#4e5966"], ["100%", "#222831"]])}
      ${g("brass", [["0%", "#ffe7a8"], ["40%", "#e0b35a"], ["100%", "#8a6230"]])}
      ${g("wood", [["0%", "#e6c48a"], ["40%", "#c4924e"], ["100%", "#7a4e28"]])}
      ${g("woodD", [["0%", "#a87440"], ["100%", "#5c381c"]])}
      ${g("wax", [["0%", "#ff6b62"], ["45%", "#c42828"], ["100%", "#6e1014"]])}
      ${g("brick", [["0%", "#d07048"], ["40%", "#a84830"], ["100%", "#6a2818"]])}
      ${g("plastic", [["0%", "#f6f8fb"], ["100%", "#c5ced8"]])}
      ${g("iron", [["0%", "#b7c2bc"], ["50%", "#6d7874"], ["100%", "#2e3533"]])}
      <radialGradient id="${id}-well" cx="50%" cy="40%" r="60%">
        <stop offset="0%" stop-color="#1a1e24"/>
        <stop offset="100%" stop-color="#07080c"/>
      </radialGradient>
      <filter id="${id}-soft" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="5" stdDeviation="3" flood-color="#000" flood-opacity="0.45"/>
      </filter>
    </defs>`;
  }

  function wrap(id, body) {
    return `<svg class="lock-svg" viewBox="0 0 240 250">${defs(id)}
      <ellipse cx="120" cy="240" rx="74" ry="7" fill="rgba(0,0,0,.42)"/>
      ${body}
    </svg>`;
  }

  function cracks(d) {
    return `<path class="cracks" d="${d}" fill="none" stroke="#1a100c" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  function extras(parts) {
    return parts.filter((p) => p.extra).map((p, i) => {
      const x = 78 + i * 52;
      return `<g data-part="${p.id}" class="part">
        <circle cx="${x}" cy="228" r="12" fill="#6a7380"/>
        <path d="M${x - 5} 228 h10 M${x} 223 v10" stroke="#d5dde6" stroke-width="1.4"/>
        ${cracks(`M${x - 7} 224 l8 8 l6 -3`)}
      </g>`;
    }).join("");
  }

  function hole(x, y, r) {
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="#14181e"/>`;
  }

  function padlock(parts, id) {
    return wrap(id, `
      ${hole(86, 128, 9)}${hole(154, 128, 9)}
      <g data-part="shackle" class="part">
        <path d="M74 128 V78 a46 46 0 0 1 92 0 V128" fill="none" stroke="url(#${id}-steel)" stroke-width="16" stroke-linecap="round"/>
        <path d="M84 122 V84 a36 36 0 0 1 72 0 V110" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>
        ${cracks("M108 52 q10 14 4 26")}
      </g>
      <g data-part="body" class="part" filter="url(#${id}-soft)">
        <rect x="56" y="112" width="128" height="112" rx="18" fill="url(#${id}-steelV)"/>
        <rect x="70" y="124" width="100" height="16" rx="8" fill="#fff" opacity=".16"/>
        ${cracks("M88 150 l20 24 l-8 16 l24 10")}
        ${cracks("M150 146 l-16 20")}
      </g>
      <g data-part="screwL" class="part">
        <circle cx="86" cy="128" r="9" fill="#4c5662"/>
        <path d="M81 128 h10 M86 123 v10" stroke="#e7edf3" stroke-width="1.5"/>
      </g>
      <g data-part="screwR" class="part">
        <circle cx="154" cy="128" r="9" fill="#4c5662"/>
        <path d="M149 128 h10 M154 123 v10" stroke="#e7edf3" stroke-width="1.5"/>
      </g>
      <g data-part="key" class="part">
        <circle cx="120" cy="168" r="16" fill="#1c222a"/>
        <path d="M112 176 h16 l-4 28 h-8 z" fill="#1c222a"/>
        <circle cx="120" cy="168" r="6" fill="url(#${id}-brass)"/>
        ${cracks("M112 160 l10 12")}
      </g>
      ${extras(parts)}
    `);
  }

  const KEYS = {
    k1: [0, 0], k2: [1, 0], k3: [2, 0],
    k4: [0, 1], k5: [1, 1], k6: [2, 1],
    k7: [0, 2], k8: [1, 2], k9: [2, 2],
    ks: [0, 3], k0: [1, 3], kh: [2, 3],
  };
  const KEY_LABEL = { ks: "＊", kh: "＃", k0: "0", k1: "1", k2: "2", k3: "3", k4: "4", k5: "5", k6: "6", k7: "7", k8: "8", k9: "9" };

  function keypad(parts, id) {
    const wells = Object.keys(KEYS).map((k) => {
      const [c, r] = KEYS[k];
      const x = 36 + c * 60;
      const y = 34 + r * 48;
      return `<rect x="${x}" y="${y}" width="48" height="40" rx="10" fill="#12161c"/>`;
    }).join("");
    const keys = Object.keys(KEYS).map((k) => {
      const [c, r] = KEYS[k];
      const x = 36 + c * 60;
      const y = 34 + r * 48;
      return `<g data-part="${k}" class="part">
        <rect x="${x}" y="${y}" width="48" height="40" rx="10" fill="url(#${id}-plastic)"/>
        <rect x="${x + 6}" y="${y + 4}" width="36" height="8" rx="4" fill="#fff" opacity=".35"/>
        <text x="${x + 24}" y="${y + 26}" text-anchor="middle" font-size="16" font-family="Segoe UI, sans-serif" fill="#1c2430">${KEY_LABEL[k]}</text>
        ${cracks(`M${x + 10} ${y + 18} l12 8 l8 -4`)}
      </g>`;
    }).join("");
    return wrap(id, `
      <rect x="22" y="18" width="196" height="214" rx="22" fill="url(#${id}-dark)" filter="url(#${id}-soft)"/>
      <rect x="34" y="26" width="172" height="10" rx="4" fill="#fff" opacity=".08"/>
      ${wells}${keys}${extras(parts)}
    `);
  }

  function pattern(parts, id) {
    const pos = [[70, 78], [120, 78], [170, 78], [70, 128], [120, 128], [170, 128], [70, 178], [120, 178], [170, 178]];
    const links = [[0, 1], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [0, 3], [3, 6], [1, 4], [4, 7], [2, 5], [5, 8], [0, 4], [2, 4], [6, 4], [8, 4]];
    const lines = links.map(([a, b]) => {
      const A = pos[a], B = pos[b];
      return `<line class="plink" data-a="d${a}" data-b="d${b}" x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="#9aa6ff" stroke-width="4" stroke-linecap="round" opacity=".75"/>`;
    }).join("");
    const dots = pos.map((p, i) => `<g data-part="d${i}" class="part">
      <circle cx="${p[0]}" cy="${p[1]}" r="16" fill="url(#${id}-steel)"/>
      <circle cx="${p[0]}" cy="${p[1]}" r="7" fill="#1a2030"/>
      <circle cx="${p[0] - 4}" cy="${p[1] - 4}" r="3" fill="#fff" opacity=".35"/>
      ${cracks(`M${p[0] - 8} ${p[1]} l8 6 l6 -4`)}
    </g>`).join("");
    return wrap(id, `
      <rect x="40" y="46" width="160" height="164" rx="28" fill="url(#${id}-dark)" opacity=".9" filter="url(#${id}-soft)"/>
      ${lines}${dots}${extras(parts)}
    `);
  }

  function wax(parts, id) {
    function link(pid, cx, cy, rot) {
      return `<g data-part="${pid}" class="part" style="transform-origin:${cx}px ${cy}px">
        <ellipse cx="${cx}" cy="${cy}" rx="18" ry="26" fill="none" stroke="url(#${id}-steel)" stroke-width="8" transform="rotate(${rot} ${cx} ${cy})"/>
        ${cracks(`M${cx - 8} ${cy} l10 8`)}
      </g>`;
    }
    return wrap(id, `
      <path d="M78 150 h84 l-8 70 h-68 z" fill="#f3e2c4"/>
      <path d="M86 156 h68 l-6 56 h-56 z" fill="#fff6e6" opacity=".7"/>
      ${link("link1", 62, 78, -18)}
      ${link("link2", 78, 132, 8)}
      ${link("link3", 178, 78, 18)}
      ${link("link4", 162, 132, -8)}
      <g data-part="seal" class="part" filter="url(#${id}-soft)">
        <circle cx="120" cy="168" r="42" fill="url(#${id}-wax)"/>
        <circle cx="120" cy="168" r="28" fill="none" stroke="#ffd0c8" stroke-width="2" opacity=".7"/>
        <path d="M120 150 l8 14 h16 l-12 10 4 16 -16 -10 -16 10 4 -16 -12 -10 h16 z" fill="#6e1014" opacity=".85"/>
        ${cracks("M100 150 l18 22 l16 -10 l8 24")}
        ${cracks("M96 176 l20 6")}
      </g>
      ${extras(parts)}
    `);
  }

  function wall(parts, id) {
    const slots = [
      [28, 78], [78, 78], [128, 78], [178, 78],
      [28, 126], [78, 126], [128, 126], [178, 126],
    ];
    const bricks = slots.map(([x, y], i) => `<g data-part="b${i}" class="part">
      <rect x="${x}" y="${y}" width="42" height="40" rx="3" fill="url(#${id}-brick)"/>
      <rect x="${x + 4}" y="${y + 4}" width="34" height="6" rx="2" fill="#ffd0b8" opacity=".28"/>
      ${cracks(`M${x + 8} ${y + 16} l14 10 l8 -6`)}
    </g>`).join("");
    return wrap(id, `
      <rect x="24" y="74" width="196" height="100" fill="#2a100c"/>
      <rect class="mortar-glow" x="24" y="74" width="196" height="100" fill="#ff6a2a" opacity="0"/>
      <g data-part="lintel" class="part">
        <rect x="18" y="48" width="204" height="26" rx="4" fill="url(#${id}-steel)"/>
        <rect x="28" y="54" width="184" height="5" rx="2" fill="#fff" opacity=".25"/>
        ${cracks("M40 60 l30 8 l20 -6 l40 8")}
      </g>
      ${bricks}
      ${extras(parts)}
    `);
  }

  function miniLock(id, x, y, s, partShackle, partBody) {
    return `
      <g data-part="${partShackle}" class="part">
        <path d="M${x} ${y} v${-18 * s} a${16 * s} ${16 * s} 0 0 1 ${32 * s} 0 v${18 * s}" fill="none" stroke="url(#${id}-steel)" stroke-width="${7 * s}" stroke-linecap="round"/>
      </g>
      <g data-part="${partBody}" class="part">
        <rect x="${x - 6 * s}" y="${y}" width="${44 * s}" height="${40 * s}" rx="${6 * s}" fill="url(#${id}-steelV)"/>
        <circle cx="${x + 16 * s}" cy="${y + 18 * s}" r="${5 * s}" fill="#1c222a"/>
        ${cracks(`M${x} ${y + 10} l${14 * s} ${12 * s}`)}
      </g>`;
  }

  function dual(parts, id) {
    return wrap(id, `
      <g transform="translate(118 36) scale(0.72)">${miniLock(id, 40, 70, 1, "shackleB", "bodyB")}</g>
      ${miniLock(id, 48, 118, 1.35, "shackleA", "bodyA")}
      <g data-part="rivet" class="part">
        <circle cx="120" cy="128" r="10" fill="#3e4650"/>
        <circle cx="120" cy="128" r="4" fill="#d5dde4"/>
      </g>
      ${extras(parts)}
    `);
  }

  function dial(parts, id) {
    let ticks = "";
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2 - Math.PI / 2;
      const inner = i % 5 === 0 ? 50 : 58;
      const x1 = 120 + Math.cos(a) * inner;
      const y1 = 118 + Math.sin(a) * inner;
      const x2 = 120 + Math.cos(a) * 68;
      const y2 = 118 + Math.sin(a) * 68;
      ticks += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#2c261c" stroke-width="${i % 5 === 0 ? 2.4 : 1}"/>`;
    }
    return wrap(id, `
      <rect x="28" y="28" width="184" height="196" rx="16" fill="url(#${id}-dark)" filter="url(#${id}-soft)"/>
      <g data-part="bolt" class="part">
        <rect x="156" y="108" width="70" height="22" rx="4" fill="url(#${id}-steel)"/>
        ${cracks("M170 112 l24 12")}
      </g>
      <g data-part="dial" class="part" style="transform-origin:120px 118px">
        <circle cx="120" cy="118" r="72" fill="url(#${id}-brass)"/>
        <circle cx="120" cy="118" r="60" fill="#1a160e"/>
        ${ticks}
        <circle cx="120" cy="118" r="8" fill="url(#${id}-brass)"/>
        <rect x="116" y="52" width="8" height="16" rx="2" fill="#ffefc2"/>
      </g>
      <g data-part="handle" class="part">
        <rect x="108" y="188" width="24" height="36" rx="8" fill="url(#${id}-steel)"/>
        <rect x="96" y="206" width="48" height="14" rx="6" fill="url(#${id}-steelV)"/>
      </g>
      <g data-part="pin" class="part">
        <circle cx="120" cy="40" r="8" fill="#c8a25a"/>
        <rect x="117" y="40" width="6" height="16" fill="#c8a25a"/>
      </g>
      ${extras(parts)}
    `);
  }

  function sand(parts, id) {
    return wrap(id, `
      <g data-part="sand" class="part">
        <path d="M58 168 h124 l-10 48 h-104 z" fill="#e6c98a"/>
        <path d="M70 180 q20 16 40 0 q22 18 44 0" fill="none" stroke="#c4a468" stroke-width="3"/>
        <ellipse class="sand-spill" cx="120" cy="228" rx="10" ry="4" fill="#e6c98a" opacity="0"/>
      </g>
      <g data-part="slatL" class="part">
        <rect x="48" y="78" width="22" height="120" rx="4" fill="url(#${id}-wood)"/>
        ${cracks("M58 100 l6 30 l-4 24")}
      </g>
      <g data-part="slatR" class="part">
        <rect x="170" y="78" width="22" height="120" rx="4" fill="url(#${id}-wood)"/>
        ${cracks("M180 110 l8 26")}
      </g>
      <g data-part="slatT" class="part">
        <rect x="48" y="64" width="144" height="24" rx="4" fill="url(#${id}-woodD)"/>
        ${cracks("M70 76 l40 6 l30 -4")}
      </g>
      <rect x="70" y="96" width="100" height="78" fill="url(#${id}-wood)" opacity=".35"/>
      <g data-part="mini" class="part">
        <path d="M104 118 v-16 a16 16 0 0 1 32 0 v16" fill="none" stroke="url(#${id}-steel)" stroke-width="6" stroke-linecap="round"/>
        <rect x="96" y="116" width="48" height="40" rx="6" fill="url(#${id}-steelV)"/>
        <circle cx="120" cy="134" r="5" fill="#1c222a"/>
      </g>
      ${extras(parts)}
    `);
  }

  function cipher(parts, id) {
    function ring(pid, r, symbols) {
      const marks = symbols.map((kind, i) => {
        const a = (i / symbols.length) * Math.PI * 2 - Math.PI / 2;
        const x = 120 + Math.cos(a) * r;
        const y = 124 + Math.sin(a) * r;
        if (kind === 0) return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="#2a2010"/>`;
        if (kind === 1) return `<rect x="${(x - 4).toFixed(1)}" y="${(y - 4).toFixed(1)}" width="8" height="8" fill="#2a2010"/>`;
        return `<path d="M${x.toFixed(1)} ${(y - 5).toFixed(1)} l4.5 8 h-9 z" fill="#2a2010"/>`;
      }).join("");
      return `<g data-part="${pid}" class="part" style="transform-origin:120px 124px">
        <circle cx="120" cy="124" r="${r}" fill="none" stroke="url(#${id}-brass)" stroke-width="14"/>
        ${marks}
        ${cracks(`M${120 - r} 124 l10 8`)}
      </g>`;
    }
    return wrap(id, `
      <circle cx="120" cy="124" r="104" fill="url(#${id}-dark)" filter="url(#${id}-soft)"/>
      ${ring("r0", 90, [0, 1, 2, 0, 1, 2, 0, 1])}
      ${ring("r1", 64, [2, 0, 1, 2, 0, 1])}
      ${ring("r2", 40, [1, 2, 0, 1])}
      <g data-part="core" class="part">
        <circle cx="120" cy="124" r="16" fill="url(#${id}-steel)"/>
        <circle cx="120" cy="124" r="6" fill="#1a140c"/>
        ${cracks("M112 118 l10 12")}
      </g>
      ${extras(parts)}
    `);
  }

  function iris(parts, id) {
    let blades = "";
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const spread = 0.46;
      const p = (r, ang) => {
        const x = 120 + Math.cos(ang) * r;
        const y = 124 + Math.sin(ang) * r;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      };
      blades += `<g data-part="g${i}" data-ang="${a.toFixed(4)}" class="part blade">
        <polygon points="${p(26, a)} ${p(92, a - spread)} ${p(92, a + spread)}" fill="url(#${id}-steel)"/>
        <polygon points="${p(30, a)} ${p(70, a - 0.16)} ${p(70, a + 0.16)}" fill="#fff" opacity=".18"/>
        ${cracks(`M${(120 + Math.cos(a) * 50).toFixed(1)} ${(124 + Math.sin(a) * 50).toFixed(1)} l6 4`)}
      </g>`;
    }
    return wrap(id, `
      <circle cx="120" cy="124" r="100" fill="url(#${id}-dark)" filter="url(#${id}-soft)"/>
      <circle cx="120" cy="124" r="34" fill="#9aefff" opacity=".35"/>
      <circle cx="120" cy="124" r="16" fill="#e8fbff" opacity=".8"/>
      ${blades}
      <circle cx="120" cy="124" r="100" fill="none" stroke="url(#${id}-steel)" stroke-width="8"/>
      ${extras(parts)}
    `);
  }

  function hexPoints(cx, cy, r) {
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 6 + (i * Math.PI) / 3;
      pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
    }
    return pts.join(" ");
  }

  function bolt(parts, id) {
    return wrap(id, `
      <rect x="36" y="150" width="168" height="28" rx="6" fill="url(#${id}-dark)"/>
      <g data-part="thread" class="part">
        <rect x="104" y="78" width="32" height="96" rx="4" fill="url(#${id}-steelV)"/>
        <path d="M104 92 h32 M104 106 h32 M104 120 h32 M104 134 h32 M104 148 h32" stroke="#2c3440" stroke-width="3"/>
        ${cracks("M110 100 l16 20")}
      </g>
      <g data-part="washer" class="part">
        <ellipse cx="120" cy="164" rx="46" ry="16" fill="url(#${id}-steel)"/>
        <ellipse cx="120" cy="164" rx="22" ry="8" fill="#1c222a"/>
      </g>
      <g data-part="head" class="part" style="transform-origin:120px 78px">
        <polygon points="${hexPoints(120, 70, 52)}" fill="url(#${id}-steel)"/>
        <polygon points="${hexPoints(120, 70, 28)}" fill="#2a313a"/>
        <polygon points="${hexPoints(120, 64, 46)}" fill="#fff" opacity=".14"/>
        ${cracks("M96 60 l20 18 l16 -8")}
      </g>
      ${extras(parts)}
    `);
  }

  function root(parts, id) {
    return wrap(id, `
      <g data-part="soil" class="part">
        <ellipse cx="120" cy="196" rx="90" ry="28" fill="#3a2a1c"/>
        <ellipse cx="120" cy="190" rx="78" ry="18" fill="#5a4030"/>
        ${cracks("M70 190 q20 10 40 0 q20 12 50 -4")}
      </g>
      <g data-part="rootlet" class="part">
        <path d="M78 188 q-20 20 -10 36" fill="none" stroke="#6a5038" stroke-width="4" stroke-linecap="round"/>
        <path d="M168 184 q24 16 10 40" fill="none" stroke="#6a5038" stroke-width="4" stroke-linecap="round"/>
        ${cracks("M70 200 l10 8")}
      </g>
      <g data-part="stake" class="part">
        <path d="M108 36 h24 l8 150 h-40 z" fill="url(#${id}-iron)"/>
        <path d="M114 44 h8 l4 130 h-16 z" fill="#fff" opacity=".18"/>
        ${cracks("M112 80 l14 20 l-6 16")}
      </g>
      <g data-part="collar" class="part">
        <rect x="84" y="150" width="72" height="22" rx="6" fill="url(#${id}-steel)"/>
        <rect x="92" y="156" width="56" height="5" rx="2" fill="#fff" opacity=".25"/>
        ${cracks("M96 160 l30 8")}
      </g>
      ${extras(parts)}
    `);
  }

  const DRAW = { padlock, keypad, pattern, wax, wall, dual, dial, sand, cipher, iris, bolt, root };

  function mount(el, type, parts, prefix) {
    const id = prefix || "L";
    const fn = DRAW[type] || padlock;
    el.dataset.type = type;
    el.innerHTML = fn(parts, id);
    el.classList.remove("assemble");
    void el.offsetWidth;
    el.classList.add("assemble");
    setTimeout(() => el.classList.remove("assemble"), 520);
  }

  function frame(el, o) {
    const svg = el.querySelector("svg");
    if (!svg) return;
    svg.style.setProperty("--dmg", (o.dmg || 0).toFixed(3));
    const type = el.dataset.type;
    for (const p of o.parts) {
      const g = svg.querySelector(`[data-part="${p.id}"]`);
      if (!g) continue;
      const ph = p.max > 0 ? 1 - p.hp / p.max : 1;
      g.style.setProperty("--ph", ph.toFixed(3));
      if (p.broken) {
        g.classList.add("gone");
        g.style.visibility = "hidden";
      }
      const focused = o.focusId && p.id === o.focusId && !p.broken;
      g.classList.toggle("focus", !!focused);
      if (g.classList.contains("gone") || g.classList.contains("broken")) continue;
      if (type === "iris") {
        const ang = parseFloat(g.dataset.ang || "0");
        const dist = ph * 28 + (focused ? o.pry * 10 : 0);
        g.style.transform = `translate(${(Math.cos(ang) * dist).toFixed(2)}px, ${(Math.sin(ang) * dist).toFixed(2)}px)`;
      }
    }
    const alive = (sel) => {
      const g = svg.querySelector(sel);
      if (!g || g.classList.contains("gone") || g.classList.contains("broken")) return null;
      return g;
    };
    if (type === "padlock") {
      const s = alive('[data-part="shackle"]');
      if (s) {
        const ph = parseFloat(getComputedStyle(s).getPropertyValue("--ph")) || parseFloat(s.style.getPropertyValue("--ph")) || 0;
        s.style.transformOrigin = "74px 128px";
        s.style.transform = `translateY(${(-ph * 18 - o.pry * 22).toFixed(1)}px) rotate(${(-ph * 38 - o.pry * 26).toFixed(1)}deg)`;
      }
    } else if (type === "dial") {
      const d = alive('[data-part="dial"]');
      if (d) {
        const ph = parseFloat(d.style.getPropertyValue("--ph")) || 0;
        d.style.transformOrigin = "120px 118px";
        d.style.transform = `rotate(${(ph * 220 + o.pry * 36).toFixed(1)}deg)`;
      }
      const b = alive('[data-part="bolt"]');
      if (b) {
        const ph = parseFloat(b.style.getPropertyValue("--ph")) || 0;
        b.style.transform = `translateX(${(ph * 28 + o.pry * 8).toFixed(1)}px)`;
      }
    } else if (type === "cipher") {
      ["r0", "r1", "r2"].forEach((pid, i) => {
        const g = alive(`[data-part="${pid}"]`);
        if (!g) return;
        const ph = parseFloat(g.style.getPropertyValue("--ph")) || 0;
        const dir = i % 2 === 0 ? 1 : -1;
        g.style.transformOrigin = "120px 124px";
        g.style.transform = `rotate(${(dir * (o.time * (18 + i * 8) + ph * 160) + o.pry * 20).toFixed(2)}deg)`;
      });
    } else if (type === "bolt") {
      const h = alive('[data-part="head"]');
      if (h) {
        const ph = parseFloat(h.style.getPropertyValue("--ph")) || 0;
        h.style.transformOrigin = "120px 70px";
        h.style.transform = `translateY(${(-ph * 16 - o.pry * 10).toFixed(1)}px) rotate(${(ph * 80 + o.pry * 24).toFixed(1)}deg)`;
      }
      const th = alive('[data-part="thread"]');
      if (th) {
        const ph = parseFloat(th.style.getPropertyValue("--ph")) || 0;
        th.style.transform = `translateY(${(-ph * 20).toFixed(1)}px)`;
      }
    } else if (type === "root") {
      const s = alive('[data-part="stake"]');
      if (s) {
        const ph = parseFloat(s.style.getPropertyValue("--ph")) || 0;
        s.style.transform = `translateY(${(-ph * 36 - o.pry * 18).toFixed(1)}px)`;
      }
    } else if (type === "wax") {
      const seal = alive('[data-part="seal"]');
      if (seal) {
        const ph = parseFloat(seal.style.getPropertyValue("--ph")) || 0;
        seal.style.transformOrigin = "120px 168px";
        seal.style.transform = `scale(${(1 - ph * 0.08).toFixed(3)}) rotate(${(o.pry * -6).toFixed(1)}deg)`;
      }
      ["link1", "link2", "link3", "link4"].forEach((pid, i) => {
        const g = alive(`[data-part="${pid}"]`);
        if (!g) return;
        const ph = parseFloat(g.style.getPropertyValue("--ph")) || 0;
        const dir = i < 2 ? -1 : 1;
        g.style.transform = `translate(${dir * ph * 10}px, ${-ph * 8 - o.pry * 4}px)`;
      });
    } else if (type === "pattern") {
      svg.querySelectorAll(".plink").forEach((line) => {
        const a = o.parts.find((p) => p.id === line.dataset.a);
        const b = o.parts.find((p) => p.id === line.dataset.b);
        const on = a && b && !a.broken && !b.broken;
        line.style.opacity = on ? "0.8" : "0.06";
      });
    } else if (type === "sand") {
      const spill = svg.querySelector(".sand-spill");
      if (spill) {
        const slat = o.parts.find((p) => p.id === "slatL");
        const open = slat && (slat.broken || slat.hp / slat.max < 0.7);
        spill.style.opacity = open ? "0.9" : "0";
      }
    } else if (type === "keypad") {
      svg.querySelectorAll(".part").forEach((g) => {
        if (g.classList.contains("gone") || g.classList.contains("broken")) return;
        if (g.dataset.part === o.focusId && o.pry > 0.02) {
          g.style.transform = `translateY(${(o.pry * 7).toFixed(1)}px)`;
        } else {
          g.style.transform = "";
        }
      });
    } else if (type === "wall" && o.focusId) {
      const g = alive(`[data-part="${o.focusId}"]`);
      if (g && o.pry > 0.02) {
        g.style.transform = `translateY(${(o.pry * 5).toFixed(1)}px) rotate(${(o.pry * -2).toFixed(1)}deg)`;
      }
    } else if (type === "dual") {
      const s = alive('[data-part="shackleA"]');
      if (s) {
        const ph = parseFloat(s.style.getPropertyValue("--ph")) || 0;
        s.style.transformOrigin = "48px 118px";
        s.style.transform = `rotate(${(-ph * 30 - o.pry * 18).toFixed(1)}deg)`;
      }
    }
    const glow = svg.querySelector(".mortar-glow");
    if (glow) glow.style.opacity = (o.dmg * 0.75).toFixed(3);
  }

  function dent(el, partId) {
    const g = el.querySelector(`[data-part="${partId}"]`);
    if (!g || g.classList.contains("gone")) return;
    g.classList.remove("dent");
    void g.getBoundingClientRect();
    g.classList.add("dent");
    setTimeout(() => g.classList.remove("dent"), 160);
  }

  function eject(el, partId) {
    const g = el.querySelector(`[data-part="${partId}"]`);
    if (!g || g.classList.contains("gone")) return null;
    const box = g.getBoundingClientRect();
    g.classList.add("gone");
    g.style.visibility = "hidden";
    return box;
  }

  function icon(toolId) {
    if (window.HWeapons && window.HWeapons.icon) return window.HWeapons.icon(toolId);
    const paths = {
      driver: `<rect x="28" y="6" width="8" height="28" rx="2"/><path d="M30 34 h4 l8 22 h-20 z"/>`,
      bar: `<path d="M10 40 L40 8 l8 8 L18 48 z"/><rect x="34" y="30" width="22" height="8" rx="2" transform="rotate(-40 40 34)"/>`,
      hammer: `<rect x="8" y="14" width="32" height="14" rx="3"/><rect x="28" y="18" width="8" height="36" rx="2"/>`,
      wedge: `<path d="M18 8 h12 l14 48 h-40 z"/>`,
      drill: `<rect x="26" y="6" width="12" height="16" rx="2"/><path d="M30 22 h4 l2 30 l-4 6 l-4 -6 z"/>`,
      jack: `<rect x="10" y="28" width="44" height="8" rx="2"/><rect x="16" y="18" width="8" height="28"/><rect x="40" y="12" width="8" height="34"/><rect x="8" y="10" width="48" height="6" rx="1"/>`,
      press: `<rect x="8" y="8" width="48" height="8"/><rect x="28" y="16" width="8" height="20"/><rect x="14" y="36" width="36" height="10" rx="2"/><rect x="8" y="48" width="48" height="8"/>`,
      torch: `<path d="M30 40 c0 -16 16 -16 16 -32 c-10 8 -16 8 -16 20 c-6 -6 -10 -4 -12 2 c4 4 8 6 12 10 z"/><rect x="26" y="40" width="12" height="16" rx="2"/>`,
      ram: `<rect x="6" y="26" width="40" height="14" rx="4"/><rect x="44" y="22" width="14" height="22" rx="3"/>`,
      line: `<rect x="6" y="16" width="14" height="32" rx="2"/><rect x="25" y="16" width="14" height="32" rx="2"/><rect x="44" y="16" width="14" height="32" rx="2"/>`,
      fork: `<rect x="28" y="20" width="8" height="36" rx="2"/><path d="M20 8 v18 M32 6 v16 M44 8 v18" stroke="currentColor" stroke-width="4" fill="none"/>`,
      crew: `<circle cx="22" cy="16" r="6"/><circle cx="42" cy="16" r="6"/><path d="M10 48 c2 -14 10 -16 12 -16 h4 c2 0 10 2 12 16 z M34 48 c2 -14 8 -16 12 -16 h2 c4 0 10 2 12 16 z" />`,
    };
    return `<svg class="tool-ico" viewBox="0 0 64 64" fill="currentColor">${paths[toolId] || ""}</svg>`;
  }

  return { mount, frame, eject, dent, icon };
})();
