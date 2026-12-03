import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { passwordRejection, tooShort } from "../_shared/passwordError.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authHeader = req.headers.get("Authorization")!;

    // Verify caller is admin
    const callerClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user: caller } } = await callerClient.auth.getUser();
    if (!caller) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: callerRoles } = await createClient(supabaseUrl, serviceRoleKey)
      .from("user_roles")
      .select("role")
      .eq("user_id", caller.id);

    const isAdmin = callerRoles?.some((r) => r.role === "admin" || r.role === "super_admin");
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Admin access required" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { email, password, fullName, role, roles, departmentId } = await req.json();

    if (!email || !password) {
      return new Response(JSON.stringify({ error: "Email and password are required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const short = tooShort(String(password));
    if (short) {
      return new Response(JSON.stringify(short), {
        status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Create user with auto-confirm
    const { data: newUser, error: createError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, department_id: departmentId },
    });

    if (createError) {
      const rejected = passwordRejection(createError);
      if (rejected) {
        return new Response(JSON.stringify(rejected), {
          status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: createError.message }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Normalize roles input (supports legacy `role` string + new `roles` array)
    const rolesList: string[] = Array.from(new Set(
      (Array.isArray(roles) ? roles : (role ? [role] : ["student"]))
        .filter((r: string) => ["student", "teacher", "admin"].includes(r))
    ));

    if (newUser.user && rolesList.length > 0) {
      await adminClient.from("user_roles").delete().eq("user_id", newUser.user.id);
      await adminClient.from("user_roles").insert(
        rolesList.map((r) => ({ user_id: newUser.user!.id, role: r }))
      );
    }

    // Ensure profile row exists (no auth trigger in this project)
    if (newUser.user) {
      const { error: profileError } = await adminClient
        .from("profiles")
        .upsert(
          {
            user_id: newUser.user.id,
            full_name: fullName || null,
            email,
            department_id: departmentId || null,
          },
          { onConflict: "user_id" },
        );
      if (profileError) {
        return new Response(JSON.stringify({ error: `Profile creation failed: ${profileError.message}` }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    return new Response(JSON.stringify({ user: newUser.user }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
