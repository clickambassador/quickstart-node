import { pathToFileURL } from "node:url";
import { ClickAmbassadorError, InvalidError } from "@clickambassador/sdk";

/** Money is integer cents everywhere in the API. Format only for display. */
export const money = (cents: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

export const isMain = (url: string) => process.argv[1] !== undefined && url === pathToFileURL(process.argv[1]).href;

/** One readable line per failure, by error code; anything unexpected is thrown on. */
export function explain(err: unknown): string {
  if (err instanceof InvalidError)
    return `invalid: ${err.message}${(err.details ?? []).map((d) => `\n    ${d.path}: ${d.message}`).join("")}`;
  if (err instanceof ClickAmbassadorError)
    return `${err.code} (${err.status}): ${err.message}${err.requestId ? ` [request ${err.requestId}]` : ""}`;
  throw err;
}
