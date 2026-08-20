#!/usr/bin/env node

const { spawn } = require("node:child_process");

const port = process.env.EXPO_PORT ?? process.env.PORT ?? "8081";
const pnpm = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
const child = spawn(pnpm, ["exec", "expo", "start", "--port", port], {
  env: process.env,
  stdio: "inherit",
});

child.on("exit", (code) => {
  process.exit(code ?? 1);
});