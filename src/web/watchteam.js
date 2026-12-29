/* Watch Team - injected into jellyfin-web by the Watch Team plugin. */
(function () {
    'use strict';
    if (window.__watchTeam) { return; }
    window.__watchTeam = true;

    var SCRIPT_URL = document.currentScript && document.currentScript.src;

    function svg(path, size) { return '<svg width="' + (size || 22) + '" height="' + (size || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>'; }
    var ICON = {
        team: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.4A6.5 6.5 0 0 1 21.5 20"/>'),
        close: svg('<path d="M6 6l12 12M18 6 6 18"/>', 18),
        back: svg('<path d="M15 5l-7 7 7 7"/>', 18),
        chat: svg('<path d="M21 12a8 8 0 0 1-8 8H4l2-3.5A8 8 0 1 1 21 12z"/>'),
        send: svg('<path d="M4 12h15M13 6l6 6-6 6"/>', 18),
        play: svg('<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>', 26),
        pause: svg('<path d="M8 5v14M16 5v14" stroke-width="4"/>', 26),
        volume: svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'),
        muted: svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>'),
        cc: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 10.5a2 2 0 1 0 0 3M17 10.5a2 2 0 1 0 0 3"/>'),
        mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>'),
        micOff: svg('<path d="M9 9.5V11a3 3 0 0 0 4.6 2.5M15 10.5V6a3 3 0 0 0-5.7-1.3M5.5 11.5a6.5 6.5 0 0 0 10.6 5M18.5 11.5a6.4 6.4 0 0 1-.6 2.7M12 18v3M4 4l16 16"/>'),
        full: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
        leave: svg('<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>')
    };
    var CSS = [
        '.wt{--wt-accent:var(--jf-palette-primary-main,#00a4dc);color:#f2eff0;font-family:inherit;box-sizing:border-box;font-size:14px;line-height:1.4}',
        '.wt *{box-sizing:border-box}',
        '.wt-ico{display:inline-flex;line-height:0}',
        '#wt-btn{position:relative;color:inherit;overflow:visible!important;contain:none!important}',
        '.MuiToolbar-root #wt-btn{display:inline-flex!important;align-items:center;justify-content:center;width:48px!important;height:48px!important;padding:0!important;margin:0!important;border:0;border-radius:50%;background:transparent;cursor:pointer}',
        '.MuiToolbar-root #wt-btn:hover{background:rgba(255,255,255,.08)}',
        '.osdHeader #wt-btn{display:none!important}',
        '#wt-btn i{position:absolute;right:8px;top:8px;width:10px;height:10px;border-radius:50%;background:#ff5c7a;display:none}',
        '#wt-btn.wt-new i{display:block}',
        '.wt-tray{display:flex;align-items:center}',
        '.wt button{font:inherit;color:inherit;cursor:pointer}',
        '.wt :focus-visible,#wt-btn:focus-visible{outline:2px solid #fff;outline-offset:2px}',
        '.wt-b{border:0;border-radius:10px;padding:9px 16px;background:rgba(255,255,255,.1);font-weight:600;white-space:nowrap}',
        '.wt-b:hover{background:rgba(255,255,255,.18)}',
        '.wt-b.wt-main{background:#fff;color:#141112}',
        '.wt-b.wt-main:hover{background:#e4dfe0}',
        '.wt-b.wt-text{background:transparent;color:#b9b0b2;padding:9px 8px}',
        '.wt-b.wt-text:hover{color:#fff}',
        '.wt-b:disabled{opacity:.5;cursor:default}',
        '.wt-i{border:0;background:transparent;width:40px;height:40px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;flex:none;padding:0;position:relative}',
        '.wt-i[hidden]{display:none}',
        '.wt-i:hover{background:rgba(255,255,255,.12)}',
        '.wt input{font:inherit;font-size:16px;color:#fff;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:9px 12px;min-width:0;flex:1;width:100%}',
        '.wt input::placeholder{color:#a0979a}',
        '#wt-panel{position:fixed;z-index:100001;width:360px;max-width:calc(100vw - 16px);max-height:min(620px,calc(100vh - 80px));overflow-y:auto;padding:16px;background:rgba(24,18,20,.97);border:1px solid rgba(255,255,255,.1);border-radius:16px;box-shadow:0 20px 50px rgba(0,0,0,.5);animation:wtIn .18s ease-out}',
        '@media(max-width:699px){#wt-panel{left:0!important;right:0!important;top:auto!important;bottom:0;width:auto;max-width:none;max-height:85vh;border-radius:18px 18px 0 0;padding-bottom:calc(16px + env(safe-area-inset-bottom,0px))}}',
        '@keyframes wtIn{from{opacity:0;transform:translateY(8px)}}',
        '.wt-row{display:flex;align-items:center;gap:10px;min-height:44px}',
        '.wt-row>.wt-grow{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.wt-dim{color:#b9b0b2;font-size:13px}',
        '.wt h2{margin:0;font-size:17px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.wt h3{margin:18px 0 4px;font-size:13px;font-weight:600;color:#b9b0b2}',
        '.wt p{margin:4px 0 12px;color:#cfc7c9}',
        '.wt-card{padding:12px;border-radius:12px;background:rgba(255,255,255,.06);margin-top:10px}',
        '.wt-av{position:relative;width:32px;height:32px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;flex:none;color:#fff;background-size:cover}',
        '.wt-av img{position:absolute;inset:0;width:100%;height:100%;border-radius:50%;object-fit:cover}',
        '.wt-live{display:inline-block;width:8px;height:8px;border-radius:50%;background:#4ade80;flex:none}',
        '.wt-sw{width:44px;height:26px;border-radius:13px;border:0;padding:3px;background:rgba(255,255,255,.2);flex:none;transition:background .15s}',
        '.wt-sw span{display:block;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .15s}',
        '.wt-sw[aria-checked=true]{background:#22a55b}',
        '.wt-sw[aria-checked=true] span{transform:translateX(18px)}',
        '#wt-pop{position:fixed;z-index:100005;right:20px;bottom:calc(20px + env(safe-area-inset-bottom,0px));width:340px;max-width:calc(100vw - 24px);padding:14px;display:flex;gap:14px;background:rgba(24,18,20,.97);border:1px solid rgba(255,255,255,.12);border-radius:16px;box-shadow:0 20px 50px rgba(0,0,0,.5);animation:wtIn .25s ease-out}',
        '@media(max-width:699px){#wt-pop{left:12px;right:12px;width:auto;max-width:none}}',
        '#wt-pop img{width:64px;height:96px;object-fit:cover;border-radius:8px;flex:none}',
        '#wt-pop b{display:block;font-size:16px;margin:2px 0;overflow-wrap:anywhere}',
        '.wt-acts{display:flex;gap:8px;margin-top:10px}',
        '.wt-chat{display:flex;flex-direction:column;min-height:0;flex:1}',
        '.wt-lines{flex:1;overflow-y:auto;min-height:120px;padding:4px 0;overscroll-behavior:contain}',
        '#wt-panel .wt-lines{height:280px;flex:none}',
        '#wt-panel .wt-here{border-bottom:0;padding:8px 0}',
        '.wt-line{margin:10px 0;overflow-wrap:anywhere}',
        '.wt-line b{font-size:13px;color:#b9b0b2;font-weight:600;display:block}',
        '.wt-line.wt-sys{color:#b9b0b2;font-size:13px}',
        '.wt-here{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding-bottom:10px;border-bottom:1px solid rgba(255,255,255,.08)}',
        '.wt-here .wt-label{width:100%;font-size:13px;color:#b9b0b2}',
        '.wt-chip{display:inline-flex;align-items:center;gap:6px;padding:3px 10px 3px 3px;border-radius:16px;background:rgba(255,255,255,.08);font-size:13px;max-width:100%}',
        '.wt-chip .wt-av{width:24px;height:24px;font-size:11px}',
        '.wt-chip .wt-ico{color:#4ade80}.wt-chip .wt-ico svg{width:15px;height:15px}.wt-chip .wt-off{color:#b9b0b2}',
        '.wt-here .wt-b{padding:6px 12px;font-size:13px}',
        '.wt-i.wt-on{background:#1f8a4c}.wt-i.wt-on:hover{background:#27a55c}',
        '#wt-btn.wt-talking{color:#4ade80}',
        '.wt-vol{display:flex;align-items:center;gap:10px;width:100%;font-size:13px;color:#b9b0b2;min-height:36px}.wt-vol input[type=range]{flex:1;padding:0;height:24px;border:0;background:transparent;accent-color:#fff}',
        '#wt-mic{position:fixed;inset:0;z-index:100030;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.6)}',
        '#wt-mic>div{width:380px;max-width:100%;max-height:90vh;overflow-y:auto;padding:20px;background:#1b1416;border:1px solid rgba(255,255,255,.14);border-radius:16px}',
        '#wt-mic h2{white-space:normal}#wt-mic ol{margin:8px 0 12px;padding-left:22px;color:#fff}#wt-mic li{margin:6px 0}#wt-mic p{margin:8px 0}',
        '#wt-mic microphone{display:inline-block;font-size:15px;padding:10px 16px;color:#111;background-color:#fff;border-radius:10px}',
        '.wt-send{display:flex;gap:8px;padding-top:10px}',
        '#wt-player{position:fixed;inset:0;z-index:100010;background:#000;display:flex}',
        '.wt-stage{position:relative;flex:1;min-width:0;overflow:hidden}',
        '.wt-stage video{width:100%;height:100%;object-fit:contain;display:block;background:#000}',
        '.wt-sub{position:absolute;left:50%;transform:translateX(-50%);width:max-content;max-width:84%;bottom:88px;z-index:1;text-align:center;pointer-events:none;transition:bottom .25s;white-space:pre-line;line-height:1.3;color:#fff;text-shadow:0 0 4px #000,0 1px 3px #000,0 0 1px #000}',
        '.wt-idle .wt-sub{bottom:6%}',
        '.wt-menu{position:absolute;z-index:3;right:calc(16px + env(safe-area-inset-right,0px));bottom:84px;min-width:200px;max-width:80%;max-height:60%;overflow-y:auto;padding:6px;border-radius:12px;background:rgba(24,18,20,.97);border:1px solid rgba(255,255,255,.14)}',
        '.wt-menu button{display:block;width:100%;min-height:44px;padding:8px 14px;border:0;border-radius:8px;background:transparent;text-align:left}.wt-menu button:hover{background:rgba(255,255,255,.1)}.wt-menu button[aria-checked=true]{background:rgba(255,255,255,.16);font-weight:700}',
        '.wt-top,.wt-bot{position:absolute;left:0;right:0;display:flex;align-items:center;gap:8px;padding:16px calc(20px + env(safe-area-inset-right,0px)) 16px calc(20px + env(safe-area-inset-left,0px));transition:opacity .25s;z-index:2}',
        '.wt-top{top:0;padding-top:calc(16px + env(safe-area-inset-top,0px));background:linear-gradient(rgba(0,0,0,.7),transparent)}',
        '.wt-bot{bottom:0;padding-bottom:calc(16px + env(safe-area-inset-bottom,0px));background:linear-gradient(transparent,rgba(0,0,0,.75))}',
        '.wt-idle .wt-top,.wt-idle .wt-bot{opacity:0;pointer-events:none}',
        '.wt-idle .wt-stage{cursor:none}',
        '.wt-top .wt-grow,.wt-bot .wt-grow{flex:1;min-width:0}',
        '.wt-title{font-size:17px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.wt-stack{display:flex}.wt-stack .wt-av{margin-left:-8px;border:2px solid #111}',
        '.wt-time{font-variant-numeric:tabular-nums;white-space:nowrap}',
        '.wt-bot input[type=range]{width:90px;flex:none;padding:0;height:24px;accent-color:#fff;border:0;background:transparent}',
        '.wt-talkvol{display:flex;align-items:center;gap:8px}.wt-talkvol svg{width:22px;height:22px}.wt-talkvol[hidden],.wt-bot button[hidden]{display:none}',
        '@media(max-width:699px){.wt-talkvol{position:absolute;left:28px;right:28px;bottom:100%}.wt-bot .wt-talkvol input[type=range]{flex:1}}',
        '.wt-note{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:1}',
        '.wt-note span{padding:10px 18px;border-radius:12px;background:rgba(0,0,0,.65);font-weight:600}',
        '.wt-note span:empty{display:none}',
        '.wt-vol .wt-grow{flex:1}',
        '.wt-side .wt-lines{min-height:0}.wt-side .wt-chat>div:first-child{flex:0 1 auto;max-height:46vh;overflow-y:auto}',
        '.wt-side{width:300px;flex:none;display:flex;flex-direction:column;padding:16px calc(16px + env(safe-area-inset-right,0px)) calc(16px + env(safe-area-inset-bottom,0px)) 16px;background:#161113;border-left:1px solid rgba(255,255,255,.08)}',
        '@media(max-width:699px){#wt-player{flex-direction:column}.wt-side{width:auto;height:45%;border-left:0;border-top:1px solid rgba(255,255,255,.1);padding-bottom:calc(16px + env(safe-area-inset-bottom,0px))}}',
        '#wt-osd{position:fixed;z-index:100003;right:calc(20px + env(safe-area-inset-right,0px));top:calc(84px + env(safe-area-inset-top,0px));width:auto;min-width:40px;padding:0 9px;gap:8px;border-radius:20px;background:rgba(24,18,20,.8);transition:opacity .25s}',
        '#wt-osd .wt-av{width:26px;height:26px;font-size:12px}#wt-osd .wt-stack:not(:empty){padding-left:8px}',
        '#wt-osd:hover{background:rgba(24,18,20,1)}',
        // Comes and goes with the player's own buttons. Not with .mouseIdle: phones always have that.
        'body:has(.videoOsdBottom-hidden) #wt-osd:not(:focus-visible){opacity:0;pointer-events:none}',
        '.wt-i.wt-new:after{content:"";position:absolute;right:6px;top:6px;width:9px;height:9px;border-radius:50%;background:#ff5c7a}',
        '#wt-drawer{position:fixed;z-index:100004;right:0;top:0;bottom:0}',
        '#wt-toast{position:fixed;z-index:100020;left:50%;bottom:90px;transform:translateX(-50%);padding:10px 18px;border-radius:12px;background:#241b1e;border:1px solid rgba(255,255,255,.14);max-width:90vw}',
        '@media(prefers-reduced-motion:reduce){#wt-panel,#wt-pop{animation:none}.wt-top,.wt-bot,.wt-sw,.wt-sw span,#wt-osd{transition:none}}'
    ].join('\n');

    var state = null, clock = 0, trip = Infinity, tripAt = 0, asked = 0, answered = 0;
    var btn = null, panel = null, view = { name: 'home' }, people = null;
    var dismissed = {}, read = {}, heard = {}, voice = null, player = null, chats = [];

    var ANDROID = /Android/i.test(navigator.userAgent);
    // An iPad calls itself a Mac, but no Mac has a touch screen.
    var IPHONE = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1), PHONE = ANDROID || IPHONE;
    // iPhones only allow the side buttons. They take the new value and undo it a moment later, so look again then.
    var canSetVolume = !IPHONE;
    (function () { var a = document.createElement('audio'); a.volume = 0.5; setTimeout(function () { canSetVolume = canSetVolume && a.volume === 0.5; }, 500); })();

    /* ---------- helpers ---------- */

    function client() { return window.ApiClient; }
    function userId() { try { return client().getCurrentUserId() || null; } catch (e) { return null; } }
    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) { e.className = cls; }
        if (text !== undefined && text !== null) { e.textContent = text; }
        return e;
    }
    function add(parent) {
        for (var i = 1; i < arguments.length; i++) { if (arguments[i]) { parent.appendChild(arguments[i]); } }
        return parent;
    }
    function icon(markup) { var s = el('span', 'wt-ico'); s.innerHTML = markup; return s; } // constant markup only
    function button(label, cls, onClick) {
        var b = el('button', 'wt-b ' + (cls || ''), label);
        b.type = 'button';
        b.addEventListener('click', onClick);
        return b;
    }
    function iconButton(name, label, onClick) {
        var b = el('button', 'wt-i');
        b.type = 'button';
        b.appendChild(icon(ICON[name]));
        setLabel(b, label);
        b.addEventListener('click', onClick);
        return b;
    }
    function setLabel(b, label) { b.title = label; b.setAttribute('aria-label', label); }
    function setIcon(b, name, label) {
        if (b.dataset.icon !== name) { b.dataset.icon = name; b.firstChild.innerHTML = ICON[name]; }
        setLabel(b, label);
    }
    function avatar(p) {
        var n = 0;
        for (var i = 0; i < p.id.length; i++) { n = (n * 31 + p.id.charCodeAt(i)) % 360; }
        var a = el('span', 'wt-av', p.name.charAt(0).toUpperCase());
        a.style.backgroundColor = 'hsl(' + n + ',45%,38%)';
        a.title = p.name;
        if (p.image) {
            var img = el('img');
            img.alt = '';
            img.src = client().getUrl('UserImage', { userId: p.id });
            img.onerror = function () { img.remove(); };
            a.appendChild(img);
        }
        return a;
    }
    function clockText(sec) {
        sec = Math.max(0, Math.floor(sec));
        var h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60;
        return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s;
    }
    function toast(text) {
        var old = document.getElementById('wt-toast');
        if (old) { old.remove(); }
        var t = el('div', 'wt', text);
        t.id = 'wt-toast';
        t.setAttribute('role', 'status');
        (document.fullscreenElement || document.body).appendChild(t);
        setTimeout(function () { t.remove(); }, 4000);
    }
    function store(key, value) {
        try {
            if (value === undefined) { return window.localStorage.getItem('wt-' + key); }
            window.localStorage.setItem('wt-' + key, value);
        } catch (e) { /* private mode */ }
        return null;
    }

    /* ---------- server ---------- */

    function send(method, path, body) {
        var c = client();
        return fetch(c.getUrl('WatchTeam/' + path), {
            method: method,
            headers: { Authorization: 'MediaBrowser Token="' + c.accessToken() + '"', 'Content-Type': 'application/json' },
            body: body === undefined ? undefined : JSON.stringify(body)
        }).then(function (r) {
            if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
            return r.status === 204 ? null : r.json();
        });
    }
    // Jellyfin's own API, for what the plugin does not do itself.
    function ask(method, path, query, body) {
        var c = client();
        return fetch(c.getUrl(path, query), {
            method: method,
            headers: { Authorization: 'MediaBrowser Token="' + c.accessToken() + '"', 'Content-Type': 'application/json' },
            body: body === undefined ? undefined : JSON.stringify(body)
        }).then(function (r) { if (!r.ok) { throw new Error('HTTP ' + r.status); } return r; });
    }
    function pieceLengths(url) {
        return fetch(client().getUrl(url.replace('master.m3u8', 'main.m3u8').replace(/^\//, ''))).then(function (r) { return r.text(); }).then(function (text) {
            return (text.match(/#EXTINF:[\d.]+/g) || []).map(function (l) { return parseFloat(l.slice(8)); });
        });
    }
    function act(method, path, body) {
        return send(method, path, body).then(function () { return refresh(); }, function () { toast('That did not work. Please try again.'); return refresh(); });
    }
    function refresh(left) {
        if (!userId()) { state = null; return Promise.resolve(); }
        var ask = ++asked, sent = Date.now();
        var query = [player || left ? 'watching=' + (player ? player.id : left) : '', voice && voice.id ? 'voice=' + voice.id : ''].filter(Boolean).join('&');
        return send('GET', 'State' + (query ? '?' + query : '')).then(function (s) {
            if (ask < answered) { return; } // a newer answer is already on screen
            answered = ask;
            // A slow answer says little about the server's clock, so the quickest recent one counts.
            var now = Date.now();
            if (now - sent <= trip || now - tripAt > 120000) { trip = now - sent; tripAt = now; clock = s.now - (sent + now) / 2; }
            state = s;
            keepWish();
            update();
        }, function () { /* offline: the next poll tries again */ });
    }
    function team(id) { return state && state.teams.filter(function (t) { return t.id === id; })[0]; }
    function ownTeam() { return state && state.teams.filter(function (t) { return t.isOwner; })[0]; }
    // A pause or resume asked for here. Until the owner's player has done it, the server still tells the old
    // state, which would undo it on this screen for a moment.
    var wish = null;
    function keepWish() {
        state.teams.forEach(function (t) {
            var x = t.stream;
            if (!wish || !x || x.id !== wish.id) { return; }
            if (x.playing === wish.playing || Date.now() - wish.since > 2500) { wish = null; return; }
            x.playing = wish.playing; x.position = wish.position; x.at = wish.at;
        });
    }
    function livePosition(s) { return s.playing ? s.position + (Date.now() + clock - s.at) / 1000 * s.rate : s.position; }

    function lastLine(t) { var c = t.chat.filter(function (l) { return !l.system && l.user && l.user.id !== state.me; }); return c.length ? c[c.length - 1].id : 0; }
    function unread(t) { return lastLine(t) > (read[t.id] || 0); }

    function update() {
        state.teams.forEach(function (t) { if (!(t.id in read)) { read[t.id] = +store('read-' + t.id) || 0; } });
        syncVoice();
        announce();
        chats = chats.filter(function (c) { return c.root.isConnected; });
        chats.forEach(function (c) { c.draw(); });
        if (btn) {
            var news = state.invites.length > 0 || state.teams.some(function (t) { return unread(t) || (t.stream && !t.isOwner); });
            btn.classList.toggle('wt-new', news);
            btn.classList.toggle('wt-talking', !!voice);
            setLabel(btn, 'Watch Team' + (voice ? ', you are in voice chat' : '') + (news ? ', something new' : ''));
        }
        if (panel) { renderPanel(); }
        if (player) { player.update(); }
        showPopup();
        ownerButton();
    }

    // "demo joined the watch" and friends, for whoever is watching with that team.
    function announce() {
        state.teams.forEach(function (t) {
            var before = heard[t.id];
            t.chat.forEach(function (l) {
                if (before !== undefined && l.id > before && l.system && l.user && l.user.id !== state.me && ((player && player.id === t.id) || (t.isOwner && shared && bound))) {
                    toast(l.user.name + ' ' + l.text);
                }
            });
            heard[t.id] = t.chat.length ? t.chat[t.chat.length - 1].id : before || 0;
        });
    }

    /* ---------- who is here, and voice controls (on top of every chat) ---------- */

    // The owner counts as watching while the stream runs.
    function watching(t) {
        if (!t.stream) { return []; }
        return [t.owner].concat(t.viewers.filter(function (p) { return p.id !== t.owner.id; }));
    }
    function names(list) { return list.map(function (p) { return p.id === state.me ? 'You' : p.name; }).join(', '); }
    function chip(p, mic) {
        var c = add(el('span', 'wt-chip'), avatar(p), el('span', '', p.id === state.me ? 'You' : p.name));
        if (mic) {
            var i = icon(mic.muted ? ICON.micOff : ICON.mic);
            if (mic.muted) { i.classList.add('wt-off'); }
            i.title = mic.muted ? 'Muted' : 'In voice chat';
            add(c, i);
        }
        return c;
    }
    // How loud the others are, in the panel and in the player. The movie has the device's own volume.
    function voiceSlider() {
        var slider = el('input', 'wt-loud');
        slider.type = 'range'; slider.min = 0; slider.max = 2; slider.step = 0.05; slider.value = loudness();
        slider.setAttribute('aria-label', 'Voice volume');
        slider.setAttribute('aria-valuetext', Math.round(slider.value * 100) + '%');
        slider.addEventListener('input', function () {
            store('voice-volume', slider.value);
            document.querySelectorAll('.wt-loud').forEach(function (s) { s.value = slider.value; s.setAttribute('aria-valuetext', Math.round(slider.value * 100) + '%'); });
            allLoudness();
        });
        slider.addEventListener('click', wakeMixer);
        return slider;
    }
    function volumeRow() { return add(el('label', 'wt-vol'), el('span', '', 'Voice volume'), voiceSlider()); }
    function echoRow() {
        var sw = toggle('Echo filter', echoFilter(), function () {
            store('echo', echoFilter() ? '0' : '1');
            sw.setAttribute('aria-checked', String(echoFilter()));
            if (voice && voice.mic) { newMic(voice); }
        });
        return add(el('div', 'wt-vol'), el('span', 'wt-grow', 'Echo filter, for use without headphones. Your phone then uses its call volume.'), sw);
    }
    function toggle(label, on, onClick) {
        var sw = add(el('button', 'wt-sw'), el('span'));
        sw.type = 'button';
        sw.setAttribute('role', 'switch');
        sw.setAttribute('aria-checked', String(on));
        sw.setAttribute('aria-label', label);
        sw.addEventListener('click', onClick);
        return sw;
    }
    function presence(t) {
        var box = el('div', 'wt-here'), here = watching(t), talk = t.voice || [];
        function micOf(p) { return talk.filter(function (v) { return v.user.id === p.id; })[0]; }
        if (here.length) {
            add(box, el('span', 'wt-label', 'Watching now (' + here.length + ')'));
            here.forEach(function (p) { add(box, chip(p, micOf(p))); });
        }
        var only = talk.filter(function (v) { return !here.some(function (p) { return p.id === v.user.id; }); });
        if (only.length) {
            add(box, el('span', 'wt-label', here.length ? 'Only in voice' : 'In voice chat (' + only.length + ')'));
            only.forEach(function (v) { add(box, chip(v.user, v)); });
        }
        if (state.voice) {
            add(box, el('span', 'wt-label', ''));
            if (voice && voice.team === t.id) {
                add(box, button(voice.muted ? (PHONE ? 'Talk' : 'Unmute') : 'Mute', '', toggleMute), button('Leave voice', '', function () { endVoice(); }));
                if (!voice.id) { add(box, el('span', 'wt-dim', voice.mic || voice.muted ? 'Connecting…' : 'Allow the microphone when your browser asks')); }
                if (IPHONE) { add(box, el('span', 'wt-label', voice.muted ? 'You are listening. Press Talk to speak.' : 'iPhones play everything as a call while the microphone is on. Mute to get the movie’s full sound back.')); }
                add(box, volumeRow(), PHONE ? echoRow() : null);
            } else {
                add(box, button('Join voice', '', function () { joinVoice(t.id); }));
            }
        }
        return box;
    }

    /* ---------- voice: sound goes straight from browser to browser ---------- */

    function redraw() { if (state) { update(); } }

    // iOS refuses the microphone while the page's audio is set to playback only, which the Jellyfin app does.
    // And while a microphone is open, it plays everything as if on a call: quieter, thinner, with its own
    // volume. No page can change that, so on phones the microphone is only open while someone is not muted.
    var audioType = null;
    function allowMic(on) {
        var a = navigator.audioSession;
        if (!a) { return; }
        if (on) {
            if (audioType === null) { audioType = a.type; }
            if (a.type !== 'play-and-record') { a.type = 'play-and-record'; }
        } else if (audioType !== null) {
            a.type = 'playback'; // or it stays in call sound
            a.type = audioType;
            audioType = null;
        }
    }

    function loudness() { var v = parseFloat(store('voice-volume')); return v >= 0 && v <= 2 ? v : 1; }
    // Even steps for the ear: half the slider sounds about half as loud.
    function gain() { var v = loudness(); return v < 1 ? v * v : v; }
    // On phones the echo filter turns the movie down and makes the volume keys change a phone call. So it is
    // off there until someone asks for it.
    function echoFilter() { return !PHONE || store('echo') === '1'; }
    function openMic() {
        return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: echoFilter(), noiseSuppression: true, autoGainControl: true } });
    }

    function joinVoice(id) {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.RTCPeerConnection) {
            toast(window.isSecureContext ? 'This app does not support voice. Try your browser.' : 'Voice needs a secure address. Open Jellyfin with https.');
            return;
        }
        endVoice();
        closeMicHelp();
        wakeMixer();
        var v = voice = { team: id, id: null, muted: false, mic: null, ice: [], peers: {}, called: {}, lost: {}, at: 0 };
        redraw();
        takeMic(v).then(function () {
            if (voice !== v) { return null; }
            // An iPhone joins listening, so the movie keeps its sound until this person wants to talk. It
            // still asks now: not in the middle of the movie, and without a yes the others can't always reach it.
            if (IPHONE) { v.muted = true; dropMic(v); allowMic(false); }
            return enter(v);
        }).catch(function (e) {
            if (voice !== v) { return; }
            endVoice();
            if (e.name === 'NotAllowedError') { micHelp(id); return; }
            toast(e.name === 'NotFoundError' ? 'No microphone was found.'
                : e.status === 409 ? 'This voice chat is full.' : 'Could not join voice (' + (e.status ? e.message : e.name) + '). Please try again.');
        });
    }
    // Sends this sound, or nothing, to everyone.
    function feed(v, track) {
        Object.keys(v.peers).forEach(function (p) {
            var s = v.peers[p].pc.getSenders()[0];
            if (s) { s.replaceTrack(track).catch(function () { }); }
        });
    }
    function dropMic(v) {
        if (!v.mic) { return; }
        v.mic.getTracks().forEach(function (t) { t.onended = null; t.stop(); });
        v.mic = null;
    }
    function takeMic(v) {
        dropMic(v); // the old one goes first, or phones keep its settings
        allowMic(true);
        return openMic().then(function (mic) {
            if (voice !== v || (PHONE && v.muted)) {
                mic.getTracks().forEach(function (t) { t.stop(); });
                if (!voice || voice.muted) { allowMic(false); }
                return;
            }
            var track = mic.getAudioTracks()[0];
            v.mic = mic;
            track.enabled = !v.muted;
            track.onended = function () { if (voice === v && v.mic === mic) { newMic(v); } }; // unplugged, or taken by the phone
            feed(v, track);
            redraw();
        });
    }
    function newMic(v) {
        return takeMic(v).catch(function () { if (voice === v) { endVoice(); toast('The microphone stopped. Join voice again to talk.'); } });
    }
    function enter(v) {
        v.id = null;
        return send('POST', 'Teams/' + v.team + '/Voice').then(function (r) {
            if (voice !== v) { send('DELETE', 'Voice/' + r.peer).catch(function () { }); return; }
            v.id = r.peer;
            v.ice = r.ice;
            v.at = Date.now();
            v.called = {};
            v.lost = {};
            if (v.muted) { tellMuted(v); }
            r.peers.forEach(function (p) { v.called[p] = true; call(v, p); }); // the newcomer always calls, so nobody calls twice
            refresh();
        });
    }

    // Browsers ask only once. After a "no", or when something floats over the page, only the person can fix it.
    function closeMicHelp() {
        var box = document.getElementById('wt-mic');
        if (box) { box.remove(); }
    }
    function micHelp(id) {
        var asked = navigator.permissions && navigator.permissions.query ? navigator.permissions.query({ name: 'microphone' }).catch(function () { return null; }) : Promise.resolve(null);
        asked.then(function (permission) {
            closeMicHelp();
            var back = add(el('div', 'wt')), box = el('div'), blocked = !permission || permission.state === 'denied', steps = el('ol');
            back.id = 'wt-mic';
            back.setAttribute('role', 'dialog');
            back.setAttribute('aria-modal', 'true');
            back.setAttribute('aria-label', 'Allow the microphone');
            function step(text) { add(steps, el('li', '', text)); }
            if (blocked) {
                if ('HTMLMicrophoneElement' in window) { step('Press “Use microphone” and allow it. If that does not work:'); }
                if (ANDROID) {
                    step('Tap the icon left of the web address.');
                    step('Tap Permissions, then Microphone, and allow it.');
                    step('Not there? Open your phone’s Settings > Apps > your browser > Permissions > Microphone.');
                } else {
                    step('Click the icon beside the web address.');
                    step('Allow the microphone for this site.');
                }
            } else {
                if (ANDROID) { step('Close chat bubbles and other windows that float over the page, such as Messenger’s. Android shows no question under them.'); }
                step('Press the button below, then Allow.');
            }
            function again() {
                closeMicHelp();
                if (!voice || voice.team !== id) { joinVoice(id); } else if (voice.muted) { toggleMute(); }
            }
            var retry = button('Try again', 'wt-main', again);
            // Newer Chrome has its own button, which may ask again even after a "no".
            if (blocked && 'HTMLMicrophoneElement' in window) {
                var native = el('microphone');
                native.addEventListener('track', function () {
                    // only for the permission: joinVoice opens it with our own settings
                    if (native.track) { native.track.stop(); }
                    again();
                });
                retry = native;
            }
            add(box, el('h2', '', blocked ? 'The microphone is blocked' : 'Your browser could not ask'),
                el('p', '', blocked ? 'Your browser remembers that this site may not use it. To talk with your team:' : 'It needs your permission to use the microphone.'),
                steps, add(el('div', 'wt-acts'), retry, button('Not now', '', closeMicHelp)));
            add(back, box);
            back.addEventListener('click', function (e) { if (e.target === back) { closeMicHelp(); } });
            back.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeMicHelp(); } });
            (document.fullscreenElement || document.body).appendChild(back);
            back.querySelector('.wt-b').focus();
            if (permission) {
                permission.onchange = function () { if (permission.state === 'granted' && back.isConnected) { again(); } };
            }
        });
    }
    function endVoice() {
        var v = voice;
        if (!v) { return; }
        voice = null;
        dropMic(v);
        allowMic(false);
        Object.keys(v.peers).forEach(function (p) { hangUp(v, p); });
        if (v.id) { send('DELETE', 'Voice/' + v.id).then(function () { return refresh(); }, function () { }); }
        redraw();
    }
    function tellMuted(v) { send('POST', 'Voice/' + v.id + '/Muted', { muted: v.muted }).catch(function () { }); }
    function toggleMute() {
        var v = voice;
        if (!v) { return; }
        v.muted = !v.muted;
        if (v.id) { tellMuted(v); }
        if (!PHONE) {
            if (v.mic) { v.mic.getAudioTracks()[0].enabled = !v.muted; }
        } else if (v.muted) {
            feed(v, null);
            dropMic(v);
            allowMic(false);
        } else {
            takeMic(v).catch(function (e) {
                if (voice !== v) { return; }
                v.muted = true;
                allowMic(false);
                if (v.id) { tellMuted(v); }
                redraw();
                if (e.name === 'NotAllowedError') { micHelp(v.team); } else { toast('No microphone was found.'); }
            });
        }
        redraw();
    }
    function hangUp(v, id) {
        var p = v.peers[id];
        if (!p) { return; }
        delete v.peers[id];
        p.pc.close();
        if (p.gain) { p.from.disconnect(); p.gain.disconnect(); }
        p.audio.remove();
    }
    function connect(v, id) {
        hangUp(v, id);
        var p = v.peers[id] = { pc: new RTCPeerConnection({ iceServers: v.ice }), audio: el('audio'), at: Date.now(), seen: false };
        p.audio.autoplay = true;
        document.body.appendChild(p.audio);
        p.pc.ontrack = function (e) { p.audio.srcObject = e.streams[0] || new MediaStream([e.track]); setLoudness(p); p.audio.play().catch(function () { }); };
        p.pc.onconnectionstatechange = function () {
            if (v.peers[id] !== p) { return; }
            if (p.pc.connectionState === 'connected') { delete v.lost[id]; }
            if (p.pc.connectionState === 'failed' && v.called[id] && v.lost[id]) { v.lost[id].next = 0; } // no use waiting
        };
        return p;
    }
    // How loud the others are. The movie is not touched. The browser's own volume is enough to turn them down;
    // louder than sent, and anything on an iPhone, goes through a mixer.
    var mixer = null, limiter = null;
    function wakeMixer() { // only works while handling a tap or click
        if (canSetVolume && gain() <= 1) { return; }
        if (!mixer) {
            mixer = new (window.AudioContext || window.webkitAudioContext)();
            limiter = mixer.createDynamicsCompressor(); // louder, but never crackling
            limiter.threshold.value = -6; limiter.knee.value = 6; limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.15;
            limiter.connect(mixer.destination);
            mixer.onstatechange = allLoudness;
        }
        if (mixer.state !== 'running') { mixer.resume().catch(function () { }); }
    }
    function allLoudness() { if (voice) { Object.keys(voice.peers).forEach(function (p) { setLoudness(voice.peers[p]); }); } }
    function setLoudness(p) {
        var g = gain(), on;
        wakeMixer();
        on = !!mixer && mixer.state === 'running' && (!canSetVolume || g > 1);
        if (on && !p.gain && p.audio.srcObject) {
            p.gain = mixer.createGain();
            p.from = mixer.createMediaStreamSource(p.audio.srcObject);
            p.from.connect(p.gain);
            p.gain.connect(limiter);
        }
        on = on && !!p.gain;
        if (p.gain) { p.gain.gain.value = on ? g : 0; }
        p.audio.volume = Math.min(1, g);
        p.audio.muted = on || g === 0; // a mixer that is asleep must not leave them silent
    }
    // How we ask the others to send: next to nothing while they are silent, so the movie gets the network,
    // and every bit of speech twice ("red"), so a lost packet leaves no gap. Safari has no "red" and goes without.
    function wanted(sdp) {
        var red = /^a=rtpmap:(\d+) red\/48000/m.exec(sdp);
        sdp = sdp.replace(/useinbandfec=1/g, 'useinbandfec=1;usedtx=1');
        return red ? sdp.replace(/^(m=audio \S+ \S+)(.*)$/m, function (line, start, types) { return start + ' ' + red[1] + types.replace(new RegExp(' ' + red[1] + '(?= |$)'), ''); }) : sdp;
    }
    // Wait for the network addresses and send everything as one message, so nothing can arrive out of order.
    function describe(v, id, p) {
        return p.pc.setLocalDescription().then(function () {
            return new Promise(function (done) {
                if (p.pc.iceGatheringState === 'complete') { done(); return; }
                p.pc.addEventListener('icegatheringstatechange', function () { if (p.pc.iceGatheringState === 'complete') { done(); } });
                setTimeout(done, 2500);
            });
        }).then(function () {
            if (v.peers[id] !== p) { return null; }
            return send('POST', 'Voice/' + v.id + '/Signal', {
                to: id,
                data: JSON.stringify({ type: p.pc.localDescription.type, sdp: wanted(p.pc.localDescription.sdp) })
            });
        });
    }
    function micTrack(v) { return v.mic ? v.mic.getAudioTracks()[0] : null; }
    function call(v, id) {
        var p = connect(v, id);
        // also without a microphone: it can be put in later without calling again
        p.pc.addTransceiver(micTrack(v) || 'audio', { direction: 'sendrecv', streams: [v.mic || new MediaStream()] });
        describe(v, id, p).catch(function () { }); // callLost tries again
    }
    // Calls everyone we should hear but don't. The one who called first does it; the other only steps in
    // when that takes too long, so two calls don't cross.
    function callLost() {
        var v = voice, t = v && v.id && team(v.team), now = Date.now();
        if (!t || !t.voice) { return; }
        t.voice.forEach(function (m) {
            var id = m.id, p = v.peers[id], l = v.lost[id], wait = v.called[id] ? 12000 : 35000;
            if (id === v.id || (p && p.pc.connectionState === 'connected')) { return; }
            if (!l) { v.lost[id] = { next: now + wait, tries: 0 }; return; }
            if (now < l.next) { return; }
            l.tries++;
            l.next = now + wait * (l.tries < 3 ? 1 : 2);
            if (l.tries === 3) { toast('Could not connect voice with ' + m.user.name + '. Still trying.'); }
            call(v, id);
        });
    }
    function onSignal(from, to, data) {
        var v = voice;
        if (!v || v.id !== to) { return; } // for another tab
        var d = JSON.parse(data), p = v.peers[from];
        if (d.type === 'offer') {
            delete v.lost[from]; // the wait starts again
            p = connect(v, from);
            p.pc.setRemoteDescription(d).then(function () {
                var t = p.pc.getTransceivers()[0];
                t.direction = 'sendrecv';
                if (t.sender.setStreams) { t.sender.setStreams(v.mic || new MediaStream()); }
                return t.sender.replaceTrack(micTrack(v));
            }).then(function () { return describe(v, from, p); }).catch(function (e) { console.debug('[Watch Team] voice', e); });
        } else if (p && p.pc.signalingState === 'have-local-offer') {
            p.pc.setRemoteDescription(d).catch(function (e) { console.debug('[Watch Team] voice', e); });
        }
    }
    // The server's list decides who may be connected, so someone removed from the team is cut off.
    function syncVoice() {
        var v = voice;
        if (!v || !v.id) { return; }
        var t = team(v.team), list = t && state.voice ? t.voice.map(function (x) { return x.id; }) : null;
        if (!list) {
            endVoice();
            toast('You left the voice chat.');
            return;
        }
        if (list.indexOf(v.id) < 0) {
            // The server lost our place: it restarted, or this page slept for a while.
            if (Date.now() - v.at > 8000) {
                Object.keys(v.peers).forEach(function (p) { hangUp(v, p); });
                enter(v).catch(function () { if (voice === v) { endVoice(); toast('You left the voice chat.'); } });
            }
            return;
        }
        Object.keys(v.peers).forEach(function (id) {
            var p = v.peers[id];
            if (list.indexOf(id) >= 0) { p.seen = true; } else if (p.seen || Date.now() - p.at > 15000) { hangUp(v, id); }
        });
    }

    /* ---------- chat (shared by panel, member player and owner's player) ---------- */

    function chatBox(id) {
        var root = el('div', 'wt-chat'), here = el('div'), hereKey = '', lines = el('div', 'wt-lines'), form = el('form', 'wt-send'), input = el('input'), last = -1;
        lines.setAttribute('role', 'log');
        lines.setAttribute('aria-live', 'polite');
        input.placeholder = 'Message the team';
        input.setAttribute('aria-label', 'Message the team');
        input.maxLength = 500;
        input.autocomplete = 'off';
        var go = iconButton('send', 'Send', function () { });
        go.type = 'submit';
        add(form, input, go);
        add(root, here, lines, form);
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            var text = input.value.trim();
            if (!text) { return; }
            input.value = '';
            send('POST', 'Teams/' + id + '/Chat', { text: text }).then(function () { return refresh(); }, function () {
                input.value = text;
                toast('Message not sent. Please try again.');
            });
        });
        function draw() {
            var t = team(id);
            if (!t) { return; }
            var key = JSON.stringify([watching(t), t.voice, voice && [voice.team, voice.id, voice.muted, !!voice.mic], state.voice]);
            if (key !== hereKey) { hereKey = key; here.textContent = ''; add(here, presence(t)); }
            var newest = t.chat.length ? t.chat[t.chat.length - 1].id : 0;
            if (newest !== last) {
                var atEnd = last < 0 || lines.scrollHeight - lines.scrollTop - lines.clientHeight < 60;
                last = newest;
                lines.textContent = '';
                if (!t.chat.length) { add(lines, el('p', 'wt-dim', 'No messages yet. Say hi.')); }
                t.chat.forEach(function (l) {
                    var name = l.user ? l.user.name : 'Someone';
                    if (l.system) { add(lines, el('div', 'wt-line wt-sys', name + ' ' + l.text)); return; }
                    add(lines, add(el('div', 'wt-line'), el('b', '', name), document.createTextNode(l.text)));
                });
                if (atEnd) { lines.scrollTop = lines.scrollHeight; }
            }
            read[id] = lastLine(t);
            store('read-' + id, read[id]);
        }
        var box = { root: root, input: input, draw: draw };
        chats.push(box);
        draw();
        setTimeout(function () { lines.scrollTop = lines.scrollHeight; }, 0);
        return box;
    }

    /* ---------- panel ---------- */

    function head(title, back) {
        var h = el('div', 'wt-row');
        if (back) { add(h, iconButton('back', 'Back', function () { show('home'); })); }
        var t = el('h2', 'wt-grow', title);
        return add(h, t, iconButton('close', 'Close', closePanel));
    }
    function show(name, id) { view = { name: name, id: id }; panelKey = ''; renderPanel(); }

    var panelKey = '';
    function renderPanel() {
        if (!panel) { return; }
        if (!state) { panel.textContent = ''; add(panel, head('Watch Team'), el('p', '', 'Loading…')); return; }
        if (view.id && !team(view.id)) { view = { name: 'home' }; }
        // Redraw only on real changes, so typing and focus are never interrupted.
        var key = JSON.stringify([view, people, state.invites, state.teams.map(function (t) {
            return [t.id, t.name, t.sharing, t.members, t.invited, t.stream && [t.stream.id, t.stream.title], t.viewers, t.voice, view.name === 'chat' ? 0 : unread(t)];
        }), voice && [voice.team, voice.id, voice.muted, !!voice.mic], state.voice]);
        if (key === panelKey) { return; }
        panelKey = key;
        var draft = panel.querySelector('input:not([type=range])'), value = draft ? draft.value : '', focused = draft && document.activeElement === draft, kind = draft && draft.placeholder;
        panel.textContent = '';
        ({ home: drawHome, chat: drawChat, invite: drawInvite })[view.name]();
        var again = panel.querySelector('input:not([type=range])');
        if (again && again.placeholder === kind) {
            again.value = value;
            again.dispatchEvent(new Event('input'));
            if (focused) { again.focus(); }
        }
    }

    function drawHome() {
        add(panel, head('Watch Team'));
        state.invites.forEach(function (i) {
            var acts = add(el('div', 'wt-acts'),
                button('Join team', 'wt-main', function () { act('POST', 'Teams/' + i.id + '/Accept'); }),
                button('Decline', '', function () { act('POST', 'Teams/' + i.id + '/Leave'); }));
            add(panel, add(el('div', 'wt-card'), el('div', '', i.owner.name + ' invited you to ' + i.name), acts));
        });
        var own = ownTeam();
        if (own) { drawOwn(own); } else { drawCreate(); }
        var others = state.teams.filter(function (t) { return !t.isOwner; });
        if (others.length) { add(panel, el('h3', '', 'Teams you joined')); }
        others.forEach(function (t) {
            var card = add(el('div', 'wt-card'), add(el('div', 'wt-row'), avatar(t.owner),
                add(el('div', 'wt-grow'), el('div', '', t.name), el('div', 'wt-dim', 'Run by ' + t.owner.name)), chatButton(t)));
            if (t.stream) {
                add(card, add(el('div', 'wt-row'), el('span', 'wt-live'), el('span', 'wt-grow', t.stream.allowed ? t.stream.title : 'Watching something you can’t open'),
                    t.stream.allowed ? button('Join', 'wt-main', function () { join(t.id); }) : null));
            }
            add(card, presence(t));
            var leave = button('Leave team', 'wt-text', confirmClick('Tap again to leave', function () { act('POST', 'Teams/' + t.id + '/Leave'); }));
            add(panel, add(card, leave));
        });
    }

    function drawCreate() {
        var form = el('form', 'wt-row'), name = el('input');
        name.placeholder = 'Team name';
        name.setAttribute('aria-label', 'Team name');
        name.maxLength = 40;
        var go = button('Create', 'wt-main', function () { });
        go.type = 'submit';
        form.addEventListener('submit', function (e) { e.preventDefault(); go.disabled = true; act('POST', 'Teams', { name: name.value }); });
        add(panel, el('p', '', 'Create a team, invite people, then press play on anything. They get a popup to join you.'), add(form, name, go));
    }

    function drawOwn(t) {
        add(panel, add(el('div', 'wt-row'), add(el('div', 'wt-grow'), el('div', '', t.name), el('div', 'wt-dim', 'Your team')), chatButton(t)));
        var sw = toggle('Share what I watch', t.sharing, function () { act('POST', 'Teams/' + t.id + '/Sharing', { on: !t.sharing }); });
        add(panel, add(el('div', 'wt-row'), add(el('div', 'wt-grow'), el('div', '', 'Share what I watch'),
            el('div', 'wt-dim', t.sharing ? 'From the next video you start' : 'Off: you watch alone')), sw), presence(t));
        t.members.forEach(function (p) { add(panel, personRow(t, p, null, 'Remove')); });
        t.invited.forEach(function (p) { add(panel, personRow(t, p, 'Invited', 'Cancel')); });
        add(panel, add(el('div', 'wt-acts'),
            button('Invite people', 'wt-main', function () {
                people = null;
                show('invite', t.id);
                send('GET', 'Users').then(function (list) { people = list; renderPanel(); }, function () { toast('Could not load the user list.'); });
            }),
            button('Delete team', 'wt-text', confirmClick('Tap again to delete', function () { act('DELETE', 'Teams/' + t.id); }))));
    }

    function personRow(t, p, note, action) {
        return add(el('div', 'wt-row'), avatar(p), el('span', 'wt-grow', p.name), note ? el('span', 'wt-dim', note) : null,
            button(action, 'wt-text', function () { act('POST', 'Teams/' + t.id + '/Remove', { userId: p.id }); }));
    }
    function confirmClick(label, fn) {
        return function (e) {
            if (e.currentTarget.dataset.sure) { fn(); return; }
            e.currentTarget.dataset.sure = '1';
            e.currentTarget.textContent = label;
        };
    }
    function chatButton(t) {
        var b = iconButton('chat', unread(t) ? 'Chat, new messages' : 'Chat', function () { show('chat', t.id); });
        b.classList.toggle('wt-new', unread(t));
        return b;
    }
    function drawChat() {
        var box = chatBox(view.id);
        add(panel, head(team(view.id).name, true), box.root);
        if (window.matchMedia('(min-width:700px)').matches) { box.input.focus(); }
    }
    function drawInvite() {
        var t = team(view.id), search = el('input'), list = el('div');
        add(panel, head('Invite people', true));
        if (!people) { add(panel, el('p', '', 'Loading…')); return; }
        search.placeholder = 'Search';
        search.setAttribute('aria-label', 'Search people');
        var free = people.filter(function (p) { return !t.members.concat(t.invited).some(function (m) { return m.id === p.id; }); });
        function draw() {
            var q = search.value.trim().toLowerCase();
            var hits = free.filter(function (p) { return p.name.toLowerCase().indexOf(q) >= 0; });
            list.textContent = '';
            hits.forEach(function (p) {
                add(list, add(el('div', 'wt-row'), avatar(p), el('span', 'wt-grow', p.name),
                    button('Invite', '', function (e) { e.currentTarget.disabled = true; act('POST', 'Teams/' + t.id + '/Invite', { userId: p.id }); })));
            });
            if (!hits.length) { add(list, el('p', '', q ? 'Nobody matches that name.' : 'Everyone is already in your team or invited.')); }
        }
        search.addEventListener('input', draw);
        add(panel, search, list);
        draw();
    }

    function place() {
        if (!panel || !btn) { return; }
        var r = btn.getBoundingClientRect();
        panel.style.top = (r.bottom + 8) + 'px';
        panel.style.left = Math.max(8, Math.min(r.right - 360, window.innerWidth - 368)) + 'px';
    }
    function openPanel(name, id) {
        if (!panel) {
            panel = el('div', 'wt');
            panel.id = 'wt-panel';
            panel.setAttribute('role', 'dialog');
            panel.setAttribute('aria-label', 'Watch Team');
            document.body.appendChild(panel);
            document.addEventListener('mousedown', outside, true);
            window.addEventListener('resize', place);
            btn.setAttribute('aria-expanded', 'true');
        }
        place();
        show(name || 'home', id);
        refresh();
    }
    function closePanel() {
        if (!panel) { return; }
        panel.remove();
        panel = null;
        document.removeEventListener('mousedown', outside, true);
        window.removeEventListener('resize', place);
        if (btn) { btn.setAttribute('aria-expanded', 'false'); }
    }
    function outside(e) { if (panel && !panel.contains(e.target) && !btn.contains(e.target)) { closePanel(); } }

    /* ---------- popup ---------- */

    function onVideoPage() { return !!document.querySelector('.videoPlayerContainer video'); }

    function showPopup() {
        var pop = document.getElementById('wt-pop'), want = null;
        if (!player && !onVideoPage()) {
            state.invites.forEach(function (i) { if (!dismissed[i.id]) { want = { key: i.id, invite: i }; } });
            state.teams.forEach(function (t) { if (t.stream && t.stream.allowed && !t.isOwner && !dismissed[t.stream.id]) { want = { key: t.stream.id, team: t }; } });
        }
        if (pop && want && pop.dataset.key === want.key) { return; }
        if (pop) { pop.remove(); }
        if (!want) { return; }
        pop = el('div', 'wt');
        pop.id = 'wt-pop';
        pop.dataset.key = want.key;
        pop.setAttribute('role', 'alertdialog');
        pop.setAttribute('aria-label', want.team ? 'Watch together' : 'Team invitation');
        var body = el('div'), acts = el('div', 'wt-acts');
        function no() { dismissed[want.key] = true; pop.remove(); }
        if (want.team) {
            var t = want.team, img = el('img');
            img.alt = '';
            img.src = client().getUrl('Items/' + t.stream.itemId + '/Images/Primary', { maxHeight: 200 });
            img.onerror = function () { img.remove(); };
            add(pop, img);
            add(body, el('div', 'wt-dim', t.owner.name + ' is watching'), el('b', '', t.stream.title), t.stream.subtitle ? el('div', 'wt-dim', t.stream.subtitle) : null);
            add(acts, button('Join', 'wt-main', function () { no(); join(t.id); }), button('Not now', '', no));
        } else {
            add(body, el('div', 'wt-dim', want.invite.owner.name + ' invited you to'), el('b', '', want.invite.name));
            add(acts, button('Join team', 'wt-main', function () { no(); act('POST', 'Teams/' + want.key + '/Accept'); }),
                button('Decline', '', function () { no(); act('POST', 'Teams/' + want.key + '/Leave'); }));
        }
        document.body.appendChild(add(pop, add(body, acts)));
    }

    /* ---------- member player ---------- */

    var hlsLoading = null;
    function loadHls() {
        hlsLoading = hlsLoading || new Promise(function (ok, fail) {
            var s = el('script'), before = window.Hls;
            s.src = SCRIPT_URL.replace('client.js', 'hls.js');
            // Keep our copy private: Jellyfin's player uses the same global name.
            s.onload = function () { var mine = window.Hls; window.Hls = before; ok(mine); };
            s.onerror = function () { hlsLoading = null; fail(new Error('player did not load')); };
            document.head.appendChild(s);
        });
        return hlsLoading;
    }

    function join(id) {
        if (player) { return; }
        closePanel();
        player = makePlayer(id);
        refresh();
    }

    // The Jellyfin phone apps hide their own bars when asked.
    function appFullscreen(on) {
        var shell = window.NativeShell, fn = shell && shell[on ? 'enableFullscreen' : 'disableFullscreen'];
        if (fn) { fn.call(shell); }
    }

    function makePlayer(id) {
        var root = el('div', 'wt'), stage = el('div', 'wt-stage'), video = el('video'), note = el('span'), side = null;
        var hls = null, playing = null, subKey = '', lastSeek = 0, seen = null, lastWake = 0, endedAt = 0, gone = false, opening = false, copy = null, noOwn = null, jumped = 0, lead = 0, ahead = false;
        var line = el('div', 'wt-sub'), cues = [], texts = [], textsOf = null, choice = 'owner', menu = null, keyboard = false, cueSize = 1;
        root.id = 'wt-player';
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-label', 'Watching with your team');
        video.playsInline = true;
        video.setAttribute('playsinline', '');
        video.disablePictureInPicture = true;

        var title = el('div', 'wt-title'), sub = el('div', 'wt-dim'), who = el('div', 'wt-dim'), stack = el('div', 'wt-stack'), time = el('span', 'wt-time');
        var pause = iconButton('pause', 'Pause for everyone', togglePause);
        var mute = iconButton('volume', 'Mute', function () { video.muted = !video.muted; });
        mute.hidden = true; // only there to turn the sound on when the browser started without it
        var loud = add(el('label', 'wt-talkvol'), icon(ICON.team), voiceSlider());
        loud.title = 'Voice volume';
        loud.hidden = true;
        loud.addEventListener('input', wake);
        var mic = iconButton('mic', 'Join voice', function () { if (voice && voice.team === id) { toggleMute(); } else { joinVoice(id); } });
        var cc = iconButton('cc', 'Subtitles', function (e) { e.stopPropagation(); toggleMenu(); });
        cc.hidden = true;
        cc.setAttribute('aria-haspopup', 'menu');
        var talk = iconButton('chat', 'Chat', toggleChat);
        var full = root.requestFullscreen ? iconButton('full', 'Fullscreen', toggleFull) : null; // iPhone has none for pages
        var top = add(el('div', 'wt-top'), add(el('div', 'wt-grow'), title, sub, who), stack);
        var bot = add(el('div', 'wt-bot'), pause, time, el('span', 'wt-grow'), mute, loud, mic, cc, talk, full, iconButton('leave', 'Leave', leave));
        add(stage, video, line, add(el('div', 'wt-note'), note), top, bot);
        document.body.appendChild(add(root, stage));
        appFullscreen(true);

        // A tap on the picture shows or hides the controls, as in any player.
        function tapped(e) {
            keyboard = e.detail === 0; // a button pressed with the keyboard is a click too
            if (menu) { closeMenu(); return; }
            if (top.contains(e.target) || bot.contains(e.target)) { wake(); return; }
            if (!root.classList.contains('wt-idle') && Date.now() - lastWake > 250) { root.classList.add('wt-idle'); } else { wake(); }
        }
        function wake() {
            root.classList.remove('wt-idle');
            lastWake = Date.now();
        }
        function keys(e) {
            // Jellyfin's own shortcuts must not react underneath.
            if (!root.contains(e.target) && e.target !== document.body) { return; }
            e.stopPropagation();
            keyboard = true;
            wake();
            if (/^(INPUT|BUTTON)$/.test(e.target.tagName) && e.key !== 'Escape') { return; }
            if (e.key === ' ' || e.key === 'k') { e.preventDefault(); togglePause(); }
            if (e.key === 'f' && full) { toggleFull(); }
            if (e.key === 'm') { video.muted = !video.muted; }
        }
        function toggleFull() { if (document.fullscreenElement) { document.exitFullscreen(); } else { root.requestFullscreen().catch(function () { }); } }
        function toggleChat() {
            if (side) { side.remove(); side = null; return; }
            var box = chatBox(id);
            side = add(el('div', 'wt-side'), add(el('div', 'wt-row'), el('h2', 'wt-grow', 'Chat'), iconButton('close', 'Hide chat', toggleChat)), box.root);
            root.appendChild(side);
            talk.classList.remove('wt-new');
            if (!PHONE) { box.input.focus(); }
        }
        function togglePause() {
            var t = team(id), s = t && t.stream;
            if (!s) { return; }
            s.position = livePosition(s); // react at once, the owner's player confirms a moment later
            s.at = Date.now() + clock;
            s.playing = !s.playing;
            wish = { id: s.id, playing: s.playing, position: s.position, at: s.at, since: Date.now() };
            send('POST', 'Teams/' + id + '/Control', { playing: s.playing }).catch(function () { wish = null; toast('Could not reach the team owner.'); refresh(); });
            self.update();
        }
        // Jellyfin turns a small AV1 or HEVC file into an H.264 stream several times its size, too much for many
        // connections. A viewer whose device plays the original picture gets that, copied and not re-encoded.
        // One that plays HEVC but not AV1 gets HEVC. Everyone else shares the H.264 stream.
        function ownPicture(s) {
            return ask('GET', 'Items/' + s.itemId, { userId: userId() }).then(function (r) { return r.json(); }).then(function (item) {
                var all = item.MediaStreams || [], v = all.filter(function (m) { return m.Type === 'Video'; })[0], caps = navigator.mediaCapabilities;
                // A picture subtitle the owner chose is part of the shared picture only.
                var burned = !s.direct && s.textTrack === null && all.some(function (m) { return m.Type === 'Subtitle' && !m.IsTextSubtitleStream; });
                if (!v || !caps || burned || v.VideoRangeType !== 'SDR' || !/^(av1|hevc)$/.test(v.Codec) || !/^main( 10)?$/i.test(v.Profile || '')) { return null; }
                function plays(type) {
                    return caps.decodingInfo({ type: 'media-source', video: { contentType: 'video/mp4; codecs="' + type + '"', width: v.Width, height: v.Height, bitrate: v.BitRate || 8000000, framerate: v.RealFrameRate || 24 } })
                        .then(function (r) { return r.supported && r.smooth && r.powerEfficient; }, function () { return false; });
                }
                var hevc = plays('hvc1.2.4.L' + (v.Codec === 'hevc' && v.Level || 120) + '.B0');
                if (v.Codec === 'hevc') { return hevc.then(function (ok) { return ok ? { codec: 'hevc', original: true } : null; }); }
                return plays('av01.0.' + ('0' + (v.Level || 8)).slice(-2) + 'M.' + (v.BitDepth === 10 ? '10' : '08')).then(function (ok) {
                    return ok ? { codec: 'av1', original: true } : hevc.then(function (ok) { return ok ? { codec: 'hevc', original: false } : null; });
                });
            });
        }
        // The owner plays the original file in PR1ME. The first browser to join has the server make a copy
        // that browsers can play, and offers it to the others: one transcode, however many are watching.
        function source(s) { return noOwn !== s.itemId ? s.id + '/own' : !s.direct ? s.id : s.id + '/' + (copy && copy.of === s.id ? 'mine' : s.copy || ''); }
        function makeCopy(s, own) {
            var mine = copy = { of: s.id, id: null, lengths: null, subtitle: null, offered: false, own: !!own, at: 0 }, profile = PROFILE;
            if (own) {
                profile = Object.assign({}, PROFILE, { CodecProfiles: [], TranscodingProfiles: [Object.assign({}, PROFILE.TranscodingProfiles[0], { VideoCodec: own.original ? own.codec : own.codec + ',h264' })] });
            }
            return ask('POST', 'Items/' + s.itemId + '/PlaybackInfo', { userId: userId() }, {
                UserId: userId(), DeviceProfile: profile, MaxStreamingBitrate: state.maxBitrate, AudioStreamIndex: own && s.audio !== null ? s.audio : undefined, EnableDirectPlay: false, EnableDirectStream: false,
                EnableTranscoding: true, AllowVideoStreamCopy: true, AllowAudioStreamCopy: true, AlwaysBurnInSubtitleWhenTranscoding: false
            }).then(function (r) { return r.json(); }).then(function (info) {
                var m = info.MediaSources[0];
                mine.id = info.PlaySessionId;
                mine.subtitle = m.DefaultSubtitleStreamIndex >= 0 ? m.DefaultSubtitleStreamIndex : null;
                var full = client().getUrl(m.TranscodingUrl.replace(/^\//, ''));
                if (own) {
                    // Only worth it when the server does what was asked for. It picks H.264 when it may not make HEVC.
                    if (/SubtitleMethod=Encode/i.test(full) || (own.original ? /TranscodeReasons=[^&]*(Video|Bitrate)/i : /TranscodeReasons=[^&]*Bitrate/i).test(full)) { throw new Error('no own picture'); }
                    return fetch(full).then(function (r) { return r.text(); }).then(function (text) {
                        if (!(own.codec === 'av1' ? /av01/ : /hvc1|hev1/).test(text)) { throw new Error('no own picture'); }
                        return full;
                    });
                }
                return pieceLengths(m.TranscodingUrl).then(function (lengths) {
                    mine.lengths = lengths;
                    return full;
                });
            });
        }
        function offerCopy() {
            var mine = copy;
            if (!mine || !mine.id || Date.now() - mine.at < (mine.offered || mine.own ? 10000 : 1500) || (!mine.offered && video.readyState < 2)) { return; }
            mine.at = Date.now();
            if (mine.offered || mine.own) { ask('POST', 'Sessions/Playing/Ping', { playSessionId: mine.id }).catch(function () { }); } // or a long pause ends it
            if (mine.own) { return; }
            send('POST', 'Teams/' + id + '/Copy', { stream: mine.of, playSessionId: mine.id, durations: mine.offered ? undefined : mine.lengths, subtitle: mine.subtitle }).then(function () {
                mine.offered = true;
            }, function (e) {
                mine.offered = false;
                if (e.status) { refresh(); } // another browser may have been first: update() switches to theirs
            });
        }
        function dropCopy() {
            var mine = copy;
            copy = null;
            if (!mine || !mine.id) { return; }
            if (mine.offered) { send('DELETE', 'Teams/' + id + '/Copy').catch(function () { }); }
            ask('DELETE', 'Videos/ActiveEncodings', { deviceId: client().deviceId(), playSessionId: mine.id }).catch(function () { });
        }
        function leave() {
            gone = true;
            player = null;
            dropCopy();
            if (hls) { hls.destroy(); }
            video.removeAttribute('src');
            video.load();
            clearInterval(timer);
            clearInterval(cueTimer);
            window.removeEventListener('keydown', keys, true);
            window.removeEventListener('hashchange', leave);
            window.removeEventListener('popstate', leave);
            if (document.fullscreenElement) { document.exitFullscreen(); }
            root.remove();
            appFullscreen(false);
            refresh('00000000-0000-0000-0000-000000000000');
        }

        function open(s) {
            if (copy && copy.of !== s.id) { dropCopy(); }
            var url = 'WatchTeam/Teams/' + id + '/hls/' + (s.direct ? s.copy : s.id) + '/main.m3u8', alone = noOwn !== s.itemId, own = alone || (s.direct && !s.copy);
            opening = true;
            subKey = '';
            var c = client(), key = playing = source(s);
            var found = !own ? Promise.resolve(c.getUrl(url)) : !alone ? makeCopy(s) : ownPicture(s).then(function (kind) {
                if (gone || playing !== key) { return null; }
                if (!kind) { throw new Error('no own picture'); }
                return makeCopy(s, kind);
            });
            function share() { dropCopy(); noOwn = s.itemId; playing = null; opening = false; self.update(); }
            // The owner may have moved on while the player loaded.
            function here() { var t = team(id); return Math.max(0, livePosition((t && t.stream) || s)); }
            function again() { setTimeout(function () { if (!gone && playing === key) { dropCopy(); playing = null; refresh(); } }, 2000); }
            Promise.all([loadHls(), found]).then(function (r) {
                var Hls = r[0], from = r[1];
                if (gone || playing !== key) { return; }
                opening = false;
                if (hls) { hls.destroy(); hls = null; }
                if (!Hls.isSupported()) {
                    video.src = own ? from : from + '?ApiKey=' + encodeURIComponent(c.accessToken());
                    video.addEventListener('loadedmetadata', function () { video.currentTime = here(); }, { once: true });
                    video.onerror = function () { if (video.src) { again(); } };
                    return;
                }
                hls = new Hls({
                    startPosition: here(),
                    maxBufferLength: 60, maxMaxBufferLength: 90, backBufferLength: 60,
                    fragLoadPolicy: { default: { maxTimeToFirstByteMs: 20000, maxLoadTimeMs: 60000, timeoutRetry: { maxNumRetry: 6, retryDelayMs: 500, maxRetryDelayMs: 4000 }, errorRetry: { maxNumRetry: 8, retryDelayMs: 500, maxRetryDelayMs: 4000 } } },
                    xhrSetup: function (x) { x.setRequestHeader('Authorization', 'MediaBrowser Token="' + c.accessToken() + '"'); }
                });
                hls.on(Hls.Events.ERROR, function (_, d) {
                    if (!d.fatal || gone) { return; }
                    if (d.type === Hls.ErrorTypes.MEDIA_ERROR) { if (alone) { share(); } else { hls.recoverMediaError(); } return; }
                    again();
                });
                if (alone) { subtitles(s); }
                hls.loadSource(from);
                hls.attachMedia(video);
                jumped = Date.now();
                ahead = false;
            }).catch(function () {
                if (gone || playing !== key) { return; }
                if (alone) { share(); return; }
                opening = false;
                toast('The video could not load. Trying again…');
                again();
            });
        }

        // Drawn here, not by the browser: iPhones show no subtitles for this kind of video.
        function subtitles(s) {
            if (textsOf !== s.itemId) { loadTexts(s); }
            var index = choice !== 'owner' ? choice : s.direct && copy && copy.own ? copy.subtitle : s.textTrack, key = s.itemId + '/' + index;
            if (index === undefined) { index = null; }
            if (key === subKey) { return; }
            subKey = key;
            cues = [];
            drawCue();
            if (index === null) { return; }
            ask('GET', 'Videos/' + s.itemId + '/' + s.itemId + '/Subtitles/' + index + '/0/Stream.js').then(function (r) { return r.json(); }).then(function (d) {
                if (gone || key !== subKey) { return; }
                cues = (d.TrackEvents || []).map(function (c) {
                    // Styling codes are not for reading. It is put on the page as plain text.
                    return { from: c.StartPositionTicks / 1e7, to: c.EndPositionTicks / 1e7, text: c.Text.replace(/<br\s*\/?>|\\N/gi, '\n').replace(/<[^>]*>|\{\\[^}]*\}/g, '').trim() };
                });
                drawCue();
            }).catch(function () { if (key === subKey) { toast('Subtitles could not be loaded.'); } });
        }
        function drawCue() {
            var now = video.currentTime, text = cues.filter(function (c) { return c.from <= now && now < c.to; }).map(function (c) { return c.text; }).join('\n');
            if (text !== line.textContent) { line.textContent = text; }
        }
        // Each viewer's own look, from Jellyfin's Settings > Subtitles on this device.
        function styleCue() {
            var own = {};
            try { own = JSON.parse(localStorage.getItem(userId() + '-localplayersubtitleappearance3')) || {}; } catch (e) { /* the usual look */ }
            cueSize = { smaller: 0.6, small: 0.75, large: 1.25, larger: 1.45, extralarge: 1.6 }[own.textSize] || 1;
            line.style.fontWeight = own.textWeight === 'bold' ? 'bold' : 'normal';
            line.style.color = own.textColor || '';
            line.style.backgroundColor = own.textBackground || '';
            line.style.fontFamily = { typewriter: '"Courier New",monospace', print: 'Georgia,"Times New Roman",serif', console: 'Consolas,Menlo,Monaco,monospace', cursive: '"Lucida Handwriting","Brush Script MT",cursive', casual: 'Gabriola,"Segoe Print","Comic Sans MS",Chalkboard,sans-serif', smallcaps: '"Copperplate Gothic",Copperplate,sans-serif' }[own.font] || '';
            line.style.fontVariant = own.font === 'smallcaps' ? 'small-caps' : '';
            line.style.textShadow = {
                none: 'none',
                raised: '-.04em -.04em #fff,.04em .04em #000',
                depressed: '.04em .04em #fff,-.04em -.04em #000',
                uniform: '0 0 .05em #000,.04em .04em 0 #000,-.04em -.04em 0 #000,.04em -.04em 0 #000,-.04em .04em 0 #000'
            }[own.dropShadow] || '';
        }
        // Sized by the picture, not the screen: a phone held upright or an open chat leaves a small picture.
        function sizeCue() {
            var high = Math.min(stage.clientHeight, stage.clientWidth * (video.videoHeight / video.videoWidth || 0.5625));
            var size = Math.round(Math.max(11, Math.min(34, Math.max(14, high * 0.045)) * cueSize)) + 'px';
            if (line.style.fontSize !== size) { line.style.fontSize = size; }
        }
        function loadTexts(s) {
            textsOf = s.itemId;
            texts = [];
            choice = 'owner';
            ask('GET', 'Items/' + s.itemId, { userId: userId() }).then(function (r) { return r.json(); }).then(function (item) {
                if (gone || textsOf !== s.itemId) { return; }
                texts = (item.MediaStreams || []).filter(function (m) { return m.Type === 'Subtitle' && m.IsTextSubtitleStream; });
                cc.hidden = !texts.length;
            }, function () { textsOf = null; });
        }
        function closeMenu() { if (menu) { menu.remove(); menu = null; cc.setAttribute('aria-expanded', 'false'); wake(); } }
        function toggleMenu() {
            if (menu) { closeMenu(); return; }
            var t = team(id);
            menu = el('div', 'wt-menu');
            menu.setAttribute('role', 'menu');
            function item(label, value) {
                var b = el('button', '', label);
                b.type = 'button';
                b.setAttribute('role', 'menuitemradio');
                b.setAttribute('aria-checked', String(choice === value));
                b.addEventListener('click', function (e) {
                    e.stopPropagation();
                    choice = value;
                    closeMenu();
                    var now = team(id);
                    if (now && now.stream) { subtitles(now.stream); }
                });
                add(menu, b);
            }
            item('Same as ' + (t ? t.owner.name : 'the owner'), 'owner');
            item('Off', null);
            texts.forEach(function (m) { item(m.DisplayTitle || m.Language || 'Subtitle ' + m.Index, m.Index); });
            cc.setAttribute('aria-expanded', 'true');
            add(stage, menu);
        }

        // Follow the owner. Every change of speed or jump is a visible hitch on phones, and reports over a
        // mobile network are off by some tenths of a second, so small gaps are left alone.
        function sync() {
            var t = team(id), s = t && t.stream;
            if (!s || !s.allowed) { return; }
            var now = Date.now(), target = Math.min(livePosition(s), Math.max(0, s.duration - 0.5));
            time.textContent = clockText(target) + ' / ' + clockText(s.duration);
            sizeCue();
            // The owner skipped: go there now, however recent the last jump was.
            if (seen && Math.abs(target - seen.at - (s.playing ? (now - seen.when) / 1000 * s.rate : 0)) > 1.5) { lastSeek = 0; }
            seen = { at: target, when: now };
            if (opening || video.readyState < 1 || video.seeking) { return; }
            // How long this connection needs before it shows a picture after a jump.
            if (jumped && video.readyState > 2) { lead = Math.min(15, (now - jumped) / 1000); jumped = 0; }
            var off = target - video.currentTime, gap = Math.abs(off), since = now - lastSeek, left = 0, there = false;
            for (var i = 0; i < video.buffered.length; i++) {
                if (video.buffered.start(i) <= video.currentTime + 0.1 && video.buffered.end(i) > video.currentTime) { left = video.buffered.end(i) - video.currentTime; }
                if (video.buffered.start(i) <= target && video.buffered.end(i) > target + 1) { there = true; }
            }
            // Jumping to what is not loaded yet throws away the piece on its way. On a slow connection that never
            // ends, so there it may fall further behind, and a jump aims at where the owner will be by then.
            var skipped = lastSeek === 0, far = there ? 4 : 4 + 1.5 * lead, stuck = s.playing && video.readyState < 3;
            if (ahead && (off > -0.3 || !s.playing)) { ahead = false; }
            if (!ahead && (s.playing ? (gap > far && since > 4000 && (!stuck || there || skipped || since > 30000)) || (gap > 1.5 && there && since > 20000) : gap > 1.5 && since > 4000)) {
                lastSeek = now;
                ahead = s.playing && !there && lead > 1;
                video.currentTime = Math.min(target + (ahead ? lead : 0), Math.max(0, s.duration - 0.5));
                if (!there) { jumped = now; }
                off = gap = 0;
            }
            // Once closing a gap, go on until it is really closed.
            var closing = Math.abs(video.playbackRate - s.rate) > 0.001;
            var rate = !s.playing || gap < (closing ? 0.1 : 0.5) || (off > 0 && left < 5) ? s.rate : s.rate * (1 + (off > 0 ? 1 : -1) * (gap > 1 ? 0.06 : 0.03));
            if (Math.abs(video.playbackRate - rate) > 0.001) { video.playbackRate = rate; }
            if (s.playing && !ahead && video.paused) {
                video.play().catch(function (e) {
                    if (e.name === 'NotAllowedError' && !video.muted) { video.muted = true; toast('Sound is off. Tap the speaker to turn it on.'); }
                });
            } else if ((!s.playing || ahead) && !video.paused) { video.pause(); }
            note.textContent = !s.playing ? 'Paused' : ahead || video.readyState < 3 ? 'Loading…' : '';
        }

        var self = {
            id: id,
            copying: function () { return !!copy && copy.offered; },
            update: function () {
                var t = team(id), s = t && t.stream;
                if (!t) { leave(); toast('You are no longer in this team.'); return; }
                if (s && !s.allowed) { leave(); toast(t.owner.name + ' switched to something your account can’t open.'); return; }
                stack.textContent = '';
                watching(t).forEach(function (p) { add(stack, avatar(p)); });
                who.textContent = s ? 'Watching: ' + names(watching(t)) : '';
                var inVoice = voice && voice.team === id;
                mic.hidden = !state.voice;
                loud.hidden = !inVoice;
                mic.classList.toggle('wt-on', !!inVoice && !voice.muted);
                setIcon(mic, inVoice && voice.muted ? 'micOff' : 'mic', !inVoice ? 'Join voice' : voice.muted ? 'Unmute' : 'Mute');
                talk.classList.toggle('wt-new', !side && unread(t));
                if (!s) {
                    // Between episodes there is a short gap, so wait before giving up.
                    endedAt = endedAt || Date.now();
                    video.pause();
                    note.textContent = 'Waiting for ' + t.owner.name + '…';
                    return;
                }
                endedAt = 0;
                title.textContent = s.title;
                sub.textContent = s.subtitle || '';
                setIcon(pause, s.playing ? 'pause' : 'play', s.playing ? 'Pause for everyone' : 'Resume for everyone');
                // Somebody else's copy was ready first: one is enough.
                if (copy && !copy.own && !copy.offered && s.copy && s.copy !== copy.id) { dropCopy(); }
                if (playing !== source(s)) { open(s); }
                subtitles(s);
                sync();
            }
        };
        function onVolume() { mute.hidden = !video.muted; setIcon(mute, video.muted ? 'muted' : 'volume', video.muted ? 'Unmute' : 'Mute'); }
        video.addEventListener('volumechange', onVolume);
        stage.addEventListener('click', tapped);
        // Phones send a made-up mouse move before each tap: only a real mouse wakes the controls by moving.
        root.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' && (e.movementX || e.movementY) && Date.now() - lastWake > 300) { wake(); } });
        window.addEventListener('keydown', keys, true);
        window.addEventListener('hashchange', leave);
        window.addEventListener('popstate', leave);
        var timer = setInterval(function () {
            if (endedAt && Date.now() - endedAt > 60000) { leave(); toast('The team owner stopped watching.'); return; }
            sync();
            offerCopy();
            // Stay visible for someone moving through the buttons with the keyboard.
            if (!video.paused && !menu && Date.now() - lastWake > 3000 && !(keyboard && bot.contains(document.activeElement))) { root.classList.add('wt-idle'); }
        }, 500);
        var cueTimer = setInterval(drawCue, 100);
        styleCue();
        sizeCue();
        wake();
        pause.focus({ preventScroll: true });
        return self;
    }

    /* ---------- owner's side ---------- */

    // One stream that every browser can play, so the server prepares it once for the whole team.
    var PROFILE = {
        DirectPlayProfiles: [], ContainerProfiles: [],
        TranscodingProfiles: [{ Type: 'Video', Container: 'mp4', Protocol: 'hls', VideoCodec: 'h264', AudioCodec: 'aac', Context: 'Streaming', MaxAudioChannels: '2', MinSegments: 1, BreakOnNonKeyFrames: false }],
        CodecProfiles: [{ Type: 'Video', Codec: 'h264', Conditions: [
            { Condition: 'EqualsAny', Property: 'VideoProfile', Value: 'high|main|baseline|constrained baseline', IsRequired: false },
            { Condition: 'EqualsAny', Property: 'VideoRangeType', Value: 'SDR', IsRequired: false },
            { Condition: 'LessThanEqual', Property: 'VideoLevel', Value: '51', IsRequired: false },
            { Condition: 'LessThanEqual', Property: 'VideoBitDepth', Value: '8', IsRequired: false },
            { Condition: 'LessThanEqual', Property: 'Width', Value: '1920', IsRequired: false }
        ] }],
        SubtitleProfiles: [{ Format: 'vtt', Method: 'External' }]
    };
    var shared = null, bound = null, busy = false, again = false, lastBeat = 0;

    function sharingTeam() { var t = ownTeam(); return t && t.sharing && t.members.length ? t : null; }

    var open = XMLHttpRequest.prototype.open, sendXhr = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (method, url) {
        this.__wt = /^post$/i.test(method) && /\/Items\/[^/]+\/PlaybackInfo/i.test(String(url));
        return open.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function (body) {
        if (this.__wt && typeof body === 'string') {
            try {
                var q = JSON.parse(body);
                if (q.IsPlayback) {
                    shared = null;
                    if (sharingTeam() && !q.LiveStreamId) {
                        q.DeviceProfile = PROFILE;
                        q.EnableDirectPlay = false;
                        q.EnableDirectStream = false;
                        q.AlwaysBurnInSubtitleWhenTranscoding = false;
                        q.MaxStreamingBitrate = Math.min(q.MaxStreamingBitrate || state.maxBitrate, state.maxBitrate);
                        body = JSON.stringify(q);
                        this.addEventListener('load', function () { onPlaybackInfo(this); });
                    }
                }
            } catch (e) { /* not ours: send it untouched */ }
        }
        return sendXhr.call(this, body);
    };

    function onPlaybackInfo(xhr) {
        try {
            var info = typeof xhr.response === 'string' ? JSON.parse(xhr.response) : xhr.response;
            var url = info.MediaSources[0].TranscodingUrl;
            if (!/\/master\.m3u8/.test(url)) { return; }
            var track = /[?&]AudioStreamIndex=(\d+)/i.exec(url), mine = shared = { id: info.PlaySessionId, durations: null, audio: track ? +track[1] : undefined, known: false };
            pieceLengths(url).then(function (lengths) {
                mine.durations = lengths;
                beat();
            }).catch(function () { if (shared === mine) { shared = null; } });
        } catch (e) { shared = null; }
    }

    function beat() {
        var t = sharingTeam(), s = shared, v = bound;
        if (!t || !s || !s.durations || !v || !v.isConnected || v.readyState < 2) { return; }
        if (busy) { again = true; return; }
        busy = true;
        lastBeat = Date.now();
        send('POST', 'Teams/' + t.id + '/Stream', {
            playSessionId: s.id, position: v.currentTime, rate: v.playbackRate || 1,
            playing: !v.paused && !v.seeking && v.readyState > 2,
            durations: s.known ? undefined : s.durations, audio: s.audio
        }).then(function () { s.known = true; if (!team(t.id).stream) { refresh(); } }, function (e) { if (e.status === 409 && s.known) { s.known = false; again = true; } }).then(function () {
            busy = false;
            if (again) { again = false; beat(); }
        });
    }

    function watchOwnPlayer() {
        var v = document.querySelector('.videoPlayerContainer video');
        if (v !== bound) {
            var had = bound;
            bound = v;
            if (v && !v.__wt) {
                v.__wt = true;
                ['playing', 'pause', 'seeking', 'seeked', 'waiting', 'ratechange'].forEach(function (n) { v.addEventListener(n, function () { if (v === bound) { beat(); } }); });
            }
            if (had && !v) {
                shared = null;
                var t = ownTeam();
                if (t && t.stream) { act('DELETE', 'Teams/' + t.id + '/Stream').then(function () { }); }
                ownerButton();
                if (state) { showPopup(); }
            }
        }
        if (Date.now() - lastBeat > 5000) { beat(); }
    }

    window.addEventListener('pagehide', function (e) {
        var t = ownTeam(), c = client();
        // Other plugins dispatch this event themselves while the page stays open.
        if (!e.isTrusted) { return; }
        if (voice && voice.id) { bye('Voice/' + voice.id); }
        if (t && shared && bound) { bye('Teams/' + t.id + '/Stream'); }
        if (player && player.copying()) { bye('Teams/' + player.id + '/Copy'); }
        function bye(path) { fetch(c.getUrl('WatchTeam/' + path), { method: 'DELETE', keepalive: true, headers: { Authorization: 'MediaBrowser Token="' + c.accessToken() + '"' } }); }
    });

    // Chat for the owner, on top of Jellyfin's own player.
    function ownerButton() {
        var t = sharingTeam(), on = t && shared && bound, b = document.getElementById('wt-osd'), d = document.getElementById('wt-drawer');
        if (!on) { if (b) { b.remove(); } if (d) { d.remove(); } return; }
        if (!b) {
            b = iconButton('chat', 'Team chat', function () { toggleDrawer(t.id); });
            b.id = 'wt-osd';
            b.className = 'wt wt-i';
            b.insertBefore(el('span', 'wt-stack'), b.firstChild);
            document.body.appendChild(b);
        }
        b.classList.toggle('wt-new', !d && unread(t));
        var others = t.viewers.filter(function (p) { return p.id !== state.me; }), stack = b.firstChild;
        stack.textContent = '';
        others.slice(0, 5).forEach(function (p) { add(stack, avatar(p)); });
        setLabel(b, 'Team chat. ' + (others.length ? 'Watching with you: ' + names(others) : 'Nobody has joined yet'));
    }
    function toggleDrawer(id) {
        var d = document.getElementById('wt-drawer');
        if (d) { d.remove(); return; }
        var box = chatBox(id);
        d = add(el('div', 'wt wt-side'), add(el('div', 'wt-row'), el('h2', 'wt-grow', 'Chat'), iconButton('close', 'Hide chat', function () { d.remove(); })), box.root);
        d.id = 'wt-drawer';
        document.body.appendChild(d);
        if (!PHONE) { box.input.focus(); }
    }
    // Typing in any of our boxes must not trigger Jellyfin's player shortcuts.
    ['keydown', 'keyup', 'keypress'].forEach(function (n) {
        window.addEventListener(n, function (e) {
            if (e.target && e.target.closest && e.target.closest('#wt-drawer,#wt-panel')) {
                if (n === 'keydown' && e.key === 'Escape') { closePanel(); var d = document.getElementById('wt-drawer'); if (d) { d.remove(); } }
                e.stopImmediatePropagation();
            }
        }, true);
    });

    /* ---------- header button ---------- */

    // Jellyfin 12's default layout hides the legacy header behind an inline display:none wrapper.
    function hiddenByInlineStyle(node) {
        for (var n = node; n && n !== document.body; n = n.parentElement) {
            if (n.style && n.style.display === 'none') { return true; }
        }
        return false;
    }
    // The legacy .headerRight when it is on screen, otherwise the button tray of the new toolbar.
    function findTray() {
        var legacy = document.querySelector('.skinHeader:not(.osdHeader) .headerRight');
        if (legacy && !hiddenByInlineStyle(legacy) && legacy.offsetParent !== null) { return legacy; }
        var userButton = document.querySelector('[aria-controls="app-user-menu"]');
        var toolbar = (userButton && userButton.closest('.MuiToolbar-root')) || document.querySelector('.MuiAppBar-root .MuiToolbar-root');
        if (!toolbar) { return null; }
        var userBox = userButton;
        while (userBox && userBox.parentElement !== toolbar) { userBox = userBox.parentElement; }
        var tray = userBox && userBox.previousElementSibling;
        if (tray && !tray.matches('button, a, [role="button"]')) { return tray; }
        var own = toolbar.querySelector(':scope > .wt-tray');
        if (!own) {
            own = el('div', 'wt-tray');
            toolbar.insertBefore(own, userBox || null);
        }
        return own;
    }
    function ensureButton() {
        var existing = document.getElementById('wt-btn');
        if (!state || state.hidden) {
            if (state && existing) { existing.remove(); closePanel(); }
            return;
        }
        if (existing && !hiddenByInlineStyle(existing)) { return; }
        var tray = findTray();
        if (!tray) { return; }
        if (!btn) {
            btn = el('button', 'headerButton headerButtonRight paper-icon-button-light');
            btn.type = 'button';
            btn.id = 'wt-btn';
            btn.setAttribute('aria-haspopup', 'dialog');
            btn.setAttribute('aria-expanded', 'false');
            setLabel(btn, 'Watch Team');
            add(btn, icon(ICON.team), el('i'));
            btn.addEventListener('click', function () { if (panel) { closePanel(); } else { openPanel(); } });
        }
        tray.insertBefore(btn, tray.firstChild);
    }

    /* ---------- start ---------- */

    var user = null, listening = null, lastPoll = 0;
    function tick() {
        var id = userId();
        if (id !== user) {
            user = id;
            endVoice();
            state = null; shared = null; read = {}; heard = {}; dismissed = {}; answered = asked;
            closePanel();
            var pop = document.getElementById('wt-pop');
            if (pop) { pop.remove(); }
            if (btn && !id) { btn.remove(); }
            lastPoll = 0;
        }
        if (!id) { return; }
        var c = client();
        if (listening !== c && c.subscribe) {
            listening = c;
            c.subscribe(['GeneralCommand'], function (m) { 
                if (!m.Data || m.Data.Name !== 'WatchTeam') { return; }
                var a = m.Data.Arguments || {};
                if (a.Voice) { onSignal(a.From, a.To, a.Voice); return; }
                lastPoll = Date.now();
                refresh();
            });
        }
        callLost();
        if (voice && mixer && mixer.state !== 'running') { wakeMixer(); } // phones stop it after a call or in the background
        if (voice && voice.mic) { allowMic(true); } // in case Jellyfin's player switched it back
        ensureButton();
        watchOwnPlayer();
        // The server pushes changes. This slow poll only covers a dropped connection.
        if (Date.now() - lastPoll > 20000 && (player || voice || !document.hidden || !state)) { lastPoll = Date.now(); refresh(); }
    }

    var style = el('style');
    style.id = 'wt-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    window.addEventListener('hashchange', closePanel);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { lastPoll = 0; } });
    setInterval(function () { try { tick(); } catch (e) { console.debug('[Watch Team]', e); } }, 1000);
})();
