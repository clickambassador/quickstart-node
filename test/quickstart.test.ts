// The scripts, run against the mock API built from openapi/openapi.json. No token and no production call.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ClickAmbassador } from "@clickambassador/sdk";
import { startMock } from "../mock/server.mjs";
import * as business from "../src/business.js";
import * as creator from "../src/creator.js";
import * as publicReads from "../src/public.js";

let mock: Awaited<ReturnType<typeof startMock>>;
before(async () => {
  mock = await startMock({
    overrides: {
      // A campaign the creator is not in yet.
      "marketplace.campaigns.search": (body) => {
        for (const c of body.data) c.participationStatus = null;
      },
    },
  });
});
after(() => mock.close());

const client = (apiKey: string) => new ClickAmbassador({ apiKey, baseUrl: mock.url, maxRetries: 0 });
const since = (n: number) => mock.calls.slice(n);

test("business, read only: no mutation is sent", async () => {
  const n = mock.calls.length;
  await business.run(client("ca_org_test"));
  const calls = since(n);
  assert.deepEqual([...new Set(calls.map((c) => c.id))], ["me.get", "campaigns.list", "analytics.campaign.get"]);
  assert.ok(calls.every((c) => c.method === "GET" && c.status === 200));
});

test("business --write: creates a draft, publishes only as a dry run, archives it; no money moves", async () => {
  const n = mock.calls.length;
  await business.run(client("ca_org_test"), { write: true });
  const calls = since(n);
  const create = calls.find((c) => c.id === "campaigns.create");
  assert.deepEqual(create?.body, business.draft);
  assert.ok(Number.isInteger(create?.body.budgetCents));
  assert.match(String(create?.headers["idempotency-key"]), /.{8,}/);
  const publish = calls.filter((c) => c.id === "campaigns.publish");
  assert.equal(publish.length, 1);
  assert.equal(publish[0]?.query.dry_run, "true");
  assert.ok(calls.some((c) => c.id === "campaigns.archive"));
  assert.ok(!calls.some((c) => ["campaigns.fund", "orders.place", "orders.pay"].includes(c.id)));
  assert.ok(calls.every((c) => c.status < 300));
});

test("creator: joins only as a dry run unless --write", async () => {
  let n = mock.calls.length;
  await creator.run(client("ca_cre_test"), { query: "fitness" });
  let calls = since(n);
  assert.equal(calls.find((c) => c.id === "marketplace.campaigns.search")?.query.q, "fitness");
  assert.equal(calls.find((c) => c.id === "creator.campaigns.join")?.query.dry_run, "true");
  assert.ok(!calls.some((c) => c.id === "creator.payouts.request"));
  assert.ok(calls.some((c) => c.id === "creator.ledger.list") && calls.some((c) => c.id === "creator.balance.get"));

  n = mock.calls.length;
  await creator.run(client("ca_cre_test"), { write: true });
  calls = since(n);
  assert.equal(calls.find((c) => c.id === "creator.campaigns.join")?.query.dry_run, undefined);
});

test("a business token is refused on creator operations, with a typed error", async () => {
  await assert.rejects(creator.run(client("ca_org_test")), /creator token/);
});

test("public marketplace: no token is sent", async () => {
  const n = mock.calls.length;
  await publicReads.run(new ClickAmbassador({ apiKey: "ca_org_test", baseUrl: mock.url }));
  assert.ok(since(n).every((c) => c.headers.authorization === undefined && c.status === 200));
});

test("live: the public marketplace answers without a token", { skip: process.env.LIVE !== "1" }, async () => {
  assert.ok(Array.isArray(await publicReads.run(new ClickAmbassador({ apiKey: "" }))));
});
