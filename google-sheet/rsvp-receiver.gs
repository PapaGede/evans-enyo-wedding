/**
 * Evans and Crystal: RSVP receiver.
 * Paste this whole file into the Google Sheet's Extensions > Apps Script editor,
 * then deploy it as a Web app (see SETUP.md). Every reply becomes one row.
 */

const SHEET_NAME = 'RSVPs';
const HEADERS = ['Received', 'Full name', 'Attending', 'Phone', 'Note'];

function sheet_() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sh = book.getSheetByName(SHEET_NAME);
  if (!sh) sh = book.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

// Keeps a cell from being read as a formula (a reply starting with = + - @).
function clean_(v, max) {
  let s = String(v || '').trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const p = (e && e.parameter) || {};
    const name = clean_(p.name, 120);
    const attending = p.attending === 'yes' ? 'Yes' : p.attending === 'no' ? 'No' : '';
    if (name.length < 2 || !attending) return reply_({ ok: false, error: 'missing' });
    sheet_().appendRow([new Date(), name, attending, clean_(p.phone, 40), clean_(p.note, 1000)]);
    return reply_({ ok: true });
  } catch (err) {
    return reply_({ ok: false, error: 'server' });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

// Opening the web app link in a browser shows this, so you can tell it is live.
function doGet() {
  return reply_({ ok: true, note: 'RSVP receiver is running.' });
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
