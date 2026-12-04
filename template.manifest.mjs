/**
 * @typedef {{
 *   from: string,
 *   to: string,
 *   render?: boolean
 * }} SourcePath
 *
 * @typedef {{
 *   source: string,
 *   target: string
 * }} PackageFragment
 *
 * @typedef {{
 *   name: string,
 *   run: string
 * }} Command
 *
 * @typedef {{
 *   id: string,
 *   label: string,
 *   description: string,
 *   default: boolean,
 *   dependencies: readonly string[],
 *   sourcePaths: readonly SourcePath[],
 *   packageFragments: readonly PackageFragment[],
 *   docs: {
 *     readme: readonly string[],
 *     agents: readonly string[],
 *     copilot: readonly string[]
 *   },
 *   tools: Readonly<Record<string, string>>,
 *   tasks: readonly Command[],
 *   ciCommands: readonly Command[],
 *   workspacePackages: readonly string[],
 *   layoutPaths: readonly string[]
 * }} Feature
 */

/** @type {Readonly<Record<string, never>>} */
const NO_TOOLS = Object.freeze({});

/** @type {Readonly<Command[]>} */
const NO_COMMANDS = Object.freeze([]);

/** @type {Readonly<{
 * sourcePaths: readonly SourcePath[],
 * packageFragment: string,
 * readmeFragment: string,
 * agentsFragment: string,
 * copilotFragment: string,
 * tools: Readonly<Record<string, string>>,
 * tasks: readonly Command[],
 * ciCommands: readonly Command[]
 *}>} */
export const common = Object.freeze({
  sourcePaths: Object.freeze([{ from: ".template/common/root", to: "." }]),
  packageFragment: ".template/common/package.json.fragment",
  readmeFragment: ".template/common/README.md.fragment",
  agentsFragment: ".template/common/AGENTS.md.fragment",
  copilotFragment: ".template/common/copilot-instructions.md.fragment",
  tools: Object.freeze({ node: "22", pnpm: "10" }),
  tasks: Object.freeze([
    { name: "check", run: "pnpm run check" },
    { name: "test", run: "pnpm run test" },
  ]),
  ciCommands: Object.freeze([
    { name: "Install Node dependencies", run: "pnpm install --no-frozen-lockfile" },
    { name: "Run static checks", run: "pnpm run check" },
    { name: "Run tests", run: "pnpm run test" },
  ]),
});

/** @type {Readonly<Record<string, Feature>>} */
export const features = Object.freeze({
  nuxt: Object.freeze({
    id: "nuxt",
    label: "Nuxt UI",
    description: "Nuxt application with Nuxt UI in apps/web",
    default: true,
    dependencies: Object.freeze([]),
    sourcePaths: Object.freeze([
      { from: ".template/nuxt/apps/web", to: "apps/web", render: true },
    ]),
    packageFragments: Object.freeze([
      { source: ".template/nuxt/package.json.fragment", target: "package.json" },
    ]),
    docs: Object.freeze({
      readme: Object.freeze([".template/nuxt/README.md.fragment"]),
      agents: Object.freeze([".template/nuxt/AGENTS.md.fragment"]),
      copilot: Object.freeze([".template/nuxt/copilot-instructions.md.fragment"]),
    }),
    tools: NO_TOOLS,
    tasks: NO_COMMANDS,
    ciCommands: Object.freeze([{ name: "Check Nuxt", run: "pnpm run check:web" }]),
    workspacePackages: Object.freeze(["apps/web"]),
    layoutPaths: Object.freeze(["apps/web"]),
  }),
  pwa: Object.freeze({
    id: "pwa",
    label: "Nuxt PWA",
    description: "Installable PWA support for the Nuxt application",
    default: true,
    dependencies: Object.freeze(["nuxt"]),
    sourcePaths: Object.freeze([
      {
        from: ".template/pwa/apps/web/nuxt.config.ts",
        to: "apps/web/nuxt.config.ts",
        render: true,
      },
      {
        from: ".template/pwa/apps/web/public/manifest.webmanifest",
        to: "apps/web/public/manifest.webmanifest",
        render: true,
      },
      {
        from: ".template/pwa/apps/web/public/icon.svg",
        to: "apps/web/public/icon.svg",
      },
    ]),
    packageFragments: Object.freeze([
      { source: ".template/pwa/package.json.fragment", target: "apps/web/package.json" },
    ]),
    docs: Object.freeze({
      readme: Object.freeze([".template/pwa/README.md.fragment"]),
      agents: Object.freeze([".template/pwa/AGENTS.md.fragment"]),
      copilot: Object.freeze([".template/pwa/copilot-instructions.md.fragment"]),
    }),
    tools: NO_TOOLS,
    tasks: NO_COMMANDS,
    ciCommands: NO_COMMANDS,
    workspacePackages: Object.freeze([]),
    layoutPaths: Object.freeze([
      "apps/web/public/manifest.webmanifest",
      "apps/web/public/icon.svg",
    ]),
  }),
  astro: Object.freeze({
    id: "astro",
    label: "Astro",
    description: "Astro site in apps/site",
    default: false,
    dependencies: Object.freeze([]),
    sourcePaths: Object.freeze([
      { from: ".template/astro/apps/site", to: "apps/site", render: true },
    ]),
    packageFragments: Object.freeze([
      { source: ".template/astro/package.json.fragment", target: "package.json" },
    ]),
    docs: Object.freeze({
      readme: Object.freeze([".template/astro/README.md.fragment"]),
      agents: Object.freeze([".template/astro/AGENTS.md.fragment"]),
      copilot: Object.freeze([".template/astro/copilot-instructions.md.fragment"]),
    }),
    tools: NO_TOOLS,
    tasks: NO_COMMANDS,
    ciCommands: Object.freeze([{ name: "Check Astro", run: "pnpm run check:site" }]),
    workspacePackages: Object.freeze(["apps/site"]),
    layoutPaths: Object.freeze(["apps/site"]),
  }),
  supabase: Object.freeze({
    id: "supabase",
    label: "Supabase",
    description: "Local database workflow in supabase",
    default: true,
    dependencies: Object.freeze([]),
    sourcePaths: Object.freeze([
      {
        from: ".template/supabase/supabase",
        to: "supabase",
        render: true,
      },
      { from: ".template/supabase/.env.example", to: ".env.example" },
    ]),
    packageFragments: Object.freeze([
      { source: ".template/supabase/package.json.fragment", target: "package.json" },
    ]),
    docs: Object.freeze({
      readme: Object.freeze([".template/supabase/README.md.fragment"]),
      agents: Object.freeze([".template/supabase/AGENTS.md.fragment"]),
      copilot: Object.freeze([".template/supabase/copilot-instructions.md.fragment"]),
    }),
    tools: Object.freeze({ "aqua:supabase/cli": "2" }),
    tasks: Object.freeze([
      { name: "db:start", run: "supabase start" },
      { name: "db:stop", run: "supabase stop" },
    ]),
    ciCommands: Object.freeze([{ name: "Validate Supabase CLI", run: "supabase --version" }]),
    workspacePackages: Object.freeze([]),
    layoutPaths: Object.freeze(["supabase", ".env.example"]),
  }),
  rust: Object.freeze({
    id: "rust",
    label: "Rust",
    description: "Rust application in crates/app",
    default: false,
    dependencies: Object.freeze([]),
    sourcePaths: Object.freeze([
      { from: ".template/rust/Cargo.toml", to: "Cargo.toml" },
      { from: ".template/rust/crates/app", to: "crates/app" },
    ]),
    packageFragments: Object.freeze([]),
    docs: Object.freeze({
      readme: Object.freeze([".template/rust/README.md.fragment"]),
      agents: Object.freeze([".template/rust/AGENTS.md.fragment"]),
      copilot: Object.freeze([".template/rust/copilot-instructions.md.fragment"]),
    }),
    tools: Object.freeze({ rust: "1" }),
    tasks: Object.freeze([
      { name: "rust:check", run: "cargo check --workspace" },
      { name: "rust:test", run: "cargo test --workspace" },
    ]),
    ciCommands: Object.freeze([
      { name: "Check Rust formatting", run: "cargo fmt --all -- --check" },
      { name: "Test Rust", run: "cargo test --workspace" },
    ]),
    workspacePackages: Object.freeze([]),
    layoutPaths: Object.freeze(["crates/app", "Cargo.toml"]),
  }),
  docs: Object.freeze({
    id: "docs",
    label: "Documentation",
    description: "Operational project documentation in docs",
    default: true,
    dependencies: Object.freeze([]),
    sourcePaths: Object.freeze([{ from: ".template/docs/docs", to: "docs" }]),
    packageFragments: Object.freeze([]),
    docs: Object.freeze({
      readme: Object.freeze([".template/docs/README.md.fragment"]),
      agents: Object.freeze([".template/docs/AGENTS.md.fragment"]),
      copilot: Object.freeze([".template/docs/copilot-instructions.md.fragment"]),
    }),
    tools: NO_TOOLS,
    tasks: NO_COMMANDS,
    ciCommands: NO_COMMANDS,
    workspacePackages: Object.freeze([]),
    layoutPaths: Object.freeze(["docs"]),
  }),
});

export const featureIds = Object.freeze(Object.keys(features));

export const defaultFeatureIds = Object.freeze(
  featureIds.filter((id) => features[id].default),
);
