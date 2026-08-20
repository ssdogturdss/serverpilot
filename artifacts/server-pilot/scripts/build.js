#!/usr/bin/env node
/**
 * Portable Expo web export build script.
 *
 * Reads EXPO_PUBLIC_API_URL from the environment, validates it, then runs
 * `expo export --platform web` to produce a static web bundle in `dist/`.
 *
 * Usage:
 *   EXPO_PUBLIC_API_URL=https://your-api.example.com node scripts/build.js
 *
 * The EXPO_PUBLIC_API_URL value is injected into the bundle automatically
 * because Expo bakes all EXPO_PUBLIC_* variables at build time.
 */

'use strict';

const { execSync } = require('child_process');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');

// ---------------------------------------------------------------------------
// Validate EXPO_PUBLIC_API_URL — fail loudly rather than silently bake an
// invalid URL into the production bundle.
// ---------------------------------------------------------------------------
function resolveApiOrigin() {
  const raw = process.env.EXPO_PUBLIC_API_URL ?? '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) {
    console.error(
      '\nERROR: EXPO_PUBLIC_API_URL is not set.\n' +
        'Set it to the full URL of your API server before running the build.\n' +
        'Example:\n' +
        '  EXPO_PUBLIC_API_URL=https://your-api-server.example.com node scripts/build.js\n',
    );
    process.exit(1);
  }
  // Basic URL validation
  try {
    new URL(trimmed);
  } catch {
    console.error(
      `\nERROR: EXPO_PUBLIC_API_URL="${trimmed}" is not a valid URL.\n` +
        'It must start with https:// or http://.\n',
    );
    process.exit(1);
  }
  return trimmed;
}

const apiOrigin = resolveApiOrigin();
console.log(`Building ServerPilot web export...`);
console.log(`  EXPO_PUBLIC_API_URL = ${apiOrigin}`);

// ---------------------------------------------------------------------------
// Run standard Expo web export.
// `expo export --platform web` writes static files to <projectRoot>/dist.
// ---------------------------------------------------------------------------
try {
  execSync('pnpm exec expo export --platform web', {
    cwd: projectRoot,
    stdio: 'inherit',
    env: {
      ...process.env,
      // Ensure the normalised (no trailing slash) value is used.
      EXPO_PUBLIC_API_URL: apiOrigin,
    },
  });
} catch (err) {
  console.error('\nBuild failed.');
  process.exit(1);
}

console.log('\nBuild complete. Output is in the dist/ directory.');
