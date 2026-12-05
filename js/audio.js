/* 破錠 — 効果音。武装はファイル、それ以外は合成 */
window.HAudio = (function () {
  const CLIPS = {
    w_driver: "assets/audio/se/se_w_driver.mp3",
    w_bar: "assets/audio/se/se_w_bar.mp3",
    w_hammer: "assets/audio/se/se_w_hammer.mp3",
    w_wedge: "assets/audio/se/se_w_wedge.mp3",
    w_drill: "assets/audio/se/se_w_drill.mp3",
    w_jack: "assets/audio/se/se_w_jack.mp3",
    w_press: "assets/audio/se/se_w_press.mp3",
    w_torch: "assets/audio/se/se_w_torch.mp3",
    w_ram: "assets/audio/se/se_w_ram.mp3",
    w_line: "assets/audio/se/se_w_line.mp3",
    w_fork: "assets/audio/se/se_w_fork.mp3",
    w_crew: "assets/audio/se/se_w_crew.mp3",
  };
  const clipNodes = {};
  let ctx = null;
  let master = null;
  let synthGain = null;
  let clipGain = null;
  let noiseBuf = null;
  let enabled = true;
  let volume = 0.8;

  function applyVolume() {
    const v = Math.max(0, Math.min(1, volume));
    if (master && ctx) master.gain.setValueAtTime(v, ctx.currentTime);
    Object.keys(clipNodes).forEach((k) => {
      if (!clipNodes[k]._wired) clipNodes[k].volume = v;
    });
  }

  function wireClip(a) {
    if (a._wired) return;
    try {
      if (!ac() || !clipGain) throw new Error("audio");
      ctx.createMediaElementSource(a).connect(clipGain);
      a._wired = true;
      a.volume = 1;
    } catch (e) {
      a.volume = Math.max(0, Math.min(1, volume));
    }
  }

  function playClip(kind) {
    const src = CLIPS[kind];
    if (!src) return false;
    let a = clipNodes[kind];
    if (!a) {
      a = new Audio(src);
      a.preload = "auto";
      a.volume = 1;
      clipNodes[kind] = a;
    }
    wireClip(a);
    try { a.currentTime = 0; } catch (e) { /* まだ読めていない */ }
    const pending = a.play();
    if (pending && pending.catch) pending.catch(() => {});
    return true;
  }

  function ac() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      synthGain = ctx.createGain();
      synthGain.gain.value = 0.5;
      clipGain = ctx.createGain();
      clipGain.gain.value = 1;
      synthGain.connect(master);
      clipGain.connect(master);
      master.connect(ctx.destination);
      applyVolume();
      const len = ctx.sampleRate;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function envGain(t, dur, peak) {
    const g = ctx.createGain();
    g.connect(synthGain || master);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return g;
  }

  function tone(freq, dur, type, peak, slide) {
    if (!enabled || !ac()) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
    const g = envGain(t, dur, peak);
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(dur, peak, freq, q) {
    if (!enabled || !ac()) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq || 240;
    filter.Q.value = q || 0.7;
    const g = envGain(t, dur, peak);
    src.connect(filter);
    filter.connect(g);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  function play(kind) {
    if (!enabled) {
      ac();
      return;
    }
    if (playClip(kind)) return;
    if (kind === "tap") {
      noise(0.045, 0.55, 190 + Math.random() * 80, 0.6);
      tone(160 + Math.random() * 30, 0.05, "triangle", 0.08, 0.6);
    } else if (kind === "pry") {
      noise(0.12, 0.7, 120, 0.5);
      tone(90, 0.18, "sawtooth", 0.05, 0.55);
      tone(220, 0.09, "triangle", 0.06, 0.4);
    } else if (kind === "perfect") {
      noise(0.14, 0.8, 280, 0.8);
      tone(180, 0.12, "square", 0.04, 0.5);
      tone(520, 0.1, "sine", 0.07, 0.7);
    } else if (kind === "part") {
      noise(0.16, 0.65, 420, 1.2);
      tone(640, 0.12, "sine", 0.08, 0.5);
    } else if (kind === "layer") {
      noise(0.22, 0.6, 180, 0.4);
      tone(196, 0.16, "triangle", 0.08);
      tone(247, 0.18, "triangle", 0.07);
      tone(392, 0.24, "sine", 0.08);
    } else if (kind === "buy") {
      tone(660, 0.06, "sine", 0.06);
      tone(880, 0.08, "sine", 0.05);
    } else if (kind === "deny") {
      tone(140, 0.1, "square", 0.04, 0.7);
    } else if (kind === "gold") {
      tone(880, 0.08, "sine", 0.06);
      tone(1320, 0.12, "sine", 0.05);
    } else if (kind === "shutter") {
      noise(0.05, 0.8, 1800, 0.4);
      noise(0.12, 0.4, 400, 0.3);
    } else if (kind === "flash") {
      tone(980, 0.05, "sine", 0.04);
    } else if (kind === "tick") {
      tone(520, 0.03, "sine", 0.03);
    } else if (kind === "ui") {
      noise(0.08, 0.45, 520 + Math.random() * 120, 1);
      tone(880, 0.06, "square", 0.03, 0.5);
    } else if (kind === "break") {
      noise(0.22, 0.9, 180, 0.35);
      noise(0.12, 0.7, 900, 0.6);
      tone(90, 0.16, "triangle", 0.1, 0.4);
    } else if (kind === "w_driver") {
      noise(0.07, 0.85, 240, 0.7);
      tone(180, 0.06, "square", 0.09, 0.35);
      tone(520, 0.04, "square", 0.04, 0.5);
    } else if (kind === "w_bar") {
      noise(0.045, 0.95, 1400, 0.45);
      tone(90, 0.08, "sawtooth", 0.07, 2.2);
    } else if (kind === "w_hammer") {
      noise(0.14, 0.95, 110, 0.35);
      tone(70, 0.16, "triangle", 0.12, 0.4);
    } else if (kind === "w_wedge") {
      noise(0.09, 0.75, 320, 0.8);
      tone(160, 0.1, "sawtooth", 0.08, 0.45);
    } else if (kind === "w_drill") {
      tone(240, 0.16, "sawtooth", 0.07, 1.4);
      noise(0.16, 0.55, 700, 1.4);
    } else if (kind === "w_jack") {
      noise(0.16, 0.8, 80, 0.28);
      tone(55, 0.2, "triangle", 0.1, 1.35);
    } else if (kind === "w_press") {
      noise(0.2, 0.9, 60, 0.18);
      tone(42, 0.22, "sine", 0.12, 0.55);
    } else if (kind === "w_torch") {
      noise(0.14, 0.7, 880, 0.7);
      tone(360, 0.1, "sawtooth", 0.06, 1.8);
    } else if (kind === "w_ram") {
      noise(0.22, 1, 90, 0.25);
      tone(48, 0.24, "triangle", 0.12, 0.42);
    } else if (kind === "w_line") {
      noise(0.06, 0.6, 500, 0.9);
      tone(280, 0.05, "square", 0.05, 0.5);
      tone(420, 0.05, "square", 0.04, 0.5);
    } else if (kind === "w_fork") {
      tone(330, 0.14, "sine", 0.08);
      tone(660, 0.12, "sine", 0.06, 1.4);
      noise(0.08, 0.4, 1200, 1.2);
    } else if (kind === "w_crew") {
      noise(0.28, 1, 90, 0.22);
      tone(60, 0.18, "sawtooth", 0.1, 0.35);
      tone(36, 0.3, "triangle", 0.08);
    }
  }

  return {
    unlock: ac,
    setOn(v) { enabled = !!v; },
    setVolume(v) {
      const n = Number(v);
      if (!isFinite(n)) return;
      volume = Math.max(0, Math.min(1, n));
      applyVolume();
    },
    play,
  };
})();
