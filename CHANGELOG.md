# Changelog

## 0.1.0 - 2026-12-12

First release, written against version 1.0.0 of the Click Ambassador API document and `@clickambassador/sdk` 0.1.0.

- `src/public.ts`: the public marketplace, no token.
- `src/business.ts`: list campaigns, create a draft clipping campaign, dry-run publishing it, read analytics.
- `src/creator.ts`: search the marketplace, join as a dry run, balance and ledger.
- A mock API built from the OpenAPI document, and tests that check the requests each script sends.
