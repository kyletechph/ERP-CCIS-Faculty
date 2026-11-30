// Supabase Edge Function: create-faculty
// Only a signed-in, active SECRETARY can call this. It creates the auth user with the
// service-role key (which must never reach the browser) and the matching profile row.
//
// Deploy:  supabase functions deploy create-faculty
// (SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are injected automatically.)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

function tempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("") + "#7";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // 1) Who is calling?
  const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  const { data: caller, error: callerErr } = await admin.auth.getUser(token);
  if (callerErr || !caller.user) return json({ error: "Not signed in" }, 401);

  const { data: me } = await admin.from("profiles").select("id, role, is_active").eq("id", caller.user.id).single();
  if (!me || me.role !== "secretary" || !me.is_active) return json({ error: "Only the department secretary can create faculty accounts" }, 403);

  // 2) Validate input
  const b = await req.json().catch(() => ({}));
  const email = String(b.email ?? "").trim().toLowerCase();
  const fullName = String(b.full_name ?? "").trim();
  const employeeId = String(b.employee_id ?? "").trim();
  const employment = b.employment === "part_time" ? "part_time" : "full_time";
  const rank = b.rank ? String(b.rank).trim() : null;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "A valid email is required" }, 400);
  if (!fullName) return json({ error: "Full name is required" }, 400);
  if (!employeeId) return json({ error: "Employee ID is required" }, 400);

  const password = tempPassword();

  // 3) Create auth user (already confirmed; faculty must change the password on first login)
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name: fullName },
  });
  if (createErr || !created.user) return json({ error: createErr?.message ?? "Could not create user" }, 400);

  // 4) Create profile; roll the auth user back if this fails
  const { error: profErr } = await admin.from("profiles").insert({
    id: created.user.id, employee_id: employeeId, full_name: fullName, email,
    role: "faculty", employment, rank, must_change_password: true, created_by: me.id,
  });
  if (profErr) {
    await admin.auth.admin.deleteUser(created.user.id);
    return json({ error: profErr.message.includes("duplicate") ? "Employee ID or email already exists" : profErr.message }, 400);
  }

  return json({ id: created.user.id, email, temp_password: password });
});
