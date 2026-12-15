import { httpServerHandler } from "cloudflare:node";
import { createApp } from "./app";
import { setWorkerDb } from "./db";

const PORT = 8787;
const app = createApp();
app.listen(PORT);
const handler = httpServerHandler({ port: PORT });

export default {
  async fetch(
    request: Request,
    env: Record<string, unknown>,
    ctx: unknown
  ): Promise<Response> {
    if (env.DB) {
      setWorkerDb(env.DB);
    }
    for (const [key, val] of Object.entries(env)) {
      if (typeof val === "string" && !process.env[key]) {
        process.env[key] = val;
      }
    }
    return handler.fetch(request, env, ctx);
  },
};
