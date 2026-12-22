// Crea usuarios y restablece contraseñas. Solo la puede usar un administrador activo y, si la tiene, con la verificación en dos pasos hecha.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
const cab = { "Access-Control-Allow-Origin": "https://feralejandro-max.github.io", "Vary": "Origin", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const di = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cab, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cab });
  if (req.method !== "POST") return di({ error: "Método no admitido" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!, pase = req.headers.get("Authorization") ?? "", sin = { auth: { persistSession: false } };
    const sb = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, sin);
    const { data: q } = await sb.auth.getUser(pase.replace(/^Bearer /i, ""));
    if (!q?.user) return di({ error: "Sesión no válida" }, 401);
    const { data: rol } = await createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { ...sin, global: { headers: { Authorization: pase } } }).rpc("mi_rol");
    if (rol !== "admin") return di({ error: "Solo un administrador puede hacer esto" }, 403);
    const b = await req.json(), clave = String(b.clave ?? "");
    if (clave.length < 12 || clave.length > 72) return di({ error: "La contraseña necesita entre 12 y 72 caracteres" }, 400);
    if (b.accion === "crear") {
      const correo = String(b.correo ?? "").trim().toLowerCase(), nuevo = String(b.rol ?? "");
      if (!/^\S+@\S+\.\S+$/.test(correo) || !["admin", "jefe", "cocina"].includes(nuevo)) return di({ error: "Revisa el correo y el permiso" }, 400);
      const { error: e0 } = await sb.from("invitados").upsert({ correo, creado: new Date().toISOString() });
      if (e0) return di({ error: "No se ha podido completar" }, 500);
      const { data, error } = await sb.auth.admin.createUser({ email: correo, password: clave, email_confirm: true });
      await sb.from("invitados").delete().eq("correo", correo);
      if (error) return di({ error: error.message }, 400);
      const { error: e2 } = await sb.from("perfiles").update({ nombre: String(b.nombre ?? "").slice(0, 120), rol: nuevo, activo: true }).eq("id", data.user.id);
      return e2 ? di({ error: e2.message }, 400) : di({ ok: true });
    }
    if (b.accion === "clave") {
      const { error } = await sb.auth.admin.updateUserById(String(b.id), { password: clave });
      return error ? di({ error: error.message }, 400) : di({ ok: true });
    }
    return di({ error: "Acción desconocida" }, 400);
  } catch { return di({ error: "No se ha podido completar" }, 500); }
});
