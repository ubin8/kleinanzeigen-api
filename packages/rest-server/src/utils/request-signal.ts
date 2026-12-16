import type { FastifyRequest } from "fastify";

export function requestAbortSignal(request: FastifyRequest): AbortSignal {
  const controller = new AbortController();
  if (request.raw.aborted) controller.abort();
  else request.raw.once("aborted", () => controller.abort());
  return controller.signal;
}
