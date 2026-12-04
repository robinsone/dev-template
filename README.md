# Omarchy development template

Use this repository as a GitHub template, then initialize the clone for the project you want to build.

## Create a project

1. Select **Use this template** on GitHub.
2. Clone the new repository.
3. Run `pnpm run init`.
4. Follow the prompts to choose the project name and optional features.

For a non-interactive run, pass `--name`, `--features`, and `--yes`:

```sh
pnpm run init -- --name my-app --features nuxt,pwa,supabase,docs --yes
```

Use `--features none` to keep the base project. Use `--dry-run` to inspect a selection without writing files.

The initializer generates `package.json`, `mise.toml`, documentation for AI tools, CI, and only the selected application areas. It then removes the template initializer and its sources.

## Available features

- `nuxt`: Nuxt application in `apps/web`
- `pwa`: PWA support for Nuxt
- `astro`: Astro site in `apps/site`
- `supabase`: local database setup in `supabase`
- `rust`: Rust workspace in `crates/app`
- `docs`: operational documentation in `docs`

`pwa` requires `nuxt`.

## Validate the template

```sh
node --test scripts/init.test.mjs
node scripts/init.mjs --help
```
