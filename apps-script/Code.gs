/**
 * RSVP + congrats-wall endpoint for the Khatm al-Quran invitation.
 *
 * Setup: open the Google Sheet → Extensions → Apps Script → paste this file →
 * Deploy → Manage deployments → Edit → Version: New version → Deploy.
 * Execute as: Me · Access: Anyone. The /exec URL does not change.
 *
 * RSVP rows live in the "RSVP" tab (private, upserted by guest id).
 * Congrats messages live in the "Congrats" tab. They appear on the invitation
 * right away; the organizer can delete them from admin.html or directly in the
 * sheet. Deleting from admin.html requires a long random ADMIN_KEY stored in
 * Script Properties (run setAdminKey() once, or add it under Project Settings →
 * Script properties).
 */

const SHEET_NAME = 'RSVP';
const HEADERS = ['وقت الإرسال', 'الاسم', 'الحضور', 'عدد الحضور', 'آخر تحديث', 'المعرّف', 'المصدر'];
const MAX_NAME = 80;
const MAX_COUNT = 20;
const SOURCE = 'khatm-invite';

const CONGRATS_SHEET = 'Congrats';
const CONGRATS_HEADERS = ['وقت الإرسال', 'الاسم', 'التهنئة', 'المعرّف'];
const MAX_MESSAGE = 300;
const MAX_LIST = 200;
const MAX_LIST_ADMIN = 500;
const ADMIN_KEY_PROP = 'ADMIN_KEY';
// Optional fallback for the admin key. Leave empty in this repository; if
// Script Properties are inconvenient, paste the key between the quotes in the
// Apps Script editor only (never commit a real key here).
var ADMIN_KEY_OVERRIDE = '';

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    if (String(params.action || '') === 'congrats') {
      const limit = clampInt_(params.limit, 1, MAX_LIST_ADMIN, MAX_LIST);
      const result = readCongrats_(limit);
      return json_({ ok: true, messages: result.messages, total: result.total });
    }
    return json_({ ok: true, service: 'khatm-rsvp', congrats: true });
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);

    const raw = e && e.postData && e.postData.contents;
    if (!raw) return json_({ ok: false, error: 'empty body' });

    let data;
    try {
      data = JSON.parse(raw);
    } catch (err) {
      return json_({ ok: false, error: 'invalid JSON' });
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return json_({ ok: false, error: 'invalid body' });

    const action = String(data.action || '');
    if (action === 'congrats') return json_(addCongrats_(data));
    if (action === 'deleteCongrats') return json_(deleteCongrats_(data));
    if (action === 'adminList') return json_(adminListCongrats_(data));
    if (action) return json_({ ok: false, error: 'unknown action' });

    return json_(upsertRsvp_(data));
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  } finally {
    try { lock.releaseLock(); } catch (err) { /* ignore */ }
  }
}

// ---- RSVP -----------------------------------------------------

function upsertRsvp_(data) {
  const name = cleanName_(data.name);
  if (!name) return { ok: false, error: 'name required' };
  // Block values that Sheets could interpret as formulas.
  if (isFormulaLike_(name)) return { ok: false, error: 'invalid name' };

  const attending = data.attending === true || data.attending === 'yes';
  let count = Number(data.count);
  if (!isFinite(count)) count = 0;
  count = Math.max(0, Math.min(MAX_COUNT, Math.floor(count)));
  if (attending && count < 1) count = 1;
  if (!attending) count = 0;

  const guestId = cleanId_(data.id) || Utilities.getUuid();
  const sheet = getSheet_();
  const now = new Date();
  const values = sheet.getDataRange().getValues();

  let rowIndex = -1;
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][5]).trim() === guestId) {
      rowIndex = i + 1;
      break;
    }
  }

  if (rowIndex === -1) {
    sheet.appendRow([now, name, attending ? 'نعم' : 'لا', count, now, guestId, SOURCE]);
  } else {
    // Keep the original submission time in column A.
    sheet.getRange(rowIndex, 2, 1, 4).setValues([[name, attending ? 'نعم' : 'لا', count, now]]);
  }

  return { ok: true, updated: rowIndex !== -1 };
}

/** Run once manually if you want to create/format both tabs ahead of time. */
function setupSheet() {
  getSheet_();
  getCongratsSheet_();
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Bind this script to a Google Sheet (Extensions > Apps Script).');

  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length)
      .setFontWeight('bold')
      .setBackground('#1B2C4B')
      .setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
    sheet.setColumnWidths(1, 2, 170);
    sheet.setColumnWidth(3, 90);
    sheet.setColumnWidth(4, 100);
    sheet.setColumnWidth(5, 170);
    // Keep the helper columns out of the way; unhide them if you need to debug.
    sheet.hideColumns(6, 2);
  }

  return sheet;
}

// ---- Congrats wall --------------------------------------------

function addCongrats_(data) {
  const name = cleanName_(data.name);
  if (!name) return { ok: false, error: 'name required' };
  if (isFormulaLike_(name)) return { ok: false, error: 'invalid name' };

  const message = cleanMessage_(data.message);
  if (!message) return { ok: false, error: 'message required' };
  if (isFormulaLike_(message)) return { ok: false, error: 'invalid message' };

  const sheet = getCongratsSheet_();
  const values = sheet.getDataRange().getValues();

  // The browser sends a random id per message. If a retried request already
  // wrote the row, return that message instead of publishing a duplicate.
  const requestedId = cleanId_(data.id);
  if (requestedId) {
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][3]).trim() === requestedId) {
        return { ok: true, duplicate: true, message: congratsFromRow_(values[i]) };
      }
    }
  }

  const now = new Date();
  const id = requestedId || Utilities.getUuid();
  sheet.appendRow([now, name, message, id]);

  return {
    ok: true,
    message: { id: id, name: name, message: message, at: now.getTime() }
  };
}

function readCongrats_(limit) {
  const sheet = getCongratsSheet_();
  const last = sheet.getLastRow();
  if (last < 2) return { messages: [], total: 0 };

  const values = sheet.getRange(2, 1, last - 1, CONGRATS_HEADERS.length).getValues();
  const messages = [];
  // Walk newest rows first so equal timestamps keep newest-first order.
  for (let i = values.length - 1; i >= 0; i--) {
    const row = values[i];
    const id = String(row[3] == null ? '' : row[3]).trim();
    const message = String(row[2] == null ? '' : row[2]).trim();
    if (!id || !message) continue; // skip blank or manually cleared rows
    messages.push(congratsFromRow_(row));
  }

  messages.sort(function (a, b) { return b.at - a.at; });
  return { messages: messages.slice(0, limit), total: messages.length };
}

function deleteCongrats_(data) {
  const auth = checkAdmin_(data);
  if (!auth.ok) return auth;

  const id = cleanId_(data.id);
  if (!id) return { ok: false, error: 'id required' };

  const sheet = getCongratsSheet_();
  const last = sheet.getLastRow();
  if (last < 2) return { ok: false, error: 'not_found' };

  const ids = sheet.getRange(2, 4, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).trim() === id) {
      sheet.deleteRow(i + 2);
      return { ok: true, deleted: id };
    }
  }
  return { ok: false, error: 'not_found' };
}

function adminListCongrats_(data) {
  const auth = checkAdmin_(data);
  if (!auth.ok) return auth;
  const result = readCongrats_(MAX_LIST_ADMIN);
  return { ok: true, messages: result.messages, total: result.total };
}

function getAdminKey_() {
  if (typeof ADMIN_KEY_OVERRIDE !== 'undefined' && ADMIN_KEY_OVERRIDE) {
    return String(ADMIN_KEY_OVERRIDE).trim();
  }
  try {
    return String(PropertiesService.getScriptProperties().getProperty(ADMIN_KEY_PROP) || '').trim();
  } catch (err) {
    return '';
  }
}

function checkAdmin_(data) {
  const expected = getAdminKey_();
  if (!expected) return { ok: false, error: 'admin_not_configured' };
  const given = String(data && data.key != null ? data.key : '').trim();
  if (!safeEqual_(given, expected)) return { ok: false, error: 'unauthorized' };
  return { ok: true };
}

function getCongratsSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Bind this script to a Google Sheet (Extensions > Apps Script).');

  let sheet = ss.getSheetByName(CONGRATS_SHEET);
  if (!sheet) sheet = ss.insertSheet(CONGRATS_SHEET);

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(CONGRATS_HEADERS);
    sheet.getRange(1, 1, 1, CONGRATS_HEADERS.length)
      .setFontWeight('bold')
      .setBackground('#1B2C4B')
      .setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
    sheet.setColumnWidth(1, 165);
    sheet.setColumnWidth(2, 150);
    sheet.setColumnWidth(3, 420);
    sheet.getRange('C:C').setWrap(true);
    sheet.hideColumns(4);
  }

  return sheet;
}

function congratsFromRow_(row) {
  const at = row[0] instanceof Date ? row[0].getTime() : (Date.parse(String(row[0])) || 0);
  return {
    id: String(row[3] == null ? '' : row[3]).trim(),
    name: String(row[1] == null ? '' : row[1]).trim() || 'ضيف كريم',
    message: String(row[2] == null ? '' : row[2]).trim(),
    at: at
  };
}

/**
 * Run once from the Apps Script editor to set (or change) the admin key.
 * Alternatively add ADMIN_KEY manually under Project Settings → Script properties.
 */
function setAdminKey() {
  const input = Browser.inputBox(
    'مفتاح إدارة التهاني',
    'أدخل مفتاحًا طويلًا وعشوائيًا (16 حرفًا على الأقل):',
    Browser.Buttons.OK_CANCEL
  );
  if (input == null || input === 'cancel') return;
  const key = String(input).trim();
  if (key.length < 16) {
    Browser.msgBox('المفتاح قصير جدًا', 'استخدم 16 حرفًا على الأقل، ويُفضّل 24 حرفًا أو أكثر.', Browser.Buttons.OK);
    return;
  }
  PropertiesService.getScriptProperties().setProperty(ADMIN_KEY_PROP, key);
  Browser.msgBox('تم الحفظ', 'تم حفظ مفتاح الإدارة. استخدمه في صفحة admin.html.', Browser.Buttons.OK);
}

// ---- Helpers --------------------------------------------------

function cleanName_(value) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME);
}

function cleanMessage_(value) {
  const text = String(value == null ? '' : value)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .split('\n')
    .map(function (line) { return line.replace(/[ \t]+/g, ' ').trim(); })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\n+|\n+$/g, '');
  return Array.from(text).slice(0, MAX_MESSAGE).join('').trim();
}

function isFormulaLike_(value) {
  return /^[=+\-@]/.test(String(value || ''));
}

function cleanId_(value) {
  return String(value == null ? '' : value).replace(/[^A-Za-z0-9-]/g, '').slice(0, 80);
}

function clampInt_(value, min, max, fallback) {
  const n = parseInt(value, 10);
  if (!isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function safeEqual_(a, b) {
  a = String(a);
  b = String(b);
  let diff = a.length ^ b.length;
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
