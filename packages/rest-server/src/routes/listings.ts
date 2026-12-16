import type { FastifyPluginAsync } from "fastify";
import type { ZodTypeProvider } from "@fastify/type-provider-zod";
import type { KleinanzeigenClient } from "kleinanzeigen-api";
import type { AppConfig } from "../config/env.js";
import { HttpError } from "../errors/http-error.js";
import { createApiKeyGuard } from "../plugins/auth.js";
import {
  errorResponseSchema,
  listingParamsSchema,
  listingResponseSchema,
  listingSearchQuerySchema,
  listingSearchResponseSchema,
  toClientSearchOptions
} from "../schemas/http.schema.js";
import { requestAbortSignal } from "../utils/request-signal.js";

interface ListingsRouteOptions {
  readonly client: KleinanzeigenClient;
  readonly config: AppConfig;
}

function rejectUnsupportedRadius(query: unknown): void {
  if (typeof query === "object" && query !== null && "radius" in query) {
    throw new HttpError(400, "FILTER_NOT_SUPPORTED", "The radius filter is not supported yet.", [
      { field: "radius", message: "This filter requires reliable geographic data." }
    ]);
  }
}

const listingsRoutes: FastifyPluginAsync<ListingsRouteOptions> = async (app, options) => {
  const routes = app.withTypeProvider<ZodTypeProvider>();
  const authenticate = createApiKeyGuard(options.config);

  routes.get(
    "/listings",
    {
      preValidation: async (request) => rejectUnsupportedRadius(request.query),
      preHandler: authenticate,
      schema: {
        description: "Search normalized listings. The response identifies the selected data source.",
        tags: ["Listings"],
        security: [{}, { ApiKeyAuth: [] }],
        querystring: listingSearchQuerySchema,
        response: {
          200: listingSearchResponseSchema,
          400: errorResponseSchema,
          401: errorResponseSchema,
          429: errorResponseSchema,
          500: errorResponseSchema,
          502: errorResponseSchema,
          503: errorResponseSchema,
          504: errorResponseSchema
        }
      }
    },
    async (request) => {
      const result = await options.client.search(
        toClientSearchOptions(request.query),
        requestAbortSignal(request)
      );
      return {
        success: true as const,
        data: [...result.listings],
        pagination: {
          page: result.pagination.page,
          limit: result.pagination.limit,
          has_next: result.pagination.hasNext
        },
        meta: { source: result.source }
      };
    }
  );

  routes.get(
    "/listings/:id",
    {
      preHandler: authenticate,
      schema: {
        description: "Return one normalized listing by its string identifier.",
        tags: ["Listings"],
        security: [{}, { ApiKeyAuth: [] }],
        params: listingParamsSchema,
        response: {
          200: listingResponseSchema,
          400: errorResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema,
          429: errorResponseSchema,
          500: errorResponseSchema,
          502: errorResponseSchema,
          503: errorResponseSchema,
          504: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const result = await options.client.getListing(
        request.params.id,
        requestAbortSignal(request)
      );
      if (result === null) {
        throw new HttpError(404, "LISTING_NOT_FOUND", "The requested listing was not found.");
      }
      return reply.send({
        success: true as const,
        data: result.listing,
        meta: { source: result.source }
      });
    }
  );
};

export default listingsRoutes;
