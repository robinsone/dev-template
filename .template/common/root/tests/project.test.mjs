import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const marker = JSON.parse(await readFile(".template-initialized.json", "utf8"));

test("generated contract files exist", async () => {
  const paths = ["package.json", "README.md", "AGENTS.md", "mise.toml", ...marker.areas];
  await Promise.all(paths.map((path) => access(path)));
});

test("generated manifest matches the initialized project", async () => {
  const manifest = JSON.parse(await readFile("package.json", "utf8"));
  assert.equal(manifest.name, marker.name);
  assert.deepEqual(manifest.workspaces ?? [], marker.javascriptWorkspaces);
});

test("generated instructions name no absent application areas", async () => {
  const agents = await readFile("AGENTS.md", "utf8");
  assert.match(agents, /initialized with/);
  for (const feature of ["nuxt", "astro", "supabase", "rust", "docs"]) {
    if (!marker.features.includes(feature)) {
      assert.doesNotMatch(agents.toLowerCase(), new RegExp(`apps/${feature}|crates/app`));
    }
  }
});
