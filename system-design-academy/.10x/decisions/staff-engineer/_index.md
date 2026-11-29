# Staff Engineer Decisions Index

## Role Charter
Maintain codebase standards, TypeScript strictness, lint hygiene, backward compatibility, and clean cross-cutting patterns.

## Cross-Cutting Principles
- `[DISCOVERED]` **Compiler strictness (`tsconfig.app.json`):** `verbatimModuleSyntax: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `erasableSyntaxOnly: true`, `noFallthroughCasesInSwitch: true`.
- `[DISCOVERED]` **Oxlint hygiene (`.oxlintrc.json`):** `react/rules-of-hooks: error`, `react/only-export-components: warn`. Keep `.tsx` component files free of non-component runtime exports where possible.
- **Caller-safe API evolution:** Never break existing signatures when extending (`problemById`, `submit`).

## Active Features
| Feature | Status | Link |
|---|---|---|
| `platform-expansion` | Active (M1) | [platform-expansion.md](./platform-expansion.md) |
