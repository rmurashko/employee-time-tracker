import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";


const allowed = new Set([0, 15, 30]);

export async function POST(req: Request) {
  try {
    const { employee_id, pin, break1_minutes, break2_minutes } = await req.json();
    if (!employee_id || !pin) {
      return NextResponse.json({ error: "employee_id and pin required" }, { status: 400 });
    }

    const b1 = Number(break1_minutes ?? 0);
    const b2 = Number(break2_minutes ?? 0);
    if (!allowed.has(b1) || !allowed.has(b2)) {
      return NextResponse.json({ error: "Breaks must be 0, 15, or 30" }, { status: 400 });
    }

    const { data: ok, error: vErr } = await supabaseServer
      .rpc("verify_employee_pin", { p_employee_id: employee_id, p_pin: pin });

    if (vErr) return NextResponse.json({ error: vErr.message }, { status: 400 });
    if (!ok) return NextResponse.json({ error: "Invalid PIN" }, { status: 401 });

    const { data: openRows, error: findErr } = await supabaseServer
      .from("kiosk_time_entries")
      .select("id")
      .eq("employee_id", employee_id)
      .is("clock_out", null)
      .order("clock_in", { ascending: false })
      .limit(1);

    if (findErr) return NextResponse.json({ error: findErr.message }, { status: 400 });
    const open = openRows?.[0];
    if (!open) return NextResponse.json({ error: "No open shift found" }, { status: 400 });

    const { error: updErr } = await supabaseServer
      .from("kiosk_time_entries")
      .update({
        clock_out: new Date().toISOString(),
        break1_minutes: b1,
        break2_minutes: b2,
      })
      .eq("id", open.id);

    if (updErr) return NextResponse.json({ error: updErr.message }, { status: 400 });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}

