import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const {
      employee_id,
      pin,
      start_date,
      end_date,
      admin_key,
    }: {
      employee_id?: number;
      pin?: string;
      start_date?: string; // YYYY-MM-DD
      end_date?: string; // YYYY-MM-DD
      admin_key?: string;
    } = body;

    // --- Admin mode (optional override) ---
    const ADMIN_KEY = process.env.ADMIN_KEY || "";
    const adminMode = !!ADMIN_KEY && !!admin_key && admin_key === ADMIN_KEY;

    // --- Employee mode requires employee_id + pin ---
    if (!adminMode) {
      if (!employee_id || !pin) {
        return NextResponse.json(
          { error: "Employee ID and PIN required." },
          { status: 400 }
        );
      }

      // verify pin using your Supabase function:
      // public.verify_employee_pin(p_employee_id int, p_pin text) returns boolean
      const { data: ok, error: verr } = await supabaseServer.rpc(
        "verify_employee_pin",
        {
          p_employee_id: employee_id,
          p_pin: pin,
        }
      );

      if (verr) {
        return NextResponse.json({ error: verr.message }, { status: 500 });
      }
      if (!ok) {
        return NextResponse.json({ error: "Invalid ID or PIN." }, { status: 401 });
      }
    }

    // --- Query secure view ---
    let q = supabaseServer.from("kiosk_timesheet_secure_view").select("*");

    // If not admin, only return rows for that employee
    if (!adminMode) {
      q = q.eq("employee_id", employee_id as number);
    }

    // Date filters (optional)
    if (start_date) q = q.gte("work_date", start_date);
    if (end_date) q = q.lte("work_date", end_date);

    // Sort
    q = q.order("work_date", { ascending: false }).order("full_name", { ascending: true });

    const { data, error } = await q;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ rows: data ?? [] });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Server error" },
      { status: 500 }
    );
  }
}
