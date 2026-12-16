import type { ApiErrorCode, FieldError } from "../schemas/http.schema.js";

export class HttpError extends Error {
  readonly statusCode: number;
  readonly code: ApiErrorCode;
  readonly details?: readonly FieldError[];

  constructor(
    statusCode: number,
    code: ApiErrorCode,
    message: string,
    details?: readonly FieldError[]
  ) {
    super(message);
    this.name = "HttpError";
    this.statusCode = statusCode;
    this.code = code;
    if (details) this.details = details;
  }
}
