/**
 * Pure Web Audio synthesizer for HAZUMI No.1 (no external audio files).
 * AudioContext is created ONLY on explicit user gesture ("Enter with sound" or sound toggle).
 */
export function createAudioEngine() {
  let ctx = null;
  let master = null;
  let compressor = null;
  let dryBus = null;
  let echoIn = null;
  let reverbIn = null;

  let whiteBuf = null;
  let brownBuf = null;

  // Continuous beds
  let windGain = null;
  let rainGain = null;
  let humGain = null;
  let roomGain = null;
  let whirrGain = null;
  let whirrFilter = null;

  let enabled = false;
  let nextCricketTime = 0;

  function createNoiseBuffers(ac) {
    const len = ac.sampleRate * 3;
    whiteBuf = ac.createBuffer(1, len, ac.sampleRate);
    brownBuf = ac.createBuffer(1, len, ac.sampleRate);
    const w = whiteBuf.getChannelData(0);
    const b = brownBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      w[i] = white;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      b[i] = lastOut * 3.2;
    }
  }

  function createImpulseResponse(ac, duration = 1.8, decay = 3.2) {
    const len = Math.floor(ac.sampleRate * duration);
    const buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      }
    }
    return buf;
  }

  function makeNoiseLoop(buffer, filterType, freq, q = 1) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dryBus);
    src.start();
    return { src, filter, gain };
  }

  function init() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    createNoiseBuffers(ctx);

    master = ctx.createGain();
    master.gain.value = 0;

    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.ratio.value = 4;

    master.connect(compressor);
    compressor.connect(ctx.destination);

    dryBus = ctx.createGain();
    dryBus.gain.value = 1;
    dryBus.connect(master);

    // Echo: delay 0.13s, lowpass 2.4kHz, feedback 0.28, wet 0.35
    echoIn = ctx.createGain();
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.13;
    const echoLp = ctx.createBiquadFilter();
    echoLp.type = 'lowpass';
    echoLp.frequency.value = 2400;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.28;
    const echoWet = ctx.createGain();
    echoWet.gain.value = 0.35;

    echoIn.connect(delay);
    delay.connect(echoLp);
    echoLp.connect(feedback);
    feedback.connect(delay);
    echoLp.connect(echoWet);
    echoWet.connect(master);

    // Reverb: convolver 1.8s, decay 3.2, wet 0.16
    reverbIn = ctx.createGain();
    const convolver = ctx.createConvolver();
    convolver.buffer = createImpulseResponse(ctx, 1.8, 3.2);
    const reverbWet = ctx.createGain();
    reverbWet.gain.value = 0.16;
    reverbIn.connect(convolver);
    convolver.connect(reverbWet);
    reverbWet.connect(master);

    // Continuous beds
    windGain = makeNoiseLoop(whiteBuf, 'bandpass', 420, 1.2).gain;
    rainGain = makeNoiseLoop(whiteBuf, 'highpass', 3800, 0.7).gain;
    humGain = makeNoiseLoop(brownBuf, 'lowpass', 160, 0.8).gain;
    roomGain = makeNoiseLoop(brownBuf, 'lowpass', 900, 0.5).gain;

    const whirr = makeNoiseLoop(whiteBuf, 'bandpass', 380, 3.5);
    whirrGain = whirr.gain;
    whirrFilter = whirr.filter;
  }

  function setEnabled(on) {
    if (on && !ctx) init();
    enabled = on;
    if (!ctx) return;
    if (on && ctx.state === 'suspended') {
      ctx.resume();
    }
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(on ? 0.85 : 0.0, now + 0.3);
  }

  function updateBeds(dt, { rpm = 0, nightMix = 0, act = 0 }) {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;

    const windTarget = act === 0 || act === 3 ? 0.045 : 0.015;
    const rainTarget = nightMix * 0.055;
    const humTarget = act === 1 || act === 2 ? 0.06 : 0.03;
    const roomTarget = 0.035;
    const whirrAmt = Math.min(1, Math.max(0, (rpm - 12) / 140));

    windGain.gain.setTargetAtTime(windTarget, now, 0.15);
    rainGain.gain.setTargetAtTime(rainTarget, now, 0.2);
    humGain.gain.setTargetAtTime(humTarget, now, 0.15);
    roomGain.gain.setTargetAtTime(roomTarget, now, 0.15);
    whirrGain.gain.setTargetAtTime(whirrAmt * 0.09, now, 0.08);
    whirrFilter.frequency.setTargetAtTime(380 + Math.min(300, rpm) * 14, now, 0.08);

    // Crickets when night > 0.5
    if (nightMix > 0.5 && now >= nextCricketTime) {
      nextCricketTime = now + 0.4 + Math.random() * 1.4;
      const bursts = 2 + Math.floor(Math.random() * 3);
      const baseFreq = 4200 + Math.random() * 1400;
      for (let b = 0; b < bursts; b++) {
        const t = now + b * 0.065;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, t);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.018 * nightMix, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
        osc.connect(g);
        g.connect(reverbIn);
        g.connect(dryBus);
        osc.start(t);
        osc.stop(t + 0.05);
      }
    }
  }

  function playNoiseBurst(dur, filterType, freqStart, freqEnd, gainAmt, q = 1, sendEcho = false) {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = whiteBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainAmt, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(dryBus);
    g.connect(reverbIn);
    if (sendEcho) g.connect(echoIn);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  function play(name, param = 1) {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;

    switch (name) {
      case 'bounce': {
        const imp = Math.min(1.5, Math.max(0.15, param));
        // 118 Hz sine body
        const body = ctx.createOscillator();
        const bodyG = ctx.createGain();
        body.type = 'sine';
        body.frequency.setValueAtTime(118 + imp * 18, now);
        body.frequency.exponentialRampToValueAtTime(62, now + 0.14);
        bodyG.gain.setValueAtTime(0.45 * imp, now);
        bodyG.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        body.connect(bodyG);
        bodyG.connect(dryBus);
        bodyG.connect(echoIn);
        body.start(now);
        body.stop(now + 0.17);

        // 900 -> 260 Hz bandpass thud
        playNoiseBurst(0.09, 'bandpass', 900, 260, 0.32 * imp, 1.8, true);

        // 3.2 kHz tap
        const tap = ctx.createOscillator();
        const tapG = ctx.createGain();
        tap.type = 'triangle';
        tap.frequency.setValueAtTime(3200, now);
        tapG.gain.setValueAtTime(0.08 * imp, now);
        tapG.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
        tap.connect(tapG);
        tapG.connect(dryBus);
        tap.start(now);
        tap.stop(now + 0.03);

        // Highpass slap when hard
        if (imp > 0.65) {
          playNoiseBurst(0.045, 'highpass', 2200, 2200, 0.22 * imp, 0.8, false);
        }
        break;
      }
      case 'rim': {
        [612, 1480, 2290, 3530, 5100].forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now);
          g.gain.setValueAtTime(0.12 / (idx + 1), now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
          osc.connect(g);
          g.connect(dryBus);
          g.connect(reverbIn);
          osc.start(now);
          osc.stop(now + 0.48);
        });
        break;
      }
      case 'netChain': {
        for (let i = 0; i < 26; i++) {
          const t = now + Math.random() * 0.28;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(3200 + Math.random() * 5200, t);
          g.gain.setValueAtTime(0.025, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
          osc.connect(g);
          g.connect(reverbIn);
          osc.start(t);
          osc.stop(t + 0.06);
        }
        break;
      }
      case 'whoosh': {
        const up = param > 0;
        playNoiseBurst(0.28, 'bandpass', up ? 300 : 1800, up ? 1800 : 300, 0.16, 1.5, true);
        break;
      }
      case 'tick': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1400, now);
        g.gain.setValueAtTime(0.06, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
        osc.connect(g);
        g.connect(dryBus);
        osc.start(now);
        osc.stop(now + 0.02);
        break;
      }
      case 'pop': {
        [880, 1320].forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now + idx * 0.045);
          g.gain.setValueAtTime(0.14, now + idx * 0.045);
          g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.045 + 0.09);
          osc.connect(g);
          g.connect(dryBus);
          g.connect(reverbIn);
          osc.start(now + idx * 0.045);
          osc.stop(now + idx * 0.045 + 0.1);
        });
        break;
      }
      case 'spray': {
        playNoiseBurst(0.35, 'bandpass', 5200, 3400, 0.18, 1.1, true);
        break;
      }
      case 'clack': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(820, now);
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
        osc.connect(g);
        g.connect(dryBus);
        osc.start(now);
        osc.stop(now + 0.05);
        playNoiseBurst(0.025, 'highpass', 1800, 1800, 0.08, 1, false);
        break;
      }
      case 'land':
      case 'thunk': {
        playNoiseBurst(0.1, 'lowpass', 340, 120, 0.25, 1, false);
        break;
      }
      case 'cheer': {
        playNoiseBurst(0.65, 'bandpass', 650, 950, 0.12, 0.9, true);
        break;
      }
      case 'lightsOn': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(120, now);
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
        osc.connect(g);
        g.connect(reverbIn);
        osc.start(now);
        osc.stop(now + 0.36);
        break;
      }
    }
  }

  return {
    setEnabled,
    updateBeds,
    play,
    isEnabled: () => enabled,
  };
}
