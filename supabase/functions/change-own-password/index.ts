import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { changeOwnPassword } from "./flow.ts";

const inputSchema = z.object({ currentPassword: z.string().max(4096), newPassword: z.string().max(4096) }).strict();
const json = (body: unknown, status: number) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
});
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ code: "method_not_allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({ code: "server_configuration_error" }, 503);
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ code: "session_not_found" }, 401);
  try {
    const parsed = inputSchema.safeParse(await req.json());
    if (!parsed.success) return json({ code: "invalid_input" }, 400);
    const callerClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const result = await changeOwnPassword(parsed.data, {
      caller: async () => {
        const { data, error } = await callerClient.auth.getUser(authorization.slice(7));
        return error ? null : data.user;
      },
      hasPassword: async (id) => {
        const { data, error } = await admin.rpc("password_change_has_password", { p_user_id: id });
        if (error) throw new Error("password_presence_check_failed");
        return data === true;
      },
      verify: async (email, password) => {
        // Isolated password grant: no browser storage, signOut, or global revocation.
        // Discard the returned tokens; existing logins are not touched by verification.
        const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
          method: "POST", headers: { apikey: anon, "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const body = await response.json();
        if (!response.ok) return { error: { code: body.error_code || (typeof body.code === "string" ? body.code : "current_password_verification_failed") } };
        return { userId: body.user?.id };
      },
      update: async (id, password) => {
        const { error } = await admin.auth.admin.updateUserById(id, { password });
        return error;
      },
    });
    return json(result.body, result.status);
  } catch (error) {
    // Never log bodies, credentials, tokens, or auth-server messages.
    const code = error instanceof Error && error.message === "password_presence_check_failed" ? error.message : "unexpected_failure";
    console.error("change-own-password failed", { code });
    return json({ code }, 503);
  }
});
