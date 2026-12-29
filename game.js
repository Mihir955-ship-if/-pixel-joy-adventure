/* Pixel Joy Adventure - কোনো এক্সটার্নাল অ্যাসেট নেই। */
(function () {
  'use strict';
  var W = 320, H = 180, T = 16, LEVELS = 8;
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('game'), ctx = canvas.getContext('2d'), overlay = $('overlay'), stage = $('stage');

  /* ---------- সেভ ---------- */
  var KEY = 'pixelJoy.v1';
  var save = { unlocked: 1, best: {}, muted: false };
  try {
    var s = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (s.unlocked >= 1) save.unlocked = Math.min(LEVELS, s.unlocked | 0);
    if (s.best && typeof s.best === 'object') save.best = s.best;
    save.muted = !!s.muted;
  } catch (e) {}
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} }

  /* ---------- সাউন্ড (Web Audio) ---------- */
  var ac = null;
  function unlockAudio() {
    try {
      if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
    } catch (e) {}
  }
  function tone(freq, dur, type, delay, slideTo) {
    if (save.muted || !ac) return;
    var t = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'triangle';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.15, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  var sfx = {
    jump: function () { tone(330, 0.18, 'triangle', 0, 660); },
    coin: function () { tone(988, 0.07); tone(1319, 0.12, 'triangle', 0.06); },
    star: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, 0.14, 'triangle', i * 0.07); }); },
    stomp: function () { tone(220, 0.14, 'square', 0, 90); },
    hurt: function () { tone(300, 0.3, 'sine', 0, 140); },
    win: function () { [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) { tone(f, 0.18, 'triangle', i * 0.12); }); }
  };

  /* ---------- পিক্সেল স্প্রাইট ---------- */
  var PAL = { k: '#2d3561', p: '#ff8fab', P: '#e5547a', w: '#ffffff', y: '#ffd166', o: '#f4a02c', g: '#8ed16f', G: '#4f9d55' };
  function sprite(rows) {
    var c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = rows[0].length; c.height = rows.length;
    rows.forEach(function (r, j) {
      for (var i = 0; i < r.length; i++) if (PAL[r[i]]) { x.fillStyle = PAL[r[i]]; x.fillRect(i, j, 1, 1); }
    });
    return c;
  }
  var HEAD = ['..PP....PP..', '.PppP..PppP.', '.PppppppppP.', 'PppppppppppP', 'PpwwppppwwpP', 'PpwkppppwkpP',
              'PpppppppppPP', 'PpPppkkppPpP', 'PppppppppppP', '.PppppppppP.', '..PPPPPPPP..'];
  var hero = [sprite(HEAD.concat(['..kk....kk..', '.kkk....kkk.'])), sprite(HEAD.concat(['...kk..kk...', '...kk..kk...']))];
  var slimeImg = sprite(['....GGGG....', '..GGggggGG..', '.GggggggggG.', '.GgwkggwkgG.', 'GggggggggggG', 'GgggkkkkgggG', 'GGGGGGGGGGGG']);
  var coinImg = sprite(['..oooo..', '.oyyyyo.', 'oyywyyyo', 'oyywyyyo', 'oyyyyyyo', 'oyyyyyyo', '.oyyyyo.', '..oooo..']);
  var starImg = sprite(['.....o.....', '....oyo....', '....oyo....', 'oooooyooooo', 'oyyyyyyyyyo', '.oyykykyyo.', '..oyyyyyo..', '..oyyyyyo..', '.oyyoooyyo.', '.ooo...ooo.']);

  /* ---------- লেভেল জেনারেটর (একই নম্বর = একই লেভেল, সবসময় পার করা যায়) ---------- */
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

  function makeLevel(n) {
    var r = rng(1000 + n * 77), d = n - 1;
    var L = { n: n, plats: [], coins: [], stars: [], slimes: [], spikes: [], speed: 70 + d * 3 };
    var x = 0, y = 144, count = 7 + n;
    function plat(px, py, w, extra) {
      var p = { x: px, y: py, w: w, h: H - py + 40 };
      if (extra) for (var k in extra) p[k] = extra[k];
      L.plats.push(p); return p;
    }
    plat(0, y, 128); x = 128;
    var starAt = [2, Math.floor(count / 2), count - 1];
    for (var i = 1; i <= count; i++) {
      var moving = n >= 4 && i % 4 === 0;
      var gap = n === 1 ? 20 : Math.min(36, 22 + d * 2 + Math.floor(r() * 6));
      var ny = n === 1 ? 144 : Math.max(112, Math.min(144, y + (Math.floor(r() * 3) - 1) * Math.min(24, 8 + d * 4)));
      if (moving) {
        gap = 72; ny = y;
        plat(x + 8, y, 40, { h: 8, moving: true, min: x + 8, max: x + 24, v: 18 + d, dx: 0 });
      }
      for (var c = 0; c < 2; c++) L.coins.push({ x: x + gap * (c + 1) / 3 - 4, y: Math.min(y, ny) - 30 });
      x += gap; y = ny;
      var checkpointSafe = i < count;
      var spiky = n >= 3 && checkpointSafe && i % 2 === 1;
      var w = n === 1 ? 112 : Math.max(64, 112 - d * 7) + Math.floor(r() * 3) * T;
      if (spiky) w = Math.max(144, w);   // কাঁটার দুই পাশে যথেষ্ট জায়গা
      plat(x, y, w);
      for (var k = 0; k < 3; k++) L.coins.push({ x: x + 14 + k * 16, y: y - 16 });
      if (starAt.indexOf(i) >= 0) L.stars.push({ x: x + w / 2 - 5, y: y - 42 });
      if (n >= 2 && checkpointSafe && i % 2 === 0 && w >= 80) {
        L.slimes.push({ x: x + w - 20, y: y - 7, w: 12, h: 7, min: x + 48, max: x + w - 14, v: -(14 + d * 2) });
      } else if (spiky) {
        L.spikes.push({ x: x + Math.floor(w / 2), y: y - 5, w: 12, h: 5 });
      }
      x += w;
    }
    plat(x, y, 96);
    L.flag = { x: x + 56, y: y - 32, w: 12, h: 32 };
    L.width = x + 96;
    return L;
  }

  /* ---------- গেম স্টেট ---------- */
  var state = 'menu', level, player, cam = 0, score, hearts, got, safe, time = 0, parts = [];
  var input = { left: false, right: false, jump: false }, jumpBuffer = 0;
  var keys = {}, held = {}, swipeDir = 0;

  function startLevel(n) {
    level = makeLevel(n);
    player = { x: 24, y: 120, w: 10, h: 13, vx: 0, vy: 0, ground: null, coyote: 0, face: 1, inv: 0 };
    safe = { x: 24, y: 120 };
    score = 0; hearts = 5; got = 0; cam = 0; parts = [];
    clearInput();
    state = 'play'; overlay.hidden = true; $('hud').hidden = false; $('controls').hidden = false;
    $('banner').hidden = true;
    document.body.classList.add('playing');
    hud(); fit();
  }
  function hud() {
    $('stats').textContent = 'লেভেল ' + level.n + '  ' + (level.n === 1 ? '💖' : '❤️'.repeat(Math.max(0, hearts))) +
      '  🪙 ' + score + '  ⭐ ' + got + '/' + level.stars.length;
  }
  function hit(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
  function burst(x, y, color) {
    for (var i = 0; i < 8; i++) parts.push({ x: x, y: y, vx: Math.cos(i * 0.785) * 40, vy: Math.sin(i * 0.785) * 40, t: 0.4, c: color });
  }

  function hurt(fell) {
    var p = player;
    if (level.n > 1) hearts--;
    sfx.hurt(); hud();
    if (hearts <= 0) return gameOver();
    p.inv = 1.5;
    if (fell) { p.x = safe.x; p.y = safe.y; p.vx = p.vy = 0; p.ground = null; }
    else p.vy = -150;
  }

  function update(dt) {
    var p = player;
    time += dt;
    level.plats.forEach(function (m) {
      if (!m.moving) return;
      var old = m.x;
      m.x += m.v * dt;
      if (m.x > m.max) { m.x = m.max; m.v = -m.v; }
      if (m.x < m.min) { m.x = m.min; m.v = -m.v; }
      m.dx = m.x - old;
    });
    if (p.ground && p.ground.moving) p.x += p.ground.dx;

    var dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    p.vx = dir * level.speed;
    if (dir) p.face = dir;
    p.coyote = p.ground ? 0.12 : p.coyote - dt;
    jumpBuffer -= dt;
    if (jumpBuffer > 0 && p.coyote > 0) { p.vy = -230; p.coyote = 0; jumpBuffer = 0; p.ground = null; sfx.jump(); }

    p.vy = Math.min(260, p.vy + 600 * dt);
    p.x = Math.max(0, Math.min(level.width - p.w, p.x + p.vx * dt));
    level.plats.forEach(function (q) {
      if (q.moving || !hit(p, q)) return;
      p.x = p.vx > 0 ? q.x - p.w : q.x + q.w;
    });
    var prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    p.ground = null;
    level.plats.forEach(function (q) {
      if (p.vy >= 0 && p.x < q.x + q.w && p.x + p.w > q.x && prevBottom <= q.y + 1 && p.y + p.h >= q.y) {
        p.y = q.y - p.h; p.vy = 0; p.ground = q;
      }
    });
    // চেকপয়েন্ট: স্থির ও নিরাপদ মাটির শুরু
    if (p.ground && !p.ground.moving) safe = { x: p.ground.x + 6, y: p.ground.y - p.h };
    p.inv = Math.max(0, p.inv - dt);
    if (p.y > H + 20) return hurt(true);

    level.coins = level.coins.filter(function (c) {
      if (!hit(p, { x: c.x, y: c.y, w: 8, h: 8 })) return true;
      score += 10; sfx.coin(); burst(c.x + 4, c.y + 4, '#ffd166'); hud(); return false;
    });
    level.stars = level.stars.map(function (st) {
      if (!st.done && hit(p, { x: st.x, y: st.y, w: 11, h: 10 })) {
        st.done = true; got++; score += 50; sfx.star(); burst(st.x + 5, st.y + 5, '#ff8fab'); hud();
      }
      return st;
    });
    for (var i = level.slimes.length - 1; i >= 0; i--) {
      var e = level.slimes[i];
      e.x += e.v * dt;
      if (e.x < e.min) { e.x = e.min; e.v = -e.v; }
      if (e.x > e.max) { e.x = e.max; e.v = -e.v; }
      if (!hit(p, e)) continue;
      if (p.vy > 0 && prevBottom <= e.y + 4) {
        level.slimes.splice(i, 1); p.vy = -170; score += 20; sfx.stomp(); burst(e.x + 6, e.y, '#8ed16f'); hud();
      } else if (!p.inv) { hurt(false); if (state !== 'play') return; }
    }
    if (!p.inv && level.spikes.some(function (k) { return hit(p, k); })) { hurt(false); if (state !== 'play') return; }
    if (hit(p, level.flag)) return win();

    cam = Math.max(0, Math.min(level.width - W, p.x - W * 0.4));
    parts = parts.filter(function (q) { q.x += q.vx * dt; q.y += q.vy * dt; return (q.t -= dt) > 0; });
  }

  /* ---------- আঁকা ---------- */
  function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  function img(i, x, y, flip) {
    x = Math.round(x); y = Math.round(y);
    if (!flip) return ctx.drawImage(i, x, y);
    ctx.save(); ctx.translate(x + i.width, y); ctx.scale(-1, 1); ctx.drawImage(i, 0, 0); ctx.restore();
  }
  function draw() {
    var sky = ['#aee2ff', '#ffd9e8', '#d9d2ff', '#c8f4e0'][level ? (level.n - 1) % 4 : 0];
    rect(0, 0, W, H, sky);
    for (var i = 0; i < 5; i++) {
      var cx = ((i * 90 - cam * 0.2) % 450 + 450) % 450 - 50, cy = 20 + (i % 3) * 18;
      rect(cx, cy, 34, 10, '#fff'); rect(cx + 7, cy - 6, 18, 6, '#fff');
    }
    for (var h = 0; h < 6; h++) {
      var hx = ((h * 80 - cam * 0.5) % 480 + 480) % 480 - 80;
      for (var k = 0; k < 5; k++) rect(hx + k * 8, 150 - k * 8, 80 - k * 16, 40, '#b5e3a1');
    }
    if (!level) { img(hero[Math.floor(time * 3) % 2], 154, 130); rect(0, 143, W, 37, '#c98f62'); rect(0, 143, W, 5, '#7ccf6a'); return; }

    ctx.save(); ctx.translate(-Math.round(cam), 0);
    level.plats.forEach(function (p) {
      if (p.x + p.w < cam || p.x > cam + W) return;
      rect(p.x, p.y, p.w, p.h, p.moving ? '#f4a02c' : '#c98f62');
      rect(p.x, p.y, p.w, p.moving ? 3 : 5, p.moving ? '#ffd166' : '#7ccf6a');
      if (!p.moving) for (var x = p.x + 6; x < p.x + p.w - 4; x += 18) rect(x, p.y + 12, 4, 3, '#a9724c');
    });
    level.spikes.forEach(function (s) {
      for (var i = 0; i < 3; i++) { rect(s.x + i * 4, s.y + 2, 4, 3, '#e5547a'); rect(s.x + i * 4 + 1, s.y, 2, 2, '#e5547a'); }
    });
    var bob = Math.sin(time * 4) * 2;
    level.coins.forEach(function (c) { img(coinImg, c.x, c.y + bob); });
    level.stars.forEach(function (s) { if (!s.done) img(starImg, s.x, s.y - bob); });
    level.slimes.forEach(function (e) { img(slimeImg, e.x, e.y, e.v > 0); });
    var f = level.flag;
    rect(f.x, f.y, 2, f.h, '#2d3561'); rect(f.x + 2, f.y, 14, 9, '#e5547a'); rect(f.x + 6, f.y + 3, 4, 3, '#ffd166');
    var p = player;
    if (!p.inv || Math.floor(time * 12) % 2) img(hero[p.ground && p.vx ? Math.floor(time * 9) % 2 : 0], p.x - 1, p.y, p.face < 0);
    parts.forEach(function (q) { rect(q.x, q.y, 2, 2, q.c); });
    // লেভেল ১-এর ভিজ্যুয়াল গাইড: তীর ও লাফের সংকেত
    if (level.n === 1) {
      level.plats.forEach(function (q, i) {
        if (i === level.plats.length - 1) return;
        var ax = q.x + q.w - 18, ay = q.y - 52 + bob;
        rect(ax + 3, ay, 4, 8, '#e5547a'); rect(ax, ay - 2, 10, 3, '#e5547a'); rect(ax + 2, ay - 5, 6, 3, '#e5547a'); rect(ax + 4, ay - 7, 2, 2, '#e5547a');
      });
    }
    ctx.restore();
  }

  /* ---------- মেনু ---------- */
  function card(html) {
    document.body.classList.remove('playing');
    overlay.innerHTML = '<div class="card">' + html + '</div>';
    overlay.hidden = false;
    $('controls').hidden = true;
    fit();
  }
  function on(id, fn) { var el = $(id); if (el) el.onclick = function () { unlockAudio(); fn(); }; }

  function menu() {
    state = 'menu'; level = null; $('hud').hidden = true;
    card('<h1>Pixel Joy Adventure</h1><p>কয়েন আর তারা কুড়িয়ে পতাকায় পৌঁছাও!</p>' +
      '<div class="row"><button id="play">▶ খেলো</button><button id="pick">🗺 লেভেল</button><button id="snd"></button></div>');
    on('play', function () { startLevel(save.unlocked); });
    on('pick', levelSelect);
    on('snd', function () { toggleMute(); });
    muteLabels();
    Ads.showBanner($('banner')); fit();
  }
  function levelSelect() {
    state = 'select';
    var h = '<h1>লেভেল বেছে নাও</h1><div class="levels">';
    for (var i = 1; i <= LEVELS; i++) {
      h += '<button data-l="' + i + '"' + (i > save.unlocked ? ' disabled' : '') + '>' +
        (i > save.unlocked ? '🔒' : i) + '<small>🏆 ' + (+save.best[i] || 0) + '</small></button>';
    }
    card(h + '</div><button id="home">⬅ ফিরে যাও</button><div id="nativeAd" class="ad-slot" hidden></div>');
    $('banner').hidden = true; fit();
    overlay.querySelectorAll('[data-l]').forEach(function (b) {
      b.onclick = function () { unlockAudio(); startLevel(+b.dataset.l); };
    });
    on('home', menu);
    Ads.showNative($('nativeAd'));
  }
  function record() {
    if (score > (+save.best[level.n] || 0)) save.best[level.n] = score;
  }
  function win() {
    state = 'win'; score += 100; record(); sfx.win();
    if (level.n < LEVELS) save.unlocked = Math.max(save.unlocked, level.n + 1);
    persist(); hud();
    var n = level.n, last = n === LEVELS;
    card('<h1>' + (last ? '🏆 সব লেভেল শেষ!' : '🎉 দারুণ!') + '</h1><p>স্কোর ' + score + ' · তারা ' + got + '/3</p>' +
      '<div class="row">' + (last ? '' : '<button id="next">পরের লেভেল ▶</button>') +
      '<button id="again">↻ আবার</button><button id="home">🏠</button></div>');
    on('next', function () { Ads.maybePopunder(); startLevel(n + 1); });
    on('again', function () { startLevel(n); });
    on('home', menu);
  }
  function gameOver() {
    state = 'over'; record(); persist();
    var n = level.n;
    card('<h1>আবার চেষ্টা করি! 💪</h1><p>স্কোর ' + score + '</p>' +
      '<div class="row"><button id="again">↻ আবার খেলো</button><button id="home">🏠</button></div><div id="nativeAd" class="ad-slot" hidden></div>');
    on('again', function () { startLevel(n); });
    on('home', menu);
    Ads.showNative($('nativeAd'));
  }
  function pause() {
    if (state !== 'play') return;
    state = 'pause'; clearInput();
    card('<h1>⏸ বিরতি</h1><div class="row"><button id="resume">▶ চালাও</button><button id="snd"></button><button id="home">🏠</button></div>');
    on('resume', resume);
    on('snd', function () { toggleMute(); });
    on('home', menu);
    muteLabels();
  }
  function resume() { document.body.classList.add('playing'); $('banner').hidden = true; state = 'play'; overlay.hidden = true; $('controls').hidden = false; fit(); }
  function muteLabels() {
    $('btnMute').textContent = save.muted ? '🔇' : '🔊';
    if ($('snd')) $('snd').textContent = save.muted ? '🔇 শব্দ বন্ধ' : '🔊 শব্দ চালু';
  }
  function toggleMute() { save.muted = !save.muted; persist(); muteLabels(); }

  /* ---------- কন্ট্রোল ---------- */
  function sync() {
    input.left = !!(held.btnLeft || keys.ArrowLeft || keys.KeyA || swipeDir < 0);
    input.right = !!(held.btnRight || keys.ArrowRight || keys.KeyD || swipeDir > 0);
  }
  function clearInput() { keys = {}; held = {}; swipeDir = 0; jumpBuffer = 0; sync(); }
  function jump() { jumpBuffer = 0.14; }

  ['btnLeft', 'btnRight', 'btnJump'].forEach(function (id) {
    var b = $(id);
    b.addEventListener('pointerdown', function (e) {
      e.preventDefault(); unlockAudio(); b.setPointerCapture(e.pointerId); b.classList.add('down');
      if (id === 'btnJump') jump(); else { held[id] = true; sync(); }
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) {
      b.addEventListener(t, function () { b.classList.remove('down'); held[id] = false; sync(); });
    });
  });

  var swipe = null;
  canvas.addEventListener('pointerdown', function (e) {
    unlockAudio();
    if (state !== 'play' || swipe) return;
    swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, jumped: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!swipe || e.pointerId !== swipe.id) return;
    var dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    if (Math.abs(dx) > 24) swipeDir = dx > 0 ? 1 : -1;
    if (!swipe.jumped && dy < -30) { jump(); swipe.jumped = true; }
    if (dy > -10) swipe.jumped = false;
    sync();
  });
  ['pointerup', 'pointercancel'].forEach(function (t) {
    canvas.addEventListener(t, function (e) {
      if (swipe && e.pointerId === swipe.id) { swipe = null; swipeDir = 0; sync(); }
    });
  });

  window.addEventListener('keydown', function (e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0 && state === 'play') e.preventDefault();
    unlockAudio();
    if (e.code === 'Escape' || e.code === 'KeyP') return state === 'pause' ? resume() : pause();
    if (e.code === 'KeyM') return toggleMute();
    if (state !== 'play') return;
    if (!e.repeat && ['Space', 'ArrowUp', 'KeyW'].indexOf(e.code) >= 0) jump();
    keys[e.code] = true; sync();
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; sync(); });
  window.addEventListener('blur', function () { clearInput(); });
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { pause(); if (ac) ac.suspend(); } else if (ac) ac.resume();
  });
  on('btnPause', pause);
  on('btnMute', toggleMute);

  // Android back বাটন (@capacitor/app প্লাগইন থাকলে)
  var cap = window.Capacitor;
  if (cap && cap.Plugins && cap.Plugins.App) {
    cap.Plugins.App.addListener('backButton', function () {
      if (state === 'play') pause();
      else if (state === 'menu') cap.Plugins.App.exitApp();
      else menu();
    });
  }

  /* ---------- সাইজ ও লুপ ---------- */
  function fit() {
    var k = Math.min(stage.clientWidth / W, stage.clientHeight / H);
    canvas.style.width = Math.floor(W * k) + 'px';
    canvas.style.height = Math.floor(H * k) + 'px';
  }
  window.addEventListener('resize', fit);

  var last = 0, acc = 0, STEP = 1 / 120;
  function loop(t) {
    var dt = Math.min(0.1, (t - last) / 1000 || 0); last = t;
    if (state === 'play') {
      acc += dt;
      while (acc >= STEP && state === 'play') { update(STEP); acc -= STEP; }
    } else { acc = 0; if (state === 'menu' || state === 'select') time += dt; }
    draw();
    requestAnimationFrame(loop);
  }

  muteLabels(); menu(); Ads.initSocialBar(); requestAnimationFrame(loop);

  // অটোমেটেড টেস্টের জন্য (?test)
  if (/[?&]test\b/.test(location.search)) {
    window.__pj = { make: makeLevel, start: startLevel, update: update, input: input, jump: jump,
      get: function () { return { state: state, player: player, level: level, hearts: hearts }; },
      snap: function () { return { l: JSON.stringify(level), p: JSON.stringify(player, function (k, v) { return k === 'ground' ? level.plats.indexOf(v) : v; }), h: hearts }; },
      load: function (s) { level = JSON.parse(s.l); player = JSON.parse(s.p); player.ground = level.plats[player.ground] || null; hearts = s.h; state = 'play'; } };
  }
})();
