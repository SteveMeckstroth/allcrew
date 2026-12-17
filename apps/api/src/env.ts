declare global {
  interface Env {
    /** Optional. Set with `npx wrangler secret put REVENUECAT_WEBHOOK_AUTH`. */
    REVENUECAT_WEBHOOK_AUTH?: string;
  }
}

export {};
