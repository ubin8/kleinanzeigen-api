# Security Policy

## Supported versions

Security fixes are applied to the latest maintained release. Version 0.2.0 is under active development and has not received an independent security audit.

## Reporting a vulnerability

Please do not report exploitable vulnerabilities in public issues. Use GitHub's private vulnerability reporting for this repository when available. If private reporting is unavailable, contact the maintainers privately before publishing technical details. Include affected versions, impact, and reproduction steps where safe.

Do not include API keys, personal information, or live marketplace data in reports.

## Security notes

- The optional REST server's listing routes can require X-API-Key; health and documentation routes are public by design.
- API keys must be at least 32 characters, are never accepted in query parameters, and are not logged.
- CORS is disabled by default. Configure explicit origins before enabling it.
- Proxy trust is disabled by default. When needed, configure only the exact trusted proxy IPs or CIDR ranges.
- The built-in library provider contains synthetic data and makes no upstream marketplace requests.
- A custom provider or future live integration must respect access permissions, privacy requirements, and redistribution rights.
