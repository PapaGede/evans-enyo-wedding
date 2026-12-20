/**
 * Evans and Enyo: RSVP receiver.
 * Paste this whole file into the Google Sheet's Extensions > Apps Script editor,
 * then deploy it as a Web app (see SETUP.md). Every reply becomes one row.
 */

const SHEET_NAME = 'RSVPs';
// Email is the last column, so replies saved before it was added stay lined up.
const HEADERS = ['Received', 'Full name', 'Attending', 'Phone', 'Note', 'Email'];

// Uses the sheet this script was opened from. If it was made on its own at
// script.google.com, it creates "Evans & Enyo RSVPs" in your Drive once and reuses it.
function book_() {
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  const made = SpreadsheetApp.create('Evans & Enyo RSVPs');
  props.setProperty('SHEET_ID', made.getId());
  return made;
}

function sheet_() {
  const book = book_();
  let sh = book.getSheetByName(SHEET_NAME);
  if (!sh) sh = book.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sh.setFrozenRows(1);
  } else if (sh.getRange(1, HEADERS.length).getValue() !== HEADERS[HEADERS.length - 1]) {
    // an older sheet: add the new heading once
    sh.getRange(1, HEADERS.length).setValue(HEADERS[HEADERS.length - 1]).setFontWeight('bold');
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
    const email = clean_(p.email, 200).toLowerCase();
    if (name.length < 2 || !attending || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return reply_({ ok: false, error: 'missing' });
    // a leading apostrophe keeps a phone number as text, so 0244… keeps its 0
    let phone = clean_(p.phone, 40);
    if (phone && phone[0] !== "'") phone = "'" + phone;
    sheet_().appendRow([new Date(), name, attending, phone, clean_(p.note, 1000), email]);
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
