// No token needed: the public marketplace. Run: npm run public
import { ClickAmbassador } from "@clickambassador/sdk";
import { isMain } from "./util.js";

export async function run(ca = new ClickAmbassador()) {
  const { data: campaigns } = await ca.public.campaigns.list();
  console.log(`${campaigns.length} campaigns on the first page of the public marketplace`);
  for (const c of campaigns.slice(0, 5)) console.log(`  ${c.type.padEnd(10)} ${c.name} (${c.orgName})`);
  const { data: categories } = await ca.public.categories.list();
  console.log(`${categories.length} categories`);
  return campaigns;
}

if (isMain(import.meta.url)) await run();
