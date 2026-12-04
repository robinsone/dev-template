import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const ROOT = dirname(fileURLToPath(new URL("../package.json", import.meta.url)));

async function copiedTemplate(t) {
  const parent = await mkdtemp(join(tmpdir(), "omarchy-dev-template-"));
  const target = join(parent, "project");
  await cp(ROOT, target, {
    recursive: true,
    filter: (source) => !source.split("/").includes(".git"),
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

function initializeWithTty(root, ...arguments_) {
  const command = [
    process.execPath,
    join(root, "scripts/init.mjs"),
    ...arguments_,
  ]
    .map((part) => JSON.stringify(part))
    .join(" ");
  return spawnSync("script", ["-q", "-e", "-c", command, "/dev/null"], {
    cwd: root,
    encoding: "utf8",
  });
}

async function json(path) {
  return JSON.parse(await readFile(path, "utf8"));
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

  const webManifest = await json(join(root, "apps/web/package.json"));
  assert.equal(webManifest.name, "nuxt-app-web");
  assert.equal(webManifest.dependencies.nuxt, "^4.2.0");
  assert.ok(webManifest.dependencies["@vite-pwa/nuxt"]);
  await stat(join(root, "apps/web/public/manifest.webmanifest"));
  await stat(join(root, "supabase/migrations/20260101000000_create_profiles.sql"));
  await stat(join(root, ".env.example"));
  await stat(join(root, "docs/workflow.md"));
  await stat(join(root, ".editorconfig"));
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
  const generatedCheck = spawnSync(process.execPath, ["scripts/check.mjs"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(generatedCheck.status, 0, generatedCheck.stderr);
  const agents = await readFile(join(root, "AGENTS.md"), "utf8");
  assert.doesNotMatch(
    agents,
    /^## (?:Nuxt|PWA|Astro|Supabase|Rust|Documentation)$/m,
  );
});

test("--yes uses defaults without an explicit name or features on a TTY", async (t) => {
  const root = await copiedTemplate(t);
  const result = initializeWithTty(root, "--yes");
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
  assert.equal((await json(join(root, "package.json"))).name, "omarchy-dev-template");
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
