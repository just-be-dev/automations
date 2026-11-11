import * as Cloudflare from "@alchemy.run/cloudflare";

/** Shared D1 database for the automation index and entity store. */
export const AutomationsDatabase = Cloudflare.D1.Database("AutomationsDatabase", {
  migrations: "./migrations",
});
