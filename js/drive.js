/* Google Drive: копии JSON и таблицы CSV в папке «Мои финансы». */
(function () {
  'use strict';

  var CLIENT_ID = '467543103633-7bta1l8o740dapfn56tfkgvodc6c8iqi.apps.googleusercontent.com';
  var SCOPE = 'https://www.googleapis.com/auth/drive.file';
  var FOLDER_NAME = 'Мои финансы';
  var CSV_FOLDER_NAME = 'CSV';
  var GRANTED_KEY = 'moi-finansy-drive-granted-v1';
  var LAST_KEY = 'moi-finansy-drive-last-backup-v1';
  var API = 'https://www.googleapis.com/drive/v3/files';
  var UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';

  var token = '';
  var tokenClient = null;
  var rootFolderId = null;
  var busy = false;

  window.driveAccessToken = '';

  function $(id) { return document.getElementById(id); }

  /* ---------- состояние в интерфейсе ---------- */

  function setState(text, kind) {
    var label = $('driveState');
    var dot = $('driveDot');
    if (label) label.textContent = text;
    if (dot) dot.className = 'bh-dot' + (kind ? ' ' + kind : '');
  }

  function note(text, kind) {
    var box = $('driveBackupStatus');
    if (!box) return;
    if (!text) { box.classList.remove('show'); box.textContent = ''; return; }
    box.textContent = text;
    box.classList.add('show');
    box.className = 'status show' + (kind === 'error' ? ' is-error' : '');
  }

  function lastBackupText() {
    var t = Number(localStorage.getItem(LAST_KEY) || 0);
    return t ? new Date(t).toLocaleString('ru-RU') : '';
  }

  function idleState() {
    var last = lastBackupText();
    if (token) setState(last ? 'Google Диск подключён · копия ' + last : 'Google Диск подключён', 'ok');
    else if (localStorage.getItem(GRANTED_KEY)) setState(last ? 'Google Диск готов · копия ' + last : 'Google Диск готов', 'ok');
    else setState('Google Диск не подключён', '');
  }

  function busyState(text) {
    busy = true;
    setState(text, 'busy');
    ['driveConnect', 'driveBackupNow', 'driveRestore', 'jsonExportSettings', 'csvExportSettings'].forEach(function (id) {
      var el = $(id);
      if (el) el.disabled = true;
    });
  }

  function release() {
    busy = false;
    ['driveConnect', 'driveBackupNow', 'driveRestore', 'jsonExportSettings', 'csvExportSettings'].forEach(function (id) {
      var el = $(id);
      if (el) el.disabled = false;
    });
  }

  /* ---------- доступ Google ---------- */

  function hasGoogle() {
    return !!(window.google && google.accounts && google.accounts.oauth2);
  }

  function loadGoogle() {
    return new Promise(function (resolve) {
      if (hasGoogle()) return resolve(true);
      var existing = document.querySelector('script[data-google-gsi]');
      if (existing) {
        existing.addEventListener('load', function () { resolve(hasGoogle()); });
        existing.addEventListener('error', function () { resolve(false); });
        return;
      }
      var s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.defer = true;
      s.setAttribute('data-google-gsi', '');
      s.onload = function () { resolve(hasGoogle()); };
      s.onerror = function () { resolve(false); };
      document.head.appendChild(s);
    });
  }

  function requestToken(interactive) {
    return new Promise(function (resolve) {
      if (token) return resolve(true);
      function start() {
        if (!hasGoogle()) {
          if (interactive) note('Google не загрузился. Проверь интернет и нажми ещё раз.', 'error');
          return resolve(false);
        }
        var done = false;
        var guard = setTimeout(function () {
          if (done) return;
          done = true;
          note('Google не ответил. Проверь, что окно входа не заблокировано, и попробуй снова.', 'error');
          resolve(false);
        }, 90000);
        function finish(ok) {
          if (done) return;
          done = true;
          clearTimeout(guard);
          resolve(ok);
        }
        try {
          tokenClient = tokenClient || google.accounts.oauth2.initTokenClient({
            client_id: CLIENT_ID,
            scope: SCOPE,
            callback: function (resp) {
              if (resp.error) {
                note('Google не выдал доступ: ' + resp.error, 'error');
                return finish(false);
              }
              token = resp.access_token;
              window.driveAccessToken = token;
              localStorage.setItem(GRANTED_KEY, '1');
              finish(true);
            },
            error_callback: function () {
              note('Окно Google закрылось без доступа. Попробуй подключить снова.', 'error');
              finish(false);
            }
          });
          tokenClient.requestAccessToken({ prompt: localStorage.getItem(GRANTED_KEY) ? '' : 'consent' });
        } catch (e) {
          note('Не удалось подключить Google Диск: ' + e.message, 'error');
          finish(false);
        }
      }
      if (hasGoogle()) start();
      else loadGoogle().then(start);
    });
  }

  async function api(url, options) {
    options = options || {};
    var headers = Object.assign({ Authorization: 'Bearer ' + token }, options.headers || {});
    var res = await fetch(url, Object.assign({}, options, { headers: headers }));
    if (!res.ok) {
      if (res.status === 401) { token = ''; window.driveAccessToken = ''; }
      var body = await res.text().catch(function () { return ''; });
      throw new Error('Google Диск ответил ' + res.status + (body ? ': ' + body.slice(0, 160) : ''));
    }
    return res.status === 204 ? null : res.json();
  }

  function quote(value) {
    return "'" + String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  }

  async function findFolder(name, parentId) {
    var parts = ["mimeType='application/vnd.google-apps.folder'", 'trashed=false', 'name=' + quote(name)];
    if (parentId) parts.push(quote(parentId) + ' in parents');
    var found = await api(API + '?q=' + encodeURIComponent(parts.join(' and ')) + '&fields=files(id)&spaces=drive');
    if (found && found.files && found.files[0]) return found.files[0].id;
    var created = await api(API + '?fields=id', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign(
        { name: name, mimeType: 'application/vnd.google-apps.folder' },
        parentId ? { parents: [parentId] } : {}
      ))
    });
    return created.id;
  }

  async function appFolder() {
    if (!rootFolderId) rootFolderId = await findFolder(FOLDER_NAME);
    return rootFolderId;
  }

  async function csvFolder() {
    return findFolder(CSV_FOLDER_NAME, await appFolder());
  }

  async function findFile(name, parentId) {
    var q = 'name=' + quote(name) + ' and trashed=false and ' + quote(parentId) + ' in parents';
    var found = await api(API + '?q=' + encodeURIComponent(q) + '&fields=files(id,name)&spaces=drive');
    return found && found.files && found.files[0] ? found.files[0] : null;
  }

  async function uploadFile(options) {
    var form = new FormData();
    var metadata = { name: options.name, mimeType: options.mimeType };
    if (!options.fileId && options.parentId) metadata.parents = [options.parentId];
    form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
    form.append('file', new Blob([options.text], { type: options.mimeType }));
    var url = options.fileId
      ? UPLOAD + '/' + encodeURIComponent(options.fileId) + '?uploadType=multipart&fields=id,name,modifiedTime'
      : UPLOAD + '?uploadType=multipart&fields=id,name,modifiedTime';
    return api(url, { method: options.fileId ? 'PATCH' : 'POST', body: form });
  }

  async function download(fileId) {
    var res = await fetch(API + '/' + encodeURIComponent(fileId) + '?alt=media', {
      headers: { Authorization: 'Bearer ' + token }
    });
    if (!res.ok) throw new Error('Google Диск ответил ' + res.status);
    return res.text();
  }

  /* ---------- копия JSON ---------- */

  function backupPayload() {
    return JSON.stringify({
      format: 'moi-finansy-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      storeKey: STORE,
      state: JSON.parse(JSON.stringify(state))
    }, null, 2);
  }

  function hasData() {
    return ['records', 'expenses', 'incomes', 'debts', 'transfers'].some(function (key) {
      return (state[key] || []).length > 0;
    });
  }

  async function save() {
    if (busy) return;
    if (!hasData()) { note('Пока нечего сохранять: в приложении нет записей.', 'error'); return; }
    busyState('Подключаю Google Диск…');
    try {
      if (!(await requestToken(true))) return;
      busyState('Сохраняю копию…');
      var name = 'moi-finansy-backup-' + localToday() + '.json';
      var parent = await appFolder();
      var existing = await findFile(name, parent);
      await uploadFile({ name: name, mimeType: 'application/json', text: backupPayload(), parentId: parent, fileId: existing && existing.id });
      localStorage.setItem(LAST_KEY, String(Date.now()));
      note('');
      idleState();
      showToast('Копия сохранена в Google Диск');
    } catch (e) {
      note('Не удалось сохранить: ' + e.message, 'error');
      setState('Ошибка сохранения', 'error');
    } finally {
      release();
      if (!token) idleState();
    }
  }

  /* ---------- восстановление ---------- */

  function renderRestoreList(files) {
    var list = $('driveRestoreList');
    if (!list) return;
    if (!files.length) {
      list.innerHTML = '<div class="drive-restore-empty">На Диске пока нет копий этого приложения.</div>';
      return;
    }
    list.innerHTML = files.map(function (file) {
      var when = file.modifiedTime ? new Date(file.modifiedTime).toLocaleString('ru-RU') : '';
      return '<button type="button" class="drive-restore-item" data-id="' + escapeHtml(file.id) + '">' +
        '<span><b>' + escapeHtml(file.name) + '</b><small>' + escapeHtml(when) + '</small></span>' +
        '<i aria-hidden="true">↺</i></button>';
    }).join('');
  }

  async function openRestore() {
    if (busy) return;
    var modal = $('driveRestoreModal');
    var list = $('driveRestoreList');
    if (!modal || !list) return;
    modal.hidden = false;
    list.innerHTML = '<div class="drive-restore-empty">Загружаю список…</div>';
    try {
      if (!(await requestToken(true))) { modal.hidden = true; return; }
      var parent = await appFolder();
      var res = await api(API + '?q=' + encodeURIComponent(quote(parent) + ' in parents and trashed=false') +
        '&orderBy=' + encodeURIComponent('modifiedTime desc') + '&pageSize=50' +
        '&fields=' + encodeURIComponent('files(id,name,modifiedTime)') + '&spaces=drive');
      var files = ((res && res.files) || []).filter(function (file) { return /\.json$/i.test(file.name); });
      renderRestoreList(files);
      idleState();
    } catch (e) {
      list.innerHTML = '<div class="drive-restore-empty">Не удалось получить список: ' + escapeHtml(e.message) + '</div>';
    }
  }

  async function restore(fileId, button) {
    if (busy) return;
    busyState('Скачиваю копию…');
    if (button) button.disabled = true;
    try {
      var text = await download(fileId);
      release();
      applyBackup(JSON.parse(text));
    } catch (e) {
      release();
      if (button) button.disabled = false;
      note('Не удалось восстановить: ' + e.message, 'error');
    } finally {
      if (!busy) idleState();
    }
  }

  /* ---------- CSV ---------- */

  async function saveCsv() {
    if (busy) return;
    if (typeof buildCsvText !== 'function') return;
    busyState('Подключаю Google Диск…');
    try {
      if (!(await requestToken(true))) return;
      busyState('Сохраняю таблицу…');
      var name = 'moi-finansy-csv-' + localToday() + '.csv';
      var parent = await csvFolder();
      var existing = await findFile(name, parent);
      await uploadFile({ name: name, mimeType: 'text/csv', text: buildCsvText(), parentId: parent, fileId: existing && existing.id });
      note('');
      idleState();
      showToast('CSV сохранён на Google Диск');
    } catch (e) {
      note('Не удалось сохранить CSV: ' + e.message, 'error');
    } finally {
      release();
      if (!token) idleState();
    }
  }

  /* ---------- импорт JSON ---------- */

  function applyBackup(data) {
    var incoming = data && data.state ? data.state : data;
    if (!incoming || typeof incoming !== 'object' || !Array.isArray(incoming.records) || !incoming.balances || !Array.isArray(incoming.expenses)) {
      throw new Error('файл не похож на резервную копию «Мои финансы»');
    }
    if (!confirm('Восстановление заменит данные в этом браузере. Продолжить?')) return false;
    var list = ['paramsVersions', 'records', 'expenses', 'expenseCategories', 'expenseTags', 'archivedExpenseTags', 'customAccounts', 'debts', 'debtPayments', 'transfers', 'incomes', 'balances', 'accountVisibility', 'reserveDebtByAccount', 'accountOrder', 'debtOrder', 'incomeSources', 'incomeTags'];
    list.forEach(function (key) {
      if (incoming[key] !== undefined) return;
      if (key === 'paramsVersions') incoming[key] = [{ id: 1, createdAt: new Date().toISOString(), label: 'Импорт', params: Object.assign({}, DEFAULTS) }];
      else if (key === 'balances' || key === 'accountVisibility' || key === 'reserveDebtByAccount') incoming[key] = {};
      else incoming[key] = [];
    });
    if (incoming.eventSeq === undefined || !Number.isFinite(Number(incoming.eventSeq))) incoming.eventSeq = 0;
    try { if (typeof migrateLegacyRentPayments === 'function') migrateLegacyRentPayments(incoming); else if (window.normalizeRentState) window.normalizeRentState(incoming); } catch (e) {}
    state = incoming;
    persist();
    location.reload();
    return true;
  }

  function importFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try { applyBackup(JSON.parse(String(reader.result || ''))); }
      catch (e) { note('Восстановление не выполнено: ' + e.message, 'error'); alert('Восстановление не выполнено: ' + e.message); }
    };
    reader.onerror = function () { alert('Не удалось прочитать файл.'); };
    reader.readAsText(file);
  }

  function exportJSON() {
    var blob = new Blob([backupPayload()], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'moi-finansy-backup-' + localToday() + '.json';
    a.click();
    URL.revokeObjectURL(url);
    try { localStorage.setItem('moi-finansy-last-json-export-v1', String(Date.now())); } catch (e) {}
    showToast('Файл JSON сохранён');
  }

  /* ---------- подключение к интерфейсу ---------- */

  function wire() {
    var connect = $('driveConnect');
    if (connect) connect.onclick = async function () {
      if (busy) return;
      busyState('Подключаю Google Диск…');
      var ok = await requestToken(true);
      release();
      if (ok) { idleState(); note(''); showToast('Google Диск подключён'); }
      else idleState();
    };

    var saveBtn = $('driveBackupNow');
    if (saveBtn) saveBtn.onclick = save;

    var restoreBtn = $('driveRestore');
    if (restoreBtn) restoreBtn.onclick = openRestore;

    var restoreClose = $('driveRestoreClose');
    if (restoreClose) restoreClose.onclick = function () { $('driveRestoreModal').hidden = true; };

    var modal = $('driveRestoreModal');
    if (modal) {
      modal.addEventListener('click', function (e) { if (e.target === modal) modal.hidden = true; });
      var list = $('driveRestoreList');
      if (list) list.addEventListener('click', function (e) {
        var item = e.target.closest('.drive-restore-item');
        if (item) restore(item.dataset.id, item);
      });
    }

    var exportBtn = $('jsonExportSettings');
    if (exportBtn) exportBtn.onclick = exportJSON;

    var importBtn = $('jsonImportTrigger');
    var importInput = $('jsonImportFile');
    if (importBtn && importInput) importBtn.onclick = function () { importInput.click(); };
    if (importInput) importInput.addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      e.target.value = '';
      importFile(file);
    });

    var csvBtn = $('csvExportSettings');
    if (csvBtn) csvBtn.onclick = saveCsv;
  }

  idleState();
  wire();

  /* общий доступ для остальных модулей */
  window.DriveBackup = {
    connect: function () { return requestToken(true).then(function (ok) { idleState(); return ok; }); },
    save: save,
    saveCsv: saveCsv,
    restore: openRestore,
    list: async function () {
      if (!(await requestToken(true))) return [];
      var parent = await appFolder();
      var res = await api(API + '?q=' + encodeURIComponent(quote(parent) + ' in parents and trashed=false') +
        '&orderBy=' + encodeURIComponent('modifiedTime desc') + '&fields=' + encodeURIComponent('files(id,name,modifiedTime)') + '&spaces=drive');
      return (res && res.files) || [];
    },
    token: function () { return token; },
    clientId: function () { return CLIENT_ID; },
    exportJson: exportJSON,
    importFile: importFile
  };

  /* старые имена, на которые опираются другие модули */
  window.connectGoogleDrive = function (backupAfter) {
    return requestToken(true).then(function (ok) {
      idleState();
      if (ok && backupAfter) return save();
      return ok;
    });
  };
  window.uploadDriveBackup = function (force) { return save(); };
  window.exportJSON = exportJSON;
  window.importJSONFile = importFile;
  window.driveClientId = function () { return CLIENT_ID; };
  window.driveRestoreLatest = openRestore;
})();
