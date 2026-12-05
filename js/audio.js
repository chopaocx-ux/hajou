/* 破錠 — 効果音。外部ファイルは使わない */
window.HAudio = (function () {
  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let enabled = true;

  function ac() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.42;
      master.connect(ctx.destination);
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
    g.connect(master);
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
    } else if (kind === "w_driver") {
      tone(220, 0.04, "square", 0.05, 0.4);
      noise(0.05, 0.5, 300, 0.8);
    } else if (kind === "w_bar") {
      noise(0.04, 0.6, 900, 0.5);
      tone(120, 0.07, "sawtooth", 0.04, 1.8);
    } else if (kind === "w_hammer") {
      noise(0.1, 0.7, 160, 0.4);
      tone(80, 0.12, "triangle", 0.07, 0.45);
    } else if (kind === "w_wedge") {
      noise(0.08, 0.55, 240, 0.6);
      tone(140, 0.1, "sawtooth", 0.05, 0.6);
    } else if (kind === "w_drill") {
      tone(180, 0.14, "sawtooth", 0.04);
      noise(0.14, 0.35, 420, 1.2);
    } else if (kind === "w_jack") {
      noise(0.12, 0.5, 90, 0.3);
      tone(60, 0.18, "triangle", 0.06, 1.2);
    } else if (kind === "w_press") {
      noise(0.16, 0.65, 70, 0.2);
      tone(50, 0.2, "sine", 0.07, 0.7);
    } else if (kind === "w_torch") {
      noise(0.1, 0.5, 600, 0.9);
      tone(400, 0.08, "sawtooth", 0.04, 1.6);
    } else if (kind === "w_ram") {
      noise(0.18, 0.8, 120, 0.35);
      tone(55, 0.22, "triangle", 0.08, 0.5);
    } else if (kind === "w_line") {
      noise(0.08, 0.4, 320, 0.7);
      tone(200, 0.06, "square", 0.03, 0.55);
      tone(260, 0.06, "square", 0.03, 0.55);
    } else if (kind === "w_fork") {
      tone(440, 0.12, "sine", 0.05);
      tone(660, 0.1, "sine", 0.04, 1.2);
    } else if (kind === "w_crew") {
      noise(0.2, 0.75, 100, 0.25);
      tone(70, 0.15, "sawtooth", 0.06, 0.4);
      tone(40, 0.25, "triangle", 0.05);
    }
  }

  return {
    unlock: ac,
    setOn(v) { enabled = !!v; },
    play,
  };
})();
