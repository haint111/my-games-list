/* ============================================================
   «Мои игры и аниме» — логика страницы
   Два режима хранения (config.js → backend):
     • 'github'   — файл data/list.json в репозитории GitHub (по умолчанию)
     • 'supabase' — PostgreSQL в Supabase
   Просмотр открыт всем, редактирование — по токену/паролю владельца.
   Локальный предпросмотр: python3 mock-server/server.py (localhost)
   ============================================================ */
(function () {
  'use strict';

  // ---------- Настройки ----------
  const CFG = Object.assign(
    {
      backend: 'github',
      github: { owner: '', repo: '', branch: 'main', path: 'data/list.json' },
      supabaseUrl: '',
      supabaseAnonKey: '',
      adminEmail: 'owner@example.com',
      title: 'Мои игры и аниме',
      subtitle: ''
    },
    window.APP_CONFIG || {}
  );

  const BACKEND = CFG.backend === 'supabase' ? 'supabase' : 'github';
  const IS_GH = BACKEND === 'github';

  const GH = Object.assign({ owner: '', repo: '', branch: 'main', path: 'data/list.json' }, CFG.github || {});
  GH.owner = String(GH.owner || '').trim();
  GH.repo = String(GH.repo || '').trim();
  GH.branch = String(GH.branch || 'main').trim() || 'main';
  GH.path = String(GH.path || 'data/list.json').trim().replace(/^\/+/, '') || 'data/list.json';

  const API_BASE = String(CFG.supabaseUrl || '').trim().replace(/\/+$/, '');
  const ANON_KEY = String(CFG.supabaseAnonKey || '').trim();
  const ADMIN_EMAIL = String(CFG.adminEmail || '').trim();

  // GitHub-режим: локальный предпросмотр, когда сайт открыт с localhost (mock-server).
  // Supabase-режим: локальный предпросмотр, пока не заполнен supabaseUrl.
  const LOCAL_MODE = IS_GH ? isLocalHost() : !API_BASE;
  const AUTH_KEY = 'gamesAnimeAdminAuth_v2';

  const ITEM_FIELDS = 'id,section,parent_id,name,score,status,notes,customer';
  const ITEMS_QUERY = 'select=' + ITEM_FIELDS + ',created_at&order=created_at.asc';

  const TABS = {
    games: {
      label: 'Игры',
      done: 'Пройдена',
      active: 'В процессе',
      dropped: 'Брошена',
      planned: null,
      statuses: ['Пройдена', 'В процессе', 'Брошена'],
      doneStat: 'Пройдено',
      activeStat: 'В процессе',
      addLabel: 'Добавить игру',
      addChildTitle: 'Добавить DLC',
      editTitle: 'Редактировать игру',
      editChildTitle: 'Редактировать DLC',
      deleteTitle: 'Удалить игру?',
      childOne: 'DLC',
      childMany: 'DLC'
    },
    anime: {
      label: 'Аниме',
      done: 'Просмотрено',
      active: 'Смотрю',
      dropped: 'Брошено',
      planned: 'Хочу посмотреть',
      statuses: ['Просмотрено', 'Смотрю', 'Брошено', 'Хочу посмотреть'],
      doneStat: 'Просмотрено',
      activeStat: 'Смотрю',
      addLabel: 'Добавить аниме',
      addChildTitle: 'Добавить сезон',
      editTitle: 'Редактировать аниме',
      editChildTitle: 'Редактировать сезон',
      deleteTitle: 'Удалить аниме?',
      childOne: 'сезон',
      childMany: 'сезонами'
    }
  };

  const SORT_DEFAULT_DIR = { name: 'asc', score: 'desc', status: 'asc', customer: 'asc' };

  // ---------- Иконки ----------
  function iconSvg(body) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  }

  const ICONS = {
    lock: iconSvg('<rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path>'),
    unlock: iconSvg('<rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 9.9-1"></path>'),
    plusSquare: iconSvg('<rect width="18" height="18" x="3" y="3" rx="2"></rect><path d="M8 12h8"></path><path d="M12 8v8"></path>'),
    edit: iconSvg('<path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"></path>'),
    trash: iconSvg('<path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path><line x1="10" x2="10" y1="11" y2="17"></line><line x1="14" x2="14" y1="11" y2="17"></line>'),
    alert: iconSvg('<circle cx="12" cy="12" r="10"></circle><line x1="12" x2="12" y1="8" y2="12"></line><line x1="12" x2="12.01" y1="16" y2="16"></line>'),
    retry: iconSvg('<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"></path><path d="M21 3v5h-5"></path>')
  };

  // ---------- Ссылки на элементы ----------
  const $ = function (id) { return document.getElementById(id); };

  const els = {
    siteTitle: $('siteTitle'),
    siteSubtitle: $('siteSubtitle'),
    adminBtn: $('adminBtn'),
    adminBtnIcon: $('adminBtnIcon'),
    adminLabelFull: $('adminLabelFull'),
    adminLabelShort: $('adminLabelShort'),
    tabs: Array.prototype.slice.call(document.querySelectorAll('.tab')),
    countGames: $('count-games'),
    countAnime: $('count-anime'),
    statTotal: $('statTotal'),
    statDone: $('statDone'),
    statActive: $('statActive'),
    statAvg: $('statAvg'),
    statDoneLabel: $('statDoneLabel'),
    statActiveLabel: $('statActiveLabel'),
    searchInput: $('searchInput'),
    statusChips: $('statusChips'),
    addBtn: $('addBtn'),
    addBtnText: $('addBtnText'),
    stateBox: $('stateBox'),
    listTable: $('listTable'),
    tbody: $('tbody'),
    sortBtns: Array.prototype.slice.call(document.querySelectorAll('.sort-btn')),
    loginDialog: $('loginDialog'),
    loginForm: $('loginForm'),
    loginHint: $('loginHint'),
    loginPassword: $('loginPassword'),
    loginPasswordLabel: $('loginPasswordLabel'),
    loginRemember: $('loginRemember'),
    loginError: $('loginError'),
    loginSubmit: $('loginSubmit'),
    loginLocalHint: $('loginLocalHint'),
    itemDialog: $('itemDialog'),
    itemForm: $('itemForm'),
    itemTitle: $('itemTitle'),
    itemHint: $('itemHint'),
    itemName: $('itemName'),
    itemScore: $('itemScore'),
    itemStatus: $('itemStatus'),
    itemCustomer: $('itemCustomer'),
    itemNotes: $('itemNotes'),
    customerList: $('customerList'),
    itemError: $('itemError'),
    itemSubmit: $('itemSubmit'),
    confirmDialog: $('confirmDialog'),
    confirmTitle: $('confirmTitle'),
    confirmText: $('confirmText'),
    confirmCancel: $('confirmCancel'),
    confirmOk: $('confirmOk'),
    toast: $('toast')
  };

  // ---------- Состояние ----------
  const state = {
    tab: 'games',
    data: { games: [], anime: [] },
    status: 'loading', // loading | ready | error
    error: '',
    filter: {
      games: { q: '', status: 'all' },
      anime: { q: '', status: 'all' }
    },
    sort: {
      games: { key: null, dir: null },
      anime: { key: null, dir: null }
    },
    admin: false,
    auth: null // { token, refreshToken, exp }
  };

  let itemCtx = null;       // контекст открытой формы записи
  let confirmResolve = null;
  let toastTimer = null;

  // ============================================================
  //  Вспомогательные функции
  // ============================================================
  class ApiError extends Error {
    constructor(message, code) {
      super(message);
      this.name = 'ApiError';
      this.code = code || '';
    }
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeStr(value) {
    return String(value == null ? '' : value)
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizeItem(raw) {
    const r = raw || {};
    let score = '';
    if (r.score !== '' && r.score !== null && r.score !== undefined) {
      const n = Number(String(r.score).replace(',', '.'));
      if (isFinite(n)) score = Math.round(n * 100) / 100;
    }
    return {
      id: r.id == null ? '' : String(r.id),
      parentId: r.parentId ? String(r.parentId) : '',
      name: r.name == null ? '' : String(r.name),
      score: score,
      status: r.status == null ? '' : String(r.status).trim(),
      notes: r.notes == null ? '' : String(r.notes),
      customer: r.customer == null ? '' : String(r.customer).trim()
    };
  }

  function rowToItem(row) {
    return normalizeItem({
      id: row.id,
      parentId: row.parent_id || '',
      name: row.name,
      score: row.score === null || row.score === undefined ? '' : row.score,
      status: row.status,
      notes: row.notes,
      customer: row.customer
    });
  }

  function findItem(tab, id) {
    const list = state.data[tab] || [];
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function debounce(fn, ms) {
    let timer = null;
    return function () {
      clearTimeout(timer);
      timer = setTimeout(fn, ms);
    };
  }

  function isLocalHost() {
    const h = location.hostname;
    return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1';
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function base64ToUtf8(b64) {
    const bin = atob(String(b64 || '').replace(/\s/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function genId() {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    } catch (e) { /* ignore */ }
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  // Короткая проверка настроек: пустая строка — всё хорошо
  function configProblem() {
    if (IS_GH) {
      if (!LOCAL_MODE && (!GH.owner || !GH.repo)) {
        return 'В config.js не указаны github.owner и github.repo.';
      }
      return '';
    }
    if (LOCAL_MODE) {
      return isLocalHost() ? '' :
        'Сайт ещё не подключён к базе данных. Заполните supabaseUrl и supabaseAnonKey в config.js (инструкция — в README).';
    }
    if (!ANON_KEY) return 'В config.js не указан supabaseAnonKey — публичный ключ проекта Supabase.';
    return '';
  }

  // ============================================================
  //  Режим GitHub: данные в файле data/list.json репозитория
  // ============================================================
  const GH_RAW = 'https://raw.githubusercontent.com';

  function ghEncodedPath() {
    return GH.path.split('/').map(encodeURIComponent).join('/');
  }

  function ghContentsUrl() {
    const apiBase = LOCAL_MODE ? '' : 'https://api.github.com';
    return apiBase + '/repos/' + encodeURIComponent(GH.owner || 'local') + '/' +
      encodeURIComponent(GH.repo || 'repo') + '/contents/' + ghEncodedPath();
  }

  function ghRawUrl() {
    return GH_RAW + '/' + encodeURIComponent(GH.owner) + '/' + encodeURIComponent(GH.repo) + '/' +
      encodeURIComponent(GH.branch) + '/' + ghEncodedPath() + '?t=' + Date.now();
  }

  function ghHeaders(token, extra) {
    return Object.assign({
      Accept: 'application/vnd.github+json',
      Authorization: 'Bearer ' + token
    }, extra || {});
  }

  function ghError(status, data) {
    const msg = data && data.message ? String(data.message) : '';
    if (status === 401) {
      return new ApiError('Неверный токен или срок его действия истёк. Проверьте токен.', 'UNAUTHORIZED');
    }
    if (status === 403) {
      if (/rate limit/i.test(msg)) {
        return new ApiError('GitHub временно ограничил число запросов. Попробуйте через несколько минут.');
      }
      return new ApiError('Токен не даёт нужных прав. Нужно право Contents: Read and write для этого репозитория.', 'UNAUTHORIZED');
    }
    if (status === 404) {
      return new ApiError('Репозиторий или файл ' + GH.path + ' не найдены (или у токена нет к нему доступа). Проверьте настройки github в config.js и права токена.');
    }
    if (status === 409) {
      return new ApiError('Файл на GitHub только что изменился. Попробуйте сохранить ещё раз.', 'CONFLICT');
    }
    return new ApiError(msg ? 'GitHub: ' + msg : 'Ошибка GitHub (HTTP ' + status + '). Попробуйте ещё раз.');
  }

  function ghDocFromText(text) {
    let doc;
    try {
      doc = JSON.parse(text);
    } catch (e) {
      throw new ApiError('Файл данных повреждён: это не корректный JSON.');
    }
    if (!doc || !Array.isArray(doc.items)) {
      throw new ApiError('Файл данных повреждён: в нём нет списка items.');
    }
    return doc;
  }

  // Публичное чтение: сначала свежий GitHub API, при лимите — запасной raw-адрес
  async function ghReadPublicDoc() {
    if (LOCAL_MODE) {
      let res;
      try {
        res = await fetch('data/list.json?t=' + Date.now(), { method: 'GET', cache: 'no-store' });
      } catch (e) {
        throw new Error('Нет связи с сервером');
      }
      if (!res.ok) throw new Error('Сервер ответил ошибкой HTTP ' + res.status);
      let text;
      try { text = await res.text(); } catch (e) { throw new Error('Не удалось прочитать ответ сервера'); }
      return ghDocFromText(text);
    }

    // 1) GitHub API без токена: всегда свежие данные, но лимит 60 запросов в час на IP
    try {
      const res = await fetch(ghContentsUrl() + '?ref=' + encodeURIComponent(GH.branch) + '&t=' + Date.now(), {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/vnd.github.raw+json' }
      });
      if (res.ok) {
        const text = await res.text();
        try {
          const doc = JSON.parse(text);
          if (doc && Array.isArray(doc.items)) return doc;
        } catch (e) { /* попробуем запасной вариант */ }
      }
    } catch (e) { /* попробуем запасной вариант */ }

    // 2) Запасной вариант — raw.githubusercontent.com (копия может отставать до ~5 минут)
    let rawRes;
    try {
      rawRes = await fetch(ghRawUrl(), { method: 'GET', cache: 'no-store' });
    } catch (e) {
      throw new Error('Нет связи с GitHub. Проверьте интернет-соединение.');
    }
    if (!rawRes.ok) {
      throw new Error('Не удалось получить данные списка (HTTP ' + rawRes.status + '). Проверьте, что файл ' + GH.path + ' загружен в репозиторий.');
    }
    let text;
    try { text = await rawRes.text(); } catch (e) { throw new Error('Не удалось прочитать ответ GitHub.'); }
    return ghDocFromText(text);
  }

  // Чтение файла с токеном: возвращает { sha, doc } для последующей записи
  async function ghReadRemote(token) {
    let res;
    try {
      res = await fetch(ghContentsUrl() + '?ref=' + encodeURIComponent(GH.branch) + '&t=' + Date.now(), {
        method: 'GET',
        cache: 'no-store',
        headers: ghHeaders(token)
      });
    } catch (e) {
      throw new ApiError('Нет связи с GitHub. Проверьте интернет и попробуйте ещё раз.');
    }
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok) throw ghError(res.status, data);
    if (!data || typeof data.content !== 'string') {
      throw new ApiError('GitHub вернул неожиданный ответ. Попробуйте ещё раз.');
    }
    return { sha: data.sha, doc: ghDocFromText(base64ToUtf8(data.content)) };
  }

  async function ghValidateToken(token) {
    if (!LOCAL_MODE && (!GH.owner || !GH.repo)) {
      throw new ApiError('В config.js не указаны github.owner и github.repo.');
    }
    // Проверяем токен и доступ к файлу данных одним запросом
    await ghReadRemote(token);
    return { token: token, refreshToken: '', exp: Date.now() + 10 * 365 * 24 * 3600 * 1000 };
  }

  async function ghPutDoc(token, doc, sha, message) {
    doc.updatedAt = new Date().toISOString();
    const content = utf8ToBase64(JSON.stringify(doc, null, 2) + '\n');
    let res;
    try {
      res = await fetch(ghContentsUrl(), {
        method: 'PUT',
        cache: 'no-store',
        headers: ghHeaders(token, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ message: message, content: content, sha: sha, branch: GH.branch })
      });
    } catch (e) {
      throw new ApiError('Нет связи с GitHub. Проверьте интернет и попробуйте ещё раз.');
    }
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok) throw ghError(res.status, data);
    return data;
  }

  // Читает актуальный файл, применяет изменение и коммитит.
  // При конфликте (409) один раз повторяет с свежим файлом.
  async function ghMutate(mutate, message) {
    let lastErr = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const remote = await ghReadRemote(state.auth.token);
      const result = mutate(remote.doc);
      try {
        await ghPutDoc(state.auth.token, remote.doc, remote.sha, message);
        return result;
      } catch (err) {
        lastErr = err;
        if (err && err.code === 'CONFLICT' && attempt === 0) continue;
        throw err;
      }
    }
    throw lastErr || new ApiError('Не удалось сохранить изменения. Попробуйте ещё раз.');
  }

  async function ghSaveItem(type, item) {
    return ghMutate(function (doc) {
      const nowIso = new Date().toISOString();
      let parentId = item.parentId || null;
      let target = null;

      if (item.id) {
        target = doc.items.find(function (r) { return r.id === item.id; });
        if (!target) {
          throw new ApiError('Запись не найдена — возможно, её уже удалили. Обновите страницу.');
        }
        // Иерархию при редактировании не меняем
        if (!target.parentId && parentId) {
          throw new ApiError('Основную запись нельзя сделать вложенной.');
        }
        parentId = target.parentId || null;
      }

      if (parentId) {
        if (item.id && parentId === item.id) {
          throw new ApiError('Запись не может быть вложена сама в себя.');
        }
        const parent = doc.items.find(function (r) { return r.id === parentId; });
        if (!parent || parent.section !== type || parent.parentId) {
          throw new ApiError('Родительская запись не найдена или недоступна для вложения.');
        }
      }

      const data = {
        parentId: parentId,
        name: item.name,
        score: item.score === '' || item.score === null || item.score === undefined ? null : Number(item.score),
        status: item.status,
        notes: item.notes || '',
        customer: item.customer || ''
      };

      if (target) {
        Object.assign(target, data, { section: type, updatedAt: nowIso });
      } else {
        target = {
          id: genId(),
          section: type,
          parentId: data.parentId,
          name: data.name,
          score: data.score,
          status: data.status,
          notes: data.notes,
          customer: data.customer,
          createdAt: nowIso,
          updatedAt: nowIso
        };
        doc.items.push(target);
      }

      return normalizeItem({
        id: target.id,
        parentId: target.parentId || '',
        name: target.name,
        score: target.score,
        status: target.status,
        notes: target.notes,
        customer: target.customer
      });
    }, (item.id ? 'Список: изменена запись «' : 'Список: добавлена запись «') + item.name + '»');
  }

  async function ghDeleteItem(type, id) {
    const item = findItem(type, id);
    return ghMutate(function (doc) {
      const before = doc.items.length;
      doc.items = doc.items.filter(function (r) {
        return r.id !== id && r.parentId !== id;
      });
      if (doc.items.length === before) {
        throw new ApiError('Запись не найдена — возможно, её уже удалили. Обновите страницу.');
      }
      return true;
    }, 'Список: удалена запись «' + (item ? item.name : '') + '»');
  }

  // ============================================================
  //  Режим Supabase: PostgreSQL + Auth + RLS
  // ============================================================
  function anonKey() {
    return LOCAL_MODE ? 'local-anon-key' : ANON_KEY;
  }

  function anonHeaders(extra) {
    return Object.assign({
      apikey: anonKey(),
      Authorization: 'Bearer ' + anonKey()
    }, extra || {});
  }

  function authHeaders(token, extra) {
    return Object.assign({
      apikey: anonKey(),
      Authorization: 'Bearer ' + token
    }, extra || {});
  }

  function mapWriteError(status, data) {
    if (status === 401) {
      return new ApiError('Сессия истекла. Войдите заново.', 'UNAUTHORIZED');
    }
    if (status === 403) {
      return new ApiError('Нет прав на изменение. Войдите заново; если не помогает — проверьте, что применён supabase/schema.sql.', 'UNAUTHORIZED');
    }
    const msg = data && (data.message || data.hint || data.error_description || data.msg);
    if (msg) return new ApiError(String(msg));
    return new ApiError('Не удалось сохранить изменения (HTTP ' + status + '). Попробуйте ещё раз.');
  }

  async function refreshAuth() {
    if (IS_GH || !state.auth || !state.auth.refreshToken) return false;
    let res;
    try {
      res = await fetch(API_BASE + '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        headers: anonHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ refresh_token: state.auth.refreshToken })
      });
    } catch (e) {
      return false;
    }
    if (!res.ok) return false;
    let data = null;
    try { data = await res.json(); } catch (e) { return false; }
    if (!data || !data.access_token) return false;
    state.auth = {
      token: data.access_token,
      refreshToken: data.refresh_token || state.auth.refreshToken,
      exp: Date.now() + (Number(data.expires_in) || 3600) * 1000
    };
    state.admin = true;
    saveAuth(state.remember);
    return true;
  }

  // Токен Supabase живёт 1 час — обновляем его заранее, если осталось меньше 2 минут
  async function ensureTokenFresh() {
    if (!state.auth) throw new ApiError('Нужно войти заново.', 'UNAUTHORIZED');
    if (state.auth.exp - Date.now() > 2 * 60 * 1000) return;
    const ok = await refreshAuth();
    if (!ok && state.auth && state.auth.exp <= Date.now()) {
      throw new ApiError('Сессия истекла. Войдите заново.', 'UNAUTHORIZED');
    }
    if (!state.auth) throw new ApiError('Сессия истекла. Войдите заново.', 'UNAUTHORIZED');
  }

  async function loginRequest(password) {
    if (!LOCAL_MODE) {
      if (!ANON_KEY) throw new ApiError('Сайт ещё не подключён к базе: заполните supabaseUrl и supabaseAnonKey в config.js.');
      if (!ADMIN_EMAIL) throw new ApiError('В config.js не указан adminEmail — email пользователя из Supabase.');
    }

    let res;
    try {
      res = await fetch(API_BASE + '/auth/v1/token?grant_type=password', {
        method: 'POST',
        headers: anonHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ email: ADMIN_EMAIL, password: password })
      });
    } catch (e) {
      throw new ApiError('Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.');
    }

    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }

    if (!res.ok) {
      const raw = data ? String(
        (data.error_code || '') + ' ' + (data.error || '') + ' ' +
        (data.error_description || '') + ' ' + (data.msg || '') + ' ' + (data.message || '')
      ) : '';
      if (res.status === 429) {
        throw new ApiError('Слишком много попыток входа. Подождите минуту и попробуйте снова.');
      }
      if (res.status === 400 && /confirm/i.test(raw)) {
        throw new ApiError('Пользователь не подтверждён. В Supabase при создании пользователя отметьте «Auto Confirm User».');
      }
      if (res.status === 400 && /invalid|credential|grant/i.test(raw)) {
        throw new ApiError('Неверный пароль');
      }
      throw new ApiError((data && (data.msg || data.error_description || data.message)) || 'Не удалось войти');
    }

    if (!data || !data.access_token) {
      throw new ApiError('Сервер вернул некорректный ответ. Попробуйте ещё раз.');
    }

    return {
      token: data.access_token,
      refreshToken: data.refresh_token || '',
      exp: Date.now() + (Number(data.expires_in) || 3600) * 1000
    };
  }

  async function loadSupabase() {
    const problem = configProblem();
    if (problem) throw new Error(problem);

    let res;
    try {
      res = await fetch(API_BASE + '/rest/v1/items?' + ITEMS_QUERY, {
        method: 'GET',
        cache: 'no-store',
        headers: anonHeaders()
      });
    } catch (e) {
      throw new Error('Нет связи с сервером');
    }
    if (!res.ok) throw new Error('Сервер ответил ошибкой HTTP ' + res.status);

    let rows;
    try {
      rows = await res.json();
    } catch (e) {
      throw new Error('Сервер вернул некорректный ответ');
    }
    if (!Array.isArray(rows)) {
      throw new Error((rows && rows.message) || 'Сервер вернул некорректный ответ');
    }

    state.data = {
      games: rows.filter(function (r) { return r.section === 'games'; }).map(rowToItem),
      anime: rows.filter(function (r) { return r.section === 'anime'; }).map(rowToItem)
    };
  }

  async function saveItem(type, item) {
    const problem = configProblem();
    if (problem) throw new ApiError(problem);
    await ensureTokenFresh();

    const row = {
      section: type,
      parent_id: item.parentId || null,
      name: item.name,
      score: item.score === '' || item.score === null || item.score === undefined ? null : Number(item.score),
      status: item.status,
      notes: item.notes || '',
      customer: item.customer || ''
    };

    // Новую запись вставляем без id (его сгенерирует база), существующую — обновляем по id
    let url = API_BASE + '/rest/v1/items?select=' + ITEM_FIELDS;
    if (item.id) {
      row.id = item.id;
      url += '&on_conflict=id';
    }

    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: authHeaders(state.auth.token, {
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=representation'
        }),
        body: JSON.stringify(row)
      });
    } catch (e) {
      throw new ApiError('Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.');
    }

    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (!res.ok) throw mapWriteError(res.status, data);

    const savedRow = Array.isArray(data) ? data[0] : data;
    if (!savedRow || !savedRow.id) throw new ApiError('Сервер не вернул сохранённую запись');
    return rowToItem(savedRow);
  }

  // Удаление основного элемента автоматически удаляет его DLC/сезоны (ON DELETE CASCADE в базе)
  async function deleteItem(id) {
    const problem = configProblem();
    if (problem) throw new ApiError(problem);
    await ensureTokenFresh();

    let res;
    try {
      res = await fetch(API_BASE + '/rest/v1/items?id=eq.' + encodeURIComponent(id), {
        method: 'DELETE',
        headers: authHeaders(state.auth.token, { Prefer: 'return=minimal' })
      });
    } catch (e) {
      throw new ApiError('Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.');
    }
    if (!res.ok) {
      let data = null;
      try { data = await res.json(); } catch (e) { data = null; }
      throw mapWriteError(res.status, data);
    }
  }

  // ============================================================
  //  Загрузка данных
  // ============================================================
  function splitDocToState(doc) {
    const games = [];
    const anime = [];
    (doc.items || []).forEach(function (raw) {
      const item = normalizeItem({
        id: raw.id,
        parentId: raw.parentId || '',
        name: raw.name,
        score: raw.score === null || raw.score === undefined ? '' : raw.score,
        status: raw.status,
        notes: raw.notes,
        customer: raw.customer
      });
      if (raw.section === 'anime') anime.push(item);
      else games.push(item);
    });
    return { games: games, anime: anime };
  }

  async function loadData() {
    state.status = 'loading';
    state.error = '';
    renderAll();

    try {
      const problem = configProblem();
      if (problem) throw new Error(problem);

      if (IS_GH) {
        const doc = await ghReadPublicDoc();
        state.data = splitDocToState(doc);
      } else {
        await loadSupabase();
      }
      state.status = 'ready';
    } catch (err) {
      console.error('Не удалось загрузить данные:', err);
      state.status = 'error';
      state.error = (err && err.message) || 'Неизвестная ошибка';
    }

    renderAll();
  }

  // ============================================================
  //  Авторизация (режим редактирования)
  // ============================================================
  function readStoredAuth() {
    try {
      const raw = sessionStorage.getItem(AUTH_KEY) || localStorage.getItem(AUTH_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.token && parsed.exp) return parsed;
    } catch (e) { /* хранилище может быть недоступно — не страшно */ }
    return null;
  }

  function restoreAuth() {
    let remember = false;
    try { remember = !!localStorage.getItem(AUTH_KEY); } catch (e) { /* ignore */ }
    const parsed = readStoredAuth();
    if (parsed) {
      state.auth = {
        token: parsed.token,
        refreshToken: parsed.refreshToken || '',
        exp: parsed.exp
      };
      state.remember = remember;
      state.admin = true;
    }
  }

  function saveAuth(remember) {
    try {
      const raw = JSON.stringify(state.auth);
      if (remember) {
        localStorage.setItem(AUTH_KEY, raw);
        sessionStorage.removeItem(AUTH_KEY);
      } else {
        sessionStorage.setItem(AUTH_KEY, raw);
        localStorage.removeItem(AUTH_KEY);
      }
    } catch (e) { /* ignore */ }
  }

  function clearAuth() {
    state.auth = null;
    state.admin = false;
    try {
      sessionStorage.removeItem(AUTH_KEY);
      localStorage.removeItem(AUTH_KEY);
    } catch (e) { /* ignore */ }
  }

  async function initAuth() {
    if (IS_GH || !state.auth) return;
    if (state.auth.exp <= Date.now() + 5000) {
      const ok = await refreshAuth();
      if (!ok) {
        clearAuth();
        applyAdminUI();
      }
    }
  }

  function setupLoginTexts() {
    if (IS_GH) {
      els.loginHint.textContent = 'Просмотр открыт всем. Чтобы редактировать список, вставьте токен доступа GitHub — fine-grained token с правом Contents: Read and write для этого репозитория (как его получить — в README).';
      els.loginPasswordLabel.textContent = 'Токен доступа';
      els.loginPassword.placeholder = LOCAL_MODE ? 'Локальный предпросмотр: demo' : 'github_pat_…';
      els.loginLocalHint.innerHTML = 'Локальный предпросмотр — токен <code>demo</code>';
    } else {
      els.loginHint.textContent = 'Просмотр открыт всем. Пароль нужен, чтобы добавлять, изменять и удалять записи.';
      els.loginPasswordLabel.textContent = 'Пароль';
      els.loginPassword.placeholder = 'Введите пароль';
      els.loginLocalHint.innerHTML = 'Локальный предпросмотр — пароль <code>demo</code>';
    }
  }

  function applyAdminUI() {
    document.body.classList.toggle('is-admin', state.admin);
    els.adminBtnIcon.innerHTML = state.admin ? ICONS.unlock : ICONS.lock;
    els.adminLabelFull.textContent = state.admin ? 'Выключить редактирование' : 'Редактировать';
    els.adminLabelShort.textContent = state.admin ? 'Готово' : 'Войти';
    els.adminBtn.title = state.admin ? 'Выключить режим редактирования' : 'Войти в режим редактирования';
    updateAddButton();
    if (state.status === 'ready') renderTable();
  }

  function updateAddButton() {
    const meta = TABS[state.tab];
    els.addBtn.hidden = !state.admin;
    els.addBtnText.textContent = meta.addLabel;
    els.addBtn.setAttribute('aria-label', meta.addLabel);
  }

  function openLoginDialog() {
    hideError(els.loginError);
    els.loginPassword.value = '';
    els.loginLocalHint.hidden = !(LOCAL_MODE && isLocalHost());
    openDialog(els.loginDialog);
    setTimeout(function () {
      try { els.loginPassword.focus(); } catch (e) { /* ignore */ }
    }, 40);
  }

  function logoutAdmin() {
    clearAuth();
    applyAdminUI();
    showToast('Режим редактирования выключен');
  }

  function handleUnauthorized() {
    clearAuth();
    applyAdminUI();
    showToast(IS_GH ? 'Токен не подошёл или истёк — введите его заново' : 'Сессия редактирования истекла — войдите заново', true);
    openLoginDialog();
  }

  async function onLoginSubmit(e) {
    e.preventDefault();
    const password = els.loginPassword.value;
    if (!password.trim()) {
      showError(els.loginError, IS_GH ? 'Вставьте токен доступа' : 'Введите пароль');
      els.loginPassword.focus();
      return;
    }
    hideError(els.loginError);
    setBusy(els.loginSubmit, true, 'Проверяем…');
    try {
      const auth = IS_GH ? await ghValidateToken(password.trim()) : await loginRequest(password);
      state.auth = auth;
      state.admin = true;
      state.remember = !!(els.loginRemember && els.loginRemember.checked);
      saveAuth(state.remember);
      els.loginPassword.value = '';
      closeDialog(els.loginDialog);
      applyAdminUI();
      showToast('Режим редактирования включён');
    } catch (err) {
      showError(els.loginError, (err && err.message) || 'Не удалось войти');
    } finally {
      setBusy(els.loginSubmit, false);
    }
  }

  // ============================================================
  //  Отрисовка: вкладки, статистика, фильтры
  // ============================================================
  function renderTabsUI() {
    els.tabs.forEach(function (btn) {
      const active = btn.dataset.tab === state.tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    if (state.status === 'ready') {
      els.countGames.textContent = String(state.data.games.filter(function (r) { return !r.parentId; }).length);
      els.countAnime.textContent = String(state.data.anime.filter(function (r) { return !r.parentId; }).length);
    } else {
      els.countGames.textContent = '…';
      els.countAnime.textContent = '…';
    }
  }

  function renderStats() {
    const meta = TABS[state.tab];
    els.statDoneLabel.textContent = meta.doneStat;
    els.statActiveLabel.textContent = meta.activeStat;

    if (state.status !== 'ready') {
      els.statTotal.textContent = '—';
      els.statDone.textContent = '—';
      els.statActive.textContent = '—';
      els.statAvg.textContent = '—';
      return;
    }

    const mains = state.data[state.tab].filter(function (r) { return !r.parentId; });
    const done = mains.filter(function (r) { return r.status === meta.done; });
    const active = mains.filter(function (r) { return r.status === meta.active; });
    const scores = done
      .map(function (r) { return r.score; })
      .filter(function (s) { return s !== '' && isFinite(Number(s)); })
      .map(Number);
    const avg = scores.length
      ? (scores.reduce(function (a, b) { return a + b; }, 0) / scores.length).toFixed(1).replace('.', ',')
      : '—';

    els.statTotal.textContent = String(mains.length);
    els.statDone.textContent = String(done.length);
    els.statActive.textContent = String(active.length);
    els.statAvg.textContent = avg;
  }

  function renderChips() {
    const meta = TABS[state.tab];
    const current = state.filter[state.tab].status;
    const statuses = ['all'].concat(meta.statuses);

    els.statusChips.innerHTML = statuses.map(function (s) {
      const active = current === s;
      const label = s === 'all' ? 'Все' : s;
      return '<button type="button" class="chip' + (active ? ' active' : '') + '" data-status="' +
        escapeHtml(s) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
        escapeHtml(label) + '</button>';
    }).join('');
  }

  function syncSearchInput() {
    const q = state.filter[state.tab].q;
    if (els.searchInput.value !== q) els.searchInput.value = q;
  }

  function renderSortIndicators() {
    const sort = state.sort[state.tab];
    els.sortBtns.forEach(function (btn) {
      const key = btn.dataset.sort;
      const active = sort.key === key;
      const arrow = btn.querySelector('.sort-arrow');
      const th = btn.closest('th');
      btn.classList.toggle('active', active);
      if (arrow) arrow.textContent = active ? (sort.dir === 'asc' ? '↑' : '↓') : '↕';
      if (th) th.setAttribute('aria-sort', active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none');
    });
  }

  function renderState() {
    if (state.status === 'ready') {
      els.stateBox.hidden = true;
      els.listTable.hidden = false;
      return;
    }

    els.listTable.hidden = true;
    els.stateBox.hidden = false;

    if (state.status === 'loading') {
      els.stateBox.innerHTML =
        '<div class="spinner" aria-hidden="true"></div>' +
        '<p class="state-text">Загружаем список…</p>';
      return;
    }

    els.stateBox.innerHTML =
      '<div class="state-icon">' + ICONS.alert + '</div>' +
      '<p class="state-text"><strong>Не удалось загрузить данные</strong></p>' +
      (state.error ? '<p class="state-detail">' + escapeHtml(state.error) + '</p>' : '') +
      '<p class="state-detail">Проверьте интернет-соединение. Если сайт открыт на GitHub Pages, ' +
      'убедитесь, что в <code>config.js</code> правильно указан репозиторий и загружен файл <code>data/list.json</code> ' +
      '(инструкция — в README).</p>' +
      '<button type="button" class="btn ghost" id="retryBtn">' + ICONS.retry + ' Повторить</button>';

    const retryBtn = document.getElementById('retryBtn');
    if (retryBtn) retryBtn.addEventListener('click', loadData);
  }

  // ============================================================
  //  Сортировка и фильтрация
  // ============================================================
  function scoreNum(item) {
    return item.score === '' ? -Infinity : Number(item.score);
  }

  function statusRank(status, meta) {
    const i = meta.statuses.indexOf(status);
    return i === -1 ? 99 : i;
  }

  function priority(item, meta) {
    if (item.status === meta.active) return 0;
    if (meta.planned && item.status === meta.planned) return 1;
    return 2;
  }

  function compareMain(a, b, tab, sort) {
    const meta = TABS[tab];

    if (!sort.key) {
      const pa = priority(a, meta);
      const pb = priority(b, meta);
      if (pa !== pb) return pa - pb;
      const sa = scoreNum(a);
      const sb = scoreNum(b);
      if (sa !== sb) return sb - sa; // выше оценка — выше строка, пустые в конце
      return a.name.localeCompare(b.name, 'ru');
    }

    const dir = sort.dir === 'asc' ? 1 : -1;
    let res = 0;

    if (sort.key === 'name') {
      res = a.name.localeCompare(b.name, 'ru');
    } else if (sort.key === 'score') {
      res = scoreNum(a) - scoreNum(b);
    } else if (sort.key === 'status') {
      res = statusRank(a.status, meta) - statusRank(b.status, meta);
    } else if (sort.key === 'customer') {
      res = (a.customer || '').localeCompare(b.customer || '', 'ru');
    }

    res *= dir;
    if (res === 0) res = a.name.localeCompare(b.name, 'ru');
    return res;
  }

  function compareChildren(a, b) {
    const sa = scoreNum(a);
    const sb = scoreNum(b);
    if (sa !== sb) return sb - sa;
    return a.name.localeCompare(b.name, 'ru');
  }

  function visibleGroups(tab) {
    const f = state.filter[tab];
    const q = normalizeStr(f.q);

    function matches(item) {
      if (f.status !== 'all' && item.status !== f.status) return false;
      if (!q) return true;
      return normalizeStr(item.name + ' ' + item.notes + ' ' + item.customer).indexOf(q) !== -1;
    }

    const list = state.data[tab] || [];
    const mains = list.filter(function (r) { return !r.parentId; });
    const childMap = new Map();
    list.forEach(function (r) {
      if (!r.parentId) return;
      if (!childMap.has(r.parentId)) childMap.set(r.parentId, []);
      childMap.get(r.parentId).push(r);
    });

    const groups = [];
    mains.forEach(function (main) {
      const children = (childMap.get(main.id) || []).filter(matches).sort(compareChildren);
      const mainMatch = matches(main);
      // если совпал только DLC/сезон — показываем родителя для контекста
      if (mainMatch || children.length) groups.push({ main: main, children: children });
    });

    const sort = state.sort[tab];
    groups.sort(function (a, b) { return compareMain(a.main, b.main, tab, sort); });
    return groups;
  }

  function onSortClick(key) {
    const sort = state.sort[state.tab];
    const firstDir = SORT_DEFAULT_DIR[key] || 'asc';
    if (sort.key !== key) {
      sort.key = key;
      sort.dir = firstDir;
    } else if (sort.dir === firstDir) {
      sort.dir = firstDir === 'asc' ? 'desc' : 'asc';
    } else {
      sort.key = null;
      sort.dir = null;
    }
    renderSortIndicators();
    renderTable();
  }

  // ============================================================
  //  Отрисовка таблицы
  // ============================================================
  function statusClass(status, meta) {
    if (status === meta.done) return 'badge-done';
    if (status === meta.active) return 'badge-active';
    if (status === meta.dropped) return 'badge-dropped';
    if (meta.planned && status === meta.planned) return 'badge-planned';
    return 'badge-other';
  }

  function scoreClass(score) {
    if (score === '' || score === null || score === undefined) return 'score-empty';
    const n = Number(score);
    if (!isFinite(n)) return 'score-empty';
    if (n >= 9) return 'score-high';
    if (n >= 7) return 'score-good';
    if (n >= 5) return 'score-mid';
    return 'score-low';
  }

  function formatScore(score) {
    if (score === '' || score === null || score === undefined) return '—';
    const n = Number(score);
    if (!isFinite(n)) return String(score);
    return String(Math.round(n * 100) / 100).replace('.', ',');
  }

  function actionButtonsHtml(item, meta, isChild) {
    const id = escapeHtml(item.id);
    const childBtn = isChild ? '' :
      '<button type="button" class="act-btn" data-action="add-child" data-id="' + id + '" title="' +
      escapeHtml(meta.addChildTitle) + '" aria-label="' + escapeHtml(meta.addChildTitle) + '">' +
      ICONS.plusSquare + '</button>';
    const editLabel = isChild ? meta.editChildTitle : meta.editTitle;
    return '<div class="row-actions">' + childBtn +
      '<button type="button" class="act-btn" data-action="edit" data-id="' + id + '" title="' +
      escapeHtml(editLabel) + '" aria-label="' + escapeHtml(editLabel) + '">' + ICONS.edit + '</button>' +
      '<button type="button" class="act-btn danger" data-action="delete" data-id="' + id + '" title="Удалить" aria-label="Удалить">' +
      ICONS.trash + '</button></div>';
  }

  function rowHtml(item, meta, opts) {
    const classes = [];
    if (opts.isChild) {
      classes.push('subgroup-row');
    } else if (opts.mainIndex % 2 === 0) {
      classes.push('stripe');
    }
    if (item.status === meta.active) classes.push('row-progress');
    else if (meta.planned && item.status === meta.planned) classes.push('row-planned');

    // is-empty: на телефоне пустые «Заметки» и «Заказчик» не занимают строку в карточке
    const notesHtml = item.notes
      ? '<div class="cell-val notes-val" aria-expanded="false">' + escapeHtml(item.notes) + '</div>'
      : '<span class="dash">—</span>';
    const customerHtml = item.customer
      ? '<div class="cell-val">' + escapeHtml(item.customer) + '</div>'
      : '<span class="dash">—</span>';
    const actionsHtml = state.admin ? actionButtonsHtml(item, meta, opts.isChild) : '';

    return '<tr class="' + classes.join(' ') + '" data-id="' + escapeHtml(item.id) + '">' +
      '<td class="col-idx" data-label="#">' + (opts.isChild ? '↳' : opts.number) + '</td>' +
      '<td class="col-name" data-label="Название"><div class="cell-val name-val">' + escapeHtml(item.name) + '</div></td>' +
      '<td class="col-score" data-label="Оценка"><span class="score ' + scoreClass(item.score) + '">' +
      escapeHtml(formatScore(item.score)) + '</span></td>' +
      '<td class="col-status" data-label="Статус"><span class="badge ' + statusClass(item.status, meta) + '">' +
      escapeHtml(item.status || '—') + '</span></td>' +
      '<td class="col-notes' + (item.notes ? '' : ' is-empty') + '" data-label="Заметки">' + notesHtml + '</td>' +
      '<td class="col-customer' + (item.customer ? '' : ' is-empty') + '" data-label="Заказчик">' + customerHtml + '</td>' +
      '<td class="col-actions" data-label="Действия">' + actionsHtml + '</td>' +
      '</tr>';
  }

  function emptyRowHtml(tab) {
    const meta = TABS[tab];
    const f = state.filter[tab];
    const hasFilter = f.q.trim() !== '' || f.status !== 'all';

    if (hasFilter) {
      return '<tr class="empty-row"><td colspan="7"><div class="empty-state">' +
        '<div class="empty-title">Ничего не найдено</div>' +
        '<p class="empty-text">Попробуйте изменить запрос или выбрать другой статус.</p>' +
        '<button type="button" class="btn ghost" data-action="reset-filters">Сбросить фильтры</button>' +
        '</div></td></tr>';
    }

    const hint = state.admin
      ? 'Нажмите «' + escapeHtml(meta.addLabel) + '», чтобы добавить первую запись.'
      : 'Записи появятся здесь, как только их добавят.';

    return '<tr class="empty-row"><td colspan="7"><div class="empty-state">' +
      '<div class="empty-title">Пока пусто</div>' +
      '<p class="empty-text">' + hint + '</p>' +
      '</div></td></tr>';
  }

  function renderTable() {
    if (state.status !== 'ready') return;

    const tab = state.tab;
    const meta = TABS[tab];
    const groups = visibleGroups(tab);

    if (!groups.length) {
      els.tbody.innerHTML = emptyRowHtml(tab);
      return;
    }

    let html = '';
    let number = 0;
    groups.forEach(function (group) {
      number++;
      html += rowHtml(group.main, meta, { isChild: false, number: number, mainIndex: number });
      group.children.forEach(function (child) {
        html += rowHtml(child, meta, { isChild: true, number: null, mainIndex: number });
      });
    });

    els.tbody.innerHTML = html;
    markClampableNotes();
  }

  function markClampableNotes() {
    if (state.status !== 'ready' || els.listTable.hidden) return;

    Array.prototype.forEach.call(els.tbody.querySelectorAll('.notes-val'), function (node) {
      if (node.classList.contains('expanded')) return;
      node.classList.add('is-clamped');
      const overflowing = node.scrollHeight > node.clientHeight + 2;
      node.classList.toggle('clampable', overflowing);
      if (overflowing) {
        node.setAttribute('title', 'Нажмите, чтобы развернуть');
        node.setAttribute('role', 'button');
        node.setAttribute('tabindex', '0');
        if (!node.hasAttribute('aria-expanded')) node.setAttribute('aria-expanded', 'false');
      } else {
        node.removeAttribute('title');
        node.removeAttribute('role');
        node.removeAttribute('tabindex');
      }
    });
  }

  function toggleNotes(node) {
    const expanded = node.classList.toggle('expanded');
    node.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    node.setAttribute('title', expanded ? 'Свернуть' : 'Развернуть');
  }

  function renderAll() {
    renderTabsUI();
    renderState();
    renderStats();
    renderChips();
    syncSearchInput();
    renderSortIndicators();
    renderTable();
    updateAddButton();
  }

  function setTab(tab, updateHash) {
    if (!TABS[tab] || state.tab === tab) return;
    state.tab = tab;
    if (updateHash !== false) {
      try {
        history.replaceState(null, '', '#' + tab);
      } catch (e) {
        location.hash = tab;
      }
    }
    renderTabsUI();
    renderStats();
    renderChips();
    syncSearchInput();
    renderSortIndicators();
    renderTable();
    updateAddButton();
  }

  function resetFilters() {
    state.filter[state.tab] = { q: '', status: 'all' };
    syncSearchInput();
    renderChips();
    renderTable();
  }

  // ============================================================
  //  Диалоги
  // ============================================================
  function openDialog(dlg) {
    if (!dlg) return;
    if (typeof dlg.showModal === 'function') {
      if (!dlg.open) dlg.showModal();
    } else {
      dlg.setAttribute('open', '');
    }
  }

  function closeDialog(dlg) {
    if (!dlg) return;
    if (typeof dlg.close === 'function') {
      if (dlg.open) dlg.close();
    } else {
      dlg.removeAttribute('open');
    }
  }

  function showError(node, message) {
    node.textContent = message;
    node.hidden = false;
  }

  function hideError(node) {
    node.textContent = '';
    node.hidden = true;
  }

  function setBusy(btn, busy, busyText) {
    if (!btn.dataset.label) btn.dataset.label = btn.textContent;
    btn.disabled = !!busy;
    btn.textContent = busy ? (busyText || btn.dataset.label) : btn.dataset.label;
  }

  function showToast(message, isError) {
    els.toast.textContent = message;
    els.toast.classList.toggle('error', !!isError);
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove('show');
    }, 3200);
  }

  function openConfirm(opts) {
    return new Promise(function (resolve) {
      confirmResolve = resolve;
      els.confirmTitle.textContent = opts.title;
      els.confirmText.textContent = opts.text;
      els.confirmOk.textContent = opts.okLabel || 'Удалить';
      openDialog(els.confirmDialog);
    });
  }

  function closeConfirm(result) {
    const resolve = confirmResolve;
    confirmResolve = null;
    if (els.confirmDialog.open) closeDialog(els.confirmDialog);
    if (resolve) resolve(result);
  }

  // ============================================================
  //  Добавление / редактирование / удаление
  // ============================================================
  function openItemDialog(opts) {
    const type = opts.type || state.tab;
    const meta = TABS[type];
    const item = opts.item || null;
    const parentId = item ? item.parentId : (opts.parentId || '');
    const parent = parentId ? findItem(type, parentId) : null;

    itemCtx = {
      type: type,
      editId: item ? item.id : '',
      parentId: parentId
    };

    els.itemStatus.innerHTML = meta.statuses.map(function (s) {
      return '<option value="' + escapeHtml(s) + '">' + escapeHtml(s) + '</option>';
    }).join('');

    let title = meta.addLabel;
    if (item) title = item.parentId ? meta.editChildTitle : meta.editTitle;
    else if (parentId) title = meta.addChildTitle;
    els.itemTitle.textContent = title;

    if (parentId) {
      els.itemHint.hidden = false;
      els.itemHint.textContent = 'К записи «' + (parent ? parent.name : 'родительская запись') + '»';
    } else {
      els.itemHint.hidden = true;
      els.itemHint.textContent = '';
    }

    els.itemName.value = item ? item.name : '';
    els.itemScore.value = item && item.score !== '' ? String(item.score) : '';

    let status = item ? item.status : (parent ? parent.status : meta.done);
    if (meta.statuses.indexOf(status) === -1) status = meta.done;
    els.itemStatus.value = status;

    els.itemCustomer.value = item ? item.customer : '';
    els.itemNotes.value = item ? item.notes : '';

    // Подсказки для поля «Заказчик» из уже имеющихся значений
    const customers = [];
    (state.data[type] || []).forEach(function (r) {
      const c = r.customer.trim();
      if (c && c !== '—' && c !== '-' && customers.indexOf(c) === -1) customers.push(c);
    });
    els.customerList.innerHTML = customers.map(function (c) {
      return '<option value="' + escapeHtml(c) + '"></option>';
    }).join('');

    hideError(els.itemError);
    openDialog(els.itemDialog);
    setTimeout(function () {
      try { els.itemName.focus(); } catch (e) { /* ignore */ }
    }, 40);
  }

  async function onItemSubmit(e) {
    e.preventDefault();
    if (!itemCtx) return;

    const ctx = itemCtx;
    const meta = TABS[ctx.type];

    const name = els.itemName.value.trim();
    if (!name) {
      showError(els.itemError, 'Введите название');
      els.itemName.focus();
      return;
    }
    if (name.length > 200) {
      showError(els.itemError, 'Слишком длинное название (максимум 200 символов)');
      els.itemName.focus();
      return;
    }

    const scoreRaw = els.itemScore.value.trim();
    let score = '';
    if (scoreRaw !== '') {
      const n = Number(scoreRaw.replace(',', '.'));
      if (!isFinite(n) || n < 0 || n > 100) {
        showError(els.itemError, 'Оценка должна быть числом от 0 до 100');
        els.itemScore.focus();
        return;
      }
      score = Math.round(n * 100) / 100;
    }

    const status = els.itemStatus.value;
    if (meta.statuses.indexOf(status) === -1) {
      showError(els.itemError, 'Недопустимый статус');
      return;
    }

    const item = {
      id: ctx.editId || '',
      parentId: ctx.parentId || '',
      name: name,
      score: score,
      status: status,
      notes: els.itemNotes.value.trim(),
      customer: els.itemCustomer.value.trim()
    };

    hideError(els.itemError);
    setBusy(els.itemSubmit, true, 'Сохраняем…');
    try {
      const saved = IS_GH ? await ghSaveItem(ctx.type, item) : await saveItem(ctx.type, item);
      upsertLocal(ctx.type, saved);
      closeDialog(els.itemDialog);
      renderAll();
      showToast(ctx.editId ? 'Изменения сохранены' : 'Запись добавлена');
    } catch (err) {
      if (err && err.code === 'UNAUTHORIZED') {
        closeDialog(els.itemDialog);
        handleUnauthorized();
      } else {
        showError(els.itemError, (err && err.message) || 'Не удалось сохранить');
      }
    } finally {
      setBusy(els.itemSubmit, false);
    }
  }

  function upsertLocal(type, item) {
    const list = state.data[type];
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === item.id) {
        list[i] = item;
        return;
      }
    }
    list.push(item);
  }

  async function handleDelete(id) {
    const type = state.tab;
    const meta = TABS[type];
    const item = findItem(type, id);
    if (!item) return;

    const kids = item.parentId ? [] :
      state.data[type].filter(function (r) { return r.parentId === id; });

    let text;
    if (item.parentId) {
      text = 'Удалить ' + meta.childOne + ' «' + item.name + '»? Это действие нельзя отменить.';
    } else if (kids.length) {
      text = 'Удалить «' + item.name + '» вместе с ' + meta.childMany + ' (' + kids.length +
        ')? Это действие нельзя отменить.';
    } else {
      text = 'Удалить «' + item.name + '»? Это действие нельзя отменить.';
    }

    const ok = await openConfirm({ title: meta.deleteTitle, text: text, okLabel: 'Удалить' });
    if (!ok) return;

    try {
      if (IS_GH) await ghDeleteItem(type, id);
      else await deleteItem(id);
      state.data[type] = state.data[type].filter(function (r) {
        return r.id !== id && r.parentId !== id;
      });
      renderAll();
      showToast(kids.length ? 'Удалено записей: ' + (1 + kids.length) : 'Запись удалена');
    } catch (err) {
      if (err && err.code === 'UNAUTHORIZED') {
        handleUnauthorized();
      } else {
        showToast((err && err.message) || 'Не удалось удалить', true);
      }
    }
  }

  // ============================================================
  //  События
  // ============================================================
  function onTableClick(e) {
    const notes = e.target.closest('.notes-val.clampable');
    if (notes) {
      toggleNotes(notes);
      return;
    }
    const btn = e.target.closest('[data-action]');
    if (btn) onActionClick(btn);
  }

  function onActionClick(btn) {
    const action = btn.dataset.action;
    const id = btn.dataset.id || '';

    if (action === 'reset-filters') {
      resetFilters();
      return;
    }
    if (!state.admin) return;

    if (action === 'edit') {
      const item = findItem(state.tab, id);
      if (item) openItemDialog({ type: state.tab, item: item });
    } else if (action === 'delete') {
      handleDelete(id);
    } else if (action === 'add-child') {
      openItemDialog({ type: state.tab, parentId: id });
    }
  }

  function bindEvents() {
    els.tabs.forEach(function (btn) {
      btn.addEventListener('click', function () { setTab(btn.dataset.tab); });
    });

    els.adminBtn.addEventListener('click', function () {
      if (state.admin) logoutAdmin();
      else openLoginDialog();
    });

    els.searchInput.addEventListener('input', function () {
      state.filter[state.tab].q = els.searchInput.value;
      renderTable();
    });

    els.statusChips.addEventListener('click', function (e) {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      state.filter[state.tab].status = chip.dataset.status;
      renderChips();
      renderTable();
    });

    els.addBtn.addEventListener('click', function () {
      openItemDialog({ type: state.tab });
    });

    els.sortBtns.forEach(function (btn) {
      btn.addEventListener('click', function () { onSortClick(btn.dataset.sort); });
    });

    els.tbody.addEventListener('click', onTableClick);
    els.tbody.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const notes = e.target.closest('.notes-val.clampable');
      if (notes) {
        e.preventDefault();
        toggleNotes(notes);
        return;
      }
      const btn = e.target.closest('[data-action]');
      if (btn) {
        e.preventDefault();
        onActionClick(btn);
      }
    });

    // Закрытие модальных окон: крестик, «Отмена», клик по фону
    Array.prototype.forEach.call(document.querySelectorAll('dialog'), function (dlg) {
      dlg.addEventListener('click', function (e) {
        if (e.target === dlg) dlg.close();
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (btn) {
      btn.addEventListener('click', function () {
        const dlg = btn.closest('dialog');
        if (dlg) closeDialog(dlg);
      });
    });

    els.loginForm.addEventListener('submit', onLoginSubmit);
    els.itemForm.addEventListener('submit', onItemSubmit);

    els.confirmCancel.addEventListener('click', function () { closeConfirm(false); });
    els.confirmOk.addEventListener('click', function () { closeConfirm(true); });
    els.confirmDialog.addEventListener('close', function () { closeConfirm(false); });

    window.addEventListener('hashchange', function () {
      const hash = location.hash.replace(/^#\/?/, '');
      if (TABS[hash] && hash !== state.tab) setTab(hash, false);
    });

    window.addEventListener('resize', debounce(markClampableNotes, 150));
  }

  // ============================================================
  //  Запуск
  // ============================================================
  function init() {
    document.title = CFG.title;
    els.siteTitle.textContent = CFG.title;
    if (CFG.subtitle) {
      els.siteSubtitle.textContent = CFG.subtitle;
      els.siteSubtitle.hidden = false;
    }

    const hash = location.hash.replace(/^#\/?/, '');
    if (TABS[hash]) state.tab = hash;

    setupLoginTexts();
    restoreAuth();
    bindEvents();
    applyAdminUI();
    renderAll();
    loadData();
    initAuth();
  }

  init();
})();
