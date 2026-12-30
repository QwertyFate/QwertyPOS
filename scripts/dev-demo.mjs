// `npm run dev:demo` — zero-setup local preview.
// Starts the in-memory mock Supabase, then runs `next dev` against it.
// No .env.local and no Supabase project needed. Data resets every restart.

import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startDemoServer } from "./demo-server.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.DEMO_MOCK_PORT ?? 54399);

const server = await startDemoServer(port).catch((err) => {
  console.error(`[demo] could not start the mock on port ${port}: ${err.message}`);
  console.error("[demo] another demo running? try: DEMO_MOCK_PORT=54400 npm run dev:demo");
  process.exit(1);
});

const masterPin = process.env.MASTER_PIN ?? "987654";

console.log(`[demo] mock Supabase → http://127.0.0.1:${port}`);
console.log(
  `[demo] demo data resets on restart · admin PIN: 1234 · master PIN: ${masterPin}`,
);

const env = {
  ...process.env,
  SUPABASE_URL: `http://127.0.0.1:${port}`,
  SUPABASE_SERVICE_ROLE_KEY: "demo-service-role-key",
  AUTH_SECRET: process.env.AUTH_SECRET ?? "demo-only-insecure-secret",
  // Break-glass master lock so the "Forgot PIN?" flow is visible in the demo.
  MASTER_PIN: masterPin,
};

const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
const child = spawn(process.execPath, [nextBin, "dev", ...process.argv.slice(2)], {
  cwd: root,
  env,
  stdio: "inherit",
});

const shutdown = () => {
  child.kill("SIGTERM");
  server.close();
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
child.on("exit", (code) => {
  server.close();
  process.exit(code ?? 0);
});
