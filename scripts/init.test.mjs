import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const ROOT = dirname(fileURLToPath(new URL("../package.json", import.meta.url)));
const CI_OPERATING_SYSTEMS = ["ubuntu-latest", "macos-latest", "windows-latest"];
const FORMER_TEMPLATE_BRAND = ["Oma", "rchy"].join("");
const UNIX_PSEUDO_TTY_COMMAND = ["script", "-q"].join(" ");
const UNIX_NULL_DEVICE = ["", "dev", "null"].join("/");
const NUXT_COMPATIBILITY_DATE = "2026-06-30";
const NUXT_CONFIG_PATTERNS = [
  /@nuxt\/eslint/,
  /@nuxt\/ui/,
  /css: \['~\/assets\/css\/main\.css'\]/,
  /'no-unknown-classes': 'error'/,
  /'no-conflicting-classes': 'error'/,
  /'no-palette-colors': 'error'/,
  /routeRules:/,
  /prerender: true/,
  /commaDangle: 'never'/,
  /braceStyle: '1tbs'/,
];

async function copiedTemplate(t) {
  const parent = await mkdtemp(join(tmpdir(), "dev-template-"));
  const target = join(parent, "project");
  await cp(ROOT, target, {
    recursive: true,
    filter: (source) => !source.split(/[\\/]/).includes(".git"),
  });
  t.after(() => rm(parent, { recursive: true, force: true }));
  return target;
}

function initialize(root, ...arguments_) {
  return spawnSync(process.execPath, [join(root, "scripts/init.mjs"), ...arguments_], {
    cwd: root,
    encoding: "utf8",
  });
}

async function json(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

async function assertCiMatrix(path) {
  const workflow = await readFile(path, "utf8");
  const matrices = [...workflow.matchAll(/^\s+os: \[([^\]]+)\]$/gm)];
  assert.equal(matrices.length, 1, `${path} must define one runner OS matrix`);
  assert.deepEqual(
    matrices[0][1].split(",").map((value) => value.trim()),
    CI_OPERATING_SYSTEMS,
  );
  assert.match(workflow, /^\s+fail-fast: false$/m);
  assert.match(workflow, /^\s+runs-on: \$\{\{ matrix\.os \}\}$/m);
}

async function assertNuxtUiConfig(path, { pwa }) {
  const config = await readFile(path, "utf8");
  for (const pattern of NUXT_CONFIG_PATTERNS) {
    assert.match(config, pattern, `${path} is missing ${pattern}`);
  }
  assert.match(
    config,
    new RegExp(`compatibilityDate: '${NUXT_COMPATIBILITY_DATE}'`),
  );

  if (pwa) {
    assert.match(config, /@vite-pwa\/nuxt/);
    assert.match(config, /registerType: 'autoUpdate'/);
  } else {
    assert.doesNotMatch(config, /@vite-pwa\/nuxt/);
    assert.doesNotMatch(config, /\bpwa:/);
  }
}

async function assertNuxtUiApplication(root, { name, pwa }) {
  const webManifest = await json(join(root, "apps/web/package.json"));
  assert.equal(webManifest.name, `${name}-web`);
  assert.deepEqual(webManifest.dependencies, {
    "@iconify-json/lucide": "^1.2.161",
    "@iconify-json/simple-icons": "^1.2.104",
    "@nuxt/ui": "^4.13.1",
    nuxt: "^4.7.0",
    tailwindcss: "^4.3.5",
    ...(pwa ? { "@vite-pwa/nuxt": "^1.1.0" } : {}),
  });
  assert.deepEqual(webManifest.devDependencies, {
    "@nuxt/eslint": "^1.17.0",
    eslint: "^10.16.0",
    "eslint-plugin-better-tailwindcss": "^4.11.0",
    typescript: "^6.0.3",
    "vue-tsc": "^3.3.14",
  });
  assert.deepEqual(
    {
      dev: webManifest.scripts.dev,
      build: webManifest.scripts.build,
      preview: webManifest.scripts.preview,
      postinstall: webManifest.scripts.postinstall,
      lint: webManifest.scripts.lint,
      typecheck: webManifest.scripts.typecheck,
    },
    {
      dev: "nuxt dev",
      build: "nuxt build",
      preview: "nuxt preview",
      postinstall: "nuxt prepare",
      lint: "eslint .",
      typecheck: "nuxt typecheck",
    },
  );

  if (pwa) {
    assert.equal(webManifest.dependencies["@vite-pwa/nuxt"], "^1.1.0");
  } else {
    assert.ok(!webManifest.dependencies["@vite-pwa/nuxt"]);
  }

  for (const path of [
    "NOTICE.md",
    "app/app.vue",
    "app/app.config.ts",
    "app/assets/css/main.css",
    "app/pages/index.vue",
    "eslint.config.mjs",
    "tsconfig.json",
  ]) {
    await stat(join(root, "apps/web", path));
  }

  const css = await readFile(join(root, "apps/web/app/assets/css/main.css"), "utf8");
  assert.match(css, /@import "tailwindcss";/);
  assert.match(css, /@import "@nuxt\/ui";/);

  const app = await readFile(join(root, "apps/web/app/app.vue"), "utf8");
  assert.match(app, /<UApp>/);
  assert.match(app, /<UHeader>/);
  assert.match(app, /<NuxtPage \/>/);
  assert.doesNotMatch(app, /TemplateMenu|AppLogo|ui\.nuxt\.com|github\.com/);

  const page = await readFile(join(root, "apps/web/app/pages/index.vue"), "utf8");
  assert.match(page, /Nuxt UI installed/);
  assert.match(page, /<UCard(?:\s|>)/);
  assert.doesNotMatch(page, /TemplateMenu|AppLogo|ui\.nuxt\.com|github\.com/);

  const appConfig = await readFile(join(root, "apps/web/app/app.config.ts"), "utf8");
  assert.match(appConfig, /primary: 'green'/);
  assert.match(appConfig, /neutral: 'slate'/);

  const eslintConfig = await readFile(join(root, "apps/web/eslint.config.mjs"), "utf8");
  assert.match(eslintConfig, /\.nuxt\/eslint\.config\.mjs/);

  await assertNuxtUiConfig(join(root, "apps/web/nuxt.config.ts"), { pwa });

  const rootManifest = await json(join(root, "package.json"));
  assert.equal(
    rootManifest.scripts["check:web"],
    'pnpm --dir apps/web run "/^(lint|typecheck)$/"',
  );

  for (const path of ["README.md", "AGENTS.md", ".github/copilot-instructions.md"]) {
    const guidance = await readFile(join(root, path), "utf8");
    assert.match(guidance, /Nuxt UI/);
    for (const target of [
      "apps/web/app/pages",
      "apps/web/app/components",
      "apps/web/app/assets/css",
      "apps/web/app/app.config.ts",
    ]) {
      assert.match(guidance, new RegExp(target.replaceAll(".", "\\.")));
    }
  }
}

test("common root only contains generated support files", async (t) => {
  const root = await copiedTemplate(t);
  await stat(join(root, ".template/common/root/scripts/check.mjs"));
  await stat(join(root, ".template/common/root/tests/project.test.mjs"));
  await assert.rejects(
    stat(join(root, ".template/common/root/.editorconfig")),
    /ENOENT/,
  );
  await assert.rejects(stat(join(root, ".template/common/root/.gitignore")), /ENOENT/);
  await assert.rejects(stat(join(root, ".template/common/root/renovate.json")), /ENOENT/);
  await assert.rejects(
    stat(join(root, ".template/common/root/.github/workflows/renovate.yml")),
    /ENOENT/,
  );
});

test("template CI uses the supported operating system matrix", async () => {
  const workflowPath = join(ROOT, ".github/workflows/ci.yml");
  await assertCiMatrix(workflowPath);
  const workflow = await readFile(workflowPath, "utf8");
  assert.match(workflow, /branches: \[main\]/);
  assert.doesNotMatch(workflow, /template\/implementation/);
});

test("Renovate custom managers can still update generated action tags", async () => {
  const renovate = await json(join(ROOT, "renovate.json"));
  const initializer = await readFile(join(ROOT, "scripts/init.mjs"), "utf8");
  const managers = renovate.customManagers.filter(
    (manager) => manager.managerFilePatterns?.[0] === "/^scripts/init\\.mjs$/",
  );

  assert.equal(managers.length, 2);
  for (const manager of managers) {
    assert.ok(
      manager.matchStrings.some((pattern) => new RegExp(pattern).test(initializer)),
      `No initializer action matched ${manager.matchStrings.join(", ")}`,
    );
  }
});

test("PWA Nuxt config retains the Nuxt UI base settings", async () => {
  const base = join(ROOT, ".template/nuxt/apps/web/nuxt.config.ts");
  const pwa = join(ROOT, ".template/pwa/apps/web/nuxt.config.ts");
  await assertNuxtUiConfig(base, { pwa: false });
  await assertNuxtUiConfig(pwa, { pwa: true });
});

test("initializes Nuxt, PWA, Supabase, and docs in a copied template", async (t) => {
  const root = await copiedTemplate(t);
  const result = initialize(
    root,
    "--name",
    "nuxt-app",
    "--features",
    "nuxt,pwa,supabase,docs",
    "--yes",
  );
  assert.equal(result.status, 0, result.stderr);

  const manifest = await json(join(root, "package.json"));
  assert.equal(manifest.name, "nuxt-app");
  assert.deepEqual(manifest.workspaces, ["apps/web"]);
  assert.ok(manifest.scripts["check:web"]);
  assert.ok(!manifest.scripts["check:site"]);
  assert.equal(manifest.dependencies["@supabase/supabase-js"], "^2.0.0");

  await assertNuxtUiApplication(root, { name: "nuxt-app", pwa: true });
  await stat(join(root, "apps/web/public/manifest.webmanifest"));
  await stat(join(root, "supabase/migrations/20260101000000_create_profiles.sql"));
  await stat(join(root, ".env.example"));
  await stat(join(root, "docs/workflow.md"));
  await stat(join(root, ".editorconfig"));
  await stat(join(root, ".gitattributes"));
  await stat(join(root, ".gitignore"));
  await stat(join(root, "renovate.json"));
  await stat(join(root, ".github/workflows/renovate.yml"));

  await assert.rejects(stat(join(root, "apps/site")), /ENOENT/);
  await assert.rejects(stat(join(root, "crates/app")), /ENOENT/);
  await assert.rejects(stat(join(root, ".template")), /ENOENT/);
  await assert.rejects(stat(join(root, "scripts/init.mjs")), /ENOENT/);
  await assert.rejects(stat(join(root, "scripts/init.test.mjs")), /ENOENT/);

  const readme = await readFile(join(root, "README.md"), "utf8");
  assert.match(readme, /Nuxt/);
  assert.match(readme, /Supabase/);
  assert.doesNotMatch(readme, /apps\/site/);
  assert.doesNotMatch(readme, /crates\/app/);
  assert.match(readme, /Linux, macOS, and Windows/);
  assert.doesNotMatch(readme, new RegExp(FORMER_TEMPLATE_BRAND));

  const agents = await readFile(join(root, "AGENTS.md"), "utf8");
  assert.match(agents, /apps\/web/);
  assert.match(agents, /supabase\/migrations/);
  assert.doesNotMatch(agents, /apps\/site/);
  assert.doesNotMatch(agents, /crates\/app/);
  assert.doesNotMatch(agents, /^## Astro$/m);
  assert.doesNotMatch(agents, /^## Rust$/m);

  const ci = await readFile(join(root, ".github/workflows/ci.yml"), "utf8");
  assert.match(ci, /pnpm run check:web/);
  assert.match(ci, /supabase --version/);
  assert.doesNotMatch(ci, /check:site/);
  assert.doesNotMatch(ci, /cargo /);
  await assertCiMatrix(join(root, ".github/workflows/ci.yml"));

  const generatedCheck = spawnSync(process.execPath, ["scripts/check.mjs"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(generatedCheck.status, 0, generatedCheck.stderr);
  const generatedTests = spawnSync(process.execPath, ["--test", "tests/project.test.mjs"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(generatedTests.status, 0, generatedTests.stderr);
});

test("initializes Nuxt UI without PWA", async (t) => {
  const root = await copiedTemplate(t);
  const result = initialize(
    root,
    "--name",
    "nuxt-only",
    "--features",
    "nuxt",
    "--yes",
  );
  assert.equal(result.status, 0, result.stderr);

  assert.deepEqual((await json(join(root, "package.json"))).workspaces, ["apps/web"]);
  await assertNuxtUiApplication(root, { name: "nuxt-only", pwa: false });
  await assert.rejects(
    stat(join(root, "apps/web/public/manifest.webmanifest")),
    /ENOENT/,
  );
  await assert.rejects(stat(join(root, "apps/web/public/icon.svg")), /ENOENT/);

  const ci = await readFile(join(root, ".github/workflows/ci.yml"), "utf8");
  assert.match(ci, /pnpm run check:web/);
  await assertCiMatrix(join(root, ".github/workflows/ci.yml"));

  const generatedCheck = spawnSync(process.execPath, ["scripts/check.mjs"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(generatedCheck.status, 0, generatedCheck.stderr);
  const generatedTests = spawnSync(process.execPath, ["--test", "tests/project.test.mjs"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(generatedTests.status, 0, generatedTests.stderr);
});

test("rejects PWA without Nuxt without changing the template copy", async (t) => {
  const root = await copiedTemplate(t);
  const before = await readFile(join(root, "package.json"), "utf8");
  const result = initialize(root, "--name", "bad-pwa", "--features", "pwa", "--yes");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /pwa requires nuxt/);
  assert.equal(await readFile(join(root, "package.json"), "utf8"), before);
  await assert.rejects(stat(join(root, ".template-initialized.json")), /ENOENT/);
});

test("initializes Astro and Rust without JavaScript frameworks not selected", async (t) => {
  const root = await copiedTemplate(t);
  const result = initialize(
    root,
    "--name",
    "astro-rust",
    "--features",
    "astro,rust",
    "--yes",
  );
  assert.equal(result.status, 0, result.stderr);

  const manifest = await json(join(root, "package.json"));
  assert.deepEqual(manifest.workspaces, ["apps/site"]);
  assert.ok(manifest.scripts["check:site"]);
  assert.ok(!manifest.scripts["check:web"]);
  assert.deepEqual(
    (await json(join(root, "apps/site/package.json"))).dependencies,
    { astro: "^5.16.0" },
  );
  await stat(join(root, "crates/app/src/main.rs"));
  await stat(join(root, "Cargo.toml"));

  await assert.rejects(stat(join(root, "apps/web")), /ENOENT/);
  await assert.rejects(stat(join(root, "supabase")), /ENOENT/);
  await assert.rejects(stat(join(root, "docs")), /ENOENT/);
  await assert.rejects(stat(join(root, ".env.example")), /ENOENT/);

  const workspace = await readFile(join(root, "pnpm-workspace.yaml"), "utf8");
  assert.match(workspace, /apps\/site/);
  assert.doesNotMatch(workspace, /apps\/web/);

  const agents = await readFile(join(root, "AGENTS.md"), "utf8");
  assert.match(agents, /apps\/site/);
  assert.match(agents, /crates\/app/);
  assert.doesNotMatch(agents, /apps\/web/);
  assert.doesNotMatch(agents, /supabase\/migrations/);
  assert.doesNotMatch(agents, /^## Nuxt$/m);
  assert.doesNotMatch(agents, /^## PWA$/m);
  assert.doesNotMatch(agents, /^## Supabase$/m);

  const ci = await readFile(join(root, ".github/workflows/ci.yml"), "utf8");
  assert.match(ci, /pnpm run check:site/);
  assert.match(ci, /cargo test --workspace/);
  assert.doesNotMatch(ci, /check:web/);
  assert.doesNotMatch(ci, /supabase --version/);
  await assertCiMatrix(join(root, ".github/workflows/ci.yml"));

  const generatedCheck = spawnSync(process.execPath, ["scripts/check.mjs"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(generatedCheck.status, 0, generatedCheck.stderr);
  const generatedTests = spawnSync(process.execPath, ["--test", "tests/project.test.mjs"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(generatedTests.status, 0, generatedTests.stderr);
});

test("keeps the base project when every optional feature is off", async (t) => {
  const root = await copiedTemplate(t);
  const result = initialize(
    root,
    "--name",
    "base-project",
    "--features",
    "none",
    "--yes",
  );
  assert.equal(result.status, 0, result.stderr);

  const manifest = await json(join(root, "package.json"));
  assert.ok(!manifest.workspaces);
  await assert.rejects(stat(join(root, "pnpm-workspace.yaml")), /ENOENT/);
  await assert.rejects(stat(join(root, "apps")), /ENOENT/);
  await assert.rejects(stat(join(root, "supabase")), /ENOENT/);
  await assert.rejects(stat(join(root, "crates")), /ENOENT/);
  await assert.rejects(stat(join(root, "docs")), /ENOENT/);
  await stat(join(root, ".gitattributes"));
  const generatedCheck = spawnSync(process.execPath, ["scripts/check.mjs"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(generatedCheck.status, 0, generatedCheck.stderr);
  const generatedTests = spawnSync(process.execPath, ["--test", "tests/project.test.mjs"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(generatedTests.status, 0, generatedTests.stderr);
  await assertCiMatrix(join(root, ".github/workflows/ci.yml"));
  const agents = await readFile(join(root, "AGENTS.md"), "utf8");
  assert.doesNotMatch(
    agents,
    /^## (?:Nuxt|PWA|Astro|Supabase|Rust|Documentation)$/m,
  );
});

test("--yes uses defaults without an interactive prompt", async (t) => {
  const root = await copiedTemplate(t);
  const result = initialize(root, "--yes");
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /Project name \[/);
  assert.doesNotMatch(result.stdout, /Generate /);

  const marker = await json(join(root, ".template-initialized.json"));
  assert.deepEqual(marker.features, ["nuxt", "pwa", "supabase", "docs"]);
  assert.equal(marker.name, "project");
  assert.equal((await json(join(root, "package.json"))).name, "project");
  await stat(join(root, "apps/web"));
  await stat(join(root, "supabase"));
  await stat(join(root, "docs"));
});

test("tests and user-facing files contain no Unix-only commands", async () => {
  const testSource = await readFile(join(ROOT, "scripts/init.test.mjs"), "utf8");
  assert.equal(testSource.includes(UNIX_PSEUDO_TTY_COMMAND), false);
  assert.equal(testSource.includes(UNIX_NULL_DEVICE), false);

  for (const path of [
    "README.md",
    ".github/copilot-instructions.md",
    ".template/common/README.md.fragment",
    ".template/common/AGENTS.md.fragment",
    ".template/common/copilot-instructions.md.fragment",
  ]) {
    const text = await readFile(join(ROOT, path), "utf8");
    assert.equal(text.includes(FORMER_TEMPLATE_BRAND), false);
  }
});

test("preserves user files and refuses source-path collisions", async (t) => {
  const root = await copiedTemplate(t);
  await writeFile(join(root, "notes.txt"), "keep\n");
  const successful = initialize(
    root,
    "--name",
    "preserved",
    "--features",
    "none",
    "--yes",
  );
  assert.equal(successful.status, 0, successful.stderr);
  assert.equal(await readFile(join(root, "notes.txt"), "utf8"), "keep\n");

  const colliding = await copiedTemplate(t);
  await mkdir(join(colliding, "apps/site"), { recursive: true });
  await writeFile(join(colliding, "apps/site/user.txt"), "do not replace\n");
  const failed = initialize(
    colliding,
    "--name",
    "collision",
    "--features",
    "astro",
    "--yes",
  );
  assert.equal(failed.status, 2);
  assert.match(failed.stderr, /Refusing to overwrite existing paths: apps\/site/);
  assert.equal(
    await readFile(join(colliding, "apps/site/user.txt"), "utf8"),
    "do not replace\n",
  );
});

test("rejects a repository with an initialization marker clearly", async (t) => {
  const root = await copiedTemplate(t);
  await writeFile(join(root, ".template-initialized.json"), '{"version":1}\n');
  const result = initialize(root, "--name", "twice", "--features", "none", "--yes");
  assert.equal(result.status, 2);
  assert.match(result.stderr, /already initialized/);
  assert.equal(
    (await json(join(root, "package.json"))).name,
    "cross-platform-dev-template",
  );
});

test("dry run leaves a copied template unchanged", async (t) => {
  const root = await copiedTemplate(t);
  const result = initialize(
    root,
    "--name",
    "dry-run",
    "--features",
    "none",
    "--yes",
    "--dry-run",
  );
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Dry run complete/);
  await stat(join(root, "scripts/init.mjs"));
  await assert.rejects(stat(join(root, ".template-initialized.json")), /ENOENT/);
});

test("help lists non-interactive options", () => {
  const result = initialize(ROOT, "--help");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /--name <name>/);
  assert.match(result.stdout, /--features <list>/);
  assert.match(result.stdout, /--yes/);
  assert.match(result.stdout, /pwa requires selecting nuxt/i);
});
