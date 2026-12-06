# Tech

## Current state
- No source code, manifests, or build configuration exist yet.
- `.gitignore` ignores `node_modules/` and its `.cache/`, which suggests Node.js tooling is expected. This is unconfirmed.
- Host environment: Windows, `cmd` shell. Use `&` to chain commands, not `&&`.

## Conventions
- Confirm the language, framework, and package manager with the user before scaffolding.
- Follow the idiomatic style of whichever stack is chosen, and match existing code once it exists.
- Do not start long-running processes (dev servers, watchers). Ask the user to run them.

## Common commands
None defined yet. Once a `package.json` or similar exists, list the build, test, and lint commands here. Prefer single-run test commands (for example `vitest --run`) over watch mode.
