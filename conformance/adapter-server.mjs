import { spawn } from "node:child_process";
import { createServer } from "node:net";

async function freePort() {
  const probe = createServer();
  await new Promise((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

/** Runs a standalone adapter build while `use` runs, passing it the origin. */
export async function withAdapterServer(entry, use) {
  const port = await freePort();
  const server = spawn(process.execPath, [entry], {
    env: { ...process.env, HOST: "127.0.0.1", PORT: String(port) },
    stdio: ["ignore", "ignore", "pipe"],
  });
  let stderr = "";
  server.stderr.setEncoding("utf8");
  server.stderr.on("data", (chunk) => (stderr += chunk));
  const origin = `http://127.0.0.1:${port}`;

  const waitUntilReady = async () => {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      if (server.exitCode !== null) {
        throw new Error(
          `server fixture exited with code ${server.exitCode}\n${stderr}`
        );
      }
      try {
        await (await fetch(origin)).arrayBuffer();
        return;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    throw new Error(
      `server fixture did not answer on port ${port} within 5s\n${stderr}`
    );
  };

  try {
    await waitUntilReady();
    return await use(origin);
  } finally {
    server.kill();
  }
}
