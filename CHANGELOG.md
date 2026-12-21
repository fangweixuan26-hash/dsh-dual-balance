# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-12-21

Adapts the plugin to DeepSeek Harness `0.3.0-rc.4`.

### Changed

- **DSH 0.3 compatibility**: requires `^0.3.0-rc.4` and the DSH-supported Node
  range `^24.22.3 || >=26.13.1`; DSH 0.2.x is no longer accepted by
  `engines.dsh`.
- **Current official stat-dialog seat**: the dialog now uses CSS Anchor
  Positioning — a unique `anchor-name` on the trigger, `position-anchor` on the
  portaled panel, and the current official `stat-dialog` placement,
  viewport-fallback and scroll rules. This replaces the removed
  `useAnchoredPosition` primitive whose absence made the slot entry crash and
  abdicate on DSH 0.3.
- **No Harness Client package imports**: the client bundle requires only
  `react` and `react-dom`. Outside-pointer, outside-click and Escape dismissal
  are implemented locally; `dsh.client.inject` now names
  `@deepseek-ai/dsh-client-ui-conversation` and
  `@deepseek-ai/dsh-client-ui-model-selection` for activation ordering, and the
  runtime `inject` adds `modelDirectories`.
- **Concise, single-source display**: the pill is always `余额 <amount>` and the
  dialog lists only the active source (`当前使用`, `充值`, `赠送`, `更新于`)
  instead of two explanatory sections and a same-wallet note. The source
  follows the Session's model selection — `deepseek-account` uses the account
  wallet; every other route (including `deepseek-official`) uses the API
  wallet. The live model directory covers blank Sessions, with the durable
  `modelSelection` projection as fallback. The old dual/same-wallet collapse
  is removed.
- **Honest HTTP errors**: the client checks `response.ok` before parsing, so a
  rejected authenticated route reports `HTTP <status>` instead of a JSON parse
  error.
- **Style lifecycle**: the stylesheet is installed by `ctx.effect` inside
  `apply` and removed on unload or replacement; the module-scope tag left by
  0.1.0 is cleaned up on upgrade. The module factory no longer touches the DOM.
- **Pill alignment**: follows the current official `StatsPills` recipe —
  `border-radius: var(--dsw-radius-sm)`, metrics on the anchor root, hover
  under `@media (hover:hover)`, and `order: 2` after the official `activity`
  (0) and `usage` (1) entries.
- **New DeepSeek-style README**: a dark navy/brand-blue hero, real DSH
  `0.3.0-rc.4` Desktop screenshots post-processed into showcase cards, and a
  matching English edition; all visuals live under `assets/` as optimised WebP.

### Fixed

- The balance pill no longer disappears on DSH `0.3.0-rc.4` due to the removed
  `useAnchoredPosition` export.
- Live replacement no longer leaves an orphaned `<style data-plugin>` tag from
  the old module-scope stylesheet.
- Client smoke tests now pin the manifest version, DSH engine range, client
  inject list, required-module boundary, and style-effect cleanup; host smoke
  tests check the current `AccountClientMetadata` shape.
- CI runs on Node 24.22.3 and 26.13.1.

## [0.1.0] - 2026-09-30

First release.

### Added

- **Account balance**: the signed-in account's Platform wallet through the host's
  built-in `deepseekAccount.getBalance()`, reading recharge and granted-bonus
  wallets separately at Platform's full precision.
- **API balance**: `DEEPSEEK_API_KEY` through `GET https://api.deepseek.com/user/balance`.
- **One pill** in `conversation.composer.dock`, matching the official stats band's
  own CSS recipe (ghost background, `999px` radius, `1px 8px` padding, tertiary ink).
- **Automatic collapse**: when both sources describe one wallet (same currency,
  totals within one cent) the pill shows a single figure; a second account's key
  keeps both segments.
- **Click-to-expand dialog** built from the official `useAnchoredPosition` and
  `useDismissOnOutsidePointer` primitives and the official `stat-dialog` panel
  recipe; opening it forces a refresh, Esc or an outside click closes it.
- **Per-source stale-while-error**: a transient failure keeps that source's last
  good reading, marked `⚠` with the reason; signed-out, unsupported and no-key
  are real states and never fall back to a stale value.
- **Custom wallet icon** drawn to the official outline-icon contract, sized to the
  ink width of the icons beside it.
- Host half with **zero imports and zero dependencies**; `deepseekAccount` is read
  optionally so a composition without it still works.
- `tests/host-smoke.mjs` and `tests/client-smoke.mjs`: dependency-free suites that
  load the shipped `lib/` artifacts.
- GitHub Actions CI on Node 20 / 22 / 24, plus a committed-artifact parse check.

### Fixed during development

- A `width: 100%` pill claimed the whole flex row and ellipsized every official
  pill beside it.
- A JS hover/opacity flag could stick and leave the pill faded until the next
  click; hover and expanded state are now pure CSS.
- The wallet glyph was at first too flat (`12.5 x 7`) and then too small
  (`11 x 10`); it is now `12.3 x 11.2`, inside the 12.00–13.25 range of its
  official neighbours.
- The client suite was locale-dependent: Node 21+ exposes a real global
  `navigator`, so it read its copy from the host and passed on a zh-CN machine
  while failing on en-US CI. It now pins the locale and covers both
  dictionaries.

[0.2.0]: https://github.com/fangweixuan26-hash/dsh-dual-balance/releases/tag/v0.2.0
[0.1.0]: https://github.com/fangweixuan26-hash/dsh-dual-balance/releases/tag/v0.1.0
