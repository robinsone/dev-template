# Development workflow

## Change code

1. Run `mise install`.
2. Run the command for the selected application area.
3. Run `pnpm run check` and `pnpm run test`.

Run these commands from the repository root in PowerShell, Command Prompt, bash, zsh, or fish. The supported host operating systems are Linux, macOS, and Windows.

## Change dependencies

Update the manifest for the package that owns the dependency. Run the package checks after the update. Commit the generated lockfile.

## Open a review

Keep the change focused. State the commands you ran and the behavior you verified.
