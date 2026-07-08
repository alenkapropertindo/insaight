import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

let supabaseClient: any = null;

export function getSupabase() {
  let rawUrl = (process.env.SUPABASE_URL || "https://npzmfcaeadcrxejzfjmp.supabase.co").trim();
  const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || "sb_publishable_-Utdv4eT16v_VfyilE_T3Q_TWWajEC_").trim();

  // Automatically clean up common API URL copy-paste mistakes (like trailing /rest/v1/ or slashes)
  if (rawUrl.endsWith("/rest/v1/")) {
    rawUrl = rawUrl.substring(0, rawUrl.length - 9);
  } else if (rawUrl.endsWith("/rest/v1")) {
    rawUrl = rawUrl.substring(0, rawUrl.length - 8);
  }
  if (rawUrl.endsWith("/")) {
    rawUrl = rawUrl.substring(0, rawUrl.length - 1);
  }

  const supabaseUrl = rawUrl;

  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  if (!supabaseClient) {
    try {
      supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: false
        }
      });
    } catch (error) {
      console.error("Failed to initialize Supabase client:", error);
    }
  }
  return supabaseClient;
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.SUPABASE_URL || "https://npzmfcaeadcrxejzfjmp.supabase.co";
  const key = process.env.SUPABASE_ANON_KEY || "sb_publishable_-Utdv4eT16v_VfyilE_T3Q_TWWajEC_";
  return !!(url && key);
}
