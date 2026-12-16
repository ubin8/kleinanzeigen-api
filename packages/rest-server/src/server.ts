import { buildApp } from "./app.js";
import { loadConfig } from "./config/env.js";

function loadLocalEnvironment(): void {
  try {
    process.loadEnvFile();
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return;
    }
    throw error;
  }
}

async function startServer(): Promise<void> {
  loadLocalEnvironment();
  const config = loadConfig();
  const app = await buildApp({ config });
  let stopping = false;

  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    if (stopping) return;
    stopping = true;
    app.log.info({ signal }, "Shutting down gracefully");
    try {
      await app.close();
    } catch (error) {
      app.log.error({ errorName: error instanceof Error ? error.name : "UnknownError" }, "Shutdown failed");
      process.exitCode = 1;
    }
  };

  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));

  try {
    const address = await app.listen({ host: config.host, port: config.port });
    app.log.info({ address }, "Kleinanzeigen API is listening");
  } catch (error) {
    app.log.error({ errorName: error instanceof Error ? error.name : "UnknownError" }, "Server failed to start");
    await app.close();
    process.exitCode = 1;
  }
}

void startServer();
