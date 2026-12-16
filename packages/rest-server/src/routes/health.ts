import type { FastifyPluginAsync } from "fastify";
import type { ZodTypeProvider } from "@fastify/type-provider-zod";
import { errorResponseSchema, healthResponseSchema } from "../schemas/http.schema.js";

interface HealthOptions {
  readonly provider: string;
}

const healthRoute: FastifyPluginAsync<HealthOptions> = async (app, options) => {
  app.withTypeProvider<ZodTypeProvider>().get(
    "/health",
    {
      schema: {
        description: "Report application health and the configured listing provider mode.",
        tags: ["Health"],
        response: { 200: healthResponseSchema, 429: errorResponseSchema, 500: errorResponseSchema }
      }
    },
    async () => ({
      success: true as const,
      data: { status: "ok" as const, version: "0.2.0" as const, provider: options.provider }
    })
  );
};

export default healthRoute;
