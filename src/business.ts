// A business: list campaigns, create a draft clipping campaign and check it with a dry run, read analytics.
//
//   CLICKAMBASSADOR_API_KEY=ca_org_... npm run business              reads only; shows the draft it would create
//   CLICKAMBASSADOR_API_KEY=ca_org_... npm run business -- --write   creates the draft, dry-runs publishing, archives it
//
// A draft is invisible to creators and moves no money. Nothing here publishes or funds a campaign.
import { ClickAmbassador, type ParamsOf } from "@clickambassador/sdk";
import { explain, isMain, money } from "./util.js";

export const draft: ParamsOf<"campaigns.create"> = {
  name: "Quickstart clips (draft)",
  type: "clipping",
  platforms: ["tiktok", "youtube"],
  budgetCents: 50_000, // 500.00: money is always integer cents
  currency: "USD",
  config: { cpmCents: 300, holdDays: 7 }, // 3.00 per thousand verified views, paid after a 7-day hold
};

export async function run(ca = new ClickAmbassador(), { write = false } = {}) {
  const { data: me } = await ca.me.get();
  if (!me.organization) throw new Error("This script needs an organization token (ca_org_...)");
  console.log(`Acting in ${me.organization.name} as ${me.organization.role}`);

  // 1. List campaigns. `for await` walks every page.
  const campaigns = [];
  for await (const c of ca.campaigns.list()) campaigns.push(c);
  console.log(`\n${campaigns.length} campaigns`);
  for (const c of campaigns.slice(0, 10))
    console.log(
      `  ${c.status.padEnd(10)} ${c.name}: ${money(c.spendCents, c.currency)} of ${money(c.budgetCents, c.currency)}`,
    );

  // 2. A draft, then a dry run of publishing it: the API validates and answers as the real call would, changing nothing.
  if (!write) {
    console.log("\nWould create this draft (run again with --write to create it and dry-run publishing):");
    console.log(JSON.stringify(draft, null, 2));
  } else {
    const { data: created } = await ca.campaigns.create(draft); // an Idempotency-Key is generated for you
    console.log(`\nCreated draft ${created.id}`);
    try {
      await ca.campaigns.publish({ id: created.id }, { dryRun: true });
      console.log("Dry run: this draft could be published");
    } catch (err) {
      console.log(`Dry run: not ready to publish. ${explain(err)}`);
    } finally {
      await ca.campaigns.archive({ id: created.id });
      console.log("Archived the draft");
    }
  }

  // 3. Analytics of the first campaign.
  const first = campaigns[0];
  if (first) {
    const { data: a } = await ca.analytics.campaign.get({ id: first.id });
    console.log(`\nAnalytics for ${a.name}`);
    if ("views" in a)
      console.log(`  ${a.views} views, ${a.publications} publications, ${money(a.spendCents, a.currency)} spent`);
    else
      console.log(
        `  ${a.clicks} clicks, ${a.conversions} conversions, ${money(a.commissionCents, a.currency)} commission`,
      );
  }
}

if (isMain(import.meta.url))
  await run(undefined, { write: process.argv.includes("--write") }).catch((err) => {
    console.error(explain(err));
    process.exitCode = 1;
  });
