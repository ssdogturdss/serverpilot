---
name: ServerPilot Expo dependency quirks
description: Non-obvious package versions and build config required for the server-pilot Expo app to bundle cleanly on Replit.
---

## Required devDependencies (exact versions for expo ~54.0.27)

- `babel-preset-expo`: must be `~54.0.10` (NOT `~12.0.9` — that's a different semver range for an older version)
- `expo-local-authentication`: must be `~17.0.8` (not `~16.0.5`)
- `expo-secure-store`: must be `~15.0.8` (not `~14.0.1`)
- `react-compiler-runtime`: must match `babel-plugin-react-compiler` version (e.g. `^19.0.0-beta-e993439-20250117`); needed when `reactCompiler: true` is set in `app.json`.

**Why:** Expo validates peer versions at startup; wrong versions cause Metro bundler to fail with `Unable to resolve react-compiler-runtime` or version-mismatch warnings that become hard failures.

## ssh2 native build

ssh2 requires native build scripts. Add to `onlyBuiltDependencies` in `pnpm-workspace.yaml`:
```yaml
onlyBuiltDependencies:
  - cpu-features
  - ssh2
```
The native crypto binding is optional — if node-gyp fails, ssh2 still works in pure-JS mode. No action needed beyond approving the build.

## expo-secure-store stale temp dirs

After install, expo-secure-store sometimes leaves a `_tmp_NNNN/local-maven-repo` directory that Metro tries to watch, causing `ENOENT`. Fix: `rm -rf node_modules/.pnpm/expo-secure-store@*/node_modules/expo-secure-store_tmp_*`.

## NativeTabs / isLiquidGlassAvailable

`expo-router/unstable-native-tabs` and `expo-glass-effect`'s `isLiquidGlassAvailable` cause React Compiler to inject `react-compiler-runtime` imports that Metro can't resolve in older setups. Use the standard `<Tabs>` from `expo-router` instead for web compatibility.

**How to apply:** When setting up any new Expo 54 app in this workspace, use these exact versions above and avoid unstable-native-tabs.
