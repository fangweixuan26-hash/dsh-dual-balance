<div align="center">
  <img src="assets/hero-banner.webp" alt="dsh-dual-balance — 余额，只显示你正在用的那一个。" width="100%">
</div>

<p align="center">
  <a href="README.en.md"><b>English</b></a> &nbsp;·&nbsp;
  <a href="#安装">安装</a> &nbsp;·&nbsp;
  <a href="#来源如何选择">来源</a> &nbsp;·&nbsp;
  <a href="#状态与文案">状态</a> &nbsp;·&nbsp;
  <a href="#常见问题">FAQ</a>
</p>

<p align="center">
  <a href="CHANGELOG.md"><img alt="version 0.2.0" src="https://img.shields.io/badge/version-0.2.0-4d6bfe?style=flat-square&labelColor=0a0a0a"></a>
  <a href="package.json"><img alt="DSH ^0.3.0-rc.4" src="https://img.shields.io/badge/DSH-%5E0.3.0--rc.4-6799fe?style=flat-square&labelColor=0a0a0a"></a>
  <a href="package.json"><img alt="Node 24.22.3 or newer" src="https://img.shields.io/badge/Node-24.22.3%2B-4d6bfe?style=flat-square&labelColor=0a0a0a"></a>
  <a href="LICENSE"><img alt="license MIT" src="https://img.shields.io/badge/license-MIT-4d6bfe?style=flat-square&labelColor=0a0a0a"></a>
  <img alt="zero runtime dependencies" src="https://img.shields.io/badge/deps-0-4d6bfe?style=flat-square&labelColor=0a0a0a">
</p>

> [!NOTE]
> **v0.2.0 · 适配 DSH `0.3.0-rc.4`**<br>
> 弹层改用 CSS Anchor Positioning，不再加载任何 Harness Client 包；余额来源跟随当前模型，面板文案精简到必要几行。完整变更见 [CHANGELOG.md](CHANGELOG.md)。

---

<sub>01 · THE IDEA</sub>

## 余额只显示正在用的那一个

DSH 里有两个钱包：**登录账号的 Platform 钱包**，和 **`DEEPSEEK_API_KEY` 的 API 钱包**。
`dsh-dual-balance` 两个都接上，却只把**当前正在用的那一个**放上状态栏。

| 当前模型来源 | 显示 | 数据 |
| :--- | :--- | :--- |
| `deepseek-account` | **账号余额** | `normal_wallets` 充值 + `bonus_wallets` 赠送，标题为合计 |
| 其它 provider，包括 `deepseek-official` | **API 余额** | `GET https://api.deepseek.com/user/balance` |

药丸永远是一句 `余额 ¥8.81`；点开只有几行必要信息，和官方统计药丸待在同一行、同一种安静的墨色。切换模型来源，它会跟着变。

<p align="center">
  <img src="assets/status-band.webp" alt="DSH 0.3.0-rc.4 真实统计带：官方轮次、缓存、余额与上下文环排在同一行" width="100%">
</p>
<p align="center"><sub>真实界面 · DSH 0.3.0-rc.4 Desktop · 深色主题 · 仅裁切与排版</sub></p>

---

<sub>02 · THE EXPERIENCE</sub>

## 点开也只有必要的几行

当前使用什么来源、主币种的充值和赠送各是多少、什么时候更新的 —— 就这些。没有两套数字并排，也没有解释性长句。

<p align="center">
  <img src="assets/balance-dialog.webp" alt="余额面板：余额 ¥8.81，当前使用 API，充值 ¥8.81，赠送 ¥0.00，更新于 15:51" width="100%">
</p>
<p align="center"><sub>真实界面 · 点开药丸后的余额面板 · 打开即刷新</sub></p>

| 行 | 含义 |
| :--- | :--- |
| **当前使用** | 本次余额来自 `API` 还是 `账号`，由当前会话的模型来源决定 |
| **充值** | 当前来源、主币种的充值余额 |
| **赠送** | 当前来源、主币种的赠送余额 |
| **更新于** | 本次读取时间；每次打开面板都会强制刷新 |

主币种优先 `CNY`，否则取绝对值最大的币种；其它币种各显示一行。读取失败会保留上次成功值并标 `⚠`，不会伪造成 `0`。

---

<sub>03 · INSTALL</sub>

## 安装

要求 **DSH `^0.3.0-rc.4`**（当前运行版 `0.3.0-rc.4`）、**Node `^24.22.3 || >=26.13.1`**。
包内自带预构建的 `lib/`，没有安装构建步骤，也没有 npm 运行时依赖。

**从 GitHub 安装**

```bash
dsh plugin --profile web add github:fangweixuan26-hash/dsh-dual-balance
```

**从本地目录安装**（开发时改源码即生效）

```bash
dsh plugin --profile web add /path/to/dsh-dual-balance
```

**Desktop 客户端**把 `--profile` 换成桌面版 profile 名（本机为 `desktop`）。安装后在 **插件** 页应看到 `dsh-dual-balance`；若界面没变化，刷新一次页面。

```bash
# 卸载
dsh plugin --profile web remove dsh-dual-balance
```

---

<sub>04 · SOURCE</sub>

## 来源如何选择

插件读取当前会话的实时模型选择（`modelDirectories` 的 `current.provider`，回退到 `useProjection('modelSelection')`）：

- **provider 为 `deepseek-account`** → 账号钱包：`normal_wallets`（充值）+ `bonus_wallets`（赠送），标题余额为两者合计；
- **其它 provider**（包括 `deepseek-official`）→ `DEEPSEEK_API_KEY` 的官方余额。

面板里的 **当前使用** 一行会写明本次展示的是「账号」还是「API」。切换模型的 provider 后，药丸和面板会跟着更新；空会话也能从模型目录的默认选择得到正确来源。

> 本插件面向 DSH 的 DeepSeek 账号 / DeepSeek API 两条路由；非 DeepSeek provider 仍按 API Key 余额显示。

---

<sub>05 · STATES</sub>

## 状态与文案

| 状态 | 药丸 |
| :--- | :--- |
| 正常 | `余额 ¥8.81` |
| 当前使用账号，但 DSH 未登录 | `余额 未登录` |
| 当前使用账号，但宿主没有 `deepseekAccount` | `余额 不支持` |
| 当前使用 API，但未配置 `DEEPSEEK_API_KEY` | `余额 未配置` |
| 请求失败 | `余额 读取失败`（错误色），面板给出原因 |
| 本机路由不可达 | `余额 不可用` |
| 读取失败但有上次成功值 | `余额 ¥8.81 ⚠`，面板标注「上次成功数据 + 原因」 |
| 未登录 / 无 Key / 不支持 | **不**用旧值兜底 —— 这些是真实状态，不是故障 |

空闲 60 秒自动刷新一次；点击药丸打开面板时强制刷新一次。文案跟随浏览器语言：`zh-*` 为中文，其余为英文。

---

<sub>06 · VERIFIED</sub>

## 兼容性与实测

- **DSH `0.3.0-rc.4` + Desktop（Windows）**：真机验证药丸渲染、当前 provider 为 `deepseek-official` 时显示 API 余额、简洁面板、手动刷新、外部点击与 Esc 关闭。
- `deepseek-account` 来源切换与失败 / 降级分支由 smoke tests 覆盖；浅色主题未做目测，样式全部走官方主题 token。
- `npm test` 在默认 Node 与 DSH 自带的 Node 24.22.3 上全部通过；`node --check`、`git diff --check` 通过。
- 只读状态路由沿用 DSH 0.3 的默认鉴权（`webServer` 默认 `auth: 'required'`），由页面同源 `fetch` 携带会话凭据访问。

---

<details>
<summary><b>工程细节 · Engineering notes</b></summary>

### 两半

- **Host** — [lib/index.js](lib/index.js)：零 import 的函数插件。`inject: ['credentials', 'webServer']`；注册 `GET /api/dsh-dual-balance/status`；`deepseekAccount` 通过 `ctx.get` 按需读取，缺席时报 `unavailable`；两个钱包并发读取，60 秒缓存 + 在途请求共享，每个来源独立 stale-while-error。
- **Client** — [lib/client.js](lib/client.js)：`window.__ModuleLoader__.load({ id, factory })` 信封，只 `require('react')` 与 `require('react-dom')`；运行期 `inject: ['slots', 'modelDirectories']`；注册到 `conversation.composer.dock`（`id: 'dual-balance'`、`order: 2`，排在官方 `activity` 0、`usage` 1 之后）。
- **Manifest** — [package.json](package.json)：`engines.dsh: ^0.3.0-rc.4`；`engines.node: ^24.22.3 || >=26.13.1`；`dsh.client.inject` 只作激活排序，列出 conversation 与 model-selection。

### DSH 0.3 适配要点

- DSH 0.3 移除了 `useAnchoredPosition`；弹层改用当前官方的 **CSS Anchor Positioning** 做法：唯一 `anchor-name`、面板 `position-anchor`、`@position-try` 视口回退、滚动与最大高度规则。
- 不加载任何 `@deepseek-ai/dsh-client-*` 模块；外部点击 / 外部 click / Escape 关闭逻辑本地实现，避免 Harness Client 包变化再次拖垮 slot entry。
- 样式表在 `apply` 中用 `ctx.effect` 安装，并在卸载 / 替换时移除；同时清理 0.1.0 遗留的模块级 `<style>`。
- `response.ok` 在 JSON 解析前检查：被鉴权拒绝的路由会显示 `HTTP <status>`，而不是 JSON 解析错误。

### 文件结构

```text
dsh-dual-balance/
├─ lib/index.js            Host 半区：只读状态路由、缓存与降级
├─ lib/client.js           Client 半区：药丸、选择来源、CSS 锚定面板
├─ cordis.patch.yml        bundle 插入行
├─ package.json            manifest / engines
├─ tests/host-smoke.mjs    Host 行为测试
├─ tests/client-smoke.mjs  Client 纯函数与生命周期测试
├─ assets/                 README 视觉资源（Hero / 真实界面 / 面板）
└─ CHANGELOG.md
```

### 开发与测试

```bash
npm test
# 等价于：
node tests/host-smoke.mjs
node tests/client-smoke.mjs
```

两个测试都是零依赖纯 Node 脚本，直接加载仓库里实际发布的 `lib/` 产物；CI 在 Node 24.22.3 与 26.13.1 上运行，并单独校验提交产物能解析。`lib/` 必须保持提交 —— `dsh plugin add github:...` 不会在安装时构建。

</details>

---

## 常见问题

**为什么现在只看到一个余额？**

状态栏按当前会话的模型来源显示：`deepseek-account` 显示账号余额，其它 provider（如 `deepseek-official`）显示 API Key 余额。面板的「当前使用」可以确认本次来源。

**怎么切换到另一个余额？**

在模型的 provider 选择里切换到对应来源的模型；插件跟随当前会话的模型选择实时更新。

**为什么面板里的「赠送」是 0？**

赠送额度用完了，充值余额不受影响。

**会泄露我的 Key 吗？**

不会。API Key 与账号凭证只在 Host 进程内使用；浏览器只访问带鉴权的同源状态路由，只拿到数字、状态和错误文本。

**药丸颜色一直是灰的？**

说明当前来源读取失败或未配置；点开面板可以看到原因。正常状态是 tertiary 墨色，悬停或展开时变深。

---

<p align="center">
  <sub>非官方社区插件，与 DeepSeek 官方无隶属关系。<br>
  DeepSeek 与 DeepSeek Harness 名称及商标归其权利人所有。界面截图来自本机 DSH 0.3.0-rc.4 Desktop，经过裁切与排版；Hero 字体为 Montserrat / DM Sans（SIL OFL）。<br>
  <a href="LICENSE">MIT License</a> · <a href="CHANGELOG.md">Changelog</a> · <a href="README.en.md">English</a></sub>
</p>
