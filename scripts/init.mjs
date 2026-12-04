#!/usr/bin/env node

import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { common, defaultFeatureIds, featureIds, features } from "../template.manifest.mjs";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(SCRIPT_DIR, "..");
const MARKER = ".template-initialized.json";
const OWNED_PATHS = [
  ".template",
  "template.manifest.mjs",
  "scripts/init.mjs",
  "scripts/init.test.mjs",
];

const HELP = `Usage:
  pnpm run init -- [options]
  node scripts/init.mjs [options]

Options:
  --name <name>          Set the project package name.
  --features <list>      Select comma-separated feature IDs.
                         Use "none" to keep only the base project.
  --yes                  Run without a confirmation prompt.
  --dry-run              Print the generation plan without writing files.
  --help                 Show this help.

Features:
${featureIds.map((id) => `  ${id.padEnd(10)} ${features[id].description}`).join("\n")}

Dependencies are explicit. Selecting pwa requires selecting nuxt.
`;

class UserError extends Error {}

function parseArguments(argv) {
  const options = { dryRun: false, yes: false };

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--help" || argument === "-h") {
      options.help = true;
      continue;
    }
    if (argument === "--dry-run") {
      options.dryRun = true;
      continue;
    }
    if (argument === "--yes" || argument === "-y") {
      options.yes = true;
      continue;
    }
    if (argument === "--name" || argument === "--features") {
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) {
        throw new UserError(`${argument} requires a value.`);
      }
      options[argument.slice(2)] = value;
      index += 1;
      continue;
    }
    throw new UserError(`Unknown option: ${argument}`);
  }

  return options;
}

function parseFeatureList(value) {
  const tokens = value
    .split(",")
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);

  if (tokens.includes("none")) {
    if (tokens.length !== 1) {
      throw new UserError('"none" cannot be combined with feature IDs.');
    }
    return [];
  }

  if (tokens.length === 0) {
    throw new UserError("--features must contain at least one feature ID.");
  }

  const unique = [...new Set(tokens)];
  const unknown = unique.filter((id) => !featureIds.includes(id));
  if (unknown.length > 0) {
    throw new UserError(
      `Unknown feature${unknown.length === 1 ? "" : "s"}: ${unknown.join(", ")}. ` +
        `Expected one of: ${featureIds.join(", ")}.`,
    );
  }

  return featureIds.filter((id) => unique.includes(id));
}

function validateDependencies(selected) {
  const selectedSet = new Set(selected);
  const missing = selected.flatMap((id) =>
    features[id].dependencies
      .filter((dependency) => !selectedSet.has(dependency))
      .map((dependency) => `${id} requires ${dependency}`),
  );

  if (missing.length > 0) {
    throw new UserError(`Invalid feature selection. ${missing.join("; ")}.`);
  }
}

function validateName(name) {
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(name)) {
    throw new UserError(
      "Project name must start with a lowercase letter or number and contain only lowercase letters, numbers, dots, underscores, or hyphens.",
    );
  }
  return name;
}

function selectedFeatures(ids) {
  return ids.map((id) => features[id]);
}

async function askForConfiguration(options) {
  const defaultName = basename(ROOT);
  if (options.yes) {
    const name = validateName(options.name ?? defaultName);
    const featureSelection = options.features
      ? parseFeatureList(options.features)
      : [...defaultFeatureIds];
    validateDependencies(featureSelection);
    return { name, selected: featureSelection };
  }

  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new UserError("Non-interactive initialization requires --yes.");
  }

  const readline = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const nameInput = await readline.question(`Project name [${defaultName}]: `);
    const name = validateName(options.name ?? (nameInput.trim() || defaultName));
    const featureDefault = (options.features
      ? parseFeatureList(options.features)
      : [...defaultFeatureIds]
    ).join(",");
    const featureInput = await readline.question(
      `Features [${featureDefault || "none"}] (${featureIds.join(",")}): `,
    );
    const selected = featureInput.trim()
      ? parseFeatureList(featureInput)
      : featureDefault
        ? parseFeatureList(featureDefault)
        : [];
    validateDependencies(selected);

    const confirmation = await readline.question(
      `Generate ${name} with ${selected.join(", ") || "base features only"}? [y/N]: `,
    );
    if (!/^y(?:es)?$/i.test(confirmation.trim())) {
      throw new UserError("Initialization cancelled.");
    }

    return { name, selected };
  } finally {
    readline.close();
  }
}

function mergeObjects(target, source) {
  for (const [key, value] of Object.entries(source)) {
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      target[key] &&
      typeof target[key] === "object" &&
      !Array.isArray(target[key])
    ) {
      mergeObjects(target[key], value);
      continue;
    }
    target[key] = Array.isArray(value) ? [...value] : value;
  }
  return target;
}

async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

async function loadFragments(paths) {
  const parts = await Promise.all(paths.map((path) => readFile(join(ROOT, path), "utf8")));
  return parts.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

function substitute(text, name, selected) {
  const projectId = name.replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  return text
    .replaceAll("{{PROJECT_NAME}}", name)
    .replaceAll("{{PROJECT_ID}}", projectId)
    .replaceAll("{{FEATURE_LIST}}", selected.join(", ") || "base");
}

function substituteJson(value, name, selected) {
  if (typeof value === "string") {
    return substitute(value, name, selected);
  }
  if (Array.isArray(value)) {
    return value.map((item) => substituteJson(item, name, selected));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        substituteJson(item, name, selected),
      ]),
    );
  }
  return value;
}

function renderToml(tools, tasks) {
  const lines = ["[tools]"];
  for (const [name, version] of Object.entries(tools)) {
    lines.push(`${JSON.stringify(name)} = ${JSON.stringify(version)}`);
  }
  for (const task of tasks) {
    lines.push("", `[tasks.${JSON.stringify(task.name)}]`, `run = ${JSON.stringify(task.run)}`);
  }
  return lines.join("\n") + "\n";
}

function renderCi(commands) {
  const steps = commands
    .map(
      (command) =>
        `      - name: ${command.name}\n        run: ${command.run}`,
    )
    .join("\n");

  return `name: CI

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  check:
    strategy:
      fail-fast: false
      matrix:
        os: [ubuntu-latest, macos-latest, windows-latest]
    runs-on: \${{ matrix.os }}
    steps:
      - uses: actions/checkout@v4
      - uses: jdx/mise-action@v3
        with:
          cache: true
${steps}
`;
}

async function renderCopiedText(path, name, selected) {
  const pathStat = await stat(path);
  if (pathStat.isDirectory()) {
    for (const entry of await readdir(path)) {
      await renderCopiedText(join(path, entry), name, selected);
    }
    return;
  }
  const text = await readFile(path, "utf8");
  await writeFile(path, substitute(text, name, selected));
}

async function copySourcePath(sourcePath, name, selected) {
  const source = join(ROOT, sourcePath.from);
  const target = join(ROOT, sourcePath.to);
  const sourceStat = await stat(source);
  await mkdir(dirname(target), { recursive: true });

  if (sourceStat.isDirectory() && sourcePath.to === ".") {
    for (const entry of await readdir(source)) {
      await cp(join(source, entry), join(ROOT, entry), { recursive: true, force: true });
      if (sourcePath.render) {
        await renderCopiedText(join(ROOT, entry), name, selected);
      }
    }
    return;
  }

  await cp(source, target, { recursive: true, force: true });
  if (sourcePath.render) {
    await renderCopiedText(target, name, selected);
  }
}

async function preflight() {
  const marker = join(ROOT, MARKER);
  try {
    await stat(marker);
    throw new UserError(
      `This repository is already initialized. Remove ${MARKER} only if you intend to reinitialize the template from a backup.`,
    );
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
}

async function assertWritableSelection(selected) {
  const targets = selectedFeatures(selected)
    .flatMap((feature) => feature.sourcePaths)
    .filter((sourcePath) => sourcePath.to !== ".")
    .map((sourcePath) => sourcePath.to);

  if (
    selectedFeatures(selected).some((feature) => feature.workspacePackages.length > 0)
  ) {
    targets.push("pnpm-workspace.yaml");
  }

  const conflicts = [];
  for (const target of [...new Set(targets)]) {
    try {
      await stat(join(ROOT, target));
      conflicts.push(target);
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
    }
  }

  if (conflicts.length > 0) {
    throw new UserError(
      `Refusing to overwrite existing paths: ${conflicts.join(", ")}. ` +
        "Move user-owned files before initializing.",
    );
  }
}

function plan(name, selected) {
  return {
    name,
    selected,
    areas: selectedFeatures(selected).flatMap((feature) => feature.layoutPaths),
  };
}

function printPlan(generationPlan) {
  console.log(`Project: ${generationPlan.name}`);
  console.log(`Features: ${generationPlan.selected.join(", ") || "none"}`);
  console.log(`Generated areas: ${generationPlan.areas.join(", ") || "base files only"}`);
}

async function writeGeneratedFiles(name, selected) {
  const chosen = selectedFeatures(selected);
  for (const sourcePath of common.sourcePaths) {
    await copySourcePath(sourcePath, name, selected);
  }
  for (const feature of chosen) {
    for (const sourcePath of feature.sourcePaths) {
      await copySourcePath(sourcePath, name, selected);
    }
  }

  const manifests = new Map();
  const packageFragments = [
    { source: common.packageFragment, target: "package.json" },
    ...chosen.flatMap((feature) => feature.packageFragments),
  ];
  for (const fragment of packageFragments) {
    let manifest = manifests.get(fragment.target);
    if (!manifest) {
      try {
        manifest = await readJson(join(ROOT, fragment.target));
      } catch (error) {
        if (error.code !== "ENOENT") {
          throw error;
        }
        manifest = {};
      }
    }
    mergeObjects(manifest, await readJson(join(ROOT, fragment.source)));
    manifests.set(fragment.target, manifest);
  }
  const rootPackage = manifests.get("package.json");
  rootPackage.name = name;
  if (chosen.some((feature) => feature.workspacePackages.length > 0)) {
    rootPackage.workspaces = chosen.flatMap((feature) => feature.workspacePackages);
  } else {
    delete rootPackage.workspaces;
  }

  for (const [target, manifest] of manifests) {
    const path = join(ROOT, target);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(
      path,
      JSON.stringify(substituteJson(manifest, name, selected), null, 2) + "\n",
    );
  }

  const workspacePackages = chosen.flatMap((feature) => feature.workspacePackages);
  if (workspacePackages.length > 0) {
    await writeFile(
      join(ROOT, "pnpm-workspace.yaml"),
      `packages:\n${workspacePackages.map((path) => `  - ${JSON.stringify(path)}`).join("\n")}\n`,
    );
  }

  const readmePaths = [common.readmeFragment, ...chosen.flatMap((feature) => feature.docs.readme)];
  const agentsPaths = [common.agentsFragment, ...chosen.flatMap((feature) => feature.docs.agents)];
  const copilotPaths = [
    common.copilotFragment,
    ...chosen.flatMap((feature) => feature.docs.copilot),
  ];
  await writeFile(
    join(ROOT, "README.md"),
    substitute(await loadFragments(readmePaths), name, selected),
  );
  await writeFile(
    join(ROOT, "AGENTS.md"),
    substitute(await loadFragments(agentsPaths), name, selected),
  );
  await mkdir(join(ROOT, ".github"), { recursive: true });
  await writeFile(
    join(ROOT, ".github/copilot-instructions.md"),
    substitute(await loadFragments(copilotPaths), name, selected),
  );

  const tools = { ...common.tools };
  const tasks = [...common.tasks];
  for (const feature of chosen) {
    Object.assign(tools, feature.tools);
    tasks.push(...feature.tasks);
  }
  await writeFile(join(ROOT, "mise.toml"), renderToml(tools, tasks));

  const ciCommands = [
    ...common.ciCommands,
    ...chosen.flatMap((feature) => feature.ciCommands),
  ];
  await mkdir(join(ROOT, ".github/workflows"), { recursive: true });
  await writeFile(join(ROOT, ".github/workflows/ci.yml"), renderCi(ciCommands));

  const generationPlan = plan(name, selected);
  await writeFile(
    join(ROOT, MARKER),
    JSON.stringify(
      {
        version: 1,
        name,
        features: selected,
        areas: generationPlan.areas,
        javascriptWorkspaces: workspacePackages,
        unselectedAreas: featureIds
          .filter((id) => !selected.includes(id))
          .flatMap((id) => features[id].layoutPaths)
          .filter((path, index, paths) => paths.indexOf(path) === index),
      },
      null,
      2,
    ) + "\n",
  );

  return generationPlan;
}

async function cleanupTemplateSources() {
  for (const path of OWNED_PATHS) {
    await rm(join(ROOT, path), { recursive: true, force: true });
  }
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options.help) {
    process.stdout.write(HELP);
    return;
  }

  await preflight();
  const configuration = await askForConfiguration(options);
  await assertWritableSelection(configuration.selected);
  const generationPlan = plan(configuration.name, configuration.selected);
  printPlan(generationPlan);

  if (options.dryRun) {
    console.log("Dry run complete. No files changed.");
    return;
  }

  await writeGeneratedFiles(configuration.name, configuration.selected);
  await cleanupTemplateSources();
  console.log(`Initialized ${configuration.name}.`);
}

main().catch((error) => {
  if (error instanceof UserError) {
    console.error(`Error: ${error.message}`);
    process.exitCode = 2;
    return;
  }
  console.error(error);
  process.exitCode = 1;
});
