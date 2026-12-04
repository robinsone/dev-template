import { access, readFile } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const marker = JSON.parse(await readFile(join(root, ".template-initialized.json"), "utf8"));
const rootPackage = JSON.parse(await readFile(join(root, "package.json"), "utf8"));

const required = [
  "README.md",
  "AGENTS.md",
  ".gitattributes",
  ".github/copilot-instructions.md",
  ".github/workflows/ci.yml",
  "mise.toml",
  "renovate.json",
  ...marker.areas,
];

for (const path of required) {
  await access(join(root, path));
}

for (const path of marker.unselectedAreas) {
  try {
    await access(join(root, path));
    throw new Error(`${path} is present but its feature was not selected.`);
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
}

if (rootPackage.name !== marker.name) {
  throw new Error(`package.json name ${rootPackage.name} does not match initialized name ${marker.name}.`);
}

for (const workspace of marker.javascriptWorkspaces) {
  JSON.parse(await readFile(join(root, workspace, "package.json"), "utf8"));
}

const toml = await readFile(join(root, "mise.toml"), "utf8");
if (!toml.startsWith("[tools]\n")) {
  throw new Error("mise.toml must start with a [tools] section.");
}
if (toml.includes("\t") || toml.split("\n").some((line) => line.trim() && !line.startsWith("[") && !line.includes("="))) {
  throw new Error("mise.toml has invalid indentation or assignment syntax.");
}

for (const workflow of [".github/workflows/ci.yml", ".github/workflows/renovate.yml"]) {
  const yaml = await readFile(join(root, workflow), "utf8");
  for (const line of yaml.split("\n")) {
    if (line && (line.match(/^ */)?.[0].length ?? 0) % 2 !== 0) {
      throw new Error(`${workflow} uses odd YAML indentation.`);
    }
  }
  if (!yaml.includes("\njobs:\n") || !yaml.includes("\n      - ")) {
    throw new Error(`${workflow} is missing a jobs list or workflow steps.`);
  }
}

console.log(
  `Checked ${marker.name} with ${marker.features.join(", ") || "base features only"}.`,
);
