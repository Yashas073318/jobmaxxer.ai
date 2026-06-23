# Rules — layered cascade

These rules load every session and are **always-follow**. They are organized as a layered cascade, modeled on [affaan-m/ECC](https://github.com/affaan-m/ECC).

## Layers (general → specific)

```
rules/
├── common/             # language-agnostic baseline (applies everywhere)
│   ├── agents.md       # ⭐ model delegation & token-optimization policy
│   ├── coding-style.md
│   ├── patterns.md
│   ├── performance.md  # token economics
│   ├── security.md
│   ├── testing.md
│   └── git-workflow.md
├── typescript/         # extends common for TypeScript
│   ├── coding-style.md
│   ├── patterns.md
│   ├── security.md
│   └── testing.md
└── chrome-extension/   # domain layer for Manifest V3 extensions
    ├── security.md
    └── patterns.md
```

## Precedence
- **Specific overrides general.** On conflict, `chrome-extension/` and `typescript/` rules take precedence over `common/` — like CSS cascading or `.gitignore` layering.
- Language/domain files **extend** common via relative references rather than duplicating; each opens with an attribution line naming the common file it extends.

## Why this shape
- Small, single-topic files keep per-read token cost low (see `common/performance.md`).
- Never flatten the folders with `/*`: `common/` and the specific folders contain files with the **same names** (`security.md`, `testing.md`, …), so flattening would clobber them.

## Start here
Read **`common/agents.md`** first — it governs which model/agent handles which task.
