import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

function isAdmin(req: Request) {
  const key = req.headers.get("x-admin-key");
  return key && process.env.ADMIN_KEY && key === process.env.ADMIN_KEY;
}

export async function POST(req: Request) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { employee_id, is_active } = await req.json();
    if (!employee_id) return NextResponse.json({ error: "employee_id required" }, { status: 400 });

    const { error } = await supabaseServer
      .from("employees")
      .update({ is_active: !!is_active })
      .eq("id", employee_id);

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
