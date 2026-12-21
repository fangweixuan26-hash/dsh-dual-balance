<div align="center">
  <img src="assets/hero-banner-en.webp" alt="dsh-dual-balance — Your active balance. One quiet pill." width="100%">
</div>

<p align="center">
  <a href="README.md"><b>中文</b></a> &nbsp;·&nbsp;
  <a href="#installation">Install</a> &nbsp;·&nbsp;
  <a href="#how-the-source-is-chosen">Source</a> &nbsp;·&nbsp;
  <a href="#states-and-copy">States</a> &nbsp;·&nbsp;
  <a href="#faq">FAQ</a>
</p>

<p align="center">
  <a href="CHANGELOG.md"><img alt="version 0.2.0" src="https://img.shields.io/badge/version-0.2.0-4d6bfe?style=flat-square&labelColor=0a0a0a"></a>
  <a href="package.json"><img alt="DSH ^0.3.0-rc.4" src="https://img.shields.io/badge/DSH-%5E0.3.0--rc.4-6799fe?style=flat-square&labelColor=0a0a0a"></a>
  <a href="package.json"><img alt="Node 24.22.3 or newer" src="https://img.shields.io/badge/Node-24.22.3%2B-4d6bfe?style=flat-square&labelColor=0a0a0a"></a>
  <a href="LICENSE"><img alt="license MIT" src="https://img.shields.io/badge/license-MIT-4d6bfe?style=flat-square&labelColor=0a0a0a"></a>
  <img alt="zero runtime dependencies" src="https://img.shields.io/badge/deps-0-4d6bfe?style=flat-square&labelColor=0a0a0a">
</p>

> [!NOTE]
> **v0.2.0 · DSH `0.3.0-rc.4` ready**<br>
> CSS Anchor Positioning for the dialog, no Harness Client package imports, a balance source that follows the active model, and a dialog reduced to the essential rows. Full notes in [CHANGELOG.md](CHANGELOG.md).

---

<sub>01 · THE IDEA</sub>

## The balance you are actually using

DSH has two wallets: the **signed-in account's Platform wallet** and the **`DEEPSEEK_API_KEY` wallet**.
`dsh-dual-balance` connects both, but puts only the one **currently in use** on the status bar.

| Active model source | Shown | Data |
| :--- | :--- | :--- |
| `deepseek-account` | **Account balance** | `normal_wallets` (recharge) + `bonus_wallets` (bonus); headline is the sum |
| Any other provider, including `deepseek-official` | **API balance** | `GET https://api.deepseek.com/user/balance` |

The pill is always one short line, `余额 ¥8.81`; opening it gives only a few necessary rows — sitting in the same composer band, in the same quiet ink as the official stats pills. Switch the model source and it follows.

<p align="center">
  <img src="assets/status-band.webp" alt="Real DSH 0.3.0-rc.4 stats band: official turns, cache, balance and context ring in one row" width="100%">
</p>
<p align="center"><sub>Real UI · DSH 0.3.0-rc.4 Desktop · dark theme · cropped and laid out for this README</sub></p>

---

<sub>02 · THE EXPERIENCE</sub>

## Only the necessary rows

Which source is active, the main currency's recharge and bonus values, and when it was updated. Nothing else. No side-by-side duplicate figures and no explanatory paragraphs.

<p align="center">
  <img src="assets/balance-dialog.webp" alt="Balance dialog: balance ¥8.81, current API, topped up ¥8.81, bonus ¥0.00, updated 15:51" width="100%">
</p>
<p align="center"><sub>Real UI · the dialog after clicking the pill · opening it refreshes immediately</sub></p>

| Row | Meaning |
| :--- | :--- |
| **Current** | Whether this reading came from `API` or `Account`, selected by the Session's active model source |
| **Topped up** | Recharge balance for the active source and primary currency |
| **Bonus** | Granted bonus for the active source and primary currency |
| **updated** | The time of this read; opening the dialog forces a fresh one |

The primary currency is `CNY` when present, otherwise the largest by absolute value; any extra currency gets one compact row. A failed read keeps the last good value and marks it `⚠` rather than faking `0`.

---

<sub>03 · INSTALL</sub>

## Installation

Requires **DSH `^0.3.0-rc.4`** (running build: `0.3.0-rc.4`) and **Node `^24.22.3 || >=26.13.1`**.
The package ships a prebuilt `lib/`, so there is no install-time build and no npm runtime dependency.

**From GitHub**

```bash
dsh plugin --profile web add github:fangweixuan26-hash/dsh-dual-balance
```

**From a local checkout** (edits take effect directly — good for development)

```bash
dsh plugin --profile web add /path/to/dsh-dual-balance
```

**Desktop clients**: use your desktop profile name with `--profile` (this machine uses `desktop`). After installing, `dsh-dual-balance` should appear on the **Plugins** page; if the UI does not change, refresh the page once.

```bash
# Uninstall
dsh plugin --profile web remove dsh-dual-balance
```

---

<sub>04 · SOURCE</sub>

## How the source is chosen

The plugin reads the Session's live model selection (`modelDirectories` → `current.provider`, falling back to `useProjection('modelSelection')`):

- **provider `deepseek-account`** → the account wallet: `normal_wallets` (recharge) + `bonus_wallets` (bonus), with their sum as the headline balance;
- **any other provider** (including `deepseek-official`) → the `DEEPSEEK_API_KEY` balance from the official API.

The **当前使用** row in the dialog names whether the figure came from the account or the API. Switching the model provider updates the pill and dialog; a blank Session resolves the correct source from the model catalog's default selection too.

> This plugin covers DSH's DeepSeek account / DeepSeek API routes; other providers are shown as the API-key balance.

---

<sub>05 · STATES</sub>

## States and copy

| State | Pill |
| :--- | :--- |
| Normal | `Balance ¥8.81` |
| Using the account route, but signed out | `Balance signed out` |
| Using the account route, but the Host has no `deepseekAccount` | `Balance unsupported` |
| Using the API route, but no `DEEPSEEK_API_KEY` | `Balance not configured` |
| Request failed | `Balance read failed` (error ink), with the reason in the dialog |
| Loopback route unreachable | `Balance unavailable` |
| Failed, but a previous success exists | `Balance ¥8.81 ⚠`, dialog marked "last good reading + reason" |
| Signed out / no key / unsupported | **no** stale fallback — those are real states, not failures |

Background refresh every 60 s; opening the dialog forces one immediate refresh. Copy follows the browser language: Chinese on `zh-*`, English otherwise.

---

<sub>06 · VERIFIED</sub>

## Compatibility and verification

- **DSH `0.3.0-rc.4` + Desktop (Windows)**: verified live pill rendering, the API balance selected while the active provider is `deepseek-official`, the concise dialog, manual refresh, outside-click and Escape dismissal.
- Switching to `deepseek-account`, and failure/degradation branches, are covered by the smoke tests. Light theme was not visually checked; all styling goes through official theme tokens.
- `npm test` passes on the default Node and on the DSH-bundled Node 24.22.3; `node --check` and `git diff --check` pass.
- The read-only status route keeps DSH 0.3's default authentication (`webServer` defaults to `auth: 'required'`), reached through a same-origin `fetch` that carries the page's session credential.

---

<details>
<summary><b>Engineering notes</b></summary>

### The two halves

- **Host** — [lib/index.js](lib/index.js): a zero-import function plugin; `inject: ['credentials', 'webServer']`; registers `GET /api/dsh-dual-balance/status`; `deepseekAccount` is read lazily through `ctx.get` and reported as `unavailable` when absent; both wallets are read concurrently, with a 60 s cache and shared in-flight read, plus per-source stale-while-error.
- **Client** — [lib/client.js](lib/client.js): the `window.__ModuleLoader__.load({ id, factory })` envelope, requiring only `react` and `react-dom`; runtime `inject: ['slots', 'modelDirectories']`; registers into `conversation.composer.dock` (`id: 'dual-balance'`, `order: 2`, after the official `activity` 0 and `usage` 1 entries).
- **Manifest** — [package.json](package.json): `engines.dsh: ^0.3.0-rc.4`; `engines.node: ^24.22.3 || >=26.13.1`; `dsh.client.inject` is ordering only: conversation and model-selection.

### DSH 0.3 adaptation notes

- DSH 0.3 removed `useAnchoredPosition`; the dialog now follows the current **CSS Anchor Positioning** recipe: a unique `anchor-name`, `position-anchor` on the panel, `@position-try` viewport fallbacks, and the official scrolling/max-height rules.
- No `@deepseek-ai/dsh-client-*` module is loaded; outside-pointer, outside-click and Escape dismissal are local, so a Harness Client package change cannot take the slot entry down again.
- The stylesheet is installed by `ctx.effect` inside `apply` and removed on unload/replacement; the module-scope `<style>` left by 0.1.0 is cleaned up on upgrade.
- `response.ok` is checked before JSON parsing, so a rejected authenticated route reports `HTTP <status>` instead of a JSON parse error.

### File map

```text
dsh-dual-balance/
├─ lib/index.js            Host half: read-only route, cache and fallbacks
├─ lib/client.js           Client half: pill, source selection, CSS-anchored dialog
├─ cordis.patch.yml        bundle insert row
├─ package.json            manifest / engines
├─ tests/host-smoke.mjs    Host behavior suite
├─ tests/client-smoke.mjs  Client pure helpers and lifecycle suite
├─ assets/                 README visuals (hero / real UI / dialog)
└─ CHANGELOG.md
```

### Development and tests

```bash
npm test
# same as:
node tests/host-smoke.mjs
node tests/client-smoke.mjs
```

Both suites are dependency-free plain Node scripts that load the shipped `lib/` artifacts. CI runs on Node 24.22.3 and 26.13.1 and separately checks that the committed artifacts parse. **`lib/` must stay committed** — `dsh plugin add github:...` does not build on install.

</details>

---

## FAQ

**Why do I see only one balance now?**

The pill follows the Session's model source: `deepseek-account` shows the account wallet, other providers (such as `deepseek-official`) show the API-key wallet. The dialog's `当前使用` row confirms the source.

**How do I see the other balance?**

Switch the model's provider to the other source. The plugin follows the Session's model selection live.

**Why is the granted bonus 0?**

The bonus credit is used up; the recharge balance is unaffected.

**Does this leak my API key?**

No. The API key and account credential are used only inside the Host process; the browser calls an authenticated same-origin status route and receives only numbers, states, and error text.

**The pill looks permanently grey.**

The active source failed or is not configured — open the dialog for the reason. A healthy pill is tertiary ink and darkens on hover or while open.

---

<p align="center">
  <sub>Unofficial community plugin, not affiliated with DeepSeek.<br>
  DeepSeek and DeepSeek Harness names and marks belong to their respective owners. UI screenshots come from this machine's DSH 0.3.0-rc.4 Desktop build, cropped and laid out for this README; hero type uses Montserrat / DM Sans (SIL OFL).<br>
  <a href="LICENSE">MIT License</a> · <a href="CHANGELOG.md">Changelog</a> · <a href="README.md">中文</a></sub>
</p>
