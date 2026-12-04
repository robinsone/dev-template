# Template development instructions

Use `template.manifest.mjs` as the source of truth for feature IDs, dependencies, defaults, source paths, and generated composition.

Keep `scripts/init.mjs` on Node built-ins. Prefer registry data over feature-specific branches. Run `pnpm check` and `pnpm test` after changes. Do not initialize the template worktree.

Keep commands and generated guidance platform-neutral across Linux, macOS, and Windows.
