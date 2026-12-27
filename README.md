# 财富帝国 · Fortune Empire

> 一个纯前端、离线优先、完整可玩的经典地产交易桌游（大富翁 Monopoly 类）PWA。融合经典 40 格规则引擎、五级本地战略 AI、多人同屏、12 课零基础交互教学、15 讲策略学院、可检索规则百科与移动端单手交互体验。

---

## 1. 项目介绍

**《财富帝国 · Fortune Empire》** 旨在打造一款无需注册账号、无需后端服务器、无需任何付费 API 即可在桌面端与移动端离线畅玩的经典地产交易桌游应用。

- **视觉定位**：经典桌游质感（深海军蓝 + 翡翠绿 + 暖金色 + 米白地契）结合现代移动端 UI，兼顾桌游盘面沉浸感与手机单手操作效率。
- **核心亮点**：独立于 React 的纯 TypeScript 游戏状态机引擎、会算 ROI/防对手垄断/懂现金储备的五级本地 AI、以及面向完全零基础玩家的可操作教学棋盘。

---

## 2. 功能清单

- **完整 40 格原创棋盘**：22 块彩色普通地产（8 组经典配比）、4 座铁路车站、2 座公用事业、3 个机会格、3 个公益金格、2 个税费格、4 个角落格（起点/监狱/免费停车/前往监狱）。
- **多种游玩模式**：
  - 单人挑战 AI（1 人 + 1～5 AI）
  - 多人同屏对战（2～6 名真人轮流操作）
  - 混合对战（真人与 AI 自由组合，如 2 真人 + 2 AI）
  - 零基础 12 课交互教学模式
  - 策略训练模式（3 套内置残局实战演练）
- **完整经济与规则系统**：
  - 真实随机双骰、经过/停留起点领 $200、对子连掷、连续三次对子直接入狱
  - 原价购买、弃购/现金不足全员公开拍卖（永不卡死）
  - 普通地产/垄断双倍/房屋/酒店/铁路（25/50/100/200）/公用事业（×4 / ×10）精准租金结算
  - 房屋均衡建设、4 房升酒店、银行 32 栋房屋 & 12 座酒店库存限制、库存不足降级出售规则
  - 地产抵押与带息赎回（默认 10% 利息，有建筑组须先卖房）
  - 原子化玩家交易（资产/现金/出狱卡自由组合、垄断变化与抵押过户息实时预览、支持还价）
  - 两套各 16 张原创机会卡 & 公益金卡（洗牌循环、出狱卡保留、连锁深度防死循环保护）
  - 监狱探访与入狱区分（缴费 $50 / 出狱卡 / 最多 3 回合掷对子）
  - 统一资金账本、债务筹资、向对手/银行破产清算、提前按净资产结算与净值走势曲线
- **五级本地战略 AI（Level 1 ～ Level 5）**：本地计算、零作弊、实时展示决策思路。
- **零基础教学 + 规则百科 + 策略学院**：12 节可实操教学课、支持关键词即时搜索的规则百科（严格区分经典/家庭/扩展规则）、15 讲带数字案例的策略精讲。
- **存档、战绩、音效与离线 PWA**：自动存档（刷新恢复）、手动存档槽、JSON 导出/校验导入、个人长期胜率统计、Web Audio API 纯本地合成音效、Service Worker 离线缓存与更新提示。

---

## 3. 游戏规则

- **经典模式（默认）**：每人初始资金 `$1500`，经过或停留起点领取 `$200`，启用公开拍卖、玩家交易、32 房/12 酒店库存限制与标准监狱规则，关闭免费停车奖池。
- **可选家庭与扩展规则（休闲模式开局前可配）**：
  - 免费停车场税费奖池（默认关闭）
  - 自定义初始资金、经过起点奖励、回合上限（按净资产结算）
  - 快速开局模式（开局随机发 1 块起始地产）
- 应用内随时可通过顶部「查规则」或大厅「规则百科」按关键词检索全部细则。

---

## 4. 技术架构

| 层级 | 技术选型 | 说明 |
| --- | --- | --- |
| 视图层 | React 19 + TypeScript + CSS Modules | 桌面三栏布局 + 移动端双指缩放棋盘与底部安全区操作栏 |
| 引擎层 | 纯 TypeScript (`src/engine/`) | 独立于 React，严格 19 态回合状态机，所有操作经合法性校验 |
| AI 层 | 纯本地算法 (`src/ai/`) | 马尔可夫落点权重 + 颜色组 ROI + 现金安全垫 + 垄断防线 |
| 视觉与音频 | 原创 SVG 棋子/图标 + Web Audio API | 零外部图片与音频 CDN 依赖，完全支持离线运行 |
| 持久化与 PWA | `localStorage` + `manifest.webmanifest` + `sw.js` | 自动/手动存档、JSON 导入校验、主屏幕安装与离线启动 |
| 构建与测试 | Vite 6 + Vitest + `node:test` | 自动化单元测试、4-AI 压力测试与构建产物烟雾验收 |

---

## 5. Windows 本地运行步骤

1. 安装 [Node.js 20+](https://nodejs.org/)（自带 `npm`）与 [Git for Windows](https://git-scm.com/)。
2. 克隆或进入项目目录：
   ```powershell
   cd fortune-empire
   ```

## 6. npm 安装步骤

```powershell
npm install
```

## 7. 开发服务器启动方式

```powershell
npm run dev
```
启动后在浏览器访问终端提示的本地地址（通常为 `http://localhost:5173/`）。

## 8. 正式构建方式

```powershell
npm run build
npm run preview
```
如需测试 GitHub Pages 子目录路径构建：
```powershell
$env:VITE_BASE="/fortune-empire/"; npm run build
```

执行完整自动化质检（类型检查 + 单元测试 + 子路径构建 + 验收测试）：
```bash
bash scripts/check.sh
```

---

## 9. GitHub Pages 部署方式

项目已内置 `.github/workflows/deploy.yml`，支持全自动免费静态部署：

1. 将代码推送至 GitHub 仓库的 `main` 分支（默认账号：`xiaguowei-simon`）。
2. 打开仓库 `Settings → Pages`，将 `Build and deployment → Source` 设为 **GitHub Actions**。
3. 推送 `main` 分支后自动触发 `Deploy GitHub Pages` 工作流，构建时会自动注入 `VITE_BASE=/<仓库名>/`。
4. 部署完成后访问：`https://xiaguowei-simon.github.io/fortune-empire/`。

---

## 10. 手机安装方式（添加到主屏幕）

- **iPhone / iPad（Safari）**：打开部署后的网页 → 点击底部「分享」图标 → 选择「添加到主屏幕」→ 点击「添加」，即可获得接近原生的全屏离线桌游体验（已适配刘海屏、Dynamic Island 与底部安全区）。
- **Android（Chrome / Edge）**：打开网页后点击大厅右上角「安装到主屏幕」按钮，或从浏览器菜单选择「安装应用」。

---

## 11. 如何修改棋盘数据

所有 40 个棋盘格数据集中在 [`src/data/board.ts`](src/data/board.ts)：

- 修改 `BOARD_TILES` 数组中对应格子的 `name`、`shortName`、`purchasePrice`、`rentLevels`（长度为 6 的元组：`[基础, 1房, 2房, 3房, 4房, 酒店]`）、`houseCost`、`mortgageValue`、`description`。
- 修改颜色组主题色可在同一文件的 `COLOR_GROUP_META` 中调整。
- 修改后运行 `npm test` 会自动校验 40 格总数与各颜色组完整性。

---

## 12. 如何新增事件卡

- 机会卡位于 [`src/data/chanceCards.ts`](src/data/chanceCards.ts)，公益金卡位于 [`src/data/communityCards.ts`](src/data/communityCards.ts)。
- 按 `GameCard` 接口追加新对象即可，支持 11 种内建效果类型（`gain_cash`、`pay_cash`、`move_to`、`move_nearest_railroad`、`move_nearest_utility`、`move_back`、`go_to_jail`、`get_out_of_jail`、`repairs`、`pay_each_player`、`collect_from_each_player`）。

---

## 13. 如何调整 AI 难度

AI 逻辑完全解耦在 `src/ai/` 目录中：

- 颜色组战略权重与现金安全垫：[`src/ai/aiValuation.ts`](src/ai/aiValuation.ts)（修改 `COLOR_GROUP_STRATEGIC_SCORE` 或 `getDesiredCashReserve`）。
- 购房与拍卖出价上限：[`src/ai/aiDecision.ts`](src/ai/aiDecision.ts)。
- 交易接受阈值与主动发起策略：[`src/ai/aiTrade.ts`](src/ai/aiTrade.ts)。
- 留狱避险、建房优先级与房屋封锁策略：[`src/ai/aiStrategy.ts`](src/ai/aiStrategy.ts)。

---

## 14. 如何新增规则

1. 在 [`src/types/game.ts`](src/types/game.ts) 的 `GameRulesConfig` 中新增开关字段，并在 `DEFAULT_CLASSIC_RULES` 给定经典默认值（确保默认关闭非经典改动）。
2. 在 [`src/pages/SetupPage.tsx`](src/pages/SetupPage.tsx) 的「休闲模式」中暴露开局前选项（开局后保持只读）。
3. 在对应引擎模块（如 `src/engine/finance.ts`、`src/engine/rent.ts`、`src/engine/gameEngine.ts`）中实现逻辑，并在 `src/data/rules.ts` 规则百科中添加说明，同时补充 Vitest 自动化测试。

---

## 15. 后续多人联机扩展方案

纯静态 GitHub Pages 不包含常驻房间服务器，因此第一版不提供虚假在线房间，但已在 [`src/engine/syncAdapter.ts`](src/engine/syncAdapter.ts) 预留了标准网络同步抽象层 `GameSyncTransport`：

- 引擎采用纯函数式 `dispatchGameAction(state, action)` 架构，所有操作均可序列化为 `SyncEnvelope`（含 `roomId`、`sequence`、`senderId`、`action` 与 `checksum`）。
- 未来接入低成本或免费实时服务（如 **Supabase Realtime Broadcast**、**Cloudflare Durable Objects** 或 **WebRTC DataChannel**）时，仅需新增一个实现 `GameSyncTransport` 的 `RemoteSyncAdapter` 并在客户端做确定性种子同步或房主权威广播，无需重写棋盘逻辑与 UI。
