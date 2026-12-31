/* Pizza Punch DOM UI. Gameplay, saves, audio, and canvas sprites stay in index.html. */
(function () {
  "use strict";
  if (!window.PP) return;

  var uiOn = true;
  var lastState = "";
  var lastHud = "";
  var fadeT = 0;
  var stick = { id: null, ox: 0, oy: 0 };
  var held = { punch: 0, kick: 0, throw: 0, spin: 0, pick: 0 };

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function pressify(node) {
    var down = function () { node.classList.add("pp-press"); };
    var up = function () { node.classList.remove("pp-press"); };
    node.addEventListener("pointerdown", down);
    node.addEventListener("pointerup", up);
    node.addEventListener("pointerleave", up);
    node.addEventListener("pointercancel", up);
  }
  function btn(label, cls, fn) {
    var b = el("button", "pp-btn" + (cls ? " " + cls : ""), label);
    b.type = "button";
    pressify(b);
    b.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      try { if (typeof beep === "function") beep(500, 0.04); } catch (err) {}
      fn(e);
    });
    return b;
  }
  function show(node, on) {
    if (!node) return;
    node.classList.toggle("pp-on", !!on);
    node.setAttribute("aria-hidden", on ? "false" : "true");
  }
  function stars(n) {
    n = n || 0;
    return "<b>★</b>".repeat(n) + "<span>★</span>".repeat(Math.max(0, 3 - n));
  }
  function isTouch() {
    return ("ontouchstart" in window) || navigator.maxTouchPoints > 0;
  }
  function paused() {
    try { return typeof UIK !== "undefined" && !!UIK.paused; } catch (e) { return false; }
  }
  function cutOn() {
    return typeof CUT !== "undefined" && CUT;
  }

  var root = el("div");
  root.id = "pp-ui";
  root.innerHTML =
    '<div id="pp-fade"></div>' +
    '<section id="pp-title" class="pp-screen" aria-hidden="true"></section>' +
    '<section id="pp-story" class="pp-screen" aria-hidden="true"></section>' +
    '<section id="pp-hud" class="pp-screen pp-pass" aria-hidden="true"></section>' +
    '<section id="pp-touch" class="pp-screen pp-pass" aria-hidden="true"></section>' +
    '<section id="pp-pause" class="pp-screen" aria-hidden="true"></section>' +
    '<section id="pp-settings" class="pp-screen" aria-hidden="true"></section>' +
    '<section id="pp-shop" class="pp-screen" aria-hidden="true"></section>' +
    '<section id="pp-results" class="pp-screen pp-results" aria-hidden="true"></section>';
  document.body.appendChild(root);

  var titleEl = $("pp-title");
  var storyEl = $("pp-story");
  var hudEl = $("pp-hud");
  var touchEl = $("pp-touch");
  var pauseEl = $("pp-pause");
  var settingsEl = $("pp-settings");
  var shopEl = $("pp-shop");
  var resultsEl = $("pp-results");
  var fadeEl = $("pp-fade");

  function layout() {
    var w = innerWidth, h = innerHeight;
    var portrait = h > w && w <= 900;
    var landscape = w >= h;
    document.body.classList.toggle("pp-portrait", portrait);
    document.body.classList.toggle("pp-landscape", landscape && w <= 1100);
    document.body.classList.toggle("pp-desktop", w > 1100 && landscape);
    document.body.classList.toggle("pp-play", PP.state === "play");
    document.body.dataset.ppState = PP.state || "";
    document.body.dataset.ppPaused = paused() ? "1" : "0";

    var C = document.getElementById("c");
    if (!C) return;
    var cs = getComputedStyle(document.body);
    var vv = window.visualViewport;
    var iw = (vv && vv.width) || innerWidth;
    var ih = (vv && vv.height) || innerHeight;
    var aw = Math.max(1, iw);
    var ah = Math.max(1, ih);
    var topPad = 0, botPad = 0;
    C.style.position = "relative";
    C.style.left = "";
    C.style.top = "";
    C.style.transform = "";
    C.style.zIndex = "1";
    if (portrait && PP.state === "play" && !paused() && !cutOn()) {
      topPad = 148;
      botPad = 188;
    } else if (portrait && (PP.state === "title" || PP.state === "story" || PP.state === "settings" || PP.state === "shop" || PP.state === "win" || PP.state === "over")) {
      var cover = Math.max(aw / 480, ah / 270);
      C.style.position = "fixed";
      C.style.left = ((aw - 480 * cover) / 2) + "px";
      C.style.top = ((ah - 270 * cover) / 2) + "px";
      C.style.width = 480 * cover + "px";
      C.style.height = 270 * cover + "px";
      C.style.margin = "0";
      C.style.zIndex = "0";
      C.style.display = "block";
      return;
    }
    var boxH = Math.max(1, ah - topPad - botPad);
    var r = Math.min(aw / 480, boxH / 270);
    C.style.width = 480 * r + "px";
    C.style.height = 270 * r + "px";
    var gap = portrait && PP.state === "play" ? 8 : (boxH - 270 * r) / 2;
    C.style.margin = (topPad + gap) + "px auto 0";
    C.style.display = "block";
  }

  function renderTitle() {
    var tg = (SV && SV.tag) || "";
    var tut = !SV.tutDone;
    var maxL = SV.maxLevel || 1;
    var dl = SV.daily || {};
    var streak = (dl.last && typeof todayKey === "function" && (dl.last === todayKey() || dl.last === yKey())) ? dl.streak : 0;
    var nd = 0;
    try { var D = DCH.ensure(); nd = D.L.filter(function (c) { return !c.done; }).length; } catch (e) {}
    titleEl.innerHTML = "";
    var top = el("div", "pp-top");
    var tagBtn = btn(tg || "SET TAG", "ghost sm", function () { tagForm(); });
    var right = el("div", "pp-top");
    right.appendChild(el("div", "pp-chip", "<b>$" + (SV.bank || 0) + "</b>"));
    var gear = el("button", "pp-iconbtn", "⚙");
    gear.type = "button";
    gear.setAttribute("aria-label", "Settings");
    pressify(gear);
    gear.onclick = function () { PP.state = "settings"; };
    right.appendChild(gear);
    top.appendChild(tagBtn);
    top.appendChild(right);

    var hero = el("div", "pp-hero");
    hero.appendChild(el("div", "pp-logo", '<span class="a">PIZZA</span><span class="b">PUNCH!</span>'));
    hero.appendChild(el("p", "pp-tagline", "Fight off the munchie mob. Deliver it hot."));

    var card = el("div", "pp-card pp-playcard");
    var row = el("div", "pp-levelrow");
    row.appendChild(btn("◀", "plum", function () { lvl = Math.max(1, lvl - 1); renderTitle(); }));
    var lab = el("div");
    lab.innerHTML = '<div class="pp-levelname">' + (tut ? "TUTORIAL" : "DELIVERY " + lvl) + '</div><div class="pp-stars">' + stars(SV.rating[lvl] || 0) + "</div>";
    row.appendChild(lab);
    var next = btn("▶", "plum", function () { lvl = Math.min(maxL, lvl + 1); renderTitle(); });
    next.disabled = lvl >= maxL;
    row.appendChild(next);
    card.appendChild(row);
    card.appendChild(btn(tut ? "▶  START TUTORIAL" : "▶  PLAY", "pp-play", function () {
      if (SV.tutDone) startGame(); else startTutorial();
    }));
    var modes = el("div", "pp-modes");
    modes.appendChild(btn("RUSH HOUR", "plum sm", function () { startRush(); }));
    modes.appendChild(btn("BOSS RUSH", "sm", function () { startBossRush(); }));
    modes.appendChild(btn(streak ? "DAILY 🔥" + streak : "DAILY", "gold sm", function () { startDaily(); }));
    card.appendChild(modes);
    hero.appendChild(card);

    var nav = el("nav", "pp-nav");
    var items = [
      ["🛍", "SHOP", function () { openSnackStop(false); }],
      ["☺", "DRIVERS", function () { PP.state = "drivers"; }],
      ["☑", "TASKS", function () { PP.state = "tasks"; }, nd ? String(nd) : ""],
      ["▣", "PASS", function () { PP.state = "pass"; }],
      ["★", "BADGES", function () { PP.state = "ach"; }],
      ["🏆", "SCORES", function () { PP.state = "board"; }],
      ["🍕", "TOPPINGS", function () { PP.state = "htops"; }]
    ];
    items.forEach(function (it) {
      var b = el("button", "", '<span class="ic">' + it[0] + "</span><span>" + it[1] + "</span>");
      b.type = "button";
      if (it[3]) b.appendChild(el("span", "bdg", it[3]));
      pressify(b);
      b.onclick = function () { it[2](); };
      nav.appendChild(b);
    });

    titleEl.appendChild(top);
    titleEl.appendChild(hero);
    titleEl.appendChild(nav);
  }

  function renderStory() {
    storyEl.innerHTML = "";
    var card = el("div", "pp-card pp-storycard");
    var si = ((lvl - 1) % STORIES.length);
    var s = DAILY ? { t: "DAILY RUSH", b: "Today: " + DAILY.mod.n + ". Same route for everyone.", q: "Same pie, new day." } : STORIES[si];
    var who = ((typeof DRV === "function" && DRV(PP.P)) || { n: "TONY CRUST" }).n;
    var body = (s.b || "").replace("{C}", (typeof custOf === "function" ? custOf().name : "the customer"));
    card.appendChild(el("div", "pp-kicker", DAILY ? "DAILY RUSH" : "DELIVERY #" + lvl));
    card.appendChild(el("h2", "", s.t));
    card.appendChild(el("p", "", body));
    card.appendChild(el("div", "pp-quote", '"' + s.q + '" — ' + who));
    var meta = el("div", "pp-meta");
    if (LV) meta.appendChild(el("span", "", (LV.tod || "night").toUpperCase() + (LV.wx && LV.wx !== "clear" ? " · " + LV.wx.toUpperCase() : " · CLEAR")));
    try { var cu = custOf(); meta.appendChild(el("span", "", cu.name)); } catch (e) {}
    card.appendChild(meta);
    var tops = el("div", "pp-tops");
    (SV.tops || ["cheese"]).forEach(function () {});
    if (typeof TOPS !== "undefined") {
      TOPS.forEach(function (tp) {
        var b = el("button");
        b.type = "button";
        b.style.background = tp.col;
        b.title = tp.n;
        if ((SV.top || "cheese") === tp.id) b.className = "on";
        b.onclick = function () {
          var own = (SV.tops || ["cheese"]).includes(tp.id);
          if (!own) {
            if (SV.bank < tp.c) { toast = "Need $" + (tp.c - SV.bank) + " more for " + tp.n; toastT = 90; return; }
            SV.bank -= tp.c; SV.tops = SV.tops || ["cheese"]; SV.tops.push(tp.id);
          }
          SV.top = tp.id; save(); reset(); renderStory();
        };
        tops.appendChild(b);
      });
      card.appendChild(el("div", "pp-kicker", "TOPPING"));
      card.appendChild(tops);
    }
    card.appendChild(btn("LET'S ROLL ▶", "pp-play", function () { beginPlay(); }));
    storyEl.appendChild(card);
  }

  function ensureHud() {
    if (hudEl.dataset.ready) return;
    hudEl.dataset.ready = "1";
    hudEl.innerHTML =
      '<div class="pp-hudtop">' +
        '<div class="pp-hudcard" id="pp-hpbox"><div class="pp-name"><i></i><span id="pp-dname">TONY</span></div><div class="pp-bar"><b id="pp-hp"></b></div><div class="pp-bar heat"><b id="pp-heat"></b></div><button type="button" class="pp-btn ghost sm pp-snack" id="pp-snack">SNACK</button></div>' +
        '<div class="pp-hudcard pp-hudmid"><div class="pp-mins" id="pp-mins">30 MIN</div><div class="pp-sub" id="pp-where">DOWNTOWN</div><div class="pp-bar meter"><b id="pp-meter"></b></div><div class="lbl" id="pp-splab">SPECIAL</div></div>' +
        '<div class="pp-hudcard"><div class="pp-score" id="pp-score">$0  0</div><div class="pp-ammo"><span id="pp-stars">★ x0</span><span id="pp-soda">◉ x0</span><button type="button" class="pp-btn ghost sm" id="pp-swap">SWAP</button></div></div>' +
      "</div>" +
      '<div class="pp-combo" id="pp-combo"></div>';
    $("pp-snack").onclick = function (e) { e.stopPropagation(); useSnack(); };
    $("pp-swap").onclick = function (e) { e.stopPropagation(); swap(); };
    var pause = el("button", "pp-pause", "❚❚");
    pause.type = "button";
    pause.id = "pp-pausebtn";
    pause.setAttribute("aria-label", "Pause");
    pause.onclick = function (e) { e.stopPropagation(); if (typeof togglePause === "function") togglePause(); };
    hudEl.appendChild(pause);
  }

  function syncHud() {
    if (PP.state !== "play" || !PP.P) return;
    ensureHud();
    var P = PP.P;
    var hp = Math.max(0, Math.min(1, P.hp / P.maxhp));
    var heat = LV ? Math.max(0, timeLeft / LV.time) : 1;
    var mins = Math.ceil(heat * 30);
    var key = [P.hp, P.maxhp, timeLeft | 0, coinN, score, P.stars, P.soda, P.snacks, P.combo, P.meter, P.weap, paused(), RUSH && RUSH.w].join("|");
    if (key === lastHud) return;
    lastHud = key;
    var drv = (typeof DRV === "function" ? DRV(P) : { n: "TONY", id: "tony" });
    $("pp-dname").textContent = (drv.id === "sal" ? "SAL" : (drv.n || "TONY").split(" ")[0]);
    $("pp-hp").style.width = (hp * 100) + "%";
    $("pp-hp").style.background = hp > 0.3 ? "linear-gradient(90deg,#1fbf4a,#7dff9a)" : "linear-gradient(90deg,#c01820,#ff6a5a)";
    $("pp-heat").style.width = (heat * 100) + "%";
    if (typeof RUSH !== "undefined" && RUSH) {
      $("pp-mins").textContent = "WAVE " + RUSH.w;
      $("pp-where").textContent = "RUSH HOUR";
    } else {
      $("pp-mins").textContent = mins + " MIN";
      $("pp-mins").classList.toggle("low", mins < 8);
      $("pp-where").textContent = (((TH && TH.n) || "DOWNTOWN").toUpperCase()) + "  ·  LV " + lvl;
    }
    $("pp-score").textContent = "$" + coinN + "   " + Math.round(score);
    $("pp-stars").textContent = "★ x" + P.stars;
    $("pp-soda").textContent = "◉ x" + P.soda;
    $("pp-stars").style.color = P.weap === "star" ? "#ffd23a" : "#777";
    $("pp-soda").style.color = P.weap === "soda" ? "#2fe0d0" : "#777";
    $("pp-meter").style.width = (P.meter || 0) + "%";
    $("pp-splab").textContent = P.meter >= 100 ? "TORNADO READY!" : "SPECIAL";
    var combo = $("pp-combo");
    if (P.combo > 1) {
      combo.textContent = "x" + P.combo + " COMBO";
      combo.classList.add("on");
    } else combo.classList.remove("on");
    var snack = $("pp-snack");
    snack.style.display = (BAG[SV.bag] && BAG[SV.bag].sn) ? "" : "none";
    snack.textContent = "SNACK  " + (P.snacks || 0);
  }

  function setHold(name, on) {
    held[name] = on ? 1 : 0;
    if (typeof T !== "undefined") T[name] = on ? 1 : 0;
  }
  function bindHold(node, name) {
    var down = function (e) {
      e.preventDefault(); e.stopPropagation();
      node.classList.add("pp-press");
      setHold(name, 1);
      try { if (typeof bufHit === "function") bufHit(name === "spin" ? "spin" : name); } catch (err) {}
    };
    var up = function (e) {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      node.classList.remove("pp-press");
      setHold(name, 0);
    };
    node.addEventListener("pointerdown", down);
    node.addEventListener("pointerup", up);
    node.addEventListener("pointercancel", up);
    node.addEventListener("pointerleave", up);
  }

  function ensureTouch() {
    if (touchEl.dataset.ready) return;
    touchEl.dataset.ready = "1";
    var zone = el("div", "pp-stickzone");
    var base = el("div", "pp-stick");
    var knob = el("div", "pp-knob");
    zone.appendChild(base);
    zone.appendChild(knob);
    var actions = el("div", "pp-actions");
    var map = [
      ["punch", "PUNCH"],
      ["kick", "KICK"],
      ["throw", "THROW"],
      ["spin", "JUMP"],
      ["pick", "PICK"]
    ];
    map.forEach(function (m) {
      var b = el("button", "pp-act " + m[0] + (m[0] === "spin" ? " jump" : ""), m[1]);
      b.type = "button";
      b.dataset.act = m[0];
      bindHold(b, m[0]);
      actions.appendChild(b);
    });
    touchEl.appendChild(zone);
    touchEl.appendChild(actions);

    function placeStick(x, y) {
      base.style.left = x + "px";
      base.style.top = y + "px";
      knob.style.left = x + "px";
      knob.style.top = y + "px";
    }
    function moveStick(x, y) {
      var dx = x - stick.ox, dy = y - stick.oy, m = Math.hypot(dx, dy);
      var c = Math.min(m, 36);
      var kx = m ? stick.ox + dx / m * c : stick.ox;
      var ky = m ? stick.oy + dy / m * c : stick.oy;
      knob.style.left = kx + "px";
      knob.style.top = ky + "px";
      if (m < 6) { T.jx = T.jy = 0; }
      else { T.jx = dx / m * c / 36; T.jy = dy / m * c / 36; }
    }
    zone.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      stick.id = e.pointerId;
      stick.ox = e.clientX;
      stick.oy = e.clientY;
      T.jid = 1;
      placeStick(e.clientX, e.clientY);
      zone.setPointerCapture(e.pointerId);
    });
    zone.addEventListener("pointermove", function (e) {
      if (stick.id !== e.pointerId) return;
      moveStick(e.clientX, e.clientY);
    });
    var end = function (e) {
      if (stick.id !== e.pointerId) return;
      stick.id = null;
      T.jid = null; T.jx = T.jy = 0;
      base.style.left = "28%";
      base.style.top = "62%";
      knob.style.left = "28%";
      knob.style.top = "62%";
    };
    zone.addEventListener("pointerup", end);
    zone.addEventListener("pointercancel", end);
    placeStick(zone.clientWidth * 0.38 || 80, zone.clientHeight * 0.62 || 160);
  }

  function syncTouch() {
    if (!isTouch() || PP.state !== "play" || paused() || cutOn()) return;
    ensureTouch();
    var jump = touchEl.querySelector(".jump, .spin");
    var pick = touchEl.querySelector(".pick");
    var kick = touchEl.querySelector(".kick");
    var thr = touchEl.querySelector(".throw");
    if (jump && PP.P) {
      var ready = PP.P.meter >= 100;
      jump.textContent = ready ? "TORNADO" : "JUMP";
      jump.classList.toggle("ready", ready);
    }
    if (kick && PP.P && PP.P.bike && typeof RIDES !== "undefined") kick.textContent = RIDES[PP.P.bike].k || "KICK";
    else if (kick) kick.textContent = "KICK";
    if (thr && PP.P) thr.textContent = (PP.P.wpn || PP.P.carry) ? "TOSS" : "THROW";
    if (pick) {
      var on = false;
      try { on = !!pickTarget(); } catch (e) {}
      pick.classList.toggle("on", on);
    }
  }

  function renderPause() {
    pauseEl.innerHTML = "";
    var card = el("div", "pp-card pp-modal");
    card.appendChild(el("h2", "", "PAUSED"));
    card.appendChild(btn("▶  RESUME", "", function () { UIK.paused = false; }));
    card.appendChild(btn("RESTART", "plum", function () {
      UIK.paused = false;
      if (TUT) { startTutorial(); return; }
      if (typeof RUSH !== "undefined" && RUSH && RUSH.boss) { startBossRush(); return; }
      if (typeof RUSH !== "undefined" && RUSH) { startRush(); return; }
      if (DAILY) { startDaily(); return; }
      startGame();
    }));
    card.appendChild(btn("QUIT TO MENU", "plum", function () {
      UIK.paused = false; TUT = null; if (typeof RUSH !== "undefined") RUSH = null; DAILY = null; PP.state = "title";
    }));
    var row = el("div", "row");
    row.appendChild(btn("HAPTICS " + (SV.hap === false ? "OFF" : "ON"), SV.hap === false ? "ghost" : "mint", function () {
      SV.hap = SV.hap === false; save(); renderPause();
    }));
    row.appendChild(btn("MUSIC " + (musicOn ? "ON" : "OFF"), musicOn ? "mint" : "ghost", function () {
      musicOn = !musicOn; renderPause();
    }));
    card.appendChild(row);
    pauseEl.appendChild(card);
  }

  function renderSettings() {
    settingsEl.innerHTML = "";
    var v = SV.vol || (SV.vol = { m: 0.7, s: 0.8 });
    var card = el("div", "pp-card pp-modal");
    card.appendChild(el("h2", "", "SETTINGS"));
    [["MUSIC", "m"], ["SOUND FX", "s"]].forEach(function (pair) {
      var row = el("div", "pp-setrow");
      row.appendChild(el("label", "", pair[0]));
      var inp = el("input");
      inp.type = "range"; inp.min = "0"; inp.max = "1"; inp.step = "0.01"; inp.value = String(v[pair[1]]);
      inp.oninput = function () {
        v[pair[1]] = +inp.value; applyVol(); save();
        if (pair[1] === "s") { try { beep(600, 0.08); } catch (e) {} }
      };
      row.appendChild(inp);
      card.appendChild(row);
    });
    var grid = el("div", "pp-grid2");
    grid.appendChild(btn("HAPTICS " + (SV.hap === false ? "OFF" : "ON"), SV.hap === false ? "ghost" : "mint", function () {
      SV.hap = SV.hap === false; save(); if (SV.hap !== false) haptic("kick"); renderSettings();
    }));
    grid.appendChild(btn("SHAKE " + (SV.noShake ? "OFF" : SV.lowShake ? "LOW" : "FULL"), "mint", function () {
      if (SV.noShake) { SV.noShake = false; SV.lowShake = false; }
      else if (SV.lowShake) SV.noShake = true;
      else SV.lowShake = true;
      save(); renderSettings();
    }));
    grid.appendChild(btn("GRAPHICS " + (HQ() ? "HI" : "LO"), "mint", function () { setQ(HQ() ? "LO" : "HI"); renderSettings(); }));
    grid.appendChild(btn(fb && fb().user ? "ONLINE ON" : "SIGN IN", "plum", function () { PP.state = "account"; }));
    card.appendChild(grid);
    card.appendChild(btn("REPLAY TUTORIAL", "gold", function () { startTutorial(); }));
    card.appendChild(btn("RESET DATA", "plum", function () { resetData(); }));
    card.appendChild(btn("◀  BACK", "ghost", function () { PP.state = "title"; }));
    settingsEl.appendChild(card);
  }

  function renderShop() {
    shopEl.innerHTML = "";
    var card = el("div", "pp-card pp-modal");
    var head = el("div", "pp-top");
    head.appendChild(el("h2", "", "SNACK STOP"));
    head.appendChild(el("div", "pp-chip", "<b>$" + SV.bank + "</b>"));
    card.appendChild(head);
    var tabs = el("div", "pp-tabs");
    TABS.forEach(function (t, i) {
      tabs.appendChild(btn(t, shopTab === i ? "" : "plum sm", function () { shopTab = i; renderShop(); }));
    });
    card.appendChild(tabs);
    var rows = el("div", "pp-shoprows");
    shopRows().forEach(function (r, i) {
      var row = el("div", "pp-shoprow");
      var left = el("div");
      left.innerHTML = "<b>" + r.n + "</b><small>" + (r.info || "") + "</small>";
      row.appendChild(left);
      var label = r.label || (r.c == null ? "MAX" : "$" + r.c);
      row.appendChild(btn(String(label), r.c === 0 ? "mint sm" : "gold sm", function () { shopBuy(i); renderShop(); }));
      rows.appendChild(row);
    });
    card.appendChild(rows);
    if (shopMsgT > 0) card.appendChild(el("p", "", shopMsg));
    var foot = el("div", "row");
    foot.appendChild(btn("◀ MENU", "ghost", function () { closeSnackStop(); }));
    foot.appendChild(btn("DELIVER! ▶", "", function () { shopDeliver(); }));
    card.appendChild(foot);
    shopEl.appendChild(card);
  }

  function resultAction(kind) {
    if (kind === "shop") openSnackStop(PP.state === "win" && !DAILY);
    else if (kind === "menu") PP.state = "title";
    else if (kind === "next") {
      if (DAILY) { startDaily(); return; }
      if (PP.state === "win") lvl = Math.min(SV.maxLevel, lvl + 1);
      startGame();
    }
  }

  function renderResults() {
    var win = PP.state === "win";
    resultsEl.innerHTML = "";
    resultsEl.id = "pp-results";
    resultsEl.classList.add("pp-results");
    var card = el("div", "pp-card pp-modal");
    var head = el("div", "pp-resulthead " + (win ? "win" : "lose"));
    head.appendChild(el("h2", "", win ? "DELIVERED!" : "GAME OVER"));
    if (!win && typeof msg === "string") head.appendChild(el("p", "", msg));
    if (win) head.appendChild(el("div", "pp-stars", stars(rating || 0)));
    if (win && PP.P && PP.P.grade) head.appendChild(el("div", "pp-kicker", "GRADE " + PP.P.grade + (PP.P.newBest ? "  ·  NEW BEST" : "")));
    card.appendChild(head);
    var tiles = el("div", "pp-tiles");
    var P = PP.P || {};
    var items = win
      ? [["TIP", "$" + (tip || 0)], ["COINS", "$" + (coinN || 0)], ["BANKED", "$" + (P.earned || 0)]]
      : [["COINS KEPT", "$" + (coinN || 0)], ["BANKED", "$" + (P.earned || 0)], ["SCORE", String(score || 0)]];
    items.forEach(function (it) {
      tiles.appendChild(el("div", "pp-tile", "<small>" + it[0] + "</small><b>" + it[1] + "</b>"));
    });
    card.appendChild(tiles);
    card.appendChild(el("p", "pp-sub", "SCORE " + Math.round(score) + "   ·   COMBO " + (P.maxCombo || 0) + "x   ·   BEST " + Math.round(SV.best) + "   ·   BANK $" + SV.bank));
    if (hsPending) {
      var tg = (SV && SV.tag) || "";
      card.appendChild(el("p", "", "NEW TOP-10 SCORE!"));
      var row = el("div", "row");
      row.appendChild(btn(tg || "TAP TO TYPE", "plum", function () { tagForm(); }));
      row.appendChild(btn("SAVE", "", function () { if (SV.tag) saveScore(); else tagForm(saveScore); renderResults(); }));
      card.appendChild(row);
    } else {
      var row2 = el("div", "row");
      row2.appendChild(btn("SHOP", "mint", function () { resultAction("shop"); }));
      row2.appendChild(btn(win ? "NEXT ▶" : "RETRY", "", function () { resultAction("next"); }));
      row2.appendChild(btn("MENU", "plum", function () { resultAction("menu"); }));
      card.appendChild(row2);
    }
    var mount = el("div", "pp-iap-mount");
    mount.id = "pp-iap-mount";
    card.appendChild(mount);
    resultsEl.appendChild(card);
  }

  function hideCanvasUi() {
    if (!uiOn) return;
    if (typeof drawHUD === "function" && !drawHUD._pp) {
      var _h = drawHUD;
      drawHUD = function () { if (uiOn && PP.state === "play") return; return _h(); };
      drawHUD._pp = 1;
    }
    if (typeof drawTouch === "function" && !drawTouch._pp) {
      var _t = drawTouch;
      drawTouch = function () { if (uiOn) return; return _t(); };
      drawTouch._pp = 1;
    }
    if (typeof drawPause === "function" && !drawPause._pp) {
      var _p = drawPause;
      drawPause = function () {
        if (!uiOn) return _p();
        if (PP.state === "play" && !paused() && !COOP) {
          /* pause button is DOM */
        }
      };
      drawPause._pp = 1;
    }
    if (typeof drawTitle === "function" && !drawTitle._pp) {
      var _ti = drawTitle;
      drawTitle = function () {
        if (!uiOn) return _ti();
        camX = (frame * 0.6) % 2000;
        TH = THEMES[(lvl - 1) % THEMES.length];
        drawBG(); vignette();
        drawTony(78, H - 28, { face: 1, hp: 1, maxhp: 1, bike: curRide(), mv: 0 }, 1.7);
      };
      drawTitle._pp = 1;
    }
    if (typeof drawStory === "function" && !drawStory._pp) {
      var _s = drawStory;
      drawStory = function () {
        if (!uiOn) return _s();
        camX = (frame * 0.3) % 300 + 200;
        drawBG(); vignette();
      };
      drawStory._pp = 1;
    }
    if (typeof drawSettings === "function" && !drawSettings._pp) {
      var _se = drawSettings;
      drawSettings = function () {
        if (!uiOn) return _se();
        camX = (frame * 0.3) % 300;
        drawBG(); vignette();
      };
      drawSettings._pp = 1;
    }
    if (typeof drawShop === "function" && !drawShop._pp) {
      var _sh = drawShop;
      drawShop = function () {
        if (!uiOn) return _sh();
        camX = 300 + frame * 0.2; TH = THEMES[0]; drawBG();
        X.fillStyle = "rgba(8,5,22,.55)"; X.fillRect(0, 0, W, H);
      };
      drawShop._pp = 1;
    }
    if (typeof drawEnd === "function" && !drawEnd._pp) {
      var _e = drawEnd;
      drawEnd = function () {
        if (typeof CUT !== "undefined" && CUT && CUT.kind === "deliv") return _e();
        if (!uiOn) return _e();
        X.fillStyle = "rgba(6,3,16,.55)"; X.fillRect(0, 0, W, H);
      };
      drawEnd._pp = 1;
    }
    if (typeof drawGradeBadge === "function" && !drawGradeBadge._pp) {
      var _g = drawGradeBadge;
      drawGradeBadge = function () { if (uiOn) return; return _g(); };
      drawGradeBadge._pp = 1;
    }
    if (typeof drawTut === "function" && !drawTut._pp) {
      var _tu = drawTut;
      drawTut = function () { if (uiOn) return; return _tu(); };
      drawTut._pp = 1;
    }
  }

  function syncScreens() {
    var st = PP.state;
    var play = st === "play";
    var pz = play && paused();
    show(titleEl, st === "title");
    show(storyEl, st === "story");
    show(hudEl, play && !cutOn());
    show(touchEl, play && isTouch() && !pz && !cutOn());
    show(pauseEl, pz);
    show(settingsEl, st === "settings");
    show(shopEl, st === "shop");
    var resultsReady = (st === "win" || st === "over") && !(typeof CUT !== "undefined" && CUT && CUT.kind === "deliv");
    show(resultsEl, resultsReady);
    if (st !== lastState) {
      fadeEl.classList.add("on");
      fadeT = 8;
      lastState = st;
      lastHud = "";
      if (st === "title") renderTitle();
      if (st === "story") renderStory();
      if (st === "settings") renderSettings();
      if (st === "shop") renderShop();
      if (resultsReady) renderResults();
      if (pz) renderPause();
      layout();
      try {
        window.dispatchEvent(new CustomEvent("pizza-punch-state", { detail: { state: st, paused: pz, win: st === "win", over: st === "over" } }));
      } catch (e) {}
    } else if (pz && !pauseEl.dataset.shown) {
      renderPause();
    }
    pauseEl.dataset.shown = pz ? "1" : "";
    if (resultsReady && resultsEl.dataset.st !== st + (hsPending ? "1" : "0") + (CUT ? "c" : "")) {
      resultsEl.dataset.st = st + (hsPending ? "1" : "0") + (CUT ? "c" : "");
      renderResults();
    }
    if (st === "shop") {
      if (shopMsgT > 0) shopMsgT--;
      var shopKey = String(SV.bank) + shopTab + (shopMsgT > 0 ? shopMsg : "");
      if (shopEl.dataset.bank !== shopKey) {
        shopEl.dataset.bank = shopKey;
        renderShop();
      }
    }
    if (st === "title" && titleEl.dataset.k !== String(SV.bank) + lvl + (SV.tag || "") + SV.tutDone) {
      titleEl.dataset.k = String(SV.bank) + lvl + (SV.tag || "") + SV.tutDone;
      renderTitle();
    }
    if (play && typeof TUT !== "undefined" && TUT) {
      ensureHud();
      var skip = $("pp-tutskip");
      if (!skip) {
        skip = btn("SKIP TUTORIAL", "ghost sm", function () { finishTut(true); });
        skip.id = "pp-tutskip";
        skip.style.pointerEvents = "auto";
        skip.style.alignSelf = "center";
        hudEl.appendChild(skip);
      }
      skip.style.display = "";
    } else if ($("pp-tutskip")) $("pp-tutskip").style.display = "none";
    if (fadeT > 0) { fadeT--; if (fadeT <= 0) fadeEl.classList.remove("on"); }
    if (play) { syncHud(); syncTouch(); }
  }

  hideCanvasUi();

  var _fit = typeof fit === "function" ? fit : null;
  fit = function () { layout(); };
  addEventListener("resize", layout);
  if (window.visualViewport) {
    visualViewport.addEventListener("resize", layout);
    visualViewport.addEventListener("scroll", layout);
  }

  var _draw = draw;
  draw = function () {
    _draw();
    if (uiOn) syncScreens();
  };

  window.PP_LIFECYCLE = {
    pause: function (reason) {
      try {
        if (PP.state === "play" && typeof UIK !== "undefined") UIK.paused = true;
        if (typeof holdAudio === "function") holdAudio();
      } catch (e) {}
    },
    resume: function (reason) {
      try {
        if (typeof releaseAudio === "function") releaseAudio();
        if (reason === "ad" && typeof UIK !== "undefined" && PP.state === "play") UIK.paused = false;
      } catch (e) {}
    }
  };

  window.PP_UI = {
    layout: layout,
    sync: syncScreens,
    renderTitle: renderTitle
  };

  layout();
  syncScreens();
})();
