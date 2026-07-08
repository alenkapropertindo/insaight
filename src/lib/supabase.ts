import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://npzmfcaeadcrxejzfjmp.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_KEY || "sb_publishable_-Utdv4eT16v_VfyilE_T3Q_TWWajEC_";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Function to test if the URL & Key are correct and Supabase is reachable
export async function testSupabaseConnection(): Promise<{ connected: boolean; tablesCreated: boolean; error?: string }> {
  try {
    // 1. Test basic reachability & api key validity using root Rest API
    const response = await fetch(`${SUPABASE_URL}/rest/v1/`, {
      method: "GET",
      headers: {
        "apikey": SUPABASE_KEY,
        "Authorization": `Bearer ${SUPABASE_KEY}`
      }
    });

    if (!response.ok) {
      return { connected: false, tablesCreated: false, error: `Supabase returned status ${response.status}` };
    }

    // 2. Check if tables exist by doing a dry-run limit select
    let tablesCreated = true;
    try {
      const { error: membersError } = await supabase.from("members").select("id").limit(1);
      const { error: payoutsError } = await supabase.from("payouts").select("id").limit(1);

      // 42P01 is undefined table (relation does not exist) in PostgreSQL
      if (membersError && (membersError.code === "42P01" || membersError.message?.includes("does not exist"))) {
        tablesCreated = false;
      }
      if (payoutsError && (payoutsError.code === "42P01" || payoutsError.message?.includes("does not exist"))) {
        tablesCreated = false;
      }
    } catch (e: any) {
      console.warn("Error checking tables:", e);
      tablesCreated = false;
    }

    return { connected: true, tablesCreated };
  } catch (err: any) {
    console.error("Connection test failed:", err);
    return { connected: false, tablesCreated: false, error: err.message || "Unknown connection error" };
  }
}
