---
name: verify
description: Run and verify Fortune Empire PWA from a fresh state like a real user before opening a PR.
---

# Verify

1. Run the deterministic verification entrypoint:
   ```bash
   bash scripts/check.sh
   ```
2. Start the production preview locally:
   ```bash
   npx vite preview --host 127.0.0.1 --port 4173
   ```
3. Verify the rendered entry and one negative/edge path:
   - Fetch `http://127.0.0.1:4173/fortune-empire/` (matching the built `VITE_BASE`) and verify HTTP 200 and root DOM (`#root` + `财富帝国`).
   - Verify corrupted save JSON import is safely rejected by `importSaveFromJson` without crashing the UI.
4. Stop the preview server and report exact commands and observed outputs.
