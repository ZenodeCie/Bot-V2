<p align="center">
  <img src="https://i.ibb.co/svKMY99G/logo.png" alt="ZenodeBots logo" width="60" height="60">
</p>

<h1 align="center">ZenodeBots — VM Host</h1>

<p align="center">
  <img src="https://img.shields.io/badge/version-2.3.0-blue?style=for-the-badge" alt="Version 2.3.0">
  <img src="https://img.shields.io/badge/Node.js-18%2B-green?style=for-the-badge&logo=nodedotjs" alt="Node.js 18+">
  <img src="https://img.shields.io/badge/TypeScript-Powered-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/PM2-Process_Manager-2B037A?style=for-the-badge" alt="PM2">
</p>

<p align="center">
  <strong>A multi-bot Discord orchestration system for Linux VMs.</strong>
  <br>
  A central agent that communicates with the Core and drives multiple isolated Discord instances.
</p>

<p align="center">
  <a href="#overview">Overview</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#installation">Installation</a> ·
  <a href="#configuration">Configuration</a> ·
  <a href="#security">Security</a>
</p>

<p align="center">
  🇫🇷 Version française : <a href="README.md">README.md</a>
</p>

---

## Overview

**ZenodeBots — VM Host** is an orchestration agent designed to host and manage multiple Discord bots on one or more Linux virtual machines.

It is built around a main process, called the **Host**, which keeps a permanent connection to the `dfb-vm-core` Core.

The Host receives instructions from the Core and drives the Discord instances through **PM2**.

Each bot runs in its own isolated process with an independent configuration.

### Key features

- Manage multiple Discord bots from a single VM.
- Permanent WebSocket connection to the Core.
- HTTP communication with the Core REST API.
- Start, stop, restart and delete bots.
- Per-bot configuration management.
- Remote configuration upload.
- Bot log retrieval.
- Monitoring of the actual state of each instance.
- Automatic restarts and process management through PM2.
- Data and configuration isolation between bots.

> The Discord bot is designed as a template: each instance loads its own configuration and only enables the requested modules.

---

## Architecture

The system relies on two separate components running on different virtual machines.

| Component | Machine | Responsibility |
|---|---|---|
| **Core** | `dfb-vm-core` | The brain of the system: website, central MongoDB, OAuth, load balancer and orchestration. |
| **Worker** | `vm-freebots-01`, etc. | Runs the Discord bots and manages processes through PM2. |

The Core decides which bots should run and on which VM. The Worker receives the instructions and executes them.

**This repository contains only the Worker.** It does not contain the Core implementation.

### Core ↔ Worker communication

Two channels connect the machines:

```text
                 ┌────────────────────────────┐
                 │         CORE VM            │
                 │                            │
                 │  REST API :3000            │
                 │  WebSocket :3000/ws        │
                 │                            │
                 │  Authentication            │
                 │  Orchestration             │
                 │  Bot management            │
                 └─────────────┬──────────────┘
                               │
                 ┌─────────────┴──────────────┐
                 │                            │
             REST / HTTP                 WebSocket
                 │                            │
                 ▼                            ▼
                 ┌────────────────────────────┐
                 │         WORKER VM          │
                 │                            │
                 │        Host Agent          │
                 │            │               │
                 │           PM2              │
                 │        ┌───┴───┐           │
                 │        ▼       ▼           │
                 │      Bot A   Bot B         │
                 │                            │
                 └────────────────────────────┘
```

**REST API**

Used for standard HTTP requests:

- Core health checks.
- Statistics retrieval.
- Synchronisation of the actual bot state.
- Authenticated communication with the API.

Variable: `CORE_API_URL`.

**WebSocket**

Keeps a permanent connection between the Core and the Worker.

It is used to receive the following commands:

- `start`
- `stop`
- `restart`
- `delete`
- `config_upload`
- `bot_logs_request`

Variable: `CORE_WS_URL`.

If this variable is not set, it is derived automatically from `CORE_API_URL`.

### Worker identification

Each Worker identifies itself to the Core with three values:

| Variable | Description |
|---|---|
| `API_KEY` | Authentication key tied to the VM type. |
| `VM_HOST` | Unique identifier of the virtual machine. |
| `VM_TYPE` | Machine type: free or premium. |

> **Important:** `VM_HOST` must exactly match the identifier registered on the Core. Otherwise, targeted commands may not reach the right machine.

---

## Run modes

The project offers several start modes depending on your environment.

| Mode | Command | Description |
|---|---|---|
| Build | `npm run build` | Compiles TypeScript to `dist/`. |
| Host Production | `npm run pm2:start` | Starts the full agent through PM2. |
| Host Direct | `npm start` | Starts the Host agent directly. |
| Development | `npm run dev` | Recompiles automatically on every change. |
| Bot Alone | `npm run start:alone` | Starts a bot independently of the Core. |
| Bot Alone WB | `npm run start:alone:wb` | Starts a bot without recompiling. |

`wb` stands for **Without Build**: the project uses what is already in `dist/`.

### Development

To compile automatically during development:

```bash
npm run dev
```

This command runs TypeScript in watch mode.

It does not start the agent or a bot.

In another terminal, run:

```bash
npm start
```

Or, to start a bot on its own:

```bash
npm run start:alone
```

### Production

To start the Worker in production:

```bash
# Build the project
npm run build

# Prepare the configuration
cp .env.example .env

# Start the agent with PM2
npm run pm2:start

# Save the PM2 process list
pm2 save
```

Then check that the process is running:

```bash
pm2 ls
pm2 logs zenode-vm-host --lines 50 --nostream
```

The agent should stay `online`.

> The `.env` file must exist at the repository root and be configured before starting PM2.

### Alone mode

Alone mode starts a single bot without connecting to the Core or starting the Host agent.

```bash
# Build, then start the bot
npm run start:alone

# Start the bot without rebuilding
npm run start:alone:wb
```

This mode reads the variables directly from `.env`, including `BOT_TOKEN`.

The `--config` parameter is ignored in this mode.

To start a bot with a specific JSON configuration, use:

```bash
npm run start:bot -- --config configs/{bot_id}.json
```

---

## Requirements

Before you begin, make sure you have:

- Ubuntu or another Linux distribution.
- Node.js 18 or later (Node.js 20 recommended).
- npm.
- PM2 installed.
- Network access to the Core.
- A valid API key.
- A configured `.env` file at the project root.

### Installing PM2

First check whether PM2 is already installed:

```bash
pm2 -v
```

If needed:

```bash
sudo npm install -g pm2
```

### Discord Developer Portal

Discord applications need the following **Privileged Gateway Intents**:

- Message Content Intent.
- Server Members Intent.
- Presence Intent.

Enable them in the Discord Developer Portal for each application concerned.

---

## Installation

Clone the repository and install the dependencies:

```bash
git clone https://github.com/ZenodeCie/Bot-V2.git
cd Bot-V2
npm install
```

Then create your configuration file:

```bash
cp .env.example .env
```

Open `.env` and fill in the required variables.

---

## Configuration

### Main variables

```env
CORE_API_URL=http://IP_OR_HOST:3000
CORE_WS_URL=ws://IP_OR_HOST:3000/ws

API_KEY=YOUR_API_KEY
VM_HOST=vm-freebots-01
VM_TYPE=vm-bots-free
```

| Variable | Required | Description |
|---|---|---|
| `CORE_API_URL` | Yes | Core API URL. |
| `CORE_WS_URL` | No | Core WebSocket URL, derived automatically if absent. |
| `API_KEY` | Yes | Worker authentication key. |
| `VM_HOST` | Yes | Unique VM identifier. |
| `VM_TYPE` | Yes | VM type: free or premium. |

### Bot configuration

Each bot has its own file:

```text
configs/
├── bot00001.json
├── bot00002.json
└── bot00003.json
```

Each instance only loads the modules listed in `config.modules`.

Discord tokens are stored in the individual configuration files and must never be published.

### Alone mode variables

| Variable | Description |
|---|---|
| `BOT_TOKEN` | Discord token (required). |
| `PREFIX` | Command prefix. |
| `BOT_NAME` | Bot name. |
| `BOT_STATUS` | Discord status. |
| `BOT_COLOR` | Colour used in embeds. |
| `MODULES` | Modules to enable. |
| `OWNER_ID` | Discord IDs of authorised developers. |
| `MAINTENANCE` | Turns maintenance mode on or off. |
| `MAINTENANCE_MESSAGE` | Message shown during maintenance. |
| `DISABLE_EVAL` | Disables the `eval` command. |
| `APPLICATION_EMOJIS` | JSON configuration of custom emojis. |

### Command security

`OWNER_ID` lists the developers allowed to use sensitive commands, including `eval`.

The bot owner on the Core side (`owner_zenode_id`) only has access to owner commands, such as `own-config`.

They do not automatically get developer privileges.

`DISABLE_EVAL=true` disables the `eval` command entirely.

Use of restricted commands is logged. Secrets are masked in the relevant outputs.

### MongoDB

The MongoDB connection is optional.

If `MONGODB_URI` is set, bot processes share the same database, with documents isolated by the `botId` field.

| Variable | Description |
|---|---|
| `MONGODB_URI` | MongoDB connection URI. |
| `MONGODB_DB` | Database name, `znd` by default. |

The Host agent does not connect to MongoDB directly.

To merge the legacy `znd_{bot_id}` databases:

```bash
npm run migrate:mongo
```

Run this migration with the bots stopped.

---

## Code structure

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

The `host/` folder contains the main agent:

| File | Responsibility |
|---|---|
| `index.ts` | Startup, checks, cleanup and statistics. |
| `protocol.ts` | REST and WebSocket payload definitions. |
| `wsClient.ts` | WebSocket connection, ping and automatic reconnection. |
| `restClient.ts` | HTTP communication with `X-API-Key` authentication. |
| `pm2Manager.ts` | PM2 process management. |
| `handlers.ts` | Handling of commands received from the Core. |
| `reporter.ts` | Sending statistics and actual bot state. |

### Bot

The `bot/` folder contains the Discord template used by every instance.

| File | Responsibility |
|---|---|
| `index.ts` | Initialisation, module loading and graceful shutdown. |
| `config.ts` | Loading settings from JSON. |
| `modules.ts` | Mapping between Core modules and repository modules. |
| `commands/` | Discord commands. |
| `events/` | Discord events. |
| `utils/` | Utility functions. |

### Instance isolation

Each bot runs in its own PM2 process. This means:

- One process per bot.
- An independent Discord token.
- A dedicated configuration.
- A separate data space.
- A configurable memory limit.
- An independent lifecycle.

No Discord.js client is shared between instances.

---

## How the Host agent works

On startup, the agent:

1. Checks the Node.js version and PM2 availability.
2. Opens a WebSocket connection to the Core.
3. Checks Core availability through `/health`.
4. Retrieves the VM information.
5. Cleans up bot processes not assigned to this machine.
6. Starts the statistics and synchronisation loops.
7. Waits for instructions from the Core.

By default, the agent does not start all assigned bots automatically: `AUTO_START_ASSIGNED=false`.

### Commands received from the Core

| Command | Behaviour |
|---|---|
| `start` | Writes the configuration if needed and starts the bot through PM2. |
| `stop` | Stops and removes the PM2 process. |
| `restart` | Removes and recreates the process with its configuration. |
| `delete` | Removes the process and the local configuration file. |
| `config_upload` | Saves a new configuration without starting the bot. |
| `bot_logs_request` | Retrieves the bot logs and sends the response to the Core. |

Start commands also check that the bot is not already running on another VM.

### Process management

Bots are created dynamically by the Host agent:

```bash
pm2 start dist/bot/index.js \
  --force \
  --name "{pm2Name}" \
  --max-memory-restart {max_memory}M \
  -- --config "{abs}/configs/{bot_id}.json"
```

The PM2 name is the normalised `bot_id`.

Bots are not declared individually in `ecosystem.config.cjs`.

### Heartbeat and actual state

Each bot updates its runtime file:

```text
data/{bot_id}/runtime.json
```

The heartbeat is refreshed every 5 seconds.

If the file has not been updated for more than 30 seconds, `discord_ready` switches to `false`.

The dashboard's "Online" status depends on the `really_online` value sent to the Core, not only on the PM2 process state.

---

## Discord modules

The `Base` module is always loaded.

Other modules are enabled according to `config.modules`.

| Core module | Features |
|---|---|
| `Base` | Help, ping, prefix, developer commands and core events. |
| `Utilities` | User information and emojis. |
| `Moderation` | Moderation commands and events. |
| `ModerationAvancee` | Anti-raid and advanced moderation features. |
| `ReactionRoles` | Role menus, reactions, buttons, select menus, temporary roles and JSON import/export. |
| `Giveaway`, `Tickets`, etc. | Modules available according to their implementation in `src/bot/modules.ts`. |

Unknown module keys are ignored with a warning, without crashing the bot.

### Reaction Roles

The `ReactionRoles` module includes:

- Role panel creation.
- Interactive setup.
- Reactions and buttons.
- Select menus.
- Temporary role management.
- JSON export and import.
- Panel synchronisation after a restart.

Main commands:

```text
/rr create MyPanel
/rr edit MyPanel
/rr publish MyPanel
/rr export
/rr import
```

---

## Files and data

| Location | Content |
|---|---|
| `configs/` | JSON configurations containing Discord tokens. |
| `data/{bot_id}/` | Runtime data and local state of each bot. |
| `.env` | Environment variables and sensitive keys. |
| `dist/` | JavaScript generated by the TypeScript build. |
| `src/` | TypeScript source code. |

Each bot's data is isolated to avoid conflicts between instances.

The `configs/` folder must be protected:

- Folder: `700` permissions.
- JSON files: `600` permissions.

A local HTTP health server can also be enabled with:

```env
HOST_HEALTH_PORT=9100
```

It only listens on `127.0.0.1`.

---

## Available scripts

| Command | Description |
|---|---|
| `npm install` | Installs dependencies. |
| `npm run build` | Compiles TypeScript to `dist/`. |
| `npm run dev` | Compiles automatically in watch mode. |
| `npm start` | Starts the Host agent. |
| `npm run start:bot` | Starts a bot with a dedicated configuration. |
| `npm run start:alone` | Builds and starts a standalone bot. |
| `npm run start:alone:wb` | Starts a bot without rebuilding. |
| `npm run pm2:start` | Starts the agent with PM2. |
| `npm run pm2:stop` | Stops the PM2 agent. |
| `npm run pm2:logs` | Shows the agent logs. |
| `npm run migrate:mongo` | Merges legacy MongoDB databases. |
| `npm run doctor` | Checks the environment and permissions. |

---

## Manual tests

Check these scenarios to validate the Worker:

1. The agent starts and the Core detects the VM.
2. Statistics are reported correctly.
3. A `config_upload` creates the JSON file.
4. A `start` command creates the PM2 process.
5. The bot connects to Discord and becomes fully operational.
6. Logs are retrieved correctly.
7. A `stop` command stops the process.
8. A `restart` command recreates the bot with its configuration.
9. A `delete` command removes the process and the local file.
10. A WebSocket outage triggers a reconnection without stopping the bots.
11. Two Workers with different `VM_HOST` values do not run the same bot at the same time.

### Reaction Roles tests

12. `/rr create MyPanel` creates a panel.
13. `/rr edit MyPanel` opens the interactive dashboard.
14. `/rr publish MyPanel` publishes the panel.
15. Interactions add and remove roles correctly.
16. `/rr export` and `/rr import` transfer panels.
17. Panels are resynchronised after a restart.

---

## Troubleshooting

| Problem | Solution |
|---|---|
| The agent exits on startup | Check `CORE_API_URL`, `CORE_WS_URL`, `API_KEY` and `VM_HOST`. |
| `Missing required environment variable CORE_API_URL` | Check that `.env` exists at the repository root. |
| `EACCES` while installing PM2 | Check whether PM2 is already installed with `pm2 -v`. |
| VM not visible on the Core | Check the `vmHost` parameter of the WebSocket connection. |
| PM2 bot running but offline on the dashboard | Check `runtime.json` and the `/real-status` reporting. |
| Privileged Intents error | Enable the required intents in the Discord portal. |
| Bot already running on another VM | Check its assignment on the Core. |
| Too many `429` responses | Check the rate limits and let the agent apply its backoff. |
| `pm2: command not found` | Install PM2 with `sudo npm install -g pm2`. |

### Useful PM2 commands

```bash
# List processes
pm2 ls

# View logs
pm2 logs zenode-vm-host

# Stop the agent
npm run pm2:stop

# Restart the agent
pm2 restart zenode-vm-host

# Save the process list
pm2 save
```

---

## Security

Bot and Worker security is essential.

- Never commit the `.env` file.
- Never publish the `configs/*.json` files.
- Never expose Discord tokens.
- Never share `API_KEY` values.
- Revoke any exposed token immediately.
- Keep configuration file permissions restrictive.
- Disable `eval` in production with `DISABLE_EVAL=true`.
- Do not expose the Worker's internal ports unnecessarily.
- Only use authenticated communication with the Core.

The agent is designed to act as a client of the Core: it receives instructions and must not expose its internal interfaces publicly.

---

## Useful links

- **Zenode organisation:** https://github.com/ZenodeCie
- **Bot-V2 repository:** https://github.com/ZenodeCie/Bot-V2
- **PM2:** https://pm2.keymetrics.io/
- **Node.js:** https://nodejs.org/
- **Discord Developer Portal:** https://discord.com/developers/applications

---

<p align="center">
  <strong>ZenodeBots — VM Host</strong>
  <br>
  <sub>Orchestration. Isolation. Reliability.</sub>
  <br><br>
  <img src="https://img.shields.io/badge/Powered%20by-Zenode-5865F2?style=flat-square" alt="Powered by Zenode">
</p>
