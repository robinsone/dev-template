# Cross-platform development template

Use this repository as a GitHub template, then initialize the clone for the project you want to build.

The template supports Linux, macOS, and Windows as host operating systems. Its checks and generated CI use the same platform-neutral commands on all three systems.

## Prerequisites

- Git
- mise
- pnpm

If you select Supabase, also install Docker or a compatible container runtime.

The commands in this guide work from PowerShell, Command Prompt, bash, zsh, and fish. Run each command as one line in your current shell.

## Create a project

1. Select **Use this template** on GitHub.
2. Clone the new repository.
3. Run `pnpm run init`.
4. Follow the prompts to choose the project name and optional features.

For a non-interactive run, pass `--name`, `--features`, and `--yes`:

```text
pnpm run init -- --name my-app --features nuxt,pwa,supabase,docs --yes
```

Use `--features none` to keep the base project. Use `--dry-run` to inspect a selection without writing files.

The initializer generates `package.json`, `mise.toml`, documentation for AI tools, CI, and only the selected application areas. It then removes the template initializer and its sources.

## Available features

- `nuxt`: Nuxt application with Nuxt UI in `apps/web`
- `pwa`: PWA support for Nuxt
- `astro`: Astro site in `apps/site`
- `supabase`: local database setup in `supabase`
- `rust`: Rust workspace in `crates/app`
- `docs`: operational documentation in `docs`

`pwa` requires `nuxt`.

## Validate the template

```text
node --test scripts/init.test.mjs
node scripts/init.mjs --help
```
