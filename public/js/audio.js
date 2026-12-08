/* audio.js — 全部用 Web Audio 即時合成（無外部音檔、無授權疑慮）
 * 音效：五聲音階的柔和撥弦；背景音樂：慢速的木琴＋暖墊音隨機漫步。
 * 瀏覽器規定要等使用者第一次互動後才能出聲，所以第一次 pointerdown／keydown 時才建立 AudioContext。
 */
(function (w) {
  'use strict';
  var ctx = null, sfxGain = null, musicGain = null, musicTimer = 0, musicOn = false, step = 0;
  var S = w.Store;
  var PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  function hz(semi) { return 261.63 * Math.pow(2, semi / 12); }

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = w.AudioContext || w.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    sfxGain = ctx.createGain(); sfxGain.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.connect(ctx.destination);
    applyVolumes();
    if (S.settings.music) startMusic();
    return true;
  }
  function applyVolumes() {
    if (!ctx) return;
    sfxGain.gain.value = S.settings.sfx ? S.settings.sfxVol / 100 * 0.5 : 0;
    musicGain.gain.value = S.settings.music ? S.settings.musicVol / 100 * 0.22 : 0;
  }

  function tone(freq, dur, opts) {
    if (!ctx) return;
    opts = opts || {};
    var t = ctx.currentTime + (opts.delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = opts.type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (opts.slide) o.frequency.exponentialRampToValueAtTime(freq * opts.slide, t + dur);
    var v = opts.vol == null ? 0.4 : opts.vol;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(opts.bus || sfxGain);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function pluck(semi, opts) {
    var f = hz(semi);
    tone(f, 0.35, Object.assign({ type: 'triangle', vol: 0.3 }, opts));
    tone(f * 2, 0.18, Object.assign({ type: 'sine', vol: 0.08 }, opts));
  }

  var SFX = {
    step: function (n) { pluck(PENTA[(n || 0) % PENTA.length]); },
    back: function () { tone(hz(5), 0.12, { type: 'sine', vol: 0.12 }); },
    link: function () { pluck(19); pluck(24, { delay: 0.08 }); },
    pop: function (n) { for (var i = 0; i < Math.min(n, 6); i++) pluck(PENTA[i + 2], { delay: i * 0.04, vol: 0.2 }); },
    square: function () { [0, 4, 7, 12, 16, 19].forEach(function (s, i) { pluck(s + 7, { delay: i * 0.05, vol: 0.24 }); }); },
    error: function () { tone(180, 0.18, { type: 'sine', vol: 0.18, slide: 0.7 }); },
    hint: function () { pluck(21, { vol: 0.2 }); pluck(26, { delay: 0.1, vol: 0.16 }); },
    count: function () { tone(hz(12), 0.16, { type: 'sine', vol: 0.3 }); },
    go: function () { tone(hz(19), 0.18, { type: 'sine', vol: 0.3 }); tone(hz(24), 0.26, { type: 'sine', vol: 0.3, delay: 0.12 }); },
    win: function () { [0, 4, 7, 12, 16, 19, 24].forEach(function (s, i) { pluck(s + 12, { delay: i * 0.09, vol: 0.26 }); }); },
    lose: function () { [7, 4, 0].forEach(function (s, i) { pluck(s, { delay: i * 0.16, vol: 0.2 }); }); },
    tap: function () { tone(hz(14), 0.06, { type: 'sine', vol: 0.12 }); }
  };

  /* 背景音樂：每 0.6 秒一個音，四小節換一次和弦根音 */
  var ROOTS = [0, -3, 5, 2];
  function startMusic() {
    if (!ctx || musicOn) return;
    musicOn = true;
    function tick() {
      if (!musicOn) return;
      var bar = Math.floor(step / 8) % ROOTS.length, root = ROOTS[bar];
      if (step % 8 === 0) {
        tone(hz(root - 12), 4.6, { type: 'sine', vol: 0.18, bus: musicGain });
        tone(hz(root - 5), 4.6, { type: 'sine', vol: 0.1, bus: musicGain });
      }
      if (Math.random() < 0.72) {
        var semi = root + PENTA[Math.floor(Math.random() * 7)];
        tone(hz(semi), 1.1, { type: 'triangle', vol: 0.16, bus: musicGain });
        tone(hz(semi) * 2, 0.5, { type: 'sine', vol: 0.04, bus: musicGain });
      }
      step++;
      musicTimer = w.setTimeout(tick, 600);
    }
    tick();
  }
  function stopMusic() { musicOn = false; w.clearTimeout(musicTimer); }

  function unlock() { ensure(); }
  w.addEventListener('pointerdown', unlock, { once: false, passive: true });
  w.addEventListener('keydown', unlock, { passive: true });
  /* 分頁切到背景時暫停背景音樂，回來再繼續 */
  w.document.addEventListener('visibilitychange', function () {
    if (!ctx) return;
    if (w.document.hidden) ctx.suspend(); else ctx.resume();
  });

  S.onSetting(function (k, v) {
    if (k === 'music') { if (v) startMusic(); else stopMusic(); }
    applyVolumes();
  });

  w.Sound = {
    play: function (name, arg) { if (!S.settings.sfx || !ctx) return; try { SFX[name](arg); } catch (e) { /* 忽略 */ } },
    buzz: function (ms) { if (S.settings.haptic && w.navigator.vibrate) try { w.navigator.vibrate(ms || 12); } catch (e) { /* 忽略 */ } }
  };
}(window));
