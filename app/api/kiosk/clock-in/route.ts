import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";


export async function POST(req: Request) {
  try {
    const { employee_id, pin } = await req.json();
    if (!employee_id || !pin) {
      return NextResponse.json({ error: "employee_id and pin required" }, { status: 400 });
    }

    const { data: ok, error: vErr } = await supabaseServer
      .rpc("verify_employee_pin", { p_employee_id: employee_id, p_pin: pin });

    if (vErr) return NextResponse.json({ error: vErr.message }, { status: 400 });
    if (!ok) return NextResponse.json({ error: "Invalid PIN" }, { status: 401 });

    const { error } = await supabaseServer.from("kiosk_time_entries").insert({ employee_id });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
