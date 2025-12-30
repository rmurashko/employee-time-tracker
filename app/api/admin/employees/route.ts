import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

function isAdmin(req: Request) {
  const key = req.headers.get("x-admin-key");
  return key && process.env.ADMIN_KEY && key === process.env.ADMIN_KEY;
}

export async function GET(req: Request) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Optional: allow ?include_deleted=1 for admin view later
  const url = new URL(req.url);
  const includeDeleted = url.searchParams.get("include_deleted") === "1";

  let q = supabaseServer
    .from("employees")
    .select("id, full_name, is_active, created_at, deleted_at")
    .order("full_name", { ascending: true });

  // Default: hide deleted employees from list
  if (!includeDeleted) q = q.is("deleted_at", null);

  const { data, error } = await q;

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ employees: data ?? [] });
}

export async function POST(req: Request) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { full_name } = await req.json();
    if (!full_name || !String(full_name).trim()) {
      return NextResponse.json({ error: "full_name required" }, { status: 400 });
    }

    // create employee + one-time pin
    const { data, error } = await supabaseServer.rpc("create_employee_with_pin", {
      p_full_name: String(full_name).trim(),
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    const row = Array.isArray(data) ? data[0] : data;
    return NextResponse.json({ created: row });
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
}
