/**
 * Le Bercail - reception des idees de la boite a idees.
 *
 * Ce script tourne sous le compte du club (sb.ctsi13@gmail.com).
 * L'appli lui envoie : le jeton de connexion Google du membre + le texte de l'idee.
 * Il verifie que :
 *   1. le jeton a bien ete delivre par l'appli Le Bercail ;
 *   2. la personne a le droit de lire le tableau des idees (donc qu'elle est membre) ;
 *   3. elle n'a pas envoye plus de 5 idees dans l'heure.
 * Puis il ajoute une ligne au tableau : Date, Prenom, Idee, Statut "Propose".
 *
 * Les membres n'ont jamais le droit de modifier le tableau eux-memes.
 */

var CLIENT_ID = '937633150992-h39uk2bfsnnm011llmdp4j1fi3d38vcq.apps.googleusercontent.com';
var SHEET_ID = '1MqabRl4YKV_AghNsDqulUG26RrcvfUKkvkuypGUiNPQ';
var SHEET_NAME = 'Suggestions';
var MAX_LENGTH = 500;
var MAX_PER_HOUR = 5;

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var token = String(body.token || '');
    var text = String(body.text || '').replace(/\s+/g, ' ').trim();

    if (!token) return reply_({ ok: false, error: 'auth' });
    if (!text) return reply_({ ok: false, error: 'empty' });
    if (text.length > MAX_LENGTH) text = text.slice(0, MAX_LENGTH);

    // 1. Le jeton vient bien de l'appli Le Bercail
    var infoResp = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
    if (infoResp.getResponseCode() !== 200) return reply_({ ok: false, error: 'auth' });
    var info = JSON.parse(infoResp.getContentText());
    if (info.aud !== CLIENT_ID && info.azp !== CLIENT_ID) return reply_({ ok: false, error: 'auth' });

    // 2. Qui est la personne
    var opts = { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true };
    var aboutResp = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)', opts);
    if (aboutResp.getResponseCode() !== 200) return reply_({ ok: false, error: 'auth' });
    var user = JSON.parse(aboutResp.getContentText()).user || {};

    // 3. Elle est membre : elle peut lire le tableau des idees
    var checkResp = UrlFetchApp.fetch('https://sheets.googleapis.com/v4/spreadsheets/' + SHEET_ID + '?fields=spreadsheetId', opts);
    if (checkResp.getResponseCode() !== 200) return reply_({ ok: false, error: 'forbidden' });

    // 4. Anti-abus : 5 idees par heure maximum
    var cache = CacheService.getScriptCache();
    var key = 'n_' + String(user.emailAddress || '').toLowerCase();
    var count = Number(cache.get(key) || 0);
    if (count >= MAX_PER_HOUR) return reply_({ ok: false, error: 'limit' });
    cache.put(key, String(count + 1), 3600);

    // Empeche qu'un texte soit lu comme une formule par le tableur
    if (/^[=+\-@]/.test(text)) text = "'" + text;

    var firstName = String(user.displayName || 'Membre').split(' ')[0];
    var today = new Date();
    today.setHours(0, 0, 0, 0);

    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      var sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME);
      sheet.appendRow([today, firstName, text, 'Propose', '']);
      sheet.getRange(sheet.getLastRow(), 1).setNumberFormat('dd/MM/yyyy');
    } finally {
      lock.releaseLock();
    }
    return reply_({ ok: true });
  } catch (err) {
    console.error(err);
    return reply_({ ok: false, error: 'server' });
  }
}

// Permet de verifier dans un navigateur que le script est bien en ligne
function doGet() {
  return reply_({ ok: true, service: 'Le Bercail - boite a idees' });
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// A lancer une fois depuis l'editeur pour donner les autorisations au script
function autoriser() {
  SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME).getLastRow();
  UrlFetchApp.fetch('https://www.google.com', { muteHttpExceptions: true });
}
