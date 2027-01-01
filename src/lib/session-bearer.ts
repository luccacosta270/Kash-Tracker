import { createMiddleware } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";

/**
 * Server-function middleware: the browser attaches the signed-in user's access token,
 * and the server rejects the call unless that token belongs to a real user.
 */
export const requireSignedInUser = createMiddleware({ type: "function" })
  .client(async ({ next }) => {
    const { supabase } = await import("@/integrations/supabase/client");
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return next(token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
  })
  .server(async ({ next }) => {
    const token = (getRequestHeader("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) throw new Error("Unauthorized");

    const url = process.env["SUPABASE_URL"] ?? import.meta.env.VITE_SUPABASE_URL;
    const key =
      process.env["SUPABASE_PUBLISHABLE_KEY"] ?? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) throw new Error("Unauthorized");

    return next({ context: { userId: data.user.id } });
  });
