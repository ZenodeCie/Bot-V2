<p align="center">
  <img src="https://i.ibb.co/svKMY99G/logo.png" alt="ZenodeBots logo" width="60" height="60">
</p>

# Contributing to Bot-V2

<p>🇫🇷 Version française : <a href="CONTRIBUTING.md">CONTRIBUTING.md</a></p>

Thank you for wanting to contribute to **ZenodeBots — VM Host**! This document describes the rules to follow when proposing changes.

## Golden rule: no direct commits to `master`

`master` is the stable branch. **No development, commit or direct push is allowed on it.**

All work must be done on a separate branch:

- `feature/my-feature` — for a new feature
- `fix/my-fix` — for a bug fix
- `origin/koan` — the project's shared development branch

Changes reach `master` only through a reviewed and approved **Pull Request**.

## Workflow

1. **Fork / clone** the repository.

   ```bash
   git clone https://github.com/ZenodeCie/Bot-V2.git
   cd Bot-V2
   ```

2. **Create your branch** from `master` (or from `koan` if you are building on work in progress):

   ```bash
   git checkout master
   git pull origin master
   git checkout -b feature/my-feature
   ```

   To work directly on the shared branch:

   ```bash
   git checkout -b koan origin/koan
   git pull origin koan
   ```

3. **Install the dependencies and set up the environment** (see the [README](README_en.md)):

   ```bash
   npm install
   cp .env.example .env
   ```

4. **Develop** on your branch. Build regularly to check that everything passes:

   ```bash
   npm run build
   ```

5. **Commit** with clear, atomic messages (one commit = one logical change).

   ```bash
   git add .
   git commit -m "feat: short description of the change"
   ```

6. **Push your branch** (never `master`):

   ```bash
   git push origin feature/my-feature
   ```

7. **Open a Pull Request** to `master` (or to `koan`, depending on the context of the change) describing:
   - the problem solved / the feature added
   - how to test the change
   - any impact on `configs/`, `ecosystem.config.cjs`, or the WS/REST protocol with the Core

## Branch naming convention

| Prefix       | Usage                                  |
| ------------ | -------------------------------------- |
| `feature/…`  | New feature                            |
| `fix/…`      | Bug fix                                |
| `refactor/…` | Refactoring with no behaviour change   |
| `docs/…`     | Documentation only                     |
| `koan`       | The project's shared development branch |

## What you must never commit

- `.env`
- `configs/*.json` (they contain Discord tokens)
- `data/` (bot runtime state)
- Any key (`API_KEY`, `MONGODB_URI`, etc.)

If a secret has been pushed by mistake, revoke it immediately (Discord token, API key), then notify a maintainer.

## Code style

- The project is written in **TypeScript**. Follow the existing structure (`src/host`, `src/bot`, `src/shared`).
- `protocol.ts` is the source of truth for WS/REST payloads: any protocol change must be made there first.
- No shell usage in `pm2Manager.ts` (`execFile` only, never shell `exec`/`spawn`).
- Check that `npm run build` passes without errors before opening a PR.

## Review and merging

- Every PR to `master` must be reviewed before merging.
- The manual tests listed in the [README](README_en.md#manual-tests) must be checked for any change affecting the host agent, the PM2 lifecycle or communication with the Core.
- If in doubt about a change to the protocol (`protocol.ts`) or to bot start/stop behaviour, open an issue first to discuss it.

## Questions

Open an [issue](https://github.com/ZenodeCie/Bot-V2/issues) for any question or proposal before starting a large change.
