/* Shigeo Mini App · logica (parte 1/4) */
(function () {
  'use strict';

  // ---------- Telegram ----------
  var tg = (window.Telegram && window.Telegram.WebApp) ? window.Telegram.WebApp : null;
  if (tg) {
    try { tg.ready(); tg.expand(); } catch (e) {}
    try { tg.setHeaderColor('#000000'); tg.setBackgroundColor('#000000'); } catch (e) {}
  }
  var initData = tg ? (tg.initData || '') : '';
  var tgUser = (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) ? tg.initDataUnsafe.user : null;
  var forceDemo = /[?&]demo=1/.test(location.search);
  var API_BASE = window.__API_BASE__ || location.pathname;

  function $(s) { return document.querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function haptic(type) {
    try { if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred(type || 'light'); } catch (e) {}
  }

  // ---------- Dominio ----------
  var KINDS = { opening: 'Opening', ending: 'Ending', insert_song: 'Insert song', ost: 'OST', remix: 'Remix', other: 'Otro' };
  function kindLabel(k) { return KINDS[k] || 'Otro'; }
  function band(p) {
    if (p == null || isNaN(p)) return { tone: '#ffffff', key: 'none' };
    if (p < 25) return { tone: '#7c879b', key: 'calm' };
    if (p < 50) return { tone: '#38e1ff', key: 'awake' };
    if (p < 75) return { tone: '#ffd43b', key: 'charged' };
    if (p < 90) return { tone: '#ff8a3d', key: 'limit' };
    return { tone: '#ff3d68', key: 'boom' };
  }
  function verdict(p) {
    if (p == null || isNaN(p)) return 'Todavía no siento nada por esta canción.';
    if (p < 25) return '…casi no me llega.';
    if (p < 50) return 'Algo despierta, pero poco.';
    if (p < 75) return 'Esto me está gustando.';
    if (p < 90) return 'Cuidado… está subiendo.';
    return '¡Explosión! No puedo contenerme.';
  }

  // ---------- Datos demo (para ?demo=1 o si el backend no responde) ----------
  function demo(id, title, artist, anime, kind, avg, votes, my, year) {
    return {
      id: id, title: title, artist: artist, anime_title: anime, song_kind: kind,
      release_year: year || null, emotion_avg: avg, votes_count: votes, score: 0,
      my_vote: (my == null ? null : my), audio_url: null
    };
  }
  var DEMO_TRACKS = [
    demo('d1', 'Kaikai Kitan', 'Eve', 'Jujutsu Kaisen', 'opening', 93, 41, null, 2020),
    demo('d2', 'Gurenge', 'LiSA', 'Demon Slayer: Kimetsu no Yaiba', 'opening', 86, 23, 95, 2019),
    demo('d3', "The Cruel Angel's Thesis", 'Yoko Takahashi', 'Neon Genesis Evangelion', 'opening', 81, 30, null, 1995),
    demo('d4', 'Unravel', 'TK from Ling tosite sigure', 'Tokyo Ghoul', 'opening', 74, 18, null, 2014),
    demo('d5', 'Idol', 'YOASOBI', 'Oshi no Ko', 'opening', 63, 12, 75, 2023),
    demo('d6', 'Crossing Field', 'LiSA', 'Sword Art Online', 'opening', 57, 9, null, 2012),
    demo('d7', 'Silhouette', 'KANA-BOON', 'Naruto Shippuden', 'opening', 48, 7, null, 2014),
    demo('d8', 'Fukashigi no Carte', 'Mai Kondo', 'Rascal Does Not Dream of Bunny Girl Senpai', 'ending', 33, 4, null, 2018),
    demo('d9', "A Cruel Angel's Thesis (Remix)", 'Yoko Takahashi', 'Neon Genesis Evangelion', 'remix', 21, 3, null, 2020)
  ];
  function demoScore(t) {
    return ((t.emotion_avg == null ? 0 : t.emotion_avg) * t.votes_count + 250) / (t.votes_count + 5);
  }

  var DEMO_DEALS = [
    { id: -234, name: 'Portal Bundle', discount_percent: 85, original_price: 1998, final_price: 298, currency: 'USD', image: 'https://cdn.akamai.steamstatic.com/steam/apps/620/header.jpg', url: 'https://store.steampowered.com/bundle/234/Portal_Bundle/', expires_at: null, is_bundle: true, items_count: 2, included_names: ['Portal', 'Portal 2'], savings_amount: 1700, per_game_price: 149 },
    { id: -320795, name: 'Batman: Arkham Collection', discount_percent: 85, original_price: 5999, final_price: 899, currency: 'USD', image: 'https://cdn.akamai.steamstatic.com/steam/apps/208650/header.jpg', url: 'https://store.steampowered.com/sub/320795/', expires_at: null, is_bundle: true, items_count: 4, included_names: ['Arkham Asylum', 'Arkham City', 'Arkham Knight'], savings_amount: 5100, per_game_price: 225 },
    { id: 1174180, name: 'Red Dead Redemption 2', discount_percent: 75, original_price: 5999, final_price: 1499, currency: 'USD', image: 'https://cdn.akamai.steamstatic.com/steam/apps/1174180/header.jpg', url: 'https://store.steampowered.com/app/1174180/', expires_at: null, is_bundle: false },
    { id: 1091500, name: 'Cyberpunk 2077', discount_percent: 70, original_price: 5999, final_price: 1799, currency: 'USD', image: 'https://cdn.akamai.steamstatic.com/steam/apps/1091500/header.jpg', url: 'https://store.steampowered.com/app/1091500/', expires_at: null, is_bundle: false }
  ];

  // ---------- Estado ----------
  var state = {
    tab: 'top', win: 'all', kind: 'all', steamFilter: 'all', steamQuery: '',
    tracks: [], deals: [], me: null, summary: null, uploads: [],
    demo: forceDemo, loading: false, token: 0,
    playing: null, sheetTrack: null, pct: 50
  };
  if (forceDemo) {
    var dbEl = $('#demoBar');
    if (dbEl) dbEl.classList.remove('hidden');
  }

  function api(action, payload) {
    if (state.demo) return Promise.reject(new Error('demo'));
    var body = Object.assign({ action: action }, payload || {});
    return fetch(API_BASE, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-telegram-init-data': initData },
      body: JSON.stringify(body)
    }).then(function (res) {
      return res.json().then(function (data) {
        if (!res.ok || data.error) throw new Error((data && data.error) || ('HTTP ' + res.status));
        return data;
      });
    });
  }
  function enableDemo() {
    state.demo = true;
    var dbEl = $('#demoBar');
    if (dbEl) dbEl.classList.remove('hidden');
  }
  function fmtTime() { return 0; }
  function toast(msg) {
    var el = $('#toastFallback');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  // ---------- Render: piezas ----------
  function segHtml(pct) {
    var filled = pct == null ? 0 : clamp(Math.round(pct / 10), 0, 10);
    var out = '<div class="seg" aria-hidden="true">';
    for (var i = 1; i <= 10; i++) out += '<i class="' + (i <= filled ? 'on' : '') + '"></i>';
    return out + '</div>';
  }
  var ICON_PLAY = '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>';
  var ICON_PAUSE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><rect x="5.5" y="4.5" width="4.6" height="15" rx="1"/><rect x="13.9" y="4.5" width="4.6" height="15" rx="1"/></svg>';
  var ICON_MUTE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" stroke="none"/><path d="M17 9l4 6M21 9l-4 6"/></svg>';

  function cardHtml(t, rank, reason, index) {
    var pct = (t.emotion_avg == null || isNaN(t.emotion_avg)) ? null : Number(t.emotion_avg);
    var b = band(pct);
    var isBoom = pct != null && pct >= 90;
    var cls = 'card' + (rank ? (rank <= 3 ? ' podium' : '') : ' no-rank') + (isBoom ? ' is-boom' : '');
    var style = '--d:' + Math.min(index * 45, 360) + 'ms;--tone:' + b.tone;
    var rankHtml = rank
      ? '<div class="c-rank num"><span>' + (rank < 10 ? '0' + rank : rank) + '</span></div>'
      : '';
    var playBtn;
    if (t.audio_url) {
      var playing = state.playing === t.id;
      playBtn = '<button class="rnd play' + (playing ? ' playing' : '') + '" data-play="' + esc(t.id) + '" aria-label="' +
        (playing ? 'Pausar' : 'Reproducir') + '">' + (playing ? ICON_PAUSE : ICON_PLAY) + '</button>';
    } else {
      playBtn = '<button class="rnd play" disabled aria-label="Sin audio">' + ICON_MUTE + '</button>';
    }
    var pctHtml = pct == null
      ? '<div class="c-pct none num">—<small>%</small></div>'
      : '<div class="c-pct num">' + Math.round(pct) + '<small>%</small></div>';
    return '' +
      '<article class="' + cls + '" style="' + style + '" data-aura data-vote="' + esc(t.id) + '" tabindex="0" role="button" aria-label="' +
        esc(t.title) + ' — ' + (pct == null ? 'sin lecturas' : Math.round(pct) + ' por ciento') + '. Votar">' +
        rankHtml +
        '<div class="c-main">' +
          '<div class="c-top"><span class="c-anime">' + esc(t.anime_title || 'Anime sin especificar') + '</span>' +
            '<span class="tag">' + esc(kindLabel(t.song_kind)) + '</span></div>' +
          '<h3 class="c-title">' + esc(t.title) + '</h3>' +
          '<div class="c-artist">' + esc(t.artist || 'Artista desconocido') + (t.release_year ? ' · ' + esc(t.release_year) : '') + '</div>' +
          segHtml(pct) +
          '<div class="c-foot">' + pctHtml +
            '<div class="c-verdict">' + esc(verdict(pct)) + '</div>' +
            '<div class="c-votes">' + (t.votes_count || 0) + '<br>votos</div>' +
          '</div>' +
          (t.my_vote != null ? '<div class="c-mine">Tu lectura: ' + Math.round(Number(t.my_vote)) + '%</div>' : '') +
          (reason ? '<div class="c-reason">' + esc(reason) + '</div>' : '') +
        '</div>' +
        '<div class="c-side">' + playBtn + '</div>' +
      '</article>';
  }

  function skeletonHtml(n) {
    var s = '';
    for (var i = 0; i < (n || 4); i++) s += '<div class="sk"></div>';
    return s;
  }
  function emptyHtml(title, text) {
    return '<div class="empty"><div class="void" aria-hidden="true"></div><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p></div>';
  }

  // ---------- parte 2/4: filtros, perfil, carga, audio ----------
  var WIN_LABEL = { week: 'Semana', month: 'Mes', all: 'Todo' };
  var WIN_MAP = { 'Semana': 'week', 'Mes': 'month', 'Todo': 'all' };
  var KIND_LABEL = { all: 'Todo', opening: 'OP', ending: 'ED', ost: 'OST' };
  var KIND_MAP = { 'Todo': 'all', 'OP': 'opening', 'ED': 'ending', 'OST': 'ost' };

  var STEAM_LABEL = { all: 'Todo', single: 'Juegos', combos: 'Combos', big: '50%+', free: 'Gratis' };
  var STEAM_MAP = { 'Todo': 'all', 'Juegos': 'single', 'Combos': 'combos', '50%+': 'big', 'Gratis': 'free' };

  function fmtSteamPrice(cents, currency) {
    if (cents == null) return '—';
    if (cents <= 0) return 'GRATIS';
    var amount = (Number(cents) / 100).toFixed(2);
    if (currency === 'EUR') return amount + '€';
    if (currency && currency !== 'USD') return amount + ' ' + currency;
    return '$' + amount;
  }

  function dealCardHtml(d, index) {
    var isFree = d.discount_percent >= 100 || d.final_price === 0;
    var isCombo = Boolean(d.is_bundle);
    var badge = isFree ? 'GRATIS' : '-' + d.discount_percent + '%';
    var expText = '';
    if (d.expires_at) {
      try {
        var dt = new Date(d.expires_at);
        expText = 'Hasta ' + dt.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
      } catch (e) {}
    }
    var comboMeta = '';
    if (isCombo) {
      var parts = [];
      if (d.per_game_price != null) parts.push('≈ ' + fmtSteamPrice(d.per_game_price, d.currency) + ' / ítem');
      if (d.savings_amount != null && d.savings_amount > 0) parts.push('ahorras ' + fmtSteamPrice(d.savings_amount, d.currency));
      comboMeta = parts.join(' · ');
    }
    var includedLine = (isCombo && d.included_names && d.included_names.length)
      ? d.included_names.slice(0, 3).join(' + ') + (d.items_count && d.items_count > 3 ? ' + más' : '')
      : '';
    var img = d.image || ('https://cdn.akamai.steamstatic.com/steam/apps/' + encodeURIComponent(String(Math.abs(d.id))) + '/header.jpg');
    return '' +
      '<article class="deal-card' + (isFree ? ' is-free' : '') + (isCombo ? ' is-combo' : '') + '" style="--d:' + Math.min(index * 40, 320) + 'ms" data-steam-url="' + esc(d.url) + '" tabindex="0" role="link" aria-label="' + esc(d.name) + ' ' + esc(badge) + '">' +
        '<div class="deal-img-wrap">' +
          '<img class="deal-img" src="' + esc(img) + '" alt="' + esc(d.name) + '" loading="lazy">' +
          '<span class="deal-badge">' + esc(badge) + '</span>' +
        '</div>' +
        '<div class="deal-body">' +
          (isCombo ? '<div class="deal-tag">COMBO · ' + esc(d.items_count || 2) + ' ÍTEMS</div>' : '') +
          '<h3 class="deal-title">' + esc(d.name) + '</h3>' +
          (includedLine ? '<div class="deal-incl">' + esc(includedLine) + '</div>' : '') +
          '<div class="deal-prices">' +
            '<span class="deal-final">' + esc(fmtSteamPrice(d.final_price, d.currency)) + '</span>' +
            (d.original_price && !isFree ? '<span class="deal-orig">' + esc(fmtSteamPrice(d.original_price, d.currency)) + '</span>' : '') +
          '</div>' +
          (comboMeta ? '<div class="deal-combo-meta">' + esc(comboMeta) + '</div>' : '') +
          (expText ? '<div class="deal-exp">' + esc(expText) + '</div>' : '') +
        '</div>' +
      '</article>';
  }

  function openExternal(url) {
    if (!url) return;
    try {
      if (tg && typeof tg.openLink === 'function') { tg.openLink(url); return; }
    } catch (e) {}
    window.open(url, '_blank', 'noopener');
  }

  function renderFilters() {
    var el = $('#filters');
    if (state.tab === 'top') {
      el.classList.remove('hidden');
      el.innerHTML =
        '<sakuga-segmented id="segKind" data-aura options="Todo,OP,ED,OST" value="' + KIND_LABEL[state.kind] + '"></sakuga-segmented>';
      return;
    }
    if (state.tab === 'steam') {
      el.classList.remove('hidden');
      el.innerHTML =
        '<div class="steam-search-wrap">' +
          '<input id="steamSearch" class="steam-search" type="search" placeholder="Buscar juego o combos (ej. Dead Space)…" value="' + esc(state.steamQuery) + '">' +
          '<button id="steamSearchBtn" class="steam-search-btn" type="button">Ir</button>' +
        '</div>' +
        '<sakuga-segmented id="segSteam" data-aura options="Todo,Juegos,Combos,50%+,Gratis" value="' + STEAM_LABEL[state.steamFilter] + '"></sakuga-segmented>';
      return;
    }
    el.classList.add('hidden');
  }

  function renderMeChip() {
    var name = state.me ? state.me.display_name : (tgUser ? (tgUser.first_name || tgUser.username) : null);
    var nm = $('#meNm');
    var av = $('#meAv');
    if (nm) nm.textContent = name || 'Invitado';
    if (av) av.textContent = ((name || '?').trim().charAt(0) || '?').toUpperCase();
  }

  function profileHtml(user, summary, uploads) {
    if (!user) {
      return '<div class="prof" data-aura style="--tone:#ffffff">' +
        '<div class="prof-head"><div class="prof-av num">?</div>' +
        '<div><div class="prof-name">Invitado</div>' +
        '<div class="prof-user">Abre desde el botón del bot para votar y guardar tu perfil</div></div></div></div>' +
        emptyHtml('Abre desde Telegram', 'Entra desde el chat de @kageyama_mob_bot y toca "Abrir Shigeo".');
    }
    var s = summary || {};
    var initial = ((user.display_name || '?').trim().charAt(0) || '?').toUpperCase();
    var given = s.votes_given || 0;
    var avgGiven = (given > 0 && s.emotion_given) ? Math.round(Number(s.emotion_given) / given) + '%' : '—';
    var html = '<div class="prof" data-aura style="--tone:#38e1ff">' +
      '<div class="prof-head"><div class="prof-av num">' + esc(initial) + '</div>' +
      '<div><div class="prof-name">' + esc(user.display_name) + '</div>' +
      '<div class="prof-user">' + (user.username ? '@' + esc(user.username) : 'cuenta de Telegram') + '</div></div></div>' +
      '<div class="stats">' +
        '<div class="stat"><b class="num">' + given + '</b><span>Lecturas dadas</span></div>' +
        '<div class="stat"><b class="num">' + avgGiven + '</b><span>Emoción media dada</span></div>' +
        '<div class="stat"><b class="num">' + (s.uploads || 0) + '</b><span>Subidas</span></div>' +
        '<div class="stat"><b class="num">' + (s.received_votes || 0) + '</b><span>Votos recibidos</span></div>' +
        (s.top_anime ? '<div class="stat wide"><div><b>' + esc(s.top_anime) + '</b><span>Anime que más te llega</span></div></div>' : '') +
        (s.top_artist ? '<div class="stat wide"><div><b>' + esc(s.top_artist) + '</b><span>Artista favorito</span></div></div>' : '') +
      '</div></div>';
    html += '<div class="sec-title">Tus subidas</div>';
    html += (uploads && uploads.length)
      ? uploads.map(function (t, i) { return cardHtml(t, null, null, i); }).join('')
      : emptyHtml('Nada tuyo todavía', 'Reenvía un audio al bot y aparecerá aquí con su medidor de emoción.');
    return html;
  }

  function demoTabHtml() {
    if (state.tab === 'top') {
      var list = DEMO_TRACKS.slice();
      if (state.kind !== 'all') list = list.filter(function (t) { return t.song_kind === state.kind; });
      list.sort(function (a, b) { return demoScore(b) - demoScore(a); });
      state.tracks = list;
      return list.length
        ? list.map(function (t, i) { return cardHtml(t, i + 1, null, i); }).join('')
        : emptyHtml('No siento nada todavía.', 'No hay temas de ese tipo en la demo.');
    }
    if (state.tab === 'new') {
      state.tracks = DEMO_TRACKS.slice().reverse();
      return '<div class="sec-title">Últimas subidas</div>' +
        state.tracks.map(function (t, i) { return cardHtml(t, null, null, i); }).join('');
    }
    if (state.tab === 'for') {
      var rec = [
        Object.assign({}, DEMO_TRACKS[5], { reason: 'Te gusta LiSA' }),
        Object.assign({}, DEMO_TRACKS[8], { reason: 'Mismo anime: Neon Genesis Evangelion' }),
        Object.assign({}, DEMO_TRACKS[6], { reason: 'Bien valorada por la comunidad' })
      ];
      state.tracks = rec;
      return '<div class="sec-title">Recomendado para ti</div>' +
        rec.map(function (t, i) { return cardHtml(t, null, t.reason, i); }).join('');
    }
    if (state.tab === 'steam') {
      var dlist = DEMO_DEALS.slice();
      if (state.steamFilter === 'single') dlist = dlist.filter(function (x) { return !x.is_bundle; });
      if (state.steamFilter === 'combos') dlist = dlist.filter(function (x) { return Boolean(x.is_bundle); });
      if (state.steamFilter === 'big') dlist = dlist.filter(function (x) { return x.discount_percent >= 50; });
      if (state.steamFilter === 'free') dlist = dlist.filter(function (x) { return x.discount_percent >= 100 || x.final_price === 0; });
      state.deals = dlist;
      return '<div class="sec-title">' + (state.steamFilter === 'combos' ? 'Combos que valen más la pena' : 'Ofertas y combos en Steam') + '</div>' +
        (dlist.length
          ? dlist.map(function (d, i) { return dealCardHtml(d, i); }).join('')
          : emptyHtml('Nada en este filtro.', 'No hay ofertas Steam que coincidan ahora mismo.'));
    }
    state.tracks = [];
    return profileHtml(
      { display_name: (tgUser && tgUser.first_name) || 'Invitado', username: tgUser ? tgUser.username : null },
      { votes_given: 3, emotion_given: 265, uploads: 0, received_votes: 0, top_anime: 'Neon Genesis Evangelion', top_artist: 'LiSA' },
      []
    );
  }

  function loadTab() {
    var token = ++state.token;
    var list = $('#list');
    renderFilters();
    list.innerHTML = skeletonHtml(state.tab === 'me' ? 2 : 4);

    function finish(html) {
      if (token !== state.token) return;
      state.loading = false;
      list.innerHTML = html;
      if (state.demo) markDemoAura();
    }
    if (state.demo) { finish(demoTabHtml()); return; }

    var job;
    if (state.tab === 'top') {
      job = api('ranking', { window: state.win, kind: state.kind === 'all' ? null : state.kind, limit: 30 }).then(function (d) {
        state.tracks = d.rows || [];
        return state.tracks.length
          ? state.tracks.map(function (t, i) { return cardHtml(t, i + 1, null, i); }).join('')
          : emptyHtml('No siento nada todavía.', 'Cuando alguien suba un opening y lo voten, aparecerá aquí.');
      });
    } else if (state.tab === 'new') {
      job = api('recent').then(function (d) {
        state.tracks = d.rows || [];
        return state.tracks.length
          ? '<div class="sec-title">Últimas subidas</div>' +
            state.tracks.map(function (t, i) { return cardHtml(t, null, null, i); }).join('')
          : emptyHtml('Silencio total.', 'Aún no hay canciones publicadas.');
      });
    } else if (state.tab === 'for') {
      job = api('recommend').then(function (d) {
        state.tracks = d.rows || [];
        return state.tracks.length
          ? '<div class="sec-title">Recomendado para ti</div>' +
            state.tracks.map(function (t, i) { return cardHtml(t, null, t.reason, i); }).join('')
          : emptyHtml('Aún no te conozco.', 'Vota algunas canciones con 70% o más y te recomiendo.');
      });
    } else if (state.tab === 'steam') {
      job = api('steam_deals', { filter: state.steamFilter, q: state.steamQuery }).then(function (d) {
        state.deals = d.deals || [];
        var heading = state.steamQuery
          ? 'Resultados para «' + state.steamQuery + '»'
          : (state.steamFilter === 'combos'
            ? 'Combos que valen más la pena'
            : (state.steamFilter === 'single' ? 'Descuentos individuales' : 'Ofertas y combos en Steam'));
        return '<div class="sec-title">' + esc(heading) + '</div>' +
          (state.deals.length
            ? state.deals.map(function (item, i) { return dealCardHtml(item, i); }).join('')
            : emptyHtml('Sin ofertas aquí.', 'Prueba otro nombre o filtro en Steam.'));
      });
    } else {
      job = api('profile').then(function (p) {
        state.me = p.user || null;
        state.summary = p.summary || null;
        state.uploads = p.uploads || [];
        state.tracks = state.uploads;
        renderMeChip();
        return profileHtml(state.me, state.summary, state.uploads);
      });
    }

    job.then(finish).catch(function (err) {
      if (token !== state.token) return;
      if (!state.demo) {
        enableDemo();
        finish(demoTabHtml());
        return;
      }
      state.loading = false;
      list.innerHTML = emptyHtml('Algo salió mal.', (err && err.message) || 'Error de red');
    });
  }

  function setTab(tab) {
    if (state.tab === tab) return;
    state.tab = tab;
    $$('.nav button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
    haptic('light');
    loadTab();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
  }

  // ---------- Audio ----------
  var audioEl = null;
  function setPlayIcon(id, playing) {
    var btn = document.querySelector('[data-play="' + id + '"]');
    if (!btn) return;
    btn.classList.toggle('playing', playing);
    btn.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
    btn.setAttribute('aria-label', playing ? 'Pausar' : 'Reproducir');
  }
  function togglePlay(id) {
    var t = null;
    for (var i = 0; i < state.tracks.length; i++) if (state.tracks[i].id === id) t = state.tracks[i];
    if (!t || !t.audio_url) { toast('Sin audio disponible'); return; }
    if (state.playing === id && audioEl && !audioEl.paused) {
      audioEl.pause(); setPlayIcon(id, false); state.playing = null; return;
    }
    if (audioEl) { audioEl.pause(); if (state.playing) setPlayIcon(state.playing, false); }
    audioEl = new Audio(t.audio_url);
    state.playing = id;
    setPlayIcon(id, true);
    audioEl.play().catch(function () { toast('No se pudo reproducir'); setPlayIcon(id, false); state.playing = null; });
    audioEl.onended = function () { setPlayIcon(id, false); state.playing = null; };
  }

  // ---------- parte 3/4: hoja de voto con sakuga-dial + explosion ----------
  var auraRef = null; // lo asigna el aura engine (parte 4)

  function pctFromDial(v) {
    var n = Number(v);
    if (!isFinite(n)) return 50;
    return clamp(Math.round((n / 2) * 100 / 5) * 5, 0, 100);
  }

  function updateSheet(pct) {
    state.pct = pct;
    var b = band(pct);
    var panel = $('#sheetPanel');
    if (panel) {
      panel.classList.toggle('is-boom', pct >= 90);
      panel.style.setProperty('--tone', b.tone);
    }
    var wrap = $('#sheet');
    if (wrap) wrap.style.setProperty('--tone', b.tone);
    var pctEl = $('#shPct');
    if (pctEl) pctEl.textContent = String(pct);
    var v = $('#shVerdict');
    if (v) v.textContent = verdict(pct);
    if (auraRef && auraRef.setPct) auraRef.setPct(pct);
  }

  function openSheet(id) {
    var t = null;
    for (var i = 0; i < state.tracks.length; i++) if (state.tracks[i].id === id) t = state.tracks[i];
    if (!t) return;
    state.sheetTrack = t;
    $('#sheetHead').innerHTML =
      '<div class="sh-anime">' + esc(t.anime_title || 'Anime sin especificar') + ' · ' + esc(kindLabel(t.song_kind)) + '</div>' +
      '<div class="sh-title">' + esc(t.title) + '</div>' +
      '<div class="sh-artist">' + esc(t.artist || '') +
        (t.emotion_avg != null ? ' · promedio ' + Math.round(Number(t.emotion_avg)) + '%' : '') + '</div>';
    var start = t.my_vote != null ? Math.round(Number(t.my_vote)) : 50;
    start = clamp(Math.round(start / 5) * 5, 0, 100);
    var dial = $('#dial');
    if (dial) {
      try { dial.value = start / 50; } catch (e) {}
      dial.setAttribute('value', String(start / 50));
    }
    updateSheet(start);
    $('#sheet').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    haptic('light');
  }

  function closeSheet() {
    $('#sheet').classList.add('hidden');
    document.body.style.overflow = '';
    state.sheetTrack = null;
    if (auraRef && auraRef.setPct) auraRef.setPct(null);
  }

  function applyVoteLocal(trackId, emotion) {
    var t = null;
    for (var i = 0; i < state.tracks.length; i++) if (state.tracks[i].id === trackId) t = state.tracks[i];
    if (!t) return { emotion_avg: emotion, votes_count: 1, my_vote: emotion };
    var oldAvg = t.emotion_avg == null ? 0 : Number(t.emotion_avg);
    var n = t.votes_count || 0;
    var avg;
    if (t.my_vote == null) {
      n += 1;
      avg = n === 1 ? emotion : (oldAvg * (n - 1) + emotion) / n;
    } else {
      avg = n === 0 ? emotion : (oldAvg * n - Number(t.my_vote) + emotion) / n;
    }
    t.emotion_avg = Math.round(avg * 10) / 10;
    t.votes_count = n;
    t.my_vote = emotion;
    return { emotion_avg: t.emotion_avg, votes_count: n, my_vote: emotion };
  }

  function boom(label, quote) {
    $('#boomBig').textContent = label || '???%';
    $('#boomQuote').textContent = quote || '¡No puedo contenerme!';
    var el = $('#boom');
    el.classList.remove('hidden');
    $('#app').classList.add('shake');
    haptic('heavy');
    clearTimeout(boom._t);
    boom._t = setTimeout(function () {
      el.classList.add('hidden');
      $('#app').classList.remove('shake');
    }, 1750);
  }

  function sendVote() {
    var t = state.sheetTrack;
    if (!t) return;
    var emotion = state.pct;
    var btn = $('#voteBtn');
    if (btn) btn.disabled = true;

    function done(res) {
      if (btn) { try { btn.done && btn.done(); } catch (e) {} }
      setTimeout(function () {
        closeSheet();
        if (btn) btn.disabled = false;
      }, 380);
      var avg = res.emotion_avg == null ? '—' : Math.round(Number(res.emotion_avg)) + '%';
      toast('Mob sintió ' + emotion + '% · promedio ' + avg);
      haptic('medium');
      if (emotion >= 90 || (res.emotion_avg != null && Number(res.emotion_avg) >= 90)) {
        setTimeout(function () { boom(emotion >= 100 ? '100%' : '???%', '¡No puedo contenerme!'); }, 560);
      }
      loadTab();
    }
    function fail(err) {
      if (btn) btn.disabled = false;
      var msg = String((err && err.message) || '');
      toast(msg.indexOf('auth') >= 0 ? 'Abre la app desde Telegram para votar' : 'No se pudo guardar: ' + (msg || 'error'));
    }

    if (state.demo) {
      setTimeout(function () { done(applyVoteLocal(t.id, emotion)); }, 260);
      return;
    }
    api('vote', { track_id: t.id, emotion: emotion }).then(done).catch(fail);
  }

  function markDemoAura() {}

  // ---------- parte 5/5: eventos y arranque ----------
  document.addEventListener('click', function (e) {
    if (e.target && e.target.id === 'steamSearchBtn') {
      var inp = $('#steamSearch');
      state.steamQuery = inp ? inp.value.trim() : '';
      haptic('light');
      loadTab();
      return;
    }
    var el = e.target && e.target.closest ? e.target.closest('[data-tab],[data-play],[data-vote],[data-steam-url]') : null;
    if (!el) return;
    if (el.dataset.tab) { setTab(el.dataset.tab); return; }
    if (el.dataset.steamUrl) { openExternal(el.dataset.steamUrl); return; }
    if (el.dataset.play) { e.stopPropagation(); togglePlay(el.dataset.play); return; }
    if (el.dataset.vote) { openSheet(el.dataset.vote); }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target && e.target.id === 'steamSearch') {
      e.preventDefault();
      state.steamQuery = e.target.value.trim();
      haptic('light');
      loadTab();
      return;
    }
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var el = document.activeElement;
    if (el && el.dataset && el.dataset.steamUrl) { e.preventDefault(); openExternal(el.dataset.steamUrl); return; }
    if (el && el.dataset && el.dataset.vote) { e.preventDefault(); openSheet(el.dataset.vote); }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || !t.id) return;
    if (t.id === 'segWin') {
      var w = e.detail && WIN_MAP[e.detail.value];
      if (w) { state.win = w; haptic('light'); loadTab(); }
    } else if (t.id === 'segKind') {
      var k = e.detail && KIND_MAP[e.detail.value];
      if (k) { state.kind = k; haptic('light'); loadTab(); }
    } else if (t.id === 'segSteam') {
      var sf = e.detail && STEAM_MAP[e.detail.value];
      if (sf) { state.steamFilter = sf; haptic('light'); loadTab(); }
    } else if (t.id === 'dial') {
      var raw = (e.detail && e.detail.value != null) ? e.detail.value : t.value;
      var p = pctFromDial(raw);
      if (p !== state.pct) { updateSheet(p); haptic('light'); }
    }
  });

  var sheetWrap = $('#sheet');
  if (sheetWrap) sheetWrap.addEventListener('click', function (e) { if (e.target === sheetWrap) closeSheet(); });
  var sheetX = $('#sheetX'); if (sheetX) sheetX.addEventListener('click', closeSheet);
  var cancelBtn = $('#cancelBtn'); if (cancelBtn) cancelBtn.addEventListener('click', closeSheet);
  var voteBtn = $('#voteBtn'); if (voteBtn) voteBtn.addEventListener('click', sendVote);

  var mv = $('#mobVideo');
  if (mv) {
    mv.addEventListener('loadeddata', function () { mv.classList.add('on'); });
    mv.addEventListener('error', function () { if (mv.parentNode) mv.parentNode.removeChild(mv); }, true);
  }

  renderMeChip();
  loadTab();
  if (!forceDemo) {
    api('me').then(function (d) {
      state.me = d.user || null;
      renderMeChip();
      if (state.demo) return;
      if (state.tab === 'me') loadTab();
    }).catch(function () {});
  }
})();
