import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

export async function POST(req: Request) {
  try {
    const { employee_id, pin } = await req.json();

    if (!employee_id || !pin) {
      return NextResponse.json({ error: "employee_id and pin required" }, { status: 400 });
    }

    // Verify PIN
    const { data: ok, error: vErr } = await supabaseServer.rpc("verify_employee_pin", {
      p_employee_id: employee_id,
      p_pin: pin,
    });

    if (vErr) return NextResponse.json({ error: vErr.message }, { status: 400 });
    if (!ok) return NextResponse.json({ error: "Invalid PIN" }, { status: 401 });

    // Find open shift (if any)
    const { data, error } = await supabaseServer
      .from("kiosk_time_entries")
      .select("id, clock_in")
      .eq("employee_id", employee_id)
      .is("clock_out", null)
      .order("clock_in", { ascending: false })
      .limit(1);

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    const open = data?.[0] ?? null;

    return NextResponse.json({
      clocked_in: !!open,
      clock_in: open?.clock_in ?? null,
    });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
