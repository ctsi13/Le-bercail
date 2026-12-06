# Le Bercail

Portail du club **CTSI 13** (Chien de Troupeau et de Sport, Istres).

Appli web installable (PWA), hébergée sur GitHub Pages : https://ctsi13.github.io/le-bercail

- Connexion avec un compte Google.
- **Compte du club** (admin) : recherche dans le Drive, granges (dossiers), prochain concours, derniers documents, boîte à idées.
- **Membres** : concours à venir, boîte à idées, documents du club.

Les données restent dans Google (Drive, Agenda, Sheets). L'appli ne fait que les **lire** : aucune donnée n'est stockée dans ce dépôt.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Page de l'appli |
| `style.css` | Charte « ferme / campagne » |
| `app.js` | Fonctionnement (connexion, écrans) |
| `config.js` | Identifiants : ID client Google, agenda, tableau des idées, documents membres |
| `manifest.webmanifest`, `sw.js`, `icons/` | Installation sur le téléphone |
