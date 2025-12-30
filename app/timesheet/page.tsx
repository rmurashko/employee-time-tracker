"use client";

import PageShell from "@/components/PageShell";
import AppHeader from "@/components/AppHeader";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

type Row = {
  id: number;
  employee_id: number;
  full_name: string;
  work_date: string; // YYYY-MM-DD
  clock_in: string;
  clock_out: string;
  break1_minutes: number;
  break2_minutes: number;
  hours_worked: number;
  notes?: string | null;
};

type Employee = { id: number; full_name: string };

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

function getAdminKeyIfValid(): string | null {
  try {
    const key = sessionStorage.getItem("ADMIN_KEY") || "";
    const exp = Number(sessionStorage.getItem("ADMIN_KEY_EXPIRES_AT") || "0");

    if (!key) return null;
    if (!exp || Date.now() > exp) {
      sessionStorage.removeItem("ADMIN_KEY");
      sessionStorage.removeItem("ADMIN_KEY_EXPIRES_AT");
      return null;
    }
    return key;
  } catch {
    return null;
  }
}

export default function TimesheetPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // Admin detection (session-based)
  const [adminKey, setAdminKey] = useState<string | null>(null);

  // Employee login for self view (dropdown + PIN)
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | "">("");
  const [pin, setPin] = useState<string>("");

  // Filters (admin only for employeeName)
  const [employeeName, setEmployeeName] = useState<string>("ALL");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  const isAdminMode = !!adminKey;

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

  async function loadEmployees() {
    const { data } = await supabase
      .from("employees")
      .select("id, full_name")
      .eq("is_active", true)
      .order("full_name", { ascending: true });

    setEmployees((data as Employee[]) ?? []);
  }

  function setDefaultDatesLast7Days() {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const dd = String(today.getDate()).padStart(2, "0");
    const end = `${yyyy}-${mm}-${dd}`;

    const sevenAgo = new Date(today);
    sevenAgo.setDate(today.getDate() - 7);
    const sY = sevenAgo.getFullYear();
    const sM = String(sevenAgo.getMonth() + 1).padStart(2, "0");
    const sD = String(sevenAgo.getDate()).padStart(2, "0");
    const start = `${sY}-${sM}-${sD}`;

    setStartDate(start);
    setEndDate(end);
  }

  async function fetchTimesheet(opts: {
    employee_id?: number;
    pin?: string;
    admin_key?: string;
    start_date?: string;
    end_date?: string;
  }) {
    setMsg(null);
    setLoading(true);

    const res = await fetch("/api/timesheet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(opts),
    });

    const json = await res.json();
    setLoading(false);

    if (!res.ok) {
      setRows([]);
      setMsg(json.error || "Failed to load timesheet");
      return;
    }

    setRows((json.rows as Row[]) ?? []);
  }

  function exportCsv() {
    const header = toCsvRow([
      "Employee ID",
      "Name",
      "Work Date",
      "Clock In",
      "Clock Out",
      "Break Minutes",
      "Hours Worked",
      "Notes",
    ]);

    const lines = filteredRows.map((r) =>
      toCsvRow([
        r.employee_id,
        r.full_name,
        r.work_date,
        new Date(r.clock_in).toLocaleString(),
        new Date(r.clock_out).toLocaleString(),
        (Number(r.break1_minutes || 0) + Number(r.break2_minutes || 0)).toString(),
        Number(r.hours_worked).toFixed(2),
        r.notes || "",
      ])
    );

    const csv = [header, ...lines].join("\n");

    const empPart =
      isAdminMode ? (employeeName === "ALL" ? "all" : employeeName.replaceAll(" ", "_")) : "self";
    const startPart = startDate ? startDate.replaceAll("-", "") : "start";
    const endPart = endDate ? endDate.replaceAll("-", "") : "end";

    downloadCsv(`timesheet_${empPart}_${startPart}_${endPart}.csv`, csv);
  }

  function clearFilters() {
    setEmployeeName("ALL");
    setStartDate("");
    setEndDate("");
  }

  // Detect admin key + listen for admin key changes
  useEffect(() => {
    const refreshAdmin = () => setAdminKey(getAdminKeyIfValid());
    refreshAdmin();

    window.addEventListener("admin-key-updated", refreshAdmin);
    return () => window.removeEventListener("admin-key-updated", refreshAdmin);
  }, []);

  // Load employees for dropdown (both employee + admin)
  useEffect(() => {
    loadEmployees();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // On first load, set default dates
  useEffect(() => {
    setDefaultDatesLast7Days();
  }, []);

  // Auto-refresh for admin when date filters change
  useEffect(() => {
    if (!isAdminMode) return;
    if (!startDate && !endDate) return;

    fetchTimesheet({
      admin_key: adminKey || undefined,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdminMode, startDate, endDate]);

  // For admin employee dropdown filter, do it client-side
  const filteredRows = useMemo(() => {
    if (!isAdminMode) return rows;
    if (employeeName === "ALL") return rows;
    return rows.filter((r) => r.full_name === employeeName);
  }, [rows, isAdminMode, employeeName]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => {
        acc.hours += Number(r.hours_worked || 0);
        acc.breaks += Number(r.break1_minutes || 0) + Number(r.break2_minutes || 0);
        return acc;
      },
      { hours: 0, breaks: 0 }
    );
  }, [filteredRows]);

  async function employeeLoginLoad() {
    if (!selectedEmployeeId) {
      setMsg("Select your name.");
      return;
    }
    if (pin.length !== 4) {
      setMsg("Enter your 4-digit PIN.");
      return;
    }

    await fetchTimesheet({
      employee_id: selectedEmployeeId,
      pin,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
    });
  }

  return (
    <PageShell>
      <AppHeader
        title="Timesheet"
        subtitle={
          isAdminMode
            ? "ADMIN MODE: filter/export all entries"
            : "EMPLOYEE MODE: select your name + PIN to view your timesheet"
        }
      />

      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        {/* EMPLOYEE LOGIN (only if not admin) */}
        {!isAdminMode && (
          <div style={card}>
            <div style={{ fontWeight: 900, fontSize: 16 }}>Employee Login</div>
            <div style={{ opacity: 0.75, marginTop: 6 }}>
              Select your name and enter your PIN to view your timesheet.
            </div>

            <div style={{ display: "flex", gap: 12, marginTop: 12, flexWrap: "wrap" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontWeight: 800 }}>Your Name</label>
                <select
                  value={selectedEmployeeId}
                  onChange={(e) =>
                    setSelectedEmployeeId(e.target.value ? Number(e.target.value) : "")
                  }
                  style={{ ...input, minWidth: 260 }}
                >
                  <option value="">-- Select your name --</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.full_name}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontWeight: 800 }}>PIN</label>
                <input
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  inputMode="numeric"
                  placeholder="4-digit PIN"
                  style={{ ...input, minWidth: 220 }}
                />
              </div>

              <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
                <button onClick={employeeLoginLoad} style={btnPrimary} disabled={loading}>
                  View My Timesheet
                </button>
              </div>
            </div>

            {!isAdminMode && (
              <div style={{ marginTop: 10, opacity: 0.7, fontSize: 13 }}>
                Tip: After changing dates below, click <b>View My Timesheet</b> again.
              </div>
            )}
          </div>
        )}

        {/* FILTERS */}
        <div style={card}>
          <div style={{ fontWeight: 900, fontSize: 16 }}>Filters</div>

          <div style={{ display: "flex", gap: 12, marginTop: 12, flexWrap: "wrap" }}>
            {/* Admin can filter by employee */}
            {isAdminMode && (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontWeight: 800 }}>Employee</label>
                <select
                  value={employeeName}
                  onChange={(e) => setEmployeeName(e.target.value)}
                  style={{ ...input, minWidth: 260 }}
                >
                  <option value="ALL">All employees</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.full_name}>
                      {e.full_name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontWeight: 800 }}>Start date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                style={input}
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontWeight: 800 }}>End date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                style={input}
              />
            </div>

            <div style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
              <button onClick={exportCsv} disabled={filteredRows.length === 0} style={btnPrimary}>
                Export CSV
              </button>

              {isAdminMode && (
                <button onClick={clearFilters} style={btn}>
                  Clear
                </button>
              )}
            </div>
          </div>

          <div
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 12,
              border: "1px solid #e5e7eb",
              background: "#f9fafb",
            }}
          >
            <b>Totals (filtered):</b> Hours <b>{totals.hours.toFixed(2)}</b> · Breaks{" "}
            <b>{totals.breaks}</b> min · Rows <b>{filteredRows.length}</b>
          </div>
        </div>

        {/* Messages */}
        {msg && (
          <div style={{ ...card, background: "#f3f4f6" }}>
            <div style={{ fontWeight: 800 }}>{msg}</div>
          </div>
        )}

        {/* Table */}
        <div style={card}>
          {loading ? (
            <div>Loading…</div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: "left", padding: 10, borderBottom: "1px solid #e5e7eb" }}>
                      Name
                    </th>
                    <th style={{ textAlign: "left", padding: 10, borderBottom: "1px solid #e5e7eb" }}>
                      Date
                    </th>
                    <th style={{ textAlign: "left", padding: 10, borderBottom: "1px solid #e5e7eb" }}>
                      Clock In
                    </th>
                    <th style={{ textAlign: "left", padding: 10, borderBottom: "1px solid #e5e7eb" }}>
                      Clock Out
                    </th>
                    <th style={{ textAlign: "right", padding: 10, borderBottom: "1px solid #e5e7eb" }}>
                      Breaks
                    </th>
                    <th style={{ textAlign: "right", padding: 10, borderBottom: "1px solid #e5e7eb" }}>
                      Hours
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((r, idx) => (
                    <tr key={r.id} style={{ background: idx % 2 ? "#fff" : "#f9fafb" }}>
                      <td style={{ padding: 10, borderBottom: "1px solid #f1f5f9" }}>{r.full_name}</td>
                      <td style={{ padding: 10, borderBottom: "1px solid #f1f5f9" }}>{r.work_date}</td>
                      <td style={{ padding: 10, borderBottom: "1px solid #f1f5f9" }}>
                        {new Date(r.clock_in).toLocaleTimeString()}
                      </td>
                      <td style={{ padding: 10, borderBottom: "1px solid #f1f5f9" }}>
                        {new Date(r.clock_out).toLocaleTimeString()}
                      </td>
                      <td style={{ padding: 10, textAlign: "right", borderBottom: "1px solid #f1f5f9" }}>
                        {Number(r.break1_minutes || 0) + Number(r.break2_minutes || 0)} min
                      </td>
                      <td style={{ padding: 10, textAlign: "right", borderBottom: "1px solid #f1f5f9" }}>
                        {Number(r.hours_worked).toFixed(2)}
                      </td>
                    </tr>
                  ))}

                  {filteredRows.length === 0 && (
                    <tr>
                      <td colSpan={6} style={{ padding: 14, opacity: 0.7 }}>
                        {isAdminMode
                          ? "No entries match your filters."
                          : "Select your name + PIN above to view your timesheet."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </PageShell>
  );
}
