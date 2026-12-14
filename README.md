# Click Ambassador quickstart: Node and TypeScript

[![CI](https://github.com/clickambassador/quickstart-node/actions/workflows/ci.yml/badge.svg)](https://github.com/clickambassador/quickstart-node/actions/workflows/ci.yml)

[Click Ambassador](https://clickambassador.com) is a creator-distribution marketplace: businesses run clipping campaigns
(paid per verified view) and ambassador campaigns (paid per referral outcome); creators join, publish, earn and get
paid. This repository is the shortest path to the API from TypeScript with
[`@clickambassador/sdk`](https://www.npmjs.com/package/@clickambassador/sdk): clone, set one variable, run.

| Script | Who | What it does |
| --- | --- | --- |
| [`src/public.ts`](src/public.ts) | anyone, no token | Reads the public marketplace. |
| [`src/business.ts`](src/business.ts) | a business | Lists campaigns, creates a draft clipping campaign and checks it with a dry run, reads analytics. |
| [`src/creator.ts`](src/creator.ts) | a creator | Searches the marketplace, joins a campaign as a dry run, lists earnings. |

## What you need

- Node 20 or later.
- For the business script, an organization token (`ca_org_...`) with `campaigns:write` and `analytics:read`. For the
  creator script, a personal creator token (`ca_cre_...`) with `discovery:read`, `applications:write` and
  `earnings:read`. Create them at <https://clickambassador.com/developers>. Neither needs `money:write`.
- Nothing for `npm run public` and `npm test`.

## Install

```sh
git clone https://github.com/clickambassador/quickstart-node && cd quickstart-node
npm install
npm run public        # works right away, no token
```

To start from a released version instead: `npx degit clickambassador/quickstart-node#v0.1.0 my-app`. In your own
project the only dependency is `npm install @clickambassador/sdk`.

## 60 seconds as a business

```sh
export CLICKAMBASSADOR_API_KEY=ca_org_...
npm run business              # reads only; prints the draft it would create
npm run business -- --write   # creates the draft, dry-runs publishing it, archives it
```

```ts
import { ClickAmbassador } from "@clickambassador/sdk";

const ca = new ClickAmbassador(); // token from CLICKAMBASSADOR_API_KEY
for await (const c of ca.campaigns.list()) console.log(c.name, c.status); // every page
const { data: draft } = await ca.campaigns.create({ name: "Summer clips", type: "clipping", budgetCents: 50_000 });
await ca.campaigns.publish({ id: draft.id }, { dryRun: true }); // validates, changes nothing
const { data: analytics } = await ca.analytics.campaign.get({ id: draft.id });
```

A draft is invisible to creators and moves no money. The script creates nothing without `--write`; `campaigns.create`
has a dry run too, and the one on `campaigns.publish` tells you what is still missing.

## 60 seconds as a creator

```sh
export CLICKAMBASSADOR_API_KEY=ca_cre_...
npm run creator                       # search, a dry-run join, your balance and ledger
npm run creator -- --query fitness    # another search
npm run creator -- --write            # really joins the first match
```

```ts
const ca = new ClickAmbassador();
const { data: found } = await ca.marketplace.campaigns.search({ type: "clipping", sort: "highest_cpm" });
await ca.creator.campaigns.join({ id: found[0].id }, { dryRun: true }); // checks eligibility, changes nothing
const { data: balance } = await ca.creator.balance.get();
for await (const entry of ca.creator.ledger.list()) console.log(entry.netCents, entry.currency, entry.status);
```

## Errors in code

```ts
import { ClickAmbassadorError, InvalidError } from "@clickambassador/sdk";

try {
  await ca.campaigns.publish({ id }, { dryRun: true });
} catch (err) {
  if (err instanceof InvalidError) console.log(err.details); // [{ path, message }]
  else if (err instanceof ClickAmbassadorError) console.log(err.status, err.code, err.message, err.requestId);
}
```

[`src/util.ts`](src/util.ts) has the one-line version the scripts use.

## What is tested, and what is not

CI runs on every push with no token: it lints, type-checks and runs everything here against a mock API built from the
OpenAPI document ([`mock/server.mjs`](mock/server.mjs)), checking the requests each step sends (the operation, the
`dry_run` flag, the Idempotency-Key, that nothing moving money is called). Reads that need no token run against the live
API. **No authenticated call has been run against production**: the code is written from the SDK's types and the API
document, so your first run with a real token is the real end-to-end check. If something does not match, please open
an issue.

## How the API behaves

- **Auth.** A Bearer token in `CLICKAMBASSADOR_API_KEY`. An organization token (`ca_org_...`) acts as one member inside
  one organization and reaches the business operations; a personal creator token (`ca_cre_...`) acts as one creator.
  Create one at <https://clickambassador.com/developers>, or with `ca login` (device login, nothing to paste). Each
  operation needs a scope; give a token only the scopes the job needs. `CLICKAMBASSADOR_BASE_URL` points the client
  somewhere else (the mock in this repo, for one).
- **Errors.** `{ "error": { "code", "message", "details"? } }` with the codes `unauthorized` (401), `forbidden` (403),
  `not_found` (404), `conflict` (409), `invalid` (422, with a `details` entry per field), `rate_limited` (429),
  `unsupported` (501) and `internal` (5xx). The SDKs raise one typed error per code.
- **Pagination.** Lists answer `{ data, pagination }`. The SDK helpers walk every page; the CLI does with `--all`.
- **Idempotency.** Every mutating call carries an `Idempotency-Key` (the SDKs, the CLI and the MCP server generate one
  unless you pass yours). The first answer is replayed for 24 hours; the same key with a different request is a 409.
  Only reads and calls with a key are retried automatically.
- **Dry run.** Most business operations that change something take `dry_run` (`campaigns.create`, `campaigns.update`,
  `campaigns.publish`, `campaigns.fund`, `orders.place`, ...), and four creator ones: `creator.campaigns.join`,
  `creator.invitations.accept`, `creator.publications.submit`, `creator.payouts.request`.
  A dry run validates and answers as the real call would (HTTP 200, `X-Dry-Run: true`) and changes nothing.
- **Money safety.** Money is integer cents next to a currency, never a float. Operations that move money also need the
  `money:write` scope, which no token has unless you ask for it, and count against the token's optional daily spending
  cap. Nothing in this repository moves money unless you pass a flag that says so.
- **Rate limit.** 600 requests a minute per token, with `RateLimit-*` headers and a 429 with `Retry-After`.

## Versioning

This quickstart follows semver and is at 0.1.0. It was written against version 1.0.0 of the API document (206
operations); the snapshot is in [`openapi/openapi.json`](openapi/openapi.json), and a daily workflow opens a pull
request when the live document changes. Releases carry a source archive with a build-provenance attestation:

```sh
gh attestation verify quickstart-node-0.1.0.tar.gz --repo clickambassador/quickstart-node
```

## Links

- Developer docs: <https://clickambassador.com/developers> · API reference: <https://clickambassador.com/developers/api>
- OpenAPI document: <https://clickambassador.com/api/v1/openapi.json> · for agents: <https://clickambassador.com/llms.txt>
- SDKs, CLI and MCP server: <https://github.com/clickambassador>
- Security reports: security@clickambassador.com ([SECURITY.md](SECURITY.md)) · License: [MIT](LICENSE)
