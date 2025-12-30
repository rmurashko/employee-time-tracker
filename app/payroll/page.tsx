"use client";

import PageShell from "@/components/PageShell";
import AppHeader from "@/components/AppHeader";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

type WeeklyRow = {
  employee_id: number;
  full_name: string;
  pay_week_start: string;
  pay_week_end: string;
  total_hours: number;
  regular_hours: number;
  overtime_hours: number;
};

export default function PayrollPage() {
  const [rows, setRows] = useState<WeeklyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [week, setWeek] = useState<string>(""); // pay_week_start

  const card: React.CSSProperties = {
    marginTop: 16,
    background: "white",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 16,
    boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
  };

  const input: React.CSSProperties = {
    padding: 12,
    borderRadius: 10,
    border: "1px solid #e5e7eb",
    outline: "none",
  };

  const btn: React.CSSProperties = {
    padding: "10px 14px",
    fontWeight: 900,
    borderRadius: 10,
    border: "1px solid #e5e7eb",
    background: "white",
    cursor: "pointer",
  };

  const btnPrimary: React.CSSProperties = {
    ...btn,
    background: "#111827",
    color: "white",
    border: "1px solid #111827",
  };

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("kiosk_payroll_weekly_view")
        .select("*")
        .order("pay_week_start", { ascending: false })
        .order("full_name", { ascending: true });

      if (!error && data) {
        setRows(data as WeeklyRow[]);
        const newest = (data as WeeklyRow[])[0]?.pay_week_start;
        if (newest) setWeek(newest);
      }
      setLoading(false);
    })();
  }, []);

  const weeks = useMemo(() => {
    return Array.from(new Set(rows.map((r) => r.pay_week_start)));
  }, [rows]);

  const filtered = useMemo(() => {
    return week ? rows.filter((r) => r.pay_week_start === week) : rows;
  }, [rows, week]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, r) => {
        acc.total += Number(r.total_hours || 0);
        acc.reg += Number(r.regular_hours || 0);
        acc.ot += Number(r.overtime_hours || 0);
        return acc;
      },
      { total: 0, reg: 0, ot: 0 }
    );
  }, [filtered]);

  function downloadCsv(filename: string, csvText: string) {
    const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function toCsvRow(values: (string | number)[]) {
    return values.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",");
  }

  function exportSelectedWeekCsv() {
    if (!week) return;

    const anyRow = rows.find((r) => r.pay_week_start === week);
    const weekEnd = anyRow?.pay_week_end ?? "";

    const header = toCsvRow([
      "Employee",
      "Pay Week Start (Wed)",
      "Pay Week End (Tue)",
      "Total Hours",
      "Regular Hours",
      "Overtime Hours",
    ]);

    const lines = filtered.map((r) =>
      toCsvRow([
        r.full_name,
        r.pay_week_start,
        r.pay_week_end,
        Number(r.total_hours).toFixed(2),
        Number(r.regular_hours).toFixed(2),
        Number(r.overtime_hours).toFixed(2),
      ])
    );

    const csv = [header, ...lines].join("\n");
    const safeWeek = week.replaceAll("-", "");
    const safeEnd = String(weekEnd).replaceAll("-", "");
    downloadCsv(`payroll_${safeWeek}_${safeEnd}.csv`, csv);
  }

  return (
    <PageShell>
      <AppHeader title="Weekly Payroll" subtitle="Wed → Tue pay weeks · OT after 40 hours" />

      <div style={{ maxWidth: 980, margin: "0 auto" }}>
        {loading ? (
          <div style={card}>Loading…</div>
        ) : (
          <>
            {/* Controls */}
            <div style={card}>
              <div
                style={{
                  display: "flex",
                  gap: 12,
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                }}
              >
                <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                  <label style={{ fontWeight: 900 }}>Week starting (Wed):</label>
                  <select value={week} onChange={(e) => setWeek(e.target.value)} style={input}>
                    {weeks.map((w) => {
                      const end = rows.find((r) => r.pay_week_start === w)?.pay_week_end;
                      return (
                        <option key={w} value={w}>
                          {w} → {end}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <button
                  onClick={exportSelectedWeekCsv}
                  disabled={!week || filtered.length === 0}
                  style={btnPrimary}
                >
                  Download CSV
                </button>
              </div>

              {/* Totals */}
              <div
                style={{
                  marginTop: 14,
                  padding: 12,
                  borderRadius: 12,
                  border: "1px solid #e5e7eb",
                  background: "#f9fafb",
                }}
              >
                <div style={{ fontWeight: 900 }}>Company totals (selected week)</div>
                <div style={{ marginTop: 8 }}>
                  Total: <b>{totals.total.toFixed(2)}</b> hrs · Regular:{" "}
                  <b>{totals.reg.toFixed(2)}</b> hrs · OT: <b>{totals.ot.toFixed(2)}</b> hrs
                </div>
              </div>
            </div>

            {/* Table */}
            <div style={card}>
              <div style={{ fontWeight: 900, fontSize: 16 }}>Employee totals</div>
              <div style={{ opacity: 0.7, marginTop: 4, fontSize: 13 }}>
                Detailed punches are available at <b>/timesheet</b>.
              </div>

              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", marginTop: 12, borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th
                        style={{
                          textAlign: "left",
                          padding: 10,
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        Employee
                      </th>
                      <th
                        style={{
                          textAlign: "right",
                          padding: 10,
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        Total
                      </th>
                      <th
                        style={{
                          textAlign: "right",
                          padding: 10,
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        Regular
                      </th>
                      <th
                        style={{
                          textAlign: "right",
                          padding: 10,
                          borderBottom: "1px solid #e5e7eb",
                        }}
                      >
                        OT
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((r, idx) => (
                      <tr
                        key={`${r.employee_id}-${r.pay_week_start}`}
                        style={{ background: idx % 2 ? "#fff" : "#f9fafb" }}
                      >
                        <td style={{ padding: 10, borderBottom: "1px solid #f1f5f9" }}>
                          {r.full_name}
                        </td>
                        <td
                          style={{
                            padding: 10,
                            textAlign: "right",
                            borderBottom: "1px solid #f1f5f9",
                          }}
                        >
                          {Number(r.total_hours).toFixed(2)}
                        </td>
                        <td
                          style={{
                            padding: 10,
                            textAlign: "right",
                            borderBottom: "1px solid #f1f5f9",
                          }}
                        >
                          {Number(r.regular_hours).toFixed(2)}
                        </td>
                        <td
                          style={{
                            padding: 10,
                            textAlign: "right",
                            borderBottom: "1px solid #f1f5f9",
                          }}
                        >
                          {Number(r.overtime_hours).toFixed(2)}
                        </td>
                      </tr>
                    ))}

                    {filtered.length === 0 && (
                      <tr>
                        <td colSpan={4} style={{ padding: 14, opacity: 0.7 }}>
                          No payroll rows for this week yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </PageShell>
  );
}
