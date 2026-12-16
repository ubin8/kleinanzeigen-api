export type LibraryErrorCode =
  | "VALIDATION_ERROR"
  | "FILTER_NOT_SUPPORTED"
  | "INVALID_CLIENT_OPTIONS"
  | "PROVIDER_ERROR"
  | "PROVIDER_UNAVAILABLE"
  | "PROVIDER_TIMEOUT";

export interface FieldError {
  readonly field: string;
  readonly message: string;
}

export class KleinanzeigenError extends Error {
  readonly code: LibraryErrorCode;

  constructor(code: LibraryErrorCode, message: string) {
    super(message);
    this.name = "KleinanzeigenError";
    this.code = code;
  }
}

export class ValidationError extends KleinanzeigenError {
  readonly issues: readonly FieldError[];

  constructor(
    message = "The supplied options are invalid.",
    issues: readonly FieldError[] = [],
    code: "VALIDATION_ERROR" | "FILTER_NOT_SUPPORTED" = "VALIDATION_ERROR"
  ) {
    super(code, message);
    this.name = "ValidationError";
    this.issues = issues;
  }
}

export class UnsupportedFilterError extends ValidationError {
  constructor(filter: string) {
    super(
      `The ${filter} filter is not supported.`,
      [{ field: filter, message: "This filter is not supported." }],
      "FILTER_NOT_SUPPORTED"
    );
    this.name = "UnsupportedFilterError";
  }
}

export class ClientConfigurationError extends KleinanzeigenError {
  constructor(message = "The client options are invalid.") {
    super("INVALID_CLIENT_OPTIONS", message);
    this.name = "ClientConfigurationError";
  }
}

export class ProviderError extends KleinanzeigenError {
  constructor() {
    super("PROVIDER_ERROR", "The listing provider could not complete the request.");
    this.name = "ProviderError";
  }
}

export class ProviderUnavailableError extends KleinanzeigenError {
  constructor() {
    super("PROVIDER_UNAVAILABLE", "The listing provider is temporarily unavailable.");
    this.name = "ProviderUnavailableError";
  }
}

export class ProviderTimeoutError extends KleinanzeigenError {
  constructor() {
    super("PROVIDER_TIMEOUT", "The listing provider did not respond in time.");
    this.name = "ProviderTimeoutError";
  }
}
