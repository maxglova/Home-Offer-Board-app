/**
 * Offer Board endpoint. Runs as the Sheet's owner and only answers requests carrying API_TOKEN.
 * It must be created from the Sheet itself (Extensions > Apps Script). Setup steps are in the README.
 *
 * Writes touch only: Status, Disqualified, Disqualify Reason, Disqualified Date,
 * plus one appended row on Rate & Change Log.
 */
var TIME_ZONE = 'America/Denver'; // for the date stamped on a disqualification
var DQ_HEADERS = ['Disqualified', 'Disqualify Reason', 'Disqualified Date'];

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var token = PropertiesService.getScriptProperties().getProperty('API_TOKEN');
    if (!token || body.token !== token) return reply_({ ok: false, error: 'Unauthorized' });
    if (body.action === 'read') return reply_({ ok: true, data: read_() });
    if (body.action === 'disqualify' || body.action === 'restore') {
      var lock = LockService.getScriptLock();
      lock.waitLock(20000);
      try {
        return reply_({ ok: true, data: write_(body) });
      } finally {
        lock.releaseLock();
      }
    }
    return reply_({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return reply_({ ok: false, error: String((err && err.message) || err) });
  }
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function tab_(book, name) {
  var sheet = book.getSheetByName(name);
  if (!sheet) throw new Error('Tab not found: ' + name);
  return sheet;
}

function norm_(v) {
  return String(v === null || v === undefined ? '' : v).toLowerCase().replace(/[^a-z0-9]/g, '');
}

function today_() {
  return Utilities.formatDate(new Date(), TIME_ZONE, 'yyyy-MM-dd');
}

/** Cell values, with dates as the Sheet displays them so no time zone is involved. */
function grid_(sheet) {
  var range = sheet.getDataRange();
  var shown = range.getDisplayValues();
  return range.getValues().map(function (row, r) {
    return row.map(function (c, i) {
      return Object.prototype.toString.call(c) === '[object Date]' ? shown[r][i] : c;
    });
  });
}

/** Zero-based header row and column names of the Offer Board. */
function header_(values) {
  for (var r = 0; r < values.length; r++) {
    var names = values[r].map(norm_);
    if (names.indexOf('property') >= 0 && names.indexOf('status') >= 0) return { row: r, names: names };
  }
  throw new Error('No header row with Property and Status on Offer Board');
}

function read_() {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = tab_(book, 'Offer Board');
  var offer = grid_(sheet);
  var col = header_(offer).names.indexOf('property') + 1;
  var range = sheet.getRange(1, col, offer.length, 1);
  var rich = range.getRichTextValues();
  var formulas = range.getFormulas();
  var links = offer.map(function (_, i) {
    var m = String(formulas[i][0]).match(/HYPERLINK\(\s*"([^"]+)"/i);
    if (m) return m[1];
    var cell = rich[i][0];
    if (!cell) return null;
    if (cell.getLinkUrl()) return cell.getLinkUrl();
    var runs = cell.getRuns();
    for (var j = 0; j < runs.length; j++) if (runs[j].getLinkUrl()) return runs[j].getLinkUrl();
    return null;
  });
  return {
    offer: offer,
    links: links,
    fit: grid_(tab_(book, 'Best-to-Worst Fit')),
    // As displayed, so a rate reads 7.40% rather than 0.074.
    log: tab_(book, 'Rate & Change Log').getDataRange().getDisplayValues()
  };
}

/** Text starting with = + - @ would otherwise be stored as a formula. */
function plain_(s) {
  s = String(s).slice(0, 500);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function write_(body) {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = tab_(book, 'Offer Board');
  var values = sheet.getDataRange().getValues();
  var head = header_(values);
  var names = head.names;
  var mlsCol = -1;
  names.forEach(function (n, i) { if (mlsCol < 0 && n.indexOf('mls') === 0) mlsCol = i; });
  var propCol = names.indexOf('property');

  var key = String(body.key).trim();
  var hits = [];
  for (var r = head.row + 1; r < values.length; r++) {
    var mls = mlsCol < 0 ? '' : String(values[r][mlsCol]).trim();
    if ((mls || String(values[r][propCol]).trim()) === key) hits.push(r);
  }
  if (hits.length !== 1) {
    throw new Error(hits.length ? 'More than one row matches ' + key : 'Listing is no longer on the Offer Board: ' + key);
  }
  var row = hits[0] + 1;
  var off = body.action === 'disqualify';
  var reason = off ? String(body.reason || '').trim() : '';
  if (off && !reason) throw new Error('A reason is required');
  var date = today_();

  // Status goes first: if a dropdown rule rejects the value, nothing else has been written.
  var status = sheet.getRange(row, names.indexOf('status') + 1);
  status.setValue(off ? 'Disqualified' : 'Active');
  SpreadsheetApp.flush();

  var last = names.length;
  while (last > 0 && !names[last - 1]) last--;
  var cells = off ? [true, plain_(reason), date] : [false, '', ''];
  DQ_HEADERS.forEach(function (title, i) {
    var c = names.indexOf(norm_(title));
    if (c < 0) {
      c = last++;
      if (c + 1 > sheet.getMaxColumns()) sheet.insertColumnAfter(sheet.getMaxColumns());
      sheet.getRange(head.row + 1, c + 1).setValue(title);
    }
    sheet.getRange(row, c + 1).setValue(cells[i]);
  });

  log_(book, date, String(values[hits[0]][propCol]), off ? 'Disqualified: ' + reason : 'Restored to Active',
    String(values[hits[0]][names.indexOf('status')]), off ? 'Disqualified' : 'Active');
  return { date: date };
}

/** Appends under the log's own headers where they can be recognised. */
function log_(book, date, property, change, prior, next) {
  var sheet = tab_(book, 'Rate & Change Log');
  var values = sheet.getDataRange().getValues();
  var names = [];
  for (var r = 0; r < values.length && !names.length; r++) {
    var n = values[r].map(norm_);
    if (n.filter(String).length >= 2 && n.some(function (x) { return x.indexOf('date') === 0; })) names = n;
  }
  var find = function (pattern, taken) {
    for (var i = 0; i < names.length; i++) if (taken.indexOf(i) < 0 && pattern.test(names[i])) return i;
    return -1;
  };
  var d = find(/^date/, []);
  var p = find(/property|listing|address|item/, [d]);
  var c = find(/change|detail|note|event|description|update/, [d, p]);
  var extras = [[/^category/, 'Status Change'], [/^prior/, prior], [/^newvalue/, next], [/^source/, 'Offer Board app']];
  if (d < 0 || c < 0) {
    sheet.appendRow([date, plain_(property), plain_(change)]);
    return;
  }
  var out = names.map(function () { return ''; });
  out[d] = date;
  if (p >= 0) out[p] = plain_(property);
  extras.forEach(function (x) {
    var i = find(x[0], [d, p, c]);
    if (i >= 0) out[i] = plain_(x[1]);
  });
  out[c] = plain_(p >= 0 ? change : property + ': ' + change);
  sheet.appendRow(out);
}
