/* Le Bercail - appli du club CTSI13 (V1, lecture seule) */
(function () {
  'use strict';

  var CFG = window.BERCAIL_CONFIG;
  var STORE_KEY = 'bercail_session_v1';
  var FOLDER = 'application/vnd.google-apps.folder';

  var main = document.getElementById('main');
  var tabsEl = document.getElementById('tabs');
  var logoutBtn = document.getElementById('logout');
  var brandSub = document.getElementById('brand-sub');
  var appEl = document.querySelector('.app');

  var session = null;      // { token, exp, email, name }
  var tokenClient = null;
  var currentTab = 'accueil';
  var folderStack = [];    // navigation dans les granges

  /* ---------- Petits outils d'affichage ---------- */

  // Cree un element : h('div', {class:'x'}, [enfants ou texte])
  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'onclick' || k === 'onsubmit' || k === 'oninput') el[k] = v;
        else if (k === 'text') el.textContent = v;
        else el.setAttribute(k, v === true ? '' : v);
      });
    }
    (children || []).forEach(function (c) {
      if (c === null || c === undefined || c === false) return;
      el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return el;
  }

  var SVGNS = 'http://www.w3.org/2000/svg';
  function icon(path, color, size) {
    var s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('width', size || 20); s.setAttribute('height', size || 20);
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none');
    s.setAttribute('stroke', color || 'currentColor'); s.setAttribute('stroke-width', '2');
    s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(SVGNS, 'path'); p.setAttribute('d', path); s.appendChild(p);
    return s;
  }

  var ICONS = {
    cal: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2',
    pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
    idea: 'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z',
    file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5',
    folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.5-4.5',
    home: 'M3 11l9-8 9 8M5 10v10h14V10',
    grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'
  };

  function loading(text) { return h('div', { class: 'loading', text: text || 'Chargement…' }); }
  function notice(text, isError) { return h('div', { class: 'notice' + (isError ? ' error' : ''), role: isError ? 'alert' : null, text: text }); }

  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }

  /* ---------- Dates en francais ---------- */

  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var MOIS_COURT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];

  function parseDay(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }

  // Retourne {start, end (inclus), allDay}
  function eventDates(ev) {
    if (ev.start.date) {
      var s = parseDay(ev.start.date);
      var e = parseDay(ev.end.date); e.setDate(e.getDate() - 1); // fin exclusive chez Google
      return { start: s, end: e, allDay: true };
    }
    return { start: new Date(ev.start.dateTime), end: new Date(ev.end.dateTime), allDay: false };
  }

  function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }

  function fmtRange(d) {
    var s = d.start, e = d.end;
    if (sameDay(s, e)) {
      var t = JOURS[s.getDay()] + ' ' + s.getDate() + ' ' + MOIS[s.getMonth()] + ' ' + s.getFullYear();
      if (!d.allDay) t += ' à ' + String(s.getHours()).padStart(2, '0') + 'h' + String(s.getMinutes()).padStart(2, '0');
      return t;
    }
    var deux = (e - s) / 86400000 < 1.5;
    var lien = deux ? ' et ' : ' au ';
    if (s.getMonth() === e.getMonth()) {
      return JOURS[s.getDay()] + ' ' + s.getDate() + lien + JOURS[e.getDay()] + ' ' + e.getDate() + ' ' + MOIS[e.getMonth()] + ' ' + e.getFullYear();
    }
    return JOURS[s.getDay()] + ' ' + s.getDate() + ' ' + MOIS[s.getMonth()] + lien + JOURS[e.getDay()] + ' ' + e.getDate() + ' ' + MOIS[e.getMonth()] + ' ' + e.getFullYear();
  }

  function countdown(start) {
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var s = new Date(start); s.setHours(0, 0, 0, 0);
    var n = Math.round((s - today) / 86400000);
    if (n <= 0) return 'C’est en ce moment !';
    if (n === 1) return 'C’est demain';
    return 'Dans ' + n + ' jours';
  }

  function fmtShortDate(iso) {
    var d = new Date(iso);
    return d.getDate() + ' ' + MOIS_COURT[d.getMonth()] + ' ' + d.getFullYear();
  }

  /* ---------- Session et connexion Google ---------- */

  function saveSession() { try { localStorage.setItem(STORE_KEY, JSON.stringify(session)); } catch (e) { /* stockage indisponible */ } }
  function loadSession() {
    try {
      var s = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (s && s.token && s.exp > Date.now()) return s;
      if (s && s.email) return { email: s.email, name: s.name }; // pour se reconnecter sans tout redemander
    } catch (e) { /* ignore */ }
    return null;
  }
  function forgetSession() { session = null; try { localStorage.removeItem(STORE_KEY); } catch (e) { /* ignore */ } }

  function isAdmin() { return session && session.email && session.email.toLowerCase() === CFG.adminEmail.toLowerCase(); }

  function whenGoogleReady(cb) {
    if (window.google && google.accounts && google.accounts.oauth2) return cb();
    setTimeout(function () { whenGoogleReady(cb); }, 100);
  }

  function initTokenClient() {
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: CFG.clientId,
      scope: CFG.scopes,
      callback: onToken,
      error_callback: function (err) {
        showLogin(err && err.type === 'popup_closed' ? 'Connexion annulée.' : 'La connexion n’a pas abouti. Réessaie.');
      }
    });
  }

  function login() {
    var prev = loadSession();
    var opts = {};
    if (prev && prev.email) { opts.hint = prev.email; opts.prompt = ''; }
    tokenClient.requestAccessToken(opts);
  }

  function onToken(resp) {
    if (!resp || resp.error) { showLogin('La connexion n’a pas abouti (' + (resp && resp.error) + ').'); return; }
    if (!google.accounts.oauth2.hasGrantedAllScopes(resp, CFG.scopes.split(' ')[0], CFG.scopes.split(' ')[1], CFG.scopes.split(' ')[2])) {
      showLogin('Il faut accepter toutes les autorisations demandées (lecture seule) pour utiliser l’appli.');
      return;
    }
    session = { token: resp.access_token, exp: Date.now() + (resp.expires_in - 60) * 1000 };
    main.replaceChildren(loading('Connexion…'));
    api('https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)')
      .then(function (r) {
        session.email = r.user.emailAddress;
        session.name = r.user.displayName;
        saveSession();
        start();
      })
      .catch(function (e) { forgetSession(); showLogin(e.message); });
  }

  function logout() {
    forgetSession();
    showLogin('Tu es déconnecté.');
  }

  /* ---------- Appels aux API Google ---------- */

  function ApiError(status, message) { this.status = status; this.message = message; }

  function api(url) {
    if (!session || !session.token || session.exp < Date.now()) {
      return Promise.reject(new ApiError(401, 'Session expirée'));
    }
    return fetch(url, { headers: { Authorization: 'Bearer ' + session.token } }).then(function (r) {
      if (r.status === 401) { session.token = null; saveSession(); expired(); throw new ApiError(401, 'Session expirée, reconnecte-toi.'); }
      if (!r.ok) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          throw new ApiError(r.status, (j.error && j.error.message) || ('Erreur ' + r.status));
        });
      }
      return r.json();
    });
  }

  function expired() { showLogin('Ta session a expiré. Reconnecte-toi pour continuer.'); }

  function qs(params) {
    return Object.keys(params).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
  }

  function listEvents(max) {
    return api('https://www.googleapis.com/calendar/v3/calendars/' + encodeURIComponent(CFG.calendarId) + '/events?' + qs({
      timeMin: new Date(new Date().setHours(0, 0, 0, 0)).toISOString(),
      singleEvents: 'true', orderBy: 'startTime', maxResults: max || 10
    })).then(function (r) { return r.items || []; });
  }

  function listFiles(q, orderBy, pageSize) {
    return api('https://www.googleapis.com/drive/v3/files?' + qs({
      q: q, orderBy: orderBy || 'folder,name', pageSize: pageSize || 100,
      fields: 'files(id,name,mimeType,webViewLink,modifiedTime)'
    })).then(function (r) { return r.files || []; });
  }

  function listIdeas() {
    return api('https://sheets.googleapis.com/v4/spreadsheets/' + CFG.wishlistId + '/values/' + encodeURIComponent(CFG.wishlistRange))
      .then(function (r) {
        return (r.values || []).filter(function (row) { return row[2]; }).map(function (row) {
          return { date: row[0] || '', who: row[1] || '', text: row[2] || '', status: row[3] || 'Propose', answer: row[4] || '' };
        }).reverse();
      });
  }

  function driveLink(id) { return 'https://drive.google.com/file/d/' + id + '/view'; }
  function sheetLink(id) { return 'https://docs.google.com/spreadsheets/d/' + id + '/edit'; }

  /* ---------- Blocs communs ---------- */

  function accessMessage(e, what) {
    if (e && (e.status === 403 || e.status === 404)) {
      return notice('Ton compte n’a pas encore accès ' + what + '. Demande à Pascal de t’ajouter au groupe des membres.', true);
    }
    return notice('Impossible de charger ' + what + ' : ' + (e && e.message ? e.message : 'erreur inconnue') + '.', true);
  }

  function nextEventCard(ev) {
    var d = eventDates(ev);
    return h('section', { class: 'card-dark' }, [
      h('span', { class: 'label-caps', text: 'Prochain concours' }),
      h('span', { class: 'title', text: ev.summary || 'Concours' }),
      h('span', { class: 'line' }, [icon(ICONS.cal, '#F2D27A', 16), fmtRange(d)]),
      ev.location ? h('span', { class: 'line' }, [icon(ICONS.pin, '#F2D27A', 16), ev.location]) : null,
      h('span', { class: 'pill', text: countdown(d.start) })
    ]);
  }

  function eventRow(ev) {
    var d = eventDates(ev);
    var place = ev.location ? ev.location.split(',')[0] : '';
    return h('div', { class: 'event' }, [
      h('div', { class: 'date-chip' }, [
        h('b', { text: String(d.start.getDate()).padStart(2, '0') }),
        h('span', { text: MOIS_COURT[d.start.getMonth()] })
      ]),
      h('div', { class: 'event-text' }, [
        h('b', { text: ev.summary || 'Concours' }),
        h('span', { text: fmtRange(d) + (place ? ' · ' + place : '') })
      ])
    ]);
  }

  function eventsBlock(withNextCard) {
    var wrap = h('div', { class: 'section' }, [loading('Chargement des concours…')]);
    listEvents(12).then(function (items) {
      clear(wrap);
      if (!items.length) { wrap.appendChild(notice('Aucun concours à venir pour le moment.')); return; }
      if (withNextCard) wrap.appendChild(nextEventCard(items[0]));
      var rest = withNextCard ? items.slice(1) : items;
      if (rest.length) {
        var list = h('section', { class: 'section' }, [h('h2', { text: withNextCard ? 'Les concours à venir' : 'Concours à venir' })]);
        rest.forEach(function (ev) { list.appendChild(eventRow(ev)); });
        wrap.appendChild(h('div', { style: 'height:16px' }));
        wrap.appendChild(list);
      }
    }).catch(function (e) { clear(wrap); wrap.appendChild(accessMessage(e, 'à l’agenda des concours')); });
    return wrap;
  }

  var STATUS = {
    propose: { cls: '', label: '' },
    retenu: { cls: 'retenu', label: 'Retenue par le bureau' },
    achete: { cls: 'achete', label: 'Achetée' },
    refuse: { cls: 'refuse', label: 'Non retenue' }
  };
  function statusKey(s) {
    var k = String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (k.indexOf('ret') === 0) return 'retenu';
    if (k.indexOf('ach') === 0) return 'achete';
    if (k.indexOf('ref') === 0) return 'refuse';
    return 'propose';
  }

  function ideaItem(it) {
    var st = STATUS[statusKey(it.status)] || STATUS.propose;
    var meta = [it.who, it.date, st.label].filter(Boolean).join(' · ');
    return h('li', null, [
      h('span', { class: 'dot ' + st.cls, 'aria-hidden': 'true' }),
      h('div', null, [
        h('div', { class: 'idea-text', text: it.text }),
        meta ? h('div', { class: 'idea-meta', text: meta }) : null,
        it.answer ? h('div', { class: 'idea-meta', text: 'Réponse du bureau : ' + it.answer }) : null
      ])
    ]);
  }

  var SEND_ERRORS = {
    empty: 'Écris ton idée avant d’envoyer.',
    auth: 'Ta session a expiré. Déconnecte-toi puis reconnecte-toi, et réessaie.',
    forbidden: 'Ton compte n’a pas encore accès à la boîte à idées. Demande à Pascal de t’ajouter au groupe des membres.',
    limit: 'Tu as déjà envoyé 5 idées cette heure-ci. Réessaie un peu plus tard.',
    server: 'Le serveur a rencontré un problème. Réessaie dans un moment.'
  };

  function sendIdea(text) {
    if (!session || !session.token || session.exp < Date.now()) return Promise.reject(new Error(SEND_ERRORS.auth));
    return fetch(CFG.suggestScriptUrl, {
      method: 'POST',
      body: JSON.stringify({ token: session.token, text: text }) // texte brut : pas de requete preliminaire CORS
    }).catch(function () {
      throw new Error('Envoi impossible. Vérifie ta connexion internet et réessaie.');
    }).then(function (r) {
      return r.json().catch(function () { return { ok: false, error: 'server' }; });
    }).then(function (res) {
      if (!res.ok) throw new Error(SEND_ERRORS[res.error] || SEND_ERRORS.server);
      return res;
    });
  }

  function ideasBlock(adminMode) {
    var listWrap = h('div', null, [loading('Chargement des idées…')]);
    function loadList() {
      listIdeas().then(function (items) {
        clear(listWrap);
        if (!items.length) { listWrap.appendChild(h('p', { class: 'muted', text: 'Pas encore d’idée. Sois le premier !' })); return; }
        var ul = h('ul', { class: 'ideas' });
        items.forEach(function (it) { ul.appendChild(ideaItem(it)); });
        listWrap.appendChild(ul);
      }).catch(function (e) { clear(listWrap); listWrap.appendChild(accessMessage(e, 'à la boîte à idées')); });
    }
    loadList();

    var enabled = !!CFG.suggestScriptUrl;
    var textarea = h('textarea', { id: 'idee', rows: '3', maxlength: '500', placeholder: 'Ex. : de nouvelles claies pour le parc de départ', disabled: !enabled });
    var sendBtn = h('button', { type: 'submit', class: 'btn', style: 'align-self:flex-end', disabled: !enabled, text: 'Envoyer' });
    var feedback = h('div', { 'aria-live': 'polite' }, [
      enabled ? null : h('p', { class: 'muted', style: 'margin:0', text: 'L’envoi d’idées arrive très bientôt.' })
    ]);

    function onSubmit(e) {
      e.preventDefault();
      var text = textarea.value.trim();
      clear(feedback);
      if (!text) { feedback.appendChild(notice(SEND_ERRORS.empty, true)); return; }
      sendBtn.disabled = true; textarea.disabled = true; sendBtn.textContent = 'Envoi…';
      sendIdea(text).then(function () {
        textarea.value = '';
        feedback.appendChild(notice('Merci ! Ton idée a bien été envoyée.'));
        listWrap.replaceChildren(loading('Mise à jour de la liste…'));
        setTimeout(loadList, 800);
      }).catch(function (err) {
        feedback.appendChild(notice(err.message, true));
      }).then(function () {
        sendBtn.disabled = false; textarea.disabled = false; sendBtn.textContent = 'Envoyer';
      });
    }

    return h('section', { class: 'card section' }, [
      h('div', { style: 'display:flex;align-items:center;gap:10px' }, [
        h('div', { class: 'tile-icon', style: 'background:#F3DFA6' }, [icon(ICONS.idea, '#3B2A1A')]),
        h('div', null, [
          h('h2', { text: 'Boîte à idées' }),
          h('div', { class: 'muted', text: 'Un achat, une amélioration pour le club ?' })
        ])
      ]),
      h('form', { class: 'section', onsubmit: onSubmit }, [
        h('label', { class: 'field-label', for: 'idee', text: 'Ton idée' }),
        textarea,
        sendBtn,
        feedback
      ]),
      h('span', { class: 'label-caps', text: 'Les idées des membres' }),
      listWrap,
      adminMode ? h('a', { class: 'chip', href: sheetLink(CFG.wishlistId), target: '_blank', rel: 'noopener', text: 'Gérer les statuts dans le tableau' }) : null
    ]);
  }

  function fileRow(f) {
    var isFolder = f.mimeType === FOLDER;
    var inner = [
      h('div', { class: 'file-icon' + (isFolder ? ' folder' : '') }, [icon(isFolder ? ICONS.folder : ICONS.file, isFolder ? '#3B2A1A' : '#4F5E33', 18)]),
      h('div', { class: 'file-text' }, [
        h('b', { text: f.name }),
        f.modifiedTime && !isFolder ? h('span', { text: 'Modifié le ' + fmtShortDate(f.modifiedTime) }) : (isFolder ? h('span', { text: 'Dossier' }) : null)
      ])
    ];
    if (isFolder) {
      return h('button', { type: 'button', class: 'file', onclick: function () { openFolder(f.id, f.name); } }, inner);
    }
    return h('a', { class: 'file', href: f.webViewLink || driveLink(f.id), target: '_blank', rel: 'noopener' }, inner);
  }


  /* ---------- Accueil et version ---------- */

  function firstName() {
    if (isAdmin()) return CFG.adminFirstName || '';
    return String((session && session.name) || '').trim().split(/\s+/)[0] || '';
  }

  function welcomeBlock() {
    var name = firstName();
    return h('section', { class: 'welcome' }, [
      h('span', { class: 'welcome-title', text: 'Bienvenue' + (name ? ' ' + name : '') + ',' }),
      h('span', { class: 'welcome-sub', text: 'tu es ici chez toi !' })
    ]);
  }

  function versionFooter() {
    return h('footer', { class: 'version', text: 'Le Bercail · version ' + CFG.appVersion });
  }

  /* ---------- Ecran de connexion ---------- */

  function showLogin(message) {
    appEl.classList.add('no-tabs');
    tabsEl.hidden = true; logoutBtn.hidden = true;
    brandSub.textContent = 'Chien de Troupeau et de Sport · Istres';
    var btn = h('button', { type: 'button', class: 'btn btn-ble', style: 'width:100%', text: 'Se connecter avec Google', disabled: !tokenClient });
    btn.onclick = login;
    main.replaceChildren(h('section', { class: 'card login' }, [
      h('h1', { text: 'Bienvenue au Bercail' }),
      h('p', { style: 'margin:0;line-height:1.45', text: 'Connecte-toi avec ton compte Google pour voir les concours du club et proposer tes idées.' }),
      message ? notice(message) : null,
      btn,
      h('p', { class: 'muted', style: 'margin:0' }, ['Version ' + CFG.appVersion + ' · ', h('a', { href: 'confidentialite.html', text: 'Confidentialité' })]),
      h('p', { class: 'muted', style: 'margin:0', text: 'À la première connexion, Google peut afficher « Cette appli n’a pas été validée » : c’est normal, choisis « Continuer ». L’appli ne fait que lire, elle ne modifie rien.' })
    ]));
    if (!tokenClient) whenGoogleReady(function () { if (!tokenClient) initTokenClient(); btn.disabled = false; });
  }

  /* ---------- Ecran membres ---------- */

  function showMember() {
    appEl.classList.add('no-tabs');
    tabsEl.hidden = true;
    brandSub.textContent = 'Espace membres · CTSI 13';
    var docs = h('div', { class: 'doc-links' });
    CFG.memberDocs.forEach(function (d) { docs.appendChild(h('a', { href: driveLink(d.id), target: '_blank', rel: 'noopener', text: d.label })); });
    main.replaceChildren(
      welcomeBlock(),
      eventsBlock(true),
      ideasBlock(false),
      h('section', { class: 'section', style: 'gap:6px;padding-top:6px;border-top:1px solid #E2D3B2' }, [
        h('span', { class: 'label-caps', text: 'Documents du club' }),
        docs
      ]),
      versionFooter()
    );
  }

  /* ---------- Ecrans admin ---------- */

  var GRANGES = {
    '00': { name: 'À trier', tint: '#E4DCCB', icon: 'M21 8v13H3V8M1 3h22v5H1zM10 12h4' },
    '01': { name: 'Administration', tint: '#E7D9B8', icon: 'M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6' },
    '02': { name: 'Membres', tint: '#DCE6C6', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8' },
    '03': { name: 'Événements', tint: '#F3DFA6', icon: ICONS.cal },
    '04': { name: 'Comptabilité', tint: '#EED2C2', icon: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' },
    '05': { name: 'Modèles & outils', tint: '#D9E3E8', icon: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z' },
    '99': { name: 'Archives', tint: '#E4DCCB', icon: 'M21 8v13H3V8M1 3h22v5H1zM10 12h4' }
  };
  function grangeInfo(name) {
    var g = GRANGES[name.slice(0, 2)];
    if (g) return g;
    return { name: name.replace(/^\d+_/, '').replace(/_/g, ' '), tint: '#E4DCCB', icon: ICONS.folder };
  }

  function setTabs() {
    appEl.classList.remove('no-tabs');
    tabsEl.hidden = false;
    var tabs = [
      { id: 'accueil', label: 'Accueil', icon: ICONS.home },
      { id: 'chercher', label: 'Chercher', icon: ICONS.search },
      { id: 'granges', label: 'Granges', icon: ICONS.grid },
      { id: 'idees', label: 'Idées', icon: ICONS.idea }
    ];
    clear(tabsEl);
    tabs.forEach(function (t) {
      var b = h('button', { type: 'button', class: 'tab', 'aria-current': currentTab === t.id ? 'page' : null }, [icon(t.icon, 'currentColor', 22), h('span', { text: t.label })]);
      b.onclick = function () { currentTab = t.id; if (t.id === 'granges') folderStack = []; renderAdmin(); window.scrollTo(0, 0); };
      tabsEl.appendChild(b);
    });
  }

  function searchForm(initial, onSearch) {
    var input = h('input', { id: 'q', type: 'search', placeholder: 'Un CR, un PV, un concours…', value: initial || '', autocomplete: 'off' });
    return h('form', { role: 'search', onsubmit: function (e) { e.preventDefault(); onSearch(input.value.trim()); } }, [
      h('label', { class: 'sr-only', for: 'q', text: 'Rechercher dans les documents du club' }),
      h('div', { class: 'search' }, [icon(ICONS.search, '#6B4A2B'), input])
    ]);
  }

  function adminHome() {
    var chips = h('div', { class: 'chips' });
    CFG.adminShortcuts.forEach(function (s, i) {
      chips.appendChild(h('a', { class: 'chip' + (i === 0 ? ' main-chip' : ''), href: s.sheet ? sheetLink(s.sheet) : driveLink(s.id), target: '_blank', rel: 'noopener', text: s.label }));
    });

    var recents = h('div', { class: 'files' }, [loading()]);
    listFiles("trashed = false and mimeType != '" + FOLDER + "'", 'modifiedTime desc', 6).then(function (files) {
      clear(recents);
      if (!files.length) recents.appendChild(h('p', { class: 'muted', text: 'Rien de récent.' }));
      files.forEach(function (f) { recents.appendChild(fileRow(f)); });
    }).catch(function (e) { clear(recents); recents.appendChild(accessMessage(e, 'au Drive')); });

    var next = h('div', null, [loading('Chargement du prochain concours…')]);
    listEvents(1).then(function (items) {
      clear(next);
      next.appendChild(items.length ? nextEventCard(items[0]) : notice('Aucun concours à venir dans l’agenda.'));
    }).catch(function (e) { clear(next); next.appendChild(accessMessage(e, 'à l’agenda des concours')); });

    main.replaceChildren(
      welcomeBlock(),
      searchForm('', function (q) { currentTab = 'chercher'; renderAdmin(q); }),
      h('section', { class: 'section' }, [h('h2', { text: 'À portée de main' }), chips]),
      next,
      h('section', { class: 'section' }, [h('h2', { text: 'Derniers passages' }), recents]),
      versionFooter()
    );
  }

  function adminSearch(q) {
    var results = h('div', { class: 'files' });
    function run(term) {
      clear(results);
      if (!term) { results.appendChild(h('p', { class: 'muted', text: 'Tape un mot : il est cherché dans le nom et dans le contenu des documents.' })); return; }
      results.appendChild(loading('Recherche…'));
      var safe = term.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      listFiles("trashed = false and fullText contains '" + safe + "'", 'modifiedTime desc', 40).then(function (files) {
        clear(results);
        if (!files.length) { results.appendChild(h('p', { class: 'muted', text: 'Aucun document trouvé pour « ' + term + ' ».' })); return; }
        results.appendChild(h('p', { class: 'muted', style: 'margin:0 0 4px', text: files.length + (files.length >= 40 ? '+' : '') + ' résultat(s)' }));
        files.forEach(function (f) { results.appendChild(fileRow(f)); });
      }).catch(function (e) { clear(results); results.appendChild(accessMessage(e, 'au Drive')); });
    }
    main.replaceChildren(
      h('h2', { text: 'Chercher dans le Drive' }),
      searchForm(q, run),
      results
    );
    run(q);
    var input = document.getElementById('q'); if (input && !q) input.focus();
  }

  function openFolder(id, name) {
    folderStack.push({ id: id, name: name });
    renderAdmin();
    window.scrollTo(0, 0);
  }

  function adminGranges() {
    if (!folderStack.length) {
      var grid = h('div', { class: 'grid2' }, [loading()]);
      listFiles("'" + CFG.rootFolderId + "' in parents and trashed = false and mimeType = '" + FOLDER + "'", 'name', 50).then(function (folders) {
        clear(grid);
        folders.forEach(function (f) {
          var g = grangeInfo(f.name);
          var b = h('button', { type: 'button', class: 'tile', onclick: function () { openFolder(f.id, g.name); } }, [
            h('div', { class: 'tile-icon', style: 'background:' + g.tint }, [icon(g.icon, '#3B2A1A', 22)]),
            h('b', { text: g.name })
          ]);
          grid.appendChild(b);
        });
      }).catch(function (e) { clear(grid); grid.appendChild(accessMessage(e, 'au Drive')); });
      main.replaceChildren(h('h2', { text: 'Les granges' }), grid);
      return;
    }
    var current = folderStack[folderStack.length - 1];
    var crumbs = h('nav', { class: 'crumbs', 'aria-label': 'Chemin' });
    var root = h('button', { type: 'button', text: 'Granges' }); root.onclick = function () { folderStack = []; renderAdmin(); };
    crumbs.appendChild(root);
    folderStack.forEach(function (f, i) {
      crumbs.appendChild(document.createTextNode('›'));
      if (i === folderStack.length - 1) crumbs.appendChild(h('span', { style: 'padding:10px 4px;font-weight:700', text: f.name }));
      else {
        var b = h('button', { type: 'button', text: f.name });
        b.onclick = function () { folderStack = folderStack.slice(0, i + 1); renderAdmin(); };
        crumbs.appendChild(b);
      }
    });
    var list = h('div', { class: 'files' }, [loading()]);
    listFiles("'" + current.id + "' in parents and trashed = false", 'folder,name', 200).then(function (files) {
      clear(list);
      if (!files.length) list.appendChild(h('p', { class: 'muted', text: 'Ce dossier est vide.' }));
      files.forEach(function (f) { list.appendChild(fileRow(f)); });
    }).catch(function (e) { clear(list); list.appendChild(accessMessage(e, 'à ce dossier')); });
    main.replaceChildren(crumbs, h('h2', { text: current.name }), list);
  }

  function renderAdmin(arg) {
    setTabs();
    if (currentTab === 'chercher') adminSearch(arg || '');
    else if (currentTab === 'granges') adminGranges();
    else if (currentTab === 'idees') main.replaceChildren(ideasBlock(true), eventsBlock(false));
    else adminHome();
  }

  /* ---------- Demarrage ---------- */

  function start() {
    logoutBtn.hidden = false;
    if (isAdmin()) { brandSub.textContent = 'Chien de Troupeau et de Sport · Istres'; renderAdmin(); }
    else showMember();
  }

  logoutBtn.onclick = logout;

  var saved = loadSession();
  if (saved && saved.token) { session = saved; start(); whenGoogleReady(initTokenClient); }
  else { showLogin(); }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* hors ligne non disponible */ }); });
  }
})();
