// A creator: search the marketplace, join a campaign with a dry run, list earnings.
//
//   CLICKAMBASSADOR_API_KEY=ca_cre_... npm run creator                      reads and a dry run only
//   CLICKAMBASSADOR_API_KEY=ca_cre_... npm run creator -- --write           really joins the first match
//   CLICKAMBASSADOR_API_KEY=ca_cre_... npm run creator -- --query fitness   another search
//
// Nothing here requests a payout.
import { ClickAmbassador } from "@clickambassador/sdk";
import { explain, isMain, money } from "./util.js";

export async function run(ca = new ClickAmbassador(), { write = false, query = "" } = {}) {
  const { data: me } = await ca.me.get();
  if (!me.creator) throw new Error("This script needs a personal creator token (ca_cre_...)");
  console.log(`Acting as @${me.creator.username}`);

  // 1. Search the marketplace.
  const { data: found } = await ca.marketplace.campaigns.search({
    ...(query ? { q: query } : {}),
    type: "clipping",
    availableOnly: true,
    sort: "highest_cpm",
    limit: 5,
  });
  console.log(`\n${found.length} matching campaigns`);
  for (const c of found) console.log(`  ${c.name} (${c.orgName}): ${c.platforms.join(", ")}`);

  // 2. Join the first one you are not in yet. With dryRun the API checks eligibility and answers as the real call would.
  const pick = found.find((c) => c.participationStatus === null);
  if (pick) {
    try {
      const { data: p } = await ca.creator.campaigns.join({ id: pick.id }, { dryRun: !write });
      console.log(`\n${write ? "Joined" : "Dry run: could join"} ${pick.name} (status ${p.status})`);
      if (!write) console.log("Run again with --write to really join");
    } catch (err) {
      console.log(`\nCannot join ${pick.name}. ${explain(err)}`);
    }
  }

  // 3. Earnings: the balance and the latest ledger entries.
  const { data: balance } = await ca.creator.balance.get();
  console.log(
    `\nAvailable ${balance.availableCents} cents, pending ${balance.pendingCents} cents, paid ${balance.paidCents} cents`,
  );
  const { data: entries } = await ca.creator.ledger.list({ limit: 10 });
  for (const e of entries)
    console.log(
      `  ${e.createdAt.slice(0, 10)} ${e.status.padEnd(9)} ${money(e.netCents, e.currency)} ${e.campaignName}`,
    );
}

if (isMain(import.meta.url)) {
  const q = process.argv.indexOf("--query");
  await run(undefined, {
    write: process.argv.includes("--write"),
    query: q > 0 ? (process.argv[q + 1] ?? "") : "",
  }).catch((err) => {
    console.error(explain(err));
    process.exitCode = 1;
  });
}
