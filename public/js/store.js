/* store.js — 本機存檔：設定、闖關進度、每日挑戰、統計（只存在這台裝置） */
(function (w) {
  'use strict';
  var P = 'dot-garden:';
  function read(k, d) { try { var v = w.localStorage.getItem(P + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function write(k, v) { try { w.localStorage.setItem(P + k, JSON.stringify(v)); } catch (e) { /* 空間不足或無痕模式 */ } }

  var DEFAULTS = { music: true, musicVol: 50, sfx: true, sfxVol: 80, haptic: true, motion: false, shapes: false, bigNum: false, lobbyChat: true };
  var settings = Object.assign({}, DEFAULTS, read('settings', {}));
  var progress = read('progress', {});   // { flow: { '0': {stars, time} } }
  var daily = read('daily', {});         // { '2026-12-08': { flow: ms } }
  var random = read('random', {});       // { 'flow:2': { best: ms, n: 完成次數 } }
  var stats = Object.assign({ playMs: 0, bestStreak: 0 }, read('stats', {}));
  var listeners = [];

  var Store = {
    DEFAULTS: DEFAULTS,
    get settings() { return settings; },
    setSetting: function (k, v) { settings[k] = v; write('settings', settings); listeners.forEach(function (f) { f(k, v); }); },
    resetSettings: function () { settings = Object.assign({}, DEFAULTS); write('settings', settings); Object.keys(DEFAULTS).forEach(function (k) { listeners.forEach(function (f) { f(k, settings[k]); }); }); },
    onSetting: function (f) { listeners.push(f); },

    level: function (type, idx) { return (progress[type] || {})[idx] || null; },
    saveLevel: function (type, idx, stars, ms) {
      var t = progress[type] || (progress[type] = {});
      var old = t[idx], better = !old || ms < old.time;
      t[idx] = { stars: Math.max(stars, old ? old.stars : 0), time: old ? Math.min(old.time, ms) : ms };
      write('progress', progress);
      return { newBest: better && !!old, first: !old };
    },
    cleared: function (type) { return Object.keys(progress[type] || {}).length; },
    stars: function (type) { var t = progress[type] || {}; return Object.keys(t).reduce(function (a, k) { return a + t[k].stars; }, 0); },
    unlocked: function (type, idx, perTier) { return idx % perTier === 0 || !!Store.level(type, idx - 1) || !!Store.level(type, idx); },
    firstOpen: function (type, count) { for (var i = 0; i < count; i++) if (!Store.level(type, i)) return i; return 0; },

    daily: function (date) { return daily[date] || {}; },
    saveDaily: function (date, type, ms) {
      var d = daily[date] || (daily[date] = {});
      var better = d[type] == null || ms < d[type];
      if (better) d[type] = ms;
      write('daily', daily);
      var s = Store.streak(date);
      if (s > stats.bestStreak) { stats.bestStreak = s; write('stats', stats); }
      return better;
    },
    dailyCount: function () { return Object.keys(daily).reduce(function (a, k) { return a + Object.keys(daily[k]).length; }, 0); },
    /** 到 date 為止連續有完成至少一題的天數 */
    streak: function (date) {
      var n = 0, d = new Date(date + 'T00:00:00Z');
      while (daily[d.toISOString().slice(0, 10)] && Object.keys(daily[d.toISOString().slice(0, 10)]).length) { n++; d = new Date(d.getTime() - 86400000); }
      return n;
    },
    /** 單機隨機：每個玩法＋難度記最佳時間與完成次數 */
    randomRec: function (type, tier) { return random[type + ':' + tier] || null; },
    saveRandom: function (type, tier, ms) {
      var k = type + ':' + tier, r = random[k] || (random[k] = { best: ms, n: 0 });
      var better = r.n > 0 && ms < r.best;
      if (ms < r.best) r.best = ms;
      r.n++;
      write('random', random);
      return better;
    },
    randomCount: function () { return Object.keys(random).reduce(function (a, k) { return a + random[k].n; }, 0); },
    get stats() { return stats; },
    addPlay: function (ms) { stats.playMs += Math.max(0, Math.min(ms, 3600000)); write('stats', stats); },
    resetAll: function () { progress = {}; daily = {}; random = {}; write('random', random); stats = { playMs: 0, bestStreak: 0 }; write('progress', progress); write('daily', daily); write('stats', stats); },

    get nick() { return read('nick', ''); }, set nick(v) { write('nick', v); },
    get clientId() {
      var id = read('cid', '');
      if (!/^[a-z0-9]{16,40}$/.test(id)) { id = ''; for (var i = 0; i < 24; i++) id += 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]; write('cid', id); }
      return id;
    }
  };
  w.Store = Store;
}(window));
