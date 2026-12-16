/**
 * RSVP endpoint for the Khatm al-Quran invitation.
 *
 * Setup: open the Google Sheet → Extensions → Apps Script → paste this file →
 * Deploy → New deployment → Web app → Execute as: Me → Access: Anyone.
 *
 * The script appends one row per guest (keyed by the browser's random guest id)
 * so a guest can change their answer without creating duplicate rows.
 */

const SHEET_NAME = 'RSVP';
const HEADERS = ['وقت الإرسال', 'الاسم', 'الحضور', 'عدد الحضور', 'آخر تحديث', 'المعرّف', 'المصدر'];
const MAX_NAME = 80;
const MAX_COUNT = 20;
const SOURCE = 'khatm-invite';

function doGet() {
  return json_({ ok: true, service: 'khatm-rsvp' });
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

    const name = cleanName_(data.name);
    if (!name) return json_({ ok: false, error: 'name required' });
    // Block values that Sheets could interpret as formulas.
    if (/^[=+\-@]/.test(name)) return json_({ ok: false, error: 'invalid name' });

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

    return json_({ ok: true, updated: rowIndex !== -1 });
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  } finally {
    try { lock.releaseLock(); } catch (err) { /* ignore */ }
  }
}

/** Run once manually if you want to create/format the sheet ahead of time. */
function setupSheet() {
  getSheet_();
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
    sheet.setColumnWidth(3, 1, 90);
    sheet.setColumnWidth(4, 1, 100);
    sheet.setColumnWidth(5, 1, 170);
    // Keep the helper columns out of the way; unhide them if you need to debug.
    sheet.hideColumns(6, 2);
  }

  return sheet;
}

function cleanName_(value) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME);
}

function cleanId_(value) {
  return String(value == null ? '' : value).replace(/[^A-Za-z0-9-]/g, '').slice(0, 80);
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
