import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

function isAdmin(req: Request) {
  const key = req.headers.get("x-admin-key");
  return key && process.env.ADMIN_KEY && key === process.env.ADMIN_KEY;
}

export async function POST(req: Request) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { employee_id } = await req.json();
    if (!employee_id) return NextResponse.json({ error: "employee_id required" }, { status: 400 });

    const { data, error } = await supabaseServer.rpc("reset_employee_pin", {
      p_employee_id: employee_id,
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    const row = Array.isArray(data) ? data[0] : data;
    return NextResponse.json({ reset: row });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
