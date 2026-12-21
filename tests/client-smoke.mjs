/**
 * Client-half smoke test — no browser and no React render.
 *
 * Loads the shipped bundle's factory envelope with stub `window`, `react`,
 * and `react-dom` modules, then exercises the pure helpers behind the pill:
 * amount formatting, wallet choice, active API/account selection, concise
 * dialog rows, and every degradation path.
 * Run with `node tests/client-smoke.mjs`.
 */
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

/**
 * Pin the locale the bundle reads for its copy.
 *
 * Node 21+ exposes a real global `navigator`, so without this the suite takes
 * its wording from whatever machine runs it: it passes on a zh-CN host and
 * fails on an en-US one. Pinning is what makes the assertions mean something.
 * @param language - BCP 47 tag the bundle will read.
 */
function pinLocale(language) {
  Object.defineProperty(globalThis, 'navigator', {
    value: { language },
    configurable: true,
    writable: true,
  })
}

/**
 * Load the shipped bundle and hand back its registration envelope.
 * @param specifier - module specifier; a query string busts the ESM cache so a
 * second load re-reads the locale.
 * @returns the `window.__ModuleLoader__.load` handoff.
 */
async function loadBundle(specifier) {
  let handoff
  globalThis.window = { __ModuleLoader__: { load(value) { handoff = value } } }
  await import(specifier)
  assert.notEqual(handoff, undefined, 'the bundle must register via __ModuleLoader__.load')
  return handoff
}

/**
 * Every specifier the factory is allowed to require, in order.
 *
 * Both are frozen browser-module-table entries. Harness Client packages are
 * deliberately not required: their surfaces change between releases, and a
 * broken import takes the whole slot entry down with it.
 */
const EXPECTED_REQUIRES = ['react', 'react-dom']

/**
 * Materialize a handoff's factory with stub platform modules.
 * @param handoff - envelope from {@link loadBundle}.
 * @param seen - array collecting the required specifiers.
 * @returns the bundle's exported module object.
 */
function materialize(handoff, seen) {
  return handoff.factory(spec => {
    seen.push(spec)
    if (spec === 'react') {
      // The factory only destructures hooks and createElement; nothing renders.
      return {
        createElement: () => {},
        useCallback: () => {},
        useEffect: () => {},
        useId: () => ':r0:',
        useRef: () => {},
        useState: () => {},
        useSyncExternalStore: () => undefined,
      }
    }
    if (spec === 'react-dom') return { createPortal: () => {} }
    throw new Error(`unexpected require: ${spec}`)
  })
}

// ---- wiring (zh-CN) ------------------------------------------------------

pinLocale('zh-CN')
const handoff = await loadBundle('../lib/client.js')

assert.equal(handoff.id, 'dsh-dual-balance')
assert.equal(typeof handoff.factory, 'function')

const seen = []
const mod = materialize(handoff, seen)

// Only frozen-table modules may be required; no Harness Client package.
assert.deepEqual(seen, EXPECTED_REQUIRES)
assert.deepEqual(mod.inject, ['slots', 'modelDirectories'])
assert.equal(typeof mod.apply, 'function')

// ---- manifest and shipped-artifact guards --------------------------------

const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
const source = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8')

assert.equal(manifest.version, '0.2.0')
assert.equal(manifest.engines.dsh, '^0.3.0-rc.4')
assert.deepEqual(manifest.dsh.client.inject, [
  '@deepseek-ai/dsh-client-ui-conversation',
  '@deepseek-ai/dsh-client-ui-model-selection',
])
assert.doesNotMatch(source, /@deepseek-ai\/dsh-client-/, 'the client must not load a Harness Client package')
assert.doesNotMatch(source, /useAnchoredPosition/, 'the removed JS positioning primitive must not linger')

// ---- lifecycle: styles and slot registration are owned effects ------------

assert.equal(typeof globalThis.document, 'undefined', 'module materialization must not need a DOM')
{
  const legacy = { remove() { this.removed = true } }
  const appended = []
  globalThis.document = {
    querySelector(selector) {
      return selector === 'style[data-plugin-css="dsh-dual-balance/pill.css"]' ? legacy : null
    },
    createElement(tagName) {
      const node = {
        tagName,
        dataset: {},
        textContent: '',
        removed: 0,
        remove() {
          this.removed += 1
        },
      }
      return node
    },
    head: { appendChild(node) { appended.push(node) } },
  }
  const effectDisposers = []
  let registered
  const modelStore = {
    getSnapshot: () => ({ current: { provider: 'deepseek-account', model: 'deepseek-chat' } }),
    subscribe: () => () => {},
  }
  const modelDirectories = {
    directoryFor(sessionId) {
      assert.equal(sessionId, 'session-test')
      return { store: modelStore }
    },
  }
  const ctx = {
    effect(factory) {
      const dispose = factory()
      if (typeof dispose === 'function') effectDisposers.push(dispose)
      return dispose
    },
    get(name) {
      assert.equal(name, 'modelDirectories')
      return modelDirectories
    },
    slots: {
      inject(name, callback) {
        assert.equal(name, 'conversation.composer.dock')
        return callback()
      },
      register(options, component) {
        registered = { options, component }
        return () => {}
      },
    },
  }
  try {
    mod.apply(ctx)
    assert.equal(registered.options.name, 'conversation.composer.dock')
    assert.equal(registered.options.id, 'dual-balance')
    assert.equal(registered.options.order, 2)
    assert.equal(registered.options.label, '余额')
    assert.equal(typeof registered.component, 'function')
    assert.equal(registered.options.inject('session-test').modelStore, modelStore)
    assert.equal(legacy.removed, true, 'the 0.1.0 module-scope stylesheet is removed on upgrade')
    assert.equal(appended.length, 1)
    const [tag] = appended
    assert.equal(tag.tagName, 'style')
    assert.equal(tag.dataset.plugin, 'dsh-dual-balance')
    assert.equal(tag.dataset.dshDualBalance, 'styles')
    assert.match(tag.textContent, /\.dshdb-anchor\{/)
    assert.match(tag.textContent, /\.dshdb-panel\{/)
    assert.match(tag.textContent, /position-try-fallbacks:/)
    assert.match(tag.textContent, /@position-try --dshdb-stat-window/)
    assert.match(tag.textContent, /anchor\(left\)/)
    assert.equal(effectDisposers.length, 1, 'styles are installed as one owned effect')
    effectDisposers[0]()
    assert.equal(tag.removed, 1, 'disposing the effect removes the stylesheet')
  } finally {
    delete globalThis.document
  }
}

const { amountOf, pickWallet, project, activeSourceFor, providerOf } = mod.__internals

// ---- amounts -------------------------------------------------------------

assert.equal(amountOf('15.34571394'), '15.35')
assert.equal(amountOf('0'), '0.00')
assert.equal(amountOf(''), '—', 'an absent amount is a dash, never 0')
assert.equal(amountOf(null), '—')
assert.equal(amountOf('nope'), '—')

// ---- wallet choice -------------------------------------------------------

assert.equal(pickWallet([]), null)
assert.equal(pickWallet(null), null)
assert.equal(pickWallet([{ currency: 'USD', balance: '99' }, { currency: 'CNY', balance: '1' }]).currency, 'CNY')
assert.equal(pickWallet([{ currency: 'USD', balance: '99' }, { currency: 'EUR', balance: '1' }]).currency, 'USD')

// ---- active source follows the model provider -----------------------------

assert.equal(activeSourceFor('deepseek-account'), 'account')
assert.equal(activeSourceFor('deepseek-official'), 'api')
assert.equal(activeSourceFor('another-provider'), 'api')
assert.equal(activeSourceFor(undefined), 'api', 'unknown routes fall back to the API wallet')

assert.equal(providerOf(
  { current: { provider: 'deepseek-account' } },
  { next: { provider: 'deepseek-official' }, lastUsed: null },
), 'deepseek-account', 'the live model directory wins and covers blank sessions')
assert.equal(providerOf(undefined, { next: null, lastUsed: { provider: 'deepseek-account' } }), 'deepseek-account')
assert.equal(providerOf(undefined, undefined), undefined)

// ---- concise projection of the active source ------------------------------

const account = {
  state: 'ready',
  wallets: [{ currency: 'CNY', balance: '13.7798513800000000' }],
  bonusWallets: [{ currency: 'CNY', balance: '1.5658625600000000' }],
}
const apiReady = total => ({
  state: 'ready',
  isAvailable: true,
  infos: [{ currency: 'CNY', totalBalance: total, grantedBalance: '1.56', toppedUpBalance: '13.77' }],
})

const accountFace = project('account', account)
assert.equal(accountFace.label, '账号')
assert.equal(accountFace.text, '¥15.35')
assert.equal(accountFace.headline, '¥15.35')
assert.equal(accountFace.failed, false)
assert.deepEqual(accountFace.rows, [
  ['充值', '¥13.78'],
  ['赠送', '¥1.57'],
], 'the concise dialog breaks the headline into recharge and bonus')

const apiFace = project('api', apiReady('15.34'))
assert.equal(apiFace.label, 'API')
assert.equal(apiFace.text, '¥15.34')
assert.equal(apiFace.headline, '¥15.34')
assert.deepEqual(apiFace.rows, [
  ['充值', '¥13.77'],
  ['赠送', '¥1.56'],
])

// Extra currencies stay readable as one compact row each.
const multi = project('api', {
  state: 'ready',
  infos: [
    { currency: 'USD', totalBalance: '99', grantedBalance: '0', toppedUpBalance: '99' },
    { currency: 'CNY', totalBalance: '15.34', grantedBalance: '1.56', toppedUpBalance: '13.77' },
  ],
})
assert.equal(multi.text, '¥15.34')
assert.deepEqual(multi.rows, [
  ['充值', '¥13.77'],
  ['赠送', '¥1.56'],
  ['USD', '$99.00'],
])

// A bonus-only account still has a total instead of disappearing.
assert.equal(project('account', {
  state: 'ready',
  wallets: [],
  bonusWallets: [{ currency: 'CNY', balance: '2' }],
}).text, '¥2.00')

assert.equal(project('account', { state: 'signed-out' }).text, '未登录')
assert.equal(project('account', { state: 'signed-out' }).headline, '未登录')
assert.deepEqual(project('account', { state: 'signed-out' }).rows, [])
assert.equal(project('account', { state: 'signed-out' }).failed, false, 'signed out is a state, not a failure')
assert.equal(project('account', undefined).text, '不可用')
assert.equal(project('api', { state: 'no-key' }).text, '未配置')
assert.equal(project('api', { state: 'no-key' }).failed, false)
assert.equal(project('api', { state: 'unavailable' }).text, '不支持')

const failed = project('api', { state: 'error', message: 'HTTP 401' })
assert.equal(failed.text, '读取失败')
assert.equal(failed.headline, '读取失败')
assert.deepEqual(failed.rows, [['读取失败', 'HTTP 401']])
assert.equal(failed.failed, true, 'a failure is the only thing that leaves the band ink')

// ---- a kept-over reading carries its warning ------------------------------

const stale = project('api', { ...apiReady('15.34'), stale: true, error: 'network down' })
assert.equal(stale.text, '¥15.34 ⚠', 'a frozen number is marked on the pill')
assert.equal(stale.headline, '¥15.34')
assert.deepEqual(stale.rows.at(-1), ['上次成功数据', 'network down'])
assert.equal(stale.failed, false, 'stale is not a failure face')

// ---- the English dictionary, for a non-zh host ---------------------------

pinLocale('en-US')
const enSeen = []
const en = materialize(await loadBundle('../lib/client.js?locale=en'), enSeen)
assert.deepEqual(enSeen, EXPECTED_REQUIRES, 'the required specifiers must not depend on locale')
assert.equal(en.__internals.providerOf({ current: { provider: 'deepseek-account' } }, undefined), 'deepseek-account')
assert.equal(en.__internals.project('api', { state: 'signed-out' }).text, 'signed out')
assert.equal(en.__internals.project('account', { state: 'signed-out' }).text, 'signed out')
assert.equal(en.__internals.project('api', { state: 'no-key' }).text, 'not configured')
assert.equal(en.__internals.project('api', { state: 'error', message: 'HTTP 401' }).text, 'read failed')
assert.deepEqual(
  en.__internals.project('account', account).rows,
  [['Topped up', '¥13.78'], ['Bonus', '¥1.57']],
)

console.log('client-smoke: all assertions passed (zh-CN and en-US)')
