// Crea usuarios y restablece contraseñas. Solo la puede usar un administrador activo.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
const cab = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const di = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cab, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cab });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const { data: q } = await sb.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer /i, ""));
    if (!q?.user) return di({ error: "Sesión no válida" }, 401);
    const { data: yo } = await sb.from("perfiles").select("rol,activo").eq("id", q.user.id).maybeSingle();
    if (!yo?.activo || yo.rol !== "admin") return di({ error: "Solo un administrador puede hacer esto" }, 403);
    const b = await req.json(), clave = String(b.clave ?? "");
    if (clave.length < 10) return di({ error: "La contraseña necesita al menos 10 caracteres" }, 400);
    if (b.accion === "crear") {
      const correo = String(b.correo ?? "").trim(), rol = String(b.rol ?? "");
      if (!/^\S+@\S+\.\S+$/.test(correo) || !["admin", "jefe", "cocina"].includes(rol)) return di({ error: "Revisa el correo y el permiso" }, 400);
      const { data, error } = await sb.auth.admin.createUser({ email: correo, password: clave, email_confirm: true });
      if (error) return di({ error: error.message }, 400);
      const { error: e2 } = await sb.from("perfiles").update({ nombre: String(b.nombre ?? "").slice(0, 120), rol, activo: true }).eq("id", data.user.id);
      return e2 ? di({ error: e2.message }, 400) : di({ ok: true });
    }
    if (b.accion === "clave") {
      const { error } = await sb.auth.admin.updateUserById(String(b.id), { password: clave });
      return error ? di({ error: error.message }, 400) : di({ ok: true });
    }
    return di({ error: "Acción desconocida" }, 400);
  } catch { return di({ error: "No se ha podido completar" }, 500); }
});
