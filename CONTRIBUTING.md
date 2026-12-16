# Contributing

Contributions are welcome. Keep changes focused, preserve SDK and REST compatibility, and document public behavior changes.

## Development

Use Node.js 22 or later and npm 11.21.3. Install with:

~~~sh
npm ci --strict-allow-scripts
~~~

The root package is the SDK. Place framework-independent logic in src/ and server-specific code in packages/rest-server/. The REST package must consume the public SDK exports and must not duplicate provider or search logic.

Add deterministic Vitest coverage for behavior and edge cases. Keep test providers local and never depend on live marketplace services. Add or update executable examples in examples/ when changing public APIs.

Run the relevant checks before submitting:

~~~sh
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run build
npm pack --dry-run
npm run test:package
~~~

Use strict TypeScript, Zod schemas for runtime boundaries, camelCase SDK options, and snake_case REST query/JSON properties. Keep imports free of startup, environment-file, network, and logging side effects. Preserve the reviewed esbuild install-script approval; do not allow arbitrary dependency scripts.

## Pull requests

Describe behavior, design decisions, compatibility impact, limitations, and verification results. Link related issues when available. Include request/response examples for REST changes. Do not include secrets, private seller contact details, real listing data, or unauthorized marketplace data.

Use Conventional Commit prefixes when commits are requested, such as feat, fix, docs, test, refactor, ci, and chore.

## Release preparation

Do not publish without maintainer authorization. Before an approved release, confirm the npm name and version, inspect package contents and dependencies, install the tarball into a clean consumer project, compile TypeScript examples, and document migration steps for breaking changes.
