<p align="center">
  <img src="https://i.ibb.co/svKMY99G/logo.png" alt="Logo ZenodeBots" width="60" height="60">
</p>

<h1 align="center">ZenodeBots — VM Host</h1>

<p align="center">
  <img src="https://img.shields.io/badge/version-2.3.0-blue?style=for-the-badge" alt="Version 2.3.0">
  <img src="https://img.shields.io/badge/Node.js-18%2B-green?style=for-the-badge&logo=nodedotjs" alt="Node.js 18+">
  <img src="https://img.shields.io/badge/TypeScript-Powered-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/PM2-Process_Manager-2B037A?style=for-the-badge" alt="PM2">
</p>

<p align="center">
  <strong>Un système d'orchestration multi-bots Discord pour VM Linux.</strong>
  <br>
  Un agent centralisé qui communique avec le Core et pilote plusieurs instances Discord isolées.
</p>

<p align="center">
  <a href="#présentation">Présentation</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#installation">Installation</a> ·
  <a href="#configuration">Configuration</a> ·
  <a href="#sécurité">Sécurité</a>
</p>

<p align="center">
  🇬🇧 English version: <a href="README_en.md">README_en.md</a>
</p>

---

## Présentation

**ZenodeBots — VM Host** est un agent d'orchestration conçu pour héberger et gérer plusieurs bots Discord sur une ou plusieurs machines virtuelles Linux.

Son fonctionnement repose sur un processus principal, appelé **Host**, qui maintient une connexion permanente avec le Core `dfb-vm-core`.

Le Host reçoit les instructions du Core et pilote les différentes instances Discord grâce à **PM2**.

Chaque bot fonctionne dans son propre processus isolé et utilise une configuration indépendante.

### Fonctionnalités principales

- Gestion de plusieurs bots Discord depuis une seule VM.
- Connexion permanente au Core via WebSocket.
- Communication HTTP avec l'API REST du Core.
- Démarrage, arrêt, redémarrage et suppression des bots.
- Gestion individuelle des configurations.
- Upload de configurations à distance.
- Récupération des logs des bots.
- Surveillance de l'état réel des instances.
- Redémarrage automatique et gestion des processus via PM2.
- Isolation des données et des configurations entre les bots.

> Le bot Discord est conçu comme un template : chaque instance charge sa propre configuration et active uniquement les modules demandés.

---

## Architecture

Le système repose sur deux composants distincts, exécutés sur des machines virtuelles différentes.

| Composant | Machine | Responsabilité |
|---|---|---|
| **Core** | `dfb-vm-core` | Cerveau du système : site, MongoDB centrale, OAuth, load-balancer et orchestration. |
| **Worker** | `vm-freebots-01`, etc. | Exécution des bots Discord et gestion des processus via PM2. |

Le Core décide quels bots doivent fonctionner et sur quelle VM. Le Worker reçoit les instructions et les exécute.

**Ce dépôt contient uniquement le Worker.** Il ne contient pas l'implémentation du Core.

### Communication Core ↔ Worker

Deux canaux assurent la communication entre les deux machines :

```text
                 ┌────────────────────────────┐
                 │         VM CORE            │
                 │                            │
                 │  REST API :3000            │
                 │  WebSocket :3000/ws        │
                 │                            │
                 │  Authentification          │
                 │  Orchestration             │
                 │  Gestion des bots          │
                 └─────────────┬──────────────┘
                               │
                 ┌─────────────┴──────────────┐
                 │                            │
             REST / HTTP                 WebSocket
                 │                            │
                 ▼                            ▼
                 ┌────────────────────────────┐
                 │        VM WORKER           │
                 │                            │
                 │       Host Agent           │
                 │           │                │
                 │          PM2               │
                 │       ┌───┴───┐            │
                 │       ▼       ▼            │
                 │     Bot A   Bot B          │
                 │                            │
                 └────────────────────────────┘
```

**REST API**

Utilisée pour les requêtes HTTP classiques :

- Vérification de santé du Core.
- Récupération des statistiques.
- Synchronisation de l'état réel des bots.
- Communication authentifiée avec l'API.

Variable : `CORE_API_URL`.

**WebSocket**

Maintient une connexion permanente entre le Core et le Worker.

Il permet notamment de recevoir les commandes suivantes :

- `start`
- `stop`
- `restart`
- `delete`
- `config_upload`
- `bot_logs_request`

Variable : `CORE_WS_URL`.

Si cette variable n'est pas renseignée, elle est calculée automatiquement à partir de `CORE_API_URL`.

### Identification du Worker

Chaque Worker s'identifie auprès du Core avec trois informations :

| Variable | Description |
|---|---|
| `API_KEY` | Clé d'authentification associée au type de VM. |
| `VM_HOST` | Identifiant unique de la machine virtuelle. |
| `VM_TYPE` | Type de machine : free ou premium. |

> **Important :** `VM_HOST` doit correspondre exactement à l'identifiant enregistré côté Core. Sans cela, les commandes ciblées risquent de ne pas atteindre la bonne machine.

---

## Modes de fonctionnement

Le projet propose plusieurs modes de démarrage selon l'environnement utilisé.

| Mode | Commande | Description |
|---|---|---|
| Build | `npm run build` | Compile TypeScript vers `dist/`. |
| Host Production | `npm run pm2:start` | Lance l'agent complet via PM2. |
| Host Direct | `npm start` | Lance directement l'agent Host. |
| Développement | `npm run dev` | Compile automatiquement à chaque modification. |
| Bot Alone | `npm run start:alone` | Lance un bot indépendamment du Core. |
| Bot Alone WB | `npm run start:alone:wb` | Lance un bot sans nouvelle compilation. |

`wb` signifie **Without Build** : le projet utilise directement le contenu déjà présent dans `dist/`.

### Développement

Pour compiler automatiquement le projet pendant le développement :

```bash
npm run dev
```

Cette commande lance TypeScript en mode watch.

Elle ne démarre pas automatiquement l'agent ou un bot.

Dans un autre terminal, utilisez :

```bash
npm start
```

Ou pour démarrer un bot indépendamment :

```bash
npm run start:alone
```

### Production

Pour démarrer le Worker en production :

```bash
# Compiler le projet
npm run build

# Préparer la configuration
cp .env.example .env

# Démarrer l'agent avec PM2
npm run pm2:start

# Sauvegarder la configuration PM2
pm2 save
```

Vérifiez ensuite que le processus fonctionne :

```bash
pm2 ls
pm2 logs zenode-vm-host --lines 50 --nostream
```

L'agent doit rester en état `online`.

> Le fichier `.env` doit être présent à la racine du dépôt et configuré avant le démarrage de PM2.

### Mode Alone

Le mode Alone permet de lancer un seul bot sans connexion au Core ni démarrage de l'agent Host.

```bash
# Compile puis lance le bot
npm run start:alone

# Lance le bot sans recompiler
npm run start:alone:wb
```

Ce mode utilise directement les variables du `.env`, notamment `BOT_TOKEN`.

Le paramètre `--config` est ignoré dans ce mode.

Pour lancer un bot avec une configuration JSON spécifique, utilisez :

```bash
npm run start:bot -- --config configs/{bot_id}.json
```

---

## Prérequis

Avant de commencer, assurez-vous de disposer des éléments suivants :

- Ubuntu ou une autre distribution Linux.
- Node.js 18 minimum (Node.js 20 recommandé).
- npm.
- PM2 installé.
- Accès réseau vers le Core.
- Une clé API valide.
- Un fichier `.env` configuré à la racine du projet.

### Installation de PM2

Vérifiez d'abord si PM2 est déjà installé :

```bash
pm2 -v
```

Si nécessaire :

```bash
sudo npm install -g pm2
```

### Discord Developer Portal

Les applications Discord doivent disposer des **Privileged Gateway Intents** nécessaires :

- Message Content Intent.
- Server Members Intent.
- Presence Intent.

Ces permissions doivent être activées dans le portail développeur Discord pour chaque application concernée.

---

## Installation

Clonez le dépôt et installez les dépendances :

```bash
git clone https://github.com/ZenodeCie/Bot-V2.git
cd Bot-V2
npm install
```

Créez ensuite votre fichier de configuration :

```bash
cp .env.example .env
```

Ouvrez `.env` et renseignez les variables nécessaires.

---

## Configuration

### Variables principales

```env
CORE_API_URL=http://IP_OU_HOST:3000
CORE_WS_URL=ws://IP_OU_HOST:3000/ws

API_KEY=VOTRE_API_KEY
VM_HOST=vm-freebots-01
VM_TYPE=vm-bots-free
```

| Variable | Obligatoire | Description |
|---|---|---|
| `CORE_API_URL` | Oui | URL de l'API du Core. |
| `CORE_WS_URL` | Non | URL WebSocket du Core, calculée automatiquement si absente. |
| `API_KEY` | Oui | Clé d'authentification du Worker. |
| `VM_HOST` | Oui | Identifiant unique de la VM. |
| `VM_TYPE` | Oui | Type de VM : free ou premium. |

### Configuration du bot

Chaque bot possède son propre fichier :

```text
configs/
├── bot00001.json
├── bot00002.json
└── bot00003.json
```

Chaque instance charge uniquement les modules présents dans `config.modules`.

Les tokens Discord sont stockés dans les configurations individuelles et ne doivent jamais être publiés.

### Variables du mode Alone

| Variable | Description |
|---|---|
| `BOT_TOKEN` | Token Discord obligatoire. |
| `PREFIX` | Préfixe des commandes. |
| `BOT_NAME` | Nom du bot. |
| `BOT_STATUS` | Statut Discord. |
| `BOT_COLOR` | Couleur utilisée dans les embeds. |
| `MODULES` | Modules à activer. |
| `OWNER_ID` | Identifiants Discord des développeurs autorisés. |
| `MAINTENANCE` | Active ou désactive le mode maintenance. |
| `MAINTENANCE_MESSAGE` | Message affiché pendant la maintenance. |
| `DISABLE_EVAL` | Désactive la commande `eval`. |
| `APPLICATION_EMOJIS` | Configuration JSON des emojis personnalisés. |

### Sécurité des commandes

`OWNER_ID` désigne les développeurs autorisés à utiliser les commandes sensibles, notamment `eval`.

Le propriétaire du bot côté Core (`owner_zenode_id`) dispose uniquement des commandes prévues pour les propriétaires, notamment `own-config`.

Il ne dispose pas automatiquement des privilèges développeur.

`DISABLE_EVAL=true` permet de désactiver complètement la commande `eval`.

Les utilisations des commandes restreintes sont journalisées. Les secrets sont masqués dans les sorties concernées.

### MongoDB

La connexion MongoDB est facultative.

Si `MONGODB_URI` est renseignée, les processus bots utilisent la même base de données, avec une isolation des documents grâce au champ `botId`.

| Variable | Description |
|---|---|
| `MONGODB_URI` | URI de connexion MongoDB. |
| `MONGODB_DB` | Nom de la base, `znd` par défaut. |

L'agent Host ne se connecte pas directement à MongoDB.

Pour fusionner les anciennes bases `znd_{bot_id}` :

```bash
npm run migrate:mongo
```

Cette migration doit être réalisée avec les bots arrêtés.

---

## Architecture du code

```text
src/
├── host/
│   ├── index.ts
│   ├── protocol.ts
│   ├── wsClient.ts
│   ├── restClient.ts
│   ├── pm2Manager.ts
│   ├── handlers.ts
│   └── reporter.ts
│
├── bot/
│   ├── index.ts
│   ├── config.ts
│   ├── modules.ts
│   ├── commands/
│   ├── events/
│   └── utils/
│
└── shared/
```

### Host

Le dossier `host/` contient l'agent principal :

| Fichier | Responsabilité |
|---|---|
| `index.ts` | Démarrage, vérifications, nettoyage et statistiques. |
| `protocol.ts` | Définition des payloads REST et WebSocket. |
| `wsClient.ts` | Connexion WebSocket, ping et reconnexion automatique. |
| `restClient.ts` | Communication HTTP avec authentification `X-API-Key`. |
| `pm2Manager.ts` | Gestion des processus PM2. |
| `handlers.ts` | Traitement des commandes reçues du Core. |
| `reporter.ts` | Envoi des statistiques et de l'état réel des bots. |

### Bot

Le dossier `bot/` contient le template Discord utilisé par chaque instance.

| Fichier | Responsabilité |
|---|---|
| `index.ts` | Initialisation, chargement des modules et arrêt propre. |
| `config.ts` | Chargement des paramètres depuis le JSON. |
| `modules.ts` | Correspondance entre les modules du Core et ceux du dépôt. |
| `commands/` | Commandes Discord. |
| `events/` | Événements Discord. |
| `utils/` | Fonctions utilitaires. |

### Isolation des instances

Chaque bot fonctionne dans son propre processus PM2.

Cela signifie :

- Un processus par bot.
- Un token Discord indépendant.
- Une configuration dédiée.
- Un espace de données distinct.
- Une limite mémoire configurable.
- Un cycle de vie indépendant.

Aucun client Discord.js n'est mutualisé entre les différentes instances.

---

## Fonctionnement de l'agent Host

Au démarrage, l'agent effectue plusieurs opérations :

1. Vérifie la version de Node.js et la disponibilité de PM2.
2. Ouvre une connexion WebSocket avec le Core.
3. Vérifie la disponibilité du Core via `/health`.
4. Récupère les informations de la VM.
5. Nettoie les processus bots non assignés à cette machine.
6. Démarre les boucles de statistiques et de synchronisation.
7. Attend les instructions du Core.

Par défaut, l'agent ne démarre pas automatiquement tous les bots assignés : `AUTO_START_ASSIGNED=false`.

### Commandes reçues du Core

| Commande | Fonctionnement |
|---|---|
| `start` | Écrit la configuration si nécessaire et démarre le bot via PM2. |
| `stop` | Arrête et supprime le processus PM2. |
| `restart` | Supprime puis recrée le processus avec sa configuration. |
| `delete` | Supprime le processus et le fichier de configuration local. |
| `config_upload` | Enregistre une nouvelle configuration sans démarrer le bot. |
| `bot_logs_request` | Récupère les logs du bot et renvoie la réponse au Core. |

Les commandes de démarrage vérifient également qu'un bot n'est pas déjà actif sur une autre VM.

### Gestion des processus

Les bots sont créés dynamiquement par l'agent Host :

```bash
pm2 start dist/bot/index.js \
  --force \
  --name "{pm2Name}" \
  --max-memory-restart {max_memory}M \
  -- --config "{abs}/configs/{bot_id}.json"
```

Le nom PM2 correspond au `bot_id` normalisé.

Les bots ne sont pas déclarés individuellement dans `ecosystem.config.cjs`.

### Heartbeat et état réel

Chaque bot met à jour son fichier de runtime :

```text
data/{bot_id}/runtime.json
```

Le heartbeat est actualisé toutes les 5 secondes.

Si le fichier n'est plus actualisé pendant plus de 30 secondes, `discord_ready` passe à `false`.

Le statut « En ligne » du dashboard dépend du retour `really_online` transmis au Core, et pas uniquement de l'état du processus PM2.

---

## Modules Discord

Le module `Base` est toujours chargé.

Les autres modules sont activés en fonction de `config.modules`.

| Module Core | Fonctionnalités |
|---|---|
| `Base` | Help, ping, prefix, commandes développeur et événements principaux. |
| `Utilities` | Informations utilisateur et emojis. |
| `Moderation` | Commandes et événements de modération. |
| `ModerationAvancee` | Anti-raid et fonctionnalités de modération avancée. |
| `ReactionRoles` | Menus de rôles, réactions, boutons, sélecteurs, rôles temporaires et import/export JSON. |
| `Giveaway`, `Tickets`, etc. | Modules disponibles selon leur implémentation dans `src/bot/modules.ts`. |

Les clés de modules inconnues sont ignorées avec un avertissement, sans provoquer le crash du bot.

### Reaction Roles

Le module `ReactionRoles` propose notamment :

- Création de panels de rôles.
- Configuration interactive.
- Réactions et boutons.
- Menus de sélection.
- Gestion des rôles temporaires.
- Export et import JSON.
- Synchronisation des panels après redémarrage.

Commandes principales :

```text
/rr create MonPanel
/rr edit MonPanel
/rr publish MonPanel
/rr export
/rr import
```

---

## Gestion des fichiers et des données

| Emplacement | Contenu |
|---|---|
| `configs/` | Configurations JSON contenant les tokens Discord. |
| `data/{bot_id}/` | Données runtime et état local de chaque bot. |
| `.env` | Variables d'environnement et clés sensibles. |
| `dist/` | Code JavaScript généré après compilation TypeScript. |
| `src/` | Code source TypeScript. |

Les données de chaque bot sont isolées pour éviter les conflits entre instances.

Le dossier `configs/` doit être protégé :

- Dossier : permissions `700`.
- Fichiers JSON : permissions `600`.

Un serveur HTTP de santé local peut également être activé avec :

```env
HOST_HEALTH_PORT=9100
```

Il écoute uniquement sur `127.0.0.1`.

---

## Scripts disponibles

| Commande | Description |
|---|---|
| `npm install` | Installe les dépendances. |
| `npm run build` | Compile TypeScript vers `dist/`. |
| `npm run dev` | Compile automatiquement en mode watch. |
| `npm start` | Lance l'agent Host. |
| `npm run start:bot` | Lance un bot avec une configuration dédiée. |
| `npm run start:alone` | Compile et lance un bot indépendamment. |
| `npm run start:alone:wb` | Lance un bot sans recompilation. |
| `npm run pm2:start` | Démarre l'agent avec PM2. |
| `npm run pm2:stop` | Arrête l'agent PM2. |
| `npm run pm2:logs` | Affiche les logs de l'agent. |
| `npm run migrate:mongo` | Fusionne les anciennes bases MongoDB. |
| `npm run doctor` | Vérifie l'environnement et les permissions. |

---

## Tests manuels

Voici les scénarios à vérifier pour valider le fonctionnement du Worker :

1. L'agent démarre et le Core détecte la VM.
2. Les statistiques remontent correctement.
3. Un `config_upload` crée bien le fichier JSON.
4. Une commande `start` crée le processus PM2.
5. Le bot se connecte à Discord et devient réellement opérationnel.
6. Les logs sont correctement récupérés.
7. Une commande `stop` arrête le processus.
8. Une commande `restart` recrée le bot avec sa configuration.
9. Une commande `delete` supprime le processus et le fichier local.
10. Une coupure WebSocket entraîne une reconnexion sans arrêter les bots.
11. Deux Workers avec des `VM_HOST` différents ne démarrent pas le même bot simultanément.

### Tests Reaction Roles

12. `/rr create MonPanel` crée un panel.
13. `/rr edit MonPanel` ouvre le dashboard interactif.
14. `/rr publish MonPanel` publie le panel.
15. Les interactions attribuent et retirent les rôles correctement.
16. `/rr export` et `/rr import` permettent de transférer les panels.
17. Les panels sont resynchronisés après un redémarrage.

---

## Dépannage

| Problème | Solution |
|---|---|
| L'agent quitte au démarrage | Vérifiez `CORE_API_URL`, `CORE_WS_URL`, `API_KEY` et `VM_HOST`. |
| `Missing required environment variable CORE_API_URL` | Vérifiez que le `.env` est présent à la racine du dépôt. |
| `EACCES` lors de l'installation de PM2 | Vérifiez si PM2 est déjà installé avec `pm2 -v`. |
| VM invisible côté Core | Vérifiez le paramètre `vmHost` de la connexion WebSocket. |
| Bot PM2 actif mais dashboard hors ligne | Vérifiez `runtime.json` et la remontée `/real-status`. |
| Erreur Privileged Intents | Activez les intents nécessaires dans le portail Discord. |
| Bot déjà actif sur une autre VM | Vérifiez son affectation côté Core. |
| Trop de réponses `429` | Vérifiez les limites de requêtes et laissez l'agent appliquer son backoff. |
| `pm2: command not found` | Installez PM2 avec `sudo npm install -g pm2`. |

### Commandes PM2 utiles

```bash
# Afficher les processus
pm2 ls

# Voir les logs
pm2 logs zenode-vm-host

# Arrêter l'agent
npm run pm2:stop

# Redémarrer l'agent
pm2 restart zenode-vm-host

# Sauvegarder les processus
pm2 save
```

---

## Sécurité

La sécurité des bots et des Workers est essentielle.

Quelques règles à respecter :

- Ne jamais versionner le fichier `.env`.
- Ne jamais publier les fichiers `configs/*.json`.
- Ne jamais exposer les tokens Discord.
- Ne jamais partager les clés `API_KEY`.
- Révoquer immédiatement tout token exposé.
- Garder les permissions des fichiers de configuration restrictives.
- Désactiver `eval` en production avec `DISABLE_EVAL=true`.
- Ne pas exposer inutilement les ports internes du Worker.
- Utiliser uniquement des communications authentifiées avec le Core.

L'agent est conçu pour fonctionner comme un client du Core : il reçoit les instructions et ne doit pas exposer ses interfaces internes publiquement.

---

## Liens utiles

- **Organisation Zenode :** https://github.com/ZenodeCie
- **Dépôt Bot-V2 :** https://github.com/ZenodeCie/Bot-V2
- **PM2 :** https://pm2.keymetrics.io/
- **Node.js :** https://nodejs.org/
- **Discord Developer Portal :** https://discord.com/developers/applications

---

<p align="center">
  <strong>ZenodeBots — VM Host</strong>
  <br>
  <sub>Orchestration. Isolation. Fiabilité.</sub>
  <br><br>
  <img src="https://img.shields.io/badge/Powered%20by-Zenode-5865F2?style=flat-square" alt="Powered by Zenode">
</p>
