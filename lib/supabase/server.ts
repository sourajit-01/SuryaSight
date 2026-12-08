import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabaseConfig } from "./config";
import { failure } from "./http";

export async function createSupabaseServerClient() {
  const config = supabaseConfig();
  if (!config) return null;
  const store = await cookies();
  return createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: updates => {
        try {
          updates.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // A Server Component cannot write cookies; route handlers can.
          // Its proxy, if configured, handles refresh before rendering.
        }
      },
    },
  });
}

// Intentionally unexported to the browser; only route/server modules import
// server.ts (which depends on next/headers). Never use this client for sessions.
export function createSupabaseServiceClient() {
  const config = supabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  return config && secret ? createClient(config.url, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }) : null;
}

export async function requireUser() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { supabase: null, user: null, error: failure("Account features are not configured.", 503) } as const;
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { supabase: null, user: null, error: failure("Sign in to continue.", 401) } as const;
  return { supabase, user: data.user, error: null } as const;
}

export async function userIsAdmin(supabase: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>, userId: string) {
  const { data, error } = await supabase.from("admin_memberships").select("user_id").eq("user_id", userId).maybeSingle();
  return !error && !!data;
}
