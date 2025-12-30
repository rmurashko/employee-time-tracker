import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

function isAdmin(req: Request) {
  const key = req.headers.get("x-admin-key");
  return key && process.env.ADMIN_KEY && key === process.env.ADMIN_KEY;
}

export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    if (!isAdmin(req)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await ctx.params; // ✅ Next 16 fix
    const employeeId = Number(id);

    if (!employeeId || employeeId <= 0) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    // Soft delete (archive)
    const { error } = await supabaseServer
      .from("employees")
      .update({
        is_active: false,
        deleted_at: new Date().toISOString(),
      })
      .eq("id", employeeId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Server error" }, { status: 500 });
  }
}
