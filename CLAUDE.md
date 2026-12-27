# Fortune Empire · 工程验收约束

## 唯一验收命令

每次完成改动后运行以下命令，并确认返回退出码 `0`：

```bash
bash scripts/check.sh
```

## 项目隐性约束

1. **纯前端离线优先**：核心游戏引擎（`src/engine/`）、本地 AI（`src/ai/`）、音效与棋子 SVG 均不得依赖外部 API 或外部图片 CDN；所有存档与统计持久化在 `localStorage`。
2. **GitHub Pages 子路径**：构建使用 `VITE_BASE`（缺省 `./`，GitHub Pages 生产为 `/fortune-empire/`）；`index.html`、`manifest.webmanifest` 与 `sw.js` 中的资源引用保持相对路径 `./`，避免子目录 404。
3. **引擎与 UI 解耦**：`src/engine/` 内禁止引入 React，所有回合流转须经 `dispatchGameAction` 状态机校验，不得绕过状态机直接改写现金或地产归属。
4. **默认 GitHub 部署账号**：本仓所有 GitHub 推送、Pages 与 `CODEOWNERS` 均归属 `xiaguowei-simon`。
