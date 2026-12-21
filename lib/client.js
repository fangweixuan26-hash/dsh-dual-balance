// dsh-dual-balance — Client half.
//
// One pill in `conversation.composer.dock` — the horizontal stats band under
// the composer card, beside the official turns/tokens/context pills:
//
//     ↻ 1 轮 42 步   🗄 29M tok   [wallet] 余额 ¥13.44   ◐ 34%
//
// It shows one wallet: the one the current Session's model route is spending.
// A `deepseek-account` route uses the signed-in account's Platform wallet; any
// other route (including `deepseek-official`) uses DEEPSEEK_API_KEY's balance.
//
// Clicking it opens the same anchored detail dialog the official pills open:
// CSS Anchor Positioning places a portaled copy of the current `stat-dialog`
// recipe above this trigger, with viewport fallbacks and scroll handling in CSS.
// Its few rows are deliberately terse: active source, recharge, bonus, update time.
//
// Not `conversation.composer.bar` — that is the composer body itself, a
// `single` slot the core already owns; `composer.dock` is the additive `list`
// slot below it.
//
// Every visual, motion, and interaction decision is the band's own:
//   · pill        = the band's inline CSS (ghost background, small radius,
//                   1px/8px padding, tertiary ink, 13px-minus-one type)
//   · hover       = `--dsw-alias-interactive-bg-hover` +
//                   `--dsw-alias-label-secondary`, instant like the band
//   · click       = the current official dialog seat: a unique `anchor-name`
//                   on the pill, a CSS `position-anchor` on the portaled
//                   `stat-dialog` panel, and the current outside-pointer /
//                   Escape dismissal rules copied into this bundle. No
//                   Harness Client package is required at runtime.
//
// Hover and the open state are CSS `:hover` / `[aria-expanded="true"]` in an
// injected sheet owned by this plugin id — never React state. A JS flag can
// stick when the pointer leaves a certain way and leave the pill faded until
// the next click; a stylesheet cannot.
//
// The pill must never claim width: the band is a flex row, and a greedy entry
// ellipsizes every official pill beside it.
//
// The browser only ever reads numbers from a same-origin loopback route. It
// never sees the account grant or the API key, and an unreachable or failing
// source renders its own reason instead of a fabricated zero.
window.__ModuleLoader__.load({
  id: 'dsh-dual-balance',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    const react = require('react')
    const { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } = react
    const { createPortal } = require('react-dom')
    const h = react.createElement

    /** Matches the host cache window; opening the dialog forces a real read. */
    const POLL_MS = 60 * 1000
    const STATUS_ROUTE = '/api/dsh-dual-balance/status'

    // ---- copy (follows the browser language, no locale-service dependency) --
    const ZH = {
      account: '账号',
      api: 'API',
      balance: '余额',
      source: '当前使用',
      signedOut: '未登录',
      unsupported: '不支持',
      failed: '读取失败',
      notConfigured: '未配置',
      unavailable: '不可用',
      bonus: '赠送',
      toppedUp: '充值',
      updated: '更新于',
      stale: '上次成功数据',
    }
    const EN = {
      account: 'Account',
      api: 'API',
      balance: 'Balance',
      source: 'Current',
      signedOut: 'signed out',
      unsupported: 'unsupported',
      failed: 'read failed',
      notConfigured: 'not configured',
      unavailable: 'unavailable',
      bonus: 'Bonus',
      toppedUp: 'Topped up',
      updated: 'updated',
      stale: 'last good reading',
    }
    const T = typeof navigator !== 'undefined'
      && typeof navigator.language === 'string'
      && navigator.language.toLowerCase().startsWith('zh')
      ? ZH
      : EN

    // ---- formatting ---------------------------------------------------------

    /**
     * Currency symbol for a wallet code.
     * @param code - ISO currency code.
     * @returns the display symbol, or a `CODE ` prefix for unknown codes.
     */
    function symbolOf(code) {
      switch (code) {
        case 'CNY': return '¥'
        case 'USD': return '$'
        case 'EUR': return '€'
        case 'HKD': return 'HK$'
        default: return code ? `${code} ` : ''
      }
    }

    /**
     * Render one amount: two decimals when the provider sent a number,
     * otherwise a dash — never a substituted zero.
     * @param raw - the provider's balance string.
     * @returns the display amount without its currency symbol.
     */
    function amountOf(raw) {
      const value = Number(raw)
      return raw !== '' && raw !== null && raw !== undefined && Number.isFinite(value)
        ? value.toFixed(2)
        : '—'
    }

    /**
     * Pick the wallet for the one-line pill: CNY when present, else the largest.
     * The dialog still carries every currency.
     * @param wallets - normalized `{ currency, balance }` rows.
     * @returns the chosen wallet, or null.
     */
    function pickWallet(wallets) {
      if (!Array.isArray(wallets) || wallets.length === 0) return null
      const cny = wallets.find(row => row.currency === 'CNY')
      if (cny !== undefined) return cny
      return wallets.reduce((best, row) => {
        const bestValue = Math.abs(Number(best.balance))
        const rowValue = Math.abs(Number(row.balance))
        if (!Number.isFinite(rowValue)) return best
        return !Number.isFinite(bestValue) || rowValue > bestValue ? row : best
      }, wallets[0])
    }

    /**
     * Which wallet the current session is spending.
     *
     * `deepseek-account` is DSH's signed-in account route; every other model
     * route (including the built-in `deepseek-official`) bills the API key.
     * @param provider - the active model provider id, when known.
     * @returns `account` or `api`.
     */
    function activeSourceFor(provider) {
      return provider === 'deepseek-account' ? 'account' : 'api'
    }

    /**
     * Resolve the provider currently chosen for this Session.
     *
     * The live model directory already folds the saved projection with the
     * catalog's default, so it also answers for a blank Session. The durable
     * projection is the fallback when that optional service is unavailable.
     * @param modelState - live `ModelDirectoryState` snapshot, if available.
     * @param modelSelection - durable `modelSelection` projection, if available.
     * @returns the active provider id, or undefined before a route is known.
     */
    function providerOf(modelState, modelSelection) {
      return modelState?.current?.provider
        ?? modelSelection?.next?.provider
        ?? modelSelection?.lastUsed?.provider
        ?? undefined
    }

    /**
     * `HH:MM` for a millisecond timestamp.
     * @param ms - epoch milliseconds.
     * @returns the local clock time.
     */
    function clockOf(ms) {
      const date = new Date(ms)
      const pad = value => String(value).padStart(2, '0')
      return `${pad(date.getHours())}:${pad(date.getMinutes())}`
    }

    /**
     * Project the active source into the short pill value plus concise dialog rows.
     * Every non-ready state keeps its own wording; none becomes a zero or a stale
     * value from the other source.
     * @param kind - `account` or `api`.
     * @param source - that source's payload from the route, if any.
     * @returns the source label, pill value, headline, dialog rows, and failed flag.
     */
    function project(kind, source) {
      const label = kind === 'account' ? T.account : T.api
      const empty = { label, text: T.unavailable, headline: '—', rows: [], failed: false }
      if (source === null || source === undefined) return empty

      if (source.state !== 'ready') {
        const wording = source.state === 'signed-out' ? T.signedOut
          : source.state === 'unavailable' ? T.unsupported
            : source.state === 'no-key' ? T.notConfigured
              : T.failed
        const failed = source.state !== 'signed-out'
          && source.state !== 'unavailable'
          && source.state !== 'no-key'
        return {
          label,
          text: wording,
          headline: wording,
          rows: failed ? [[T.failed, String(source.message ?? '')]] : [],
          failed,
        }
      }

      // One currency table for both payload shapes:
      //   account: wallets (recharge) + bonusWallets (grant) summed per currency
      //   api:     balance_infos with topped_up_balance, granted_balance, total_balance
      let table
      if (kind === 'account') {
        const byCurrency = new Map()
        const rowFor = (currency) => {
          let row = byCurrency.get(currency)
          if (row === undefined) {
            row = { currency, topUp: 0, bonus: 0 }
            byCurrency.set(currency, row)
          }
          return row
        }
        for (const wallet of source.wallets ?? []) {
          if (wallet !== null && typeof wallet === 'object'
            && typeof wallet.currency === 'string' && wallet.currency !== ''
            && Number.isFinite(Number(wallet.balance))) {
            rowFor(wallet.currency).topUp += Number(wallet.balance)
          }
        }
        for (const wallet of source.bonusWallets ?? []) {
          if (wallet !== null && typeof wallet === 'object'
            && typeof wallet.currency === 'string' && wallet.currency !== ''
            && Number.isFinite(Number(wallet.balance))) {
            rowFor(wallet.currency).bonus += Number(wallet.balance)
          }
        }
        table = [...byCurrency.values()].map(row => ({ ...row, total: row.topUp + row.bonus }))
      } else {
        table = (source.infos ?? [])
          .filter(row => row !== null && typeof row === 'object'
            && typeof row.currency === 'string' && row.currency !== '')
          .map(row => ({
            currency: row.currency,
            topUp: Number(row.toppedUpBalance),
            bonus: Number(row.grantedBalance),
            total: Number(row.totalBalance),
          }))
          .filter(row => Number.isFinite(row.total))
      }
      if (table.length === 0) return empty

      const main = pickWallet(table.map(row => ({ currency: row.currency, balance: String(row.total) })))
      const primary = table.find(row => row.currency === main.currency)
      const symbol = symbolOf(primary.currency)
      const headline = `${symbol}${amountOf(primary.total)}`
      const rows = [
        [T.toppedUp, `${symbol}${amountOf(primary.topUp)}`],
        [T.bonus, `${symbol}${amountOf(primary.bonus)}`],
      ]
      for (const other of table) {
        if (other.currency === primary.currency) continue
        rows.push([other.currency, `${symbolOf(other.currency)}${amountOf(other.total)}`])
      }
      // A kept-over reading carries the warning, so a frozen number never
      // passes for a fresh one.
      const stale = source.stale === true
      if (stale) rows.push([T.stale, String(source.error ?? '')])
      return {
        label,
        text: `${headline}${stale ? ' ⚠' : ''}`,
        headline,
        rows,
        failed: false,
      }
    }

    // ---- artwork ------------------------------------------------------------
    // The shipped icon set has no wallet glyph (the money-adjacent names are a
    // `>_` prompt and a database cylinder), so this one is drawn to the set's
    // own contract: 16px grid, `fill: none`, 1px `currentColor` stroke.
    //
    // Two proportions the drafts got wrong, both measured against the band's
    // own neighbours rather than eyeballed. Ink bounding boxes, in the shared
    // 16-unit grid:
    //
    //   IconGaugeOutlineRegular     13.25 x 13.21
    //   IconDatabaseOutlineRegular  12.00 x 13.78
    //   draft 1 (squashed slab)     12.50 x  7.00
    //   draft 2 (too small)         11.00 x 10.00
    //   this one                    12.30 x 11.20
    //
    // The target is WIDTH, not height or diagonal: the band lays its icons out
    // horizontally, so the eye compares their horizontal run. Height is where
    // the set disagrees most (a gauge is square-ish, a database is tall), and
    // matching a cylinder's height would make a solid wallet outline read
    // heavier than every neighbour. 12.3 sits inside the pair's own 12.00–13.25.

    /**
     * A wallet glyph, drawn to the official outline-icon contract.
     * @param props - `size` in pixels; defaults to the band's 14px pill icon.
     * @returns the inline SVG element.
     */
    function WalletIcon({ size = 14 }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 16 16',
          fill: 'none',
          xmlns: 'http://www.w3.org/2000/svg',
          'aria-hidden': true,
          strokeWidth: 1,
        },
        // Body: x 1.85–14.15, y 2.4–13.6 (12.3 x 11.2), 1.95 corner radius.
        h('path', {
          d: 'M3.8 2.4H12.2A1.95 1.95 0 0 1 14.15 4.35V11.65A1.95 1.95 0 0 1 12.2 13.6H3.8A1.95 1.95 0 0 1 1.85 11.65V4.35A1.95 1.95 0 0 1 3.8 2.4Z',
          stroke: 'currentColor',
        }),
        // Pocket: the tab that makes the rectangle read as a wallet.
        h('path', {
          d: 'M14.15 6.6H11.64A1.4 1.4 0 0 0 11.64 9.4H14.15',
          stroke: 'currentColor',
        }),
      )
    }

    // ---- presentation -------------------------------------------------------
    // The stats band is a horizontal row of pills. Our entry root and pill
    // follow the current official `StatsPills.module.css` recipe, under our own
    // `dshdb-` class prefix:
    //   · the root is an inline-flex anchor whose width shrink-wraps the pill;
    //   · the pill never claims `width`, so it cannot squeeze its neighbours;
    //   · hover and the open state are CSS, never React state.
    //
    // The dialog uses the current official CSS Anchor Positioning seat: the
    // trigger carries a unique `anchor-name`, the portaled panel points at it
    // with `position-anchor`, and placement plus viewport clamps live in CSS.
    // The rules below are copied from the current official `stat-dialog` and
    // `StatsPills` stylesheets; no Harness Client package is required.

    const PILL_CSS = [
      // Entry root and dialog anchor: shrink-wraps its pill, so the panel clamp
      // measures the pill.
      '.dshdb-anchor{display:inline-flex;min-width:0;',
      'font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);',
      'line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px))}',
      // The official pill recipe. `width` is deliberately absent: the band is
      // a flex row and a greedy entry ellipsizes every official pill beside it.
      '.dshdb-pill{display:inline-flex;align-items:center;gap:6px;box-sizing:border-box;max-width:100%;',
      'padding:1px 8px;border:none;border-radius:var(--dsw-radius-sm);background:transparent;',
      'color:var(--dsw-alias-label-tertiary);font:inherit;font-variant-numeric:tabular-nums;line-height:inherit;',
      'white-space:nowrap;user-select:none;overflow:hidden}',
      '.dshdb-pill svg{width:14px;height:14px;flex:none}',
      'button.dshdb-pill{cursor:pointer}',
      'button.dshdb-pill[aria-expanded="true"]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}',
      '@media (hover:hover){button.dshdb-pill:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}}',
      // A failure is the only thing that leaves the band's tertiary ink.
      'button.dshdb-pill[data-failed="true"],button.dshdb-pill[data-failed="true"]:hover,',
      'button.dshdb-pill[data-failed="true"][aria-expanded="true"]{color:var(--dsw-alias-state-error-primary)}',
      '.dshdb-label{min-width:0;overflow:hidden;text-overflow:ellipsis}',
      // Shared stat-dialog surface: copied from the current official recipe,
      // including its CSS anchor placement and viewport-fit fallbacks.
      '.dshdb-panel{position:fixed;z-index:1100;box-sizing:border-box;width:max-content;',
      'min-width:min(300px,calc(100vw - 24px));max-width:min(440px,calc(100vw - 24px));padding:16px;border:0;',
      'border-radius:var(--dsw-radius-lg);background:var(--dsw-specific-menu);',
      'backdrop-filter:var(--dsw-menu-backdrop-filter);--dsw-elevation-stroke-color:var(--dsw-alias-border-l1);',
      'box-shadow:var(--dsw-elevation-prominent);font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);',
      'cursor:default;max-height:calc(100dvh - 12px - max(12px,var(--dsh-frame-overlay-top,12px)));',
      'overflow-x:hidden;overflow-y:auto;--dsh-scrollbar-thumb:var(--dsw-alias-scrollbar-bg-l2);',
      '--dsh-scrollbar-thumb-hover:var(--dsw-alias-scrollbar-hover-l2);position-area:none;',
      'top:max(12px,var(--dsh-frame-overlay-top,12px));bottom:calc(anchor(top) + 8px);left:anchor(left);right:12px;',
      'position-try-fallbacks:--dshdb-stat-window,--dshdb-stat-opposite,--dshdb-stat-wide-opposite,--dshdb-stat-tall,--dshdb-stat-viewport;',
      'align-self:end;justify-self:start;height:fit-content;min-height:0;margin:0}',
      '.dshdb-title{display:flex;justify-content:space-between;gap:16px;margin-bottom:8px;color:var(--dsw-alias-label-primary);font-weight:500}',
      '.dshdb-title-rule{margin-bottom:10px;border-top:0.5px solid var(--dsw-alias-border-l2)}',
      '.dshdb-title-value{font-variant-numeric:tabular-nums;white-space:nowrap}',
      '.dshdb-title-label{display:inline-flex;align-items:center;gap:6px;min-width:0;flex:none}',
      '.dshdb-title-label svg{width:14px;height:14px;flex:none}',
      '.dshdb-details{display:grid;grid-template-columns:minmax(76px,auto) minmax(0,1fr);gap:6px 16px;margin:0;color:var(--dsw-alias-label-tertiary)}',
      '.dshdb-details dt,.dshdb-details dd{min-width:0;margin:0}',
      '.dshdb-details dd{color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;text-align:right;overflow-wrap:anywhere}',
      '@position-try --dshdb-stat-window{position-area:none;top:max(12px,var(--dsh-frame-overlay-top,12px));bottom:calc(anchor(top) + 8px);left:12px;right:12px;margin:0;align-self:safe end;justify-self:safe end}',
      '@position-try --dshdb-stat-opposite{top:calc(anchor(bottom) + 8px);bottom:12px;align-self:start}',
      '@position-try --dshdb-stat-wide-opposite{top:calc(anchor(bottom) + 8px);bottom:12px;left:12px;right:12px;align-self:start;justify-self:safe end}',
      '@position-try --dshdb-stat-tall{position-area:none;top:max(12px,var(--dsh-frame-overlay-top,12px));bottom:12px;left:anchor(left);right:12px;margin:0;align-self:safe start;justify-self:start}',
      '@position-try --dshdb-stat-viewport{position-area:none;inset:max(12px,var(--dsh-frame-overlay-top,12px)) 12px 12px;margin:0;align-self:safe start;justify-self:safe end}',
    ].join('')

    /** Marker for the one stylesheet this plugin installs and owns per `apply`. */
    const STYLE_SELECTOR = 'style[data-dsh-dual-balance="styles"]'
    /** Module-scope tag left behind by 0.1.0; clean it up when upgrading live. */
    const LEGACY_STYLE_SELECTOR = 'style[data-plugin-css="dsh-dual-balance/pill.css"]'
    /** Stable no-op used while an optional model directory is unavailable. */
    const NOOP_SUBSCRIBE = () => () => {}

    /**
     * One trigger-anchored dialog seat: open state, CSS anchor identity, and the
     * current official outside-pointer, outside-click, and Escape dismiss rules.
     * Implemented locally so the bundle depends only on React and React DOM.
     * @returns open state, refs, and the anchor name shared by trigger and panel.
     */
    function useStatDialog() {
      const [open, setOpen] = useState(false)
      const rootRef = useRef(null)
      const panelRef = useRef(null)
      const anchorName = `--dshdb-stat-${useId().replace(/[^\w-]/g, '')}`

      // Outside pointerdown closes; the portaled panel counts as inside. An
      // outside click also closes because keyboard activation of a sibling
      // trigger fires click without pointerdown; capture closes this dialog
      // before the sibling opens.
      useEffect(() => {
        if (!open) return undefined
        const closeOutside = (event) => {
          if (event.target instanceof Node
            && rootRef.current?.contains(event.target) !== true
            && panelRef.current?.contains(event.target) !== true) {
            setOpen(false)
          }
        }
        document.addEventListener('pointerdown', closeOutside)
        return () => { document.removeEventListener('pointerdown', closeOutside) }
      }, [open])

      useEffect(() => {
        if (!open) return undefined
        const onKeyDown = (event) => {
          if (event.key === 'Escape') setOpen(false)
        }
        const onClick = (event) => {
          if (event.target instanceof Node
            && rootRef.current?.contains(event.target) !== true
            && panelRef.current?.contains(event.target) !== true) {
            setOpen(false)
          }
        }
        document.addEventListener('keydown', onKeyDown)
        document.addEventListener('click', onClick, true)
        return () => {
          document.removeEventListener('keydown', onKeyDown)
          document.removeEventListener('click', onClick, true)
        }
      }, [open])

      return { open, setOpen, rootRef, panelRef, anchorName }
    }

    // ---- component ----------------------------------------------------------

    /** The band pill plus its official anchored detail dialog. */
    function DualBalance({ useProjection, modelStore }) {
      const [payload, setPayload] = useState(null)
      const [routeError, setRouteError] = useState(null)
      const { open, setOpen, rootRef, panelRef, anchorName } = useStatDialog()
      const alive = useRef(true)
      const modelSelection = useProjection('modelSelection')
      const subscribeModels = useCallback((listener) => (
        modelStore === undefined ? NOOP_SUBSCRIBE : modelStore.subscribe(listener)
      ), [modelStore])
      const readModels = useCallback(() => (
        modelStore === undefined ? undefined : modelStore.getSnapshot()
      ), [modelStore])
      const modelState = useSyncExternalStore(subscribeModels, readModels)

      const load = useCallback(async (force) => {
        try {
          const response = await fetch(force === true ? `${STATUS_ROUTE}?refresh=1` : STATUS_ROUTE, {
            cache: 'no-store',
            headers: { accept: 'application/json' },
          })
          if (!response.ok) {
            if (!alive.current) return
            setRouteError(`HTTP ${response.status}`)
            return
          }
          const body = await response.json()
          if (!alive.current) return
          if (body !== null && typeof body === 'object' && body.ok === true) {
            setPayload(body)
            setRouteError(null)
          } else {
            setRouteError(T.unavailable)
          }
        } catch (error) {
          if (!alive.current) return
          setRouteError(error instanceof Error ? error.message : String(error))
        }
      }, [])

      useEffect(() => {
        alive.current = true
        load(false)
        const timer = setInterval(() => load(false), POLL_MS)
        return () => {
          alive.current = false
          clearInterval(timer)
        }
      }, [load])

      // Opening the dialog is also the manual refresh: one gesture, fresh numbers.
      // Kept OUT of the setOpen updater — a side effect inside an updater can be
      // replayed or dropped, and a dropped clear is what left the pill faded.
      const toggle = useCallback(() => {
        const next = !open
        setOpen(next)
        if (next) load(true)
      }, [open, load])

      // Nothing to say before the first answer arrives — no placeholder flash.
      if (payload === null && routeError === null) return null

      const offline = payload === null
      const active = activeSourceFor(providerOf(modelState, modelSelection))
      const source = project(active, payload?.[active])
      const text = offline
        ? `${T.balance} ${T.unavailable}`
        : `${T.balance} ${source.text}`
      const headline = offline ? '—' : source.headline
      const failed = offline || source.failed === true

      /** The dialog body: the active source, then its concise value rows. */
      const rows = [[T.source, source.label]]
      if (offline) {
        rows.push([T.failed, String(routeError ?? '')])
      } else {
        for (const row of source.rows) rows.push(row)
        rows.push([T.updated, clockOf(payload.fetchedAt)])
      }

      const anchor = h(
        'button',
        {
          type: 'button',
          className: 'dshdb-pill',
          ...(failed ? { 'data-failed': 'true' } : null),
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          'aria-label': text,
          onClick: toggle,
        },
        h(WalletIcon, { size: 14 }),
        h('span', { className: 'dshdb-label' }, text),
      )

      return h(
        'span',
        { ref: rootRef, className: 'dshdb-anchor', style: { anchorName } },
        anchor,
        open
          ? createPortal(
            h(
              'div',
              {
                ref: panelRef,
                className: 'dshdb-panel',
                role: 'dialog',
                'aria-label': T.balance,
                style: { positionAnchor: anchorName },
              },
              h(
                'div',
                { className: 'dshdb-title' },
                h('span', { className: 'dshdb-title-label' }, h(WalletIcon, { size: 14 }), T.balance),
                h('span', { className: 'dshdb-title-value' }, headline),
              ),
              h('div', { className: 'dshdb-title-rule', 'aria-hidden': true }),
              h(
                'dl',
                { className: 'dshdb-details' },
                rows.flatMap(([term, value], index) => [
                  h('dt', { key: `term-${index}` }, term),
                  h('dd', { key: `value-${index}` }, value),
                ]),
              ),
            ),
            document.body,
          )
          : null,
      )
    }

    // ---- registration -------------------------------------------------------

    /** The slots service and the session's active model directory are all this half needs. */
    const inject = ['slots', 'modelDirectories']

    /**
     * Register the pill into the composer stats band, right after the official
     * `activity` (`order: 0`) and `usage` (`order: 1`) entries.
     * @param ctx - the client root context.
     */
    function apply(ctx) {
      // Factories stay free of side effects: install the stylesheet inside this
      // plugin's lifetime and remove it on unload or replacement. DSH no longer
      // evicts `<style data-plugin>` tags appended at module scope.
      ctx.effect(() => {
        if (typeof document === 'undefined') return undefined
        // Clean up a stale tag from an earlier activation, plus the module-scope
        // tag that 0.1.0 left behind under the old lifecycle.
        document.querySelector(STYLE_SELECTOR)?.remove()
        document.querySelector(LEGACY_STYLE_SELECTOR)?.remove()
        const tag = document.createElement('style')
        tag.dataset.dshDualBalance = 'styles'
        tag.dataset.plugin = 'dsh-dual-balance'
        tag.textContent = PILL_CSS
        document.head.appendChild(tag)
        return () => { tag.remove() }
      }, 'dsh-dual-balance: styles')

      const modelDirectories = ctx.get('modelDirectories')
      ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register(
        {
          name: 'conversation.composer.dock',
          id: 'dual-balance',
          order: 2,
          label: T.balance,
          inject: (sessionId) => {
            try {
              return { modelStore: modelDirectories?.directoryFor(sessionId)?.store }
            } catch {
              return { modelStore: undefined }
            }
          },
        },
        DualBalance,
      ))
    }

    exports.apply = apply
    exports.inject = inject
    // Test-only face: the pure presentation and source-selection helpers, so
    // `tests/client-smoke.mjs` can assert them without mounting React.
    exports.__internals = { amountOf, pickWallet, project, activeSourceFor, providerOf }
    return module.exports
  },
})
