import type { Config } from "@netlify/functions";

import { processPendingCoachReplies } from "../../src/lib/coach-store";

export default async function handler(): Promise<Response> {
  try {
    const summary = await processPendingCoachReplies();
    console.info("Coach reply cron completed", summary);
    return new Response(JSON.stringify({ ok: true, ...summary }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Coach reply cron failed", error);
    return new Response(JSON.stringify({ ok: false }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}

export const config: Config = {
  schedule: "*/10 * * * *",
};
