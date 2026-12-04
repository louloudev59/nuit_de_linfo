# Le musée des réussites de l’Humanité (Nuit de l’Info 2026)

Application web et terminal interactive explorant les avancées réelles (**2006–2026**) et prospectives fictives (**2027–2046**) autour du fil narratif de la **disparition progressive des souvenirs du futur**.

## Démarrage rapide

```bash
npm install
npm start
```

L’application est accessible sur `http://localhost:3000`.

### Variables d’environnement optionnelles (`.env`)

- `PORT` (défaut `3000`)
- `DB_PATH` (défaut `data/museum.sqlite`)
- `SESSION_SECRET` (signature HMAC des cookies)
- `GEMINI_API_KEY` / `OPENAI_API_KEY` (optionnelles : le Conservateur IA dispose d’un moteur local autonome complet qui fonctionne sans aucune clé API)

---

## Architecture technique

- **Backend** : Node.js 20 + Express ([`src/app.js`](src/app.js))
- **Base de données** : SQLite (`better-sqlite3`, mode WAL) ([`src/db/database.js`](src/db/database.js))
- **Frontend** : HTML5 SSR adaptatif + CSS3 moderne + Vanilla JS ES Module unifié ([`public/js/museum.js`](public/js/museum.js))
- **Bi-modalité Web / Terminal** : détection automatique du client ([`src/middleware/clientDetector.js`](src/middleware/clientDetector.js))

---

## Fonctionnalités & Règles des jeux

### 1. Catalogue & 6 Salles thématiques (2006–2046)
- 6 salles thématiques (*Sciences et médecine*, *Informatique et IA*, *Transports et exploration spatiale*, *Énergie et environnement*, *Communication et société*, *Robotique et technologies du futur*).
- Filtres combinés par **année/ère**, **catégorie**, **importance** et **statut** (`RÉEL` vs `FICTIF / PROSPECTIF`).

### 2. Conservateur IA hybride
- Réponses contextualisées (*Tout public* ou *Technique*), recommandations de salles, comparateur d’inventions côte-à-côte et **Forge Prospective (2027–2046)** enregistrant de nouvelles inventions fictives dans la base partagée Web + Terminal.

### 3. Roulette des Inventions (All In sur l’expérience utilisateur)
- **Monnaie virtuelle exclusivement** (1 000 jetons de départ + bourse de recherche si solde < 50 J).
- **Roue fixe et transparente de 12 cases** : 2 inventions par salle (une réelle, une prospective). La roue affichée est exactement celle du tirage serveur (`crypto.randomInt`), et les cases visées s’illuminent avant de miser.
- Quatre types de paris, avec des **cotes calculées à partir de la composition réelle de la roue** (redistribution théorique 95 %) :
  invention (1/12, `×11,4`), salle (2/12, `×5,7`), ère réel/fictif (6/12, `×1,9`) et rareté (cote selon le nombre de cases).
- Le Conservateur IA affiche la probabilité exacte, le gain brut et l’**espérance de gain par tour**, et déclenche des événements adaptatifs (*Paradoxe Temporel* : +25 % de gains quand l’entropie dépasse 35 % ; *Subvention du Conservateur* : 30 % remboursés sur les mises ≥ 100 J).
- Statistiques personnelles (tours, taux de victoire, bilan, record, série en cours) et journal partagé Web + Terminal.
- Une victoire nette ≥ 150 J ou un tirage 777 débloque une carte TCG (tirage pondéré par rareté).
- Terminal : `curl -X POST -d "invention=2006&mise=50"`, ou `salle=<slug>`, `ere=reel|fictif`, `rarete=Légendaire`.

### 4. Jeu de cartes TCG — Duel en 5 manches
- Chaque invention dispose d’attributs `ATK` (Puissance), `INN` (Innovation), `ÉCO` (Impact écologique) et d’une rareté (*Commune*, *Rare*, *Épique*, *Légendaire*).
- Constructeur de deck de **5 cartes** (compteur, moyennes du deck, collection triée par rareté).
- **Match en 5 manches, premier à 3** : chaque carte du deck ne sert qu’une fois. Le critère de chaque manche est tiré au sort (chaque critère apparaît au moins une fois) ; le critère courant et le suivant sont révélés pour permettre de planifier.
- Arène : les cartes de la salle de l’arène gagnent **+10**. **Atout** : une fois par match, le joueur impose le critère d’une manche.
- IA à 3 niveaux, sans triche (elle ne voit jamais la carte jouée) : *Apprenti* (aléatoire), *Conservateur* (meilleure carte du tour), *Oracle* (planifie toutes les manches restantes en fonction de la séquence de critères et du deck adverse).
- Récompenses en fin de match : 60 / 100 / 160 J selon la difficulté (+50 % en victoire parfaite) et une nouvelle carte pondérée par rareté (meilleures chances en difficulté élevée) ; égalité 25 J, défaite 10 J.
- État du match persisté en base (`tcg_matches`) : un rechargement de page reprend le duel en cours.

---

## Défis techniques obligatoires

### Défi Casse-site (`/casse-site`)
Jeu de casse-briques Canvas 2D fluide (clavier, souris et tactile) intégré à l’esthétique du musée :
- Briques dorées : révèlent une anecdote d’invention du catalogue ;
- Briques stabilisatrices : contribuent à faire reculer l’entropie mémorielle du musée ;
- Conversion du score en jetons virtuels et classement persisté.

### Défi Curl-moi ça
Sortie **UTF-8 + couleurs ANSI sur 80 colonnes**, avec **0 octet HTML** et état partagé en direct avec l’interface Web :
```bash
curl -sL --max-time 10 http://localhost:3000/
curl -sL http://localhost:3000/inventions
curl -sL http://localhost:3000/invention/2006
curl -sL http://localhost:3000/salles
# Interaction modifiant l'état partagé Web <-> Terminal :
curl -sL -X POST http://localhost:3000/invention/2006/preserver
curl -sL -X POST http://localhost:3000/conservateur/generer
curl -sL -X POST -d "invention=2006&mise=50" http://localhost:3000/roulette/miser
```

### Défi Prends tes ailes ! (< 300 Mo RAM)
- Zéro framework frontend lourd ;
- Illustrations vectorielles SVG paramétriques (< 700 octets/œuvre) au lieu d’images bitmap ;
- Nettoyage strict des écouteurs (`AbortController`), annulation des `requestAnimationFrame` et libération des buffers `<canvas>` à chaque transition ;
- Journaux DOM bornés et cache serveur borné.

### Défi EROOM ($P_{n+1} \le \frac{2}{3} P_n$)
- La première page est servie intégralement sans gonflement artificiel ;
- Les assets CSS/JS communs sont mis en cache immuable (`max-age=31536000, immutable`) ;
- Le middleware [`src/middleware/eroom.js`](src/middleware/eroom.js) mesure exactement le poids compressé (Brotli/Gzip) ou brut et sélectionne le palier de représentation serveur (Tier 1 à 6) + fragments PJAX jusqu’au seuil minimal (**480 octets** en fragment / **1 200 octets** en document autonome).

---

## Tests automatisés

```bash
npm test
```
