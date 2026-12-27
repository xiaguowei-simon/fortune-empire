# Code Review Standards

## Critical Failure Criteria (Block Merge)

1. Game rule corruption: negative player cash, duplicate GO salary, double rent deduction, illegal building outside even-build/inventory rules, bankrupt player taking turns, or deadlock in auction/debt/card chains.
2. AI cheating or stalling: AI inspecting future deck cards, manipulating dice RNG, or failing to produce a legal action in any active phase.
3. GitHub Pages subpath breakage: hardcoded root `/assets/` or `/icons/` paths causing 404 under `/fortune-empire/`.
4. Corrupted save crash: malformed or incompatible-version JSON crashing `importSaveFromJson` or auto-save recovery.

## Review Rules

- Every blocking finding must include exact `file:line` evidence.
- Skip formatting or type/test items already verified by `bash scripts/check.sh`.
- Limit optional style nits to at most 5 items.
