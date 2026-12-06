// Configuration de l'appli Le Bercail (CTSI13).
// Ces identifiants ne sont pas secrets : sans compte Google autorise,
// ils ne donnent acces a rien.
window.BERCAIL_CONFIG = {
  // Version affichee en bas de l'appli (a augmenter a chaque mise a jour)
  appVersion: '1.1',

  clientId: '937633150992-h39uk2bfsnnm011llmdp4j1fi3d38vcq.apps.googleusercontent.com',
  scopes: [
    'https://www.googleapis.com/auth/drive.readonly',
    'https://www.googleapis.com/auth/calendar.readonly',
    'https://www.googleapis.com/auth/spreadsheets.readonly'
  ].join(' '),

  // Compte du club = profil admin
  adminEmail: 'sb.ctsi13@gmail.com',
  adminFirstName: 'Pascal', // prenom affiche pour le compte du club

  // Dossier racine du Drive du club (CTSI13)
  rootFolderId: '1fBR3Ne6up0t6-3dZZOZqJC_Jhwy62ChU',

  // Agenda des concours
  calendarId: '7f9d8ace058e398d34b575e50fcd1a707296e8727cffd1ab307a18b0265f2ac7@group.calendar.google.com',

  // Tableau des suggestions (boite a idees)
  wishlistId: '1MqabRl4YKV_AghNsDqulUG26RrcvfUKkvkuypGUiNPQ',
  wishlistRange: 'Suggestions!A2:E',

  // Adresse du script qui enregistre les idees (vide = envoi desactive)
  suggestScriptUrl: 'https://script.google.com/macros/s/AKfycbxNbqVmFzzlBW2my1PUGNhGRhe2k4Qd8E-X3X57hOQc1UyY-DzTbLNLKnxFv8koDTrQ/exec',

  // Documents partages avec les membres
  memberDocs: [
    { label: 'Statuts', id: '1ka0ie1DjZSJ63LWbBmwDJHsGXAL6VQCN' },
    { label: 'Règlement intérieur', id: '127Snnufn5lSDpdTvbdCtJWH7DhK2PquO' },
    { label: 'Règlement des terrains', id: '1Qg3Hp9rtan3HIQS16_0LpB_MR6o-CZvN' },
    { label: 'CR AG 2024', id: '1nordy3X0CjLcuqlNqudASJy8VFSXUPei' },
    { label: 'CR AG 2025', id: '1-Afacd9OYa3KquWU-Lo2-9grBIslu-W_' },
    { label: 'PV AG août 2026', id: '1oPXHnCEVETqtjFQVDB2rRJByvjidjv9b' }
  ],

  // Raccourcis "A portee de main" (admin)
  adminShortcuts: [
    { label: 'Statuts', id: '1ka0ie1DjZSJ63LWbBmwDJHsGXAL6VQCN' },
    { label: 'Règlement intérieur', id: '127Snnufn5lSDpdTvbdCtJWH7DhK2PquO' },
    { label: 'PV AG août 2026', id: '1oPXHnCEVETqtjFQVDB2rRJByvjidjv9b' },
    { label: 'Boîte à idées', sheet: '1MqabRl4YKV_AghNsDqulUG26RrcvfUKkvkuypGUiNPQ' }
  ]
};
