"use client";

import PageShell from "@/components/PageShell";
import AppHeader from "@/components/AppHeader";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

type Employee = { id: number; full_name: string };

export default function KioskPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeeId, setEmployeeId] = useState<number | "">("");
  const [pin, setPin] = useState("");
  const [break1, setBreak1] = useState(0);
  const [break2, setBreak2] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const IDLE_MS = 60_000; // 60 seconds (change if you want)

  const [status, setStatus] = useState<{
    clocked_in: boolean;
    clock_in: string | null;
  } | null>(null);

  const card: React.CSSProperties = {
    marginTop: 16,
    background: "white",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 16,
    boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
  };

  const label: React.CSSProperties = { fontWeight: 800 };

  const input: React.CSSProperties = {
    width: "100%",
    padding: 12,
    marginTop: 8,
    fontSize: 16,
    borderRadius: 10,
    border: "1px solid #e5e7eb",
    outline: "none",
  };

  const btn: React.CSSProperties = {
    flex: 1,
    padding: 14,
    fontWeight: 900,
    fontSize: 16,
    borderRadius: 12,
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

  function resetKiosk() {
    setEmployeeId("");
    setPin("");
    setBreak1(0);
    setBreak2(0);
    setMsg(null);
    setStatus(null);
  }

  // ✅ Idle auto-reset (shared kiosk safety)
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;

    const bump = () => {
      if (t) clearTimeout(t);
      t = setTimeout(() => {
        resetKiosk();
      }, IDLE_MS);
    };

    bump(); // start timer

    const events = ["mousemove", "mousedown", "keydown", "touchstart", "scroll"];
    events.forEach((ev) => window.addEventListener(ev, bump, { passive: true }));

    return () => {
      if (t) clearTimeout(t);
      events.forEach((ev) => window.removeEventListener(ev, bump as any));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("employees")
        .select("id, full_name")
        .eq("is_active", true)
        .order("full_name", { ascending: true });

      if (error) setMsg(error.message);
      else setEmployees(data ?? []);
    })();
  }, []);

  async function checkStatus(empId: number, empPin: string) {
    const res = await fetch("/api/kiosk/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employee_id: empId, pin: empPin }),
    });

    const json = await res.json();

    if (!res.ok) {
      setStatus(null);
      return;
    }

    setStatus({
      clocked_in: !!json.clocked_in,
      clock_in: json.clock_in ?? null,
    });
  }

  useEffect(() => {
    if (typeof employeeId === "number" && pin.length === 4) {
      checkStatus(employeeId, pin);
    } else {
      setStatus(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeeId, pin]);

  async function clockIn() {
    setMsg(null);
    if (!employeeId) return setMsg("Select your name.");
    if (pin.length !== 4) return setMsg("Enter your 4-digit PIN.");

    setLoading(true);
    const res = await fetch("/api/kiosk/clock-in", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employee_id: employeeId, pin }),
    });
    const json = await res.json();
    setLoading(false);

    if (!res.ok) setMsg(json.error || "Clock in failed");
    else {
      setMsg("Clocked in ✅");
      setStatus({ clocked_in: true, clock_in: new Date().toISOString() });

      // keep breaks cleared
      setPin("");
      setBreak1(0);
      setBreak2(0);

      // ✅ auto reset screen after success (shared kiosk)
      setTimeout(() => resetKiosk(), 1500);
    }
  }

  async function clockOut() {
    setMsg(null);
    if (!employeeId) return setMsg("Select your name.");
    if (pin.length !== 4) return setMsg("Enter your 4-digit PIN.");

    setLoading(true);
    const res = await fetch("/api/kiosk/clock-out", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employee_id: employeeId,
        pin,
        break1_minutes: break1,
        break2_minutes: break2,
      }),
    });
    const json = await res.json();
    setLoading(false);

    if (!res.ok) setMsg(json.error || "Clock out failed");
    else {
      setMsg("Clocked out ✅");
      setStatus({ clocked_in: false, clock_in: null });

      setPin("");
      setBreak1(0);
      setBreak2(0);

      // ✅ auto reset screen after success (shared kiosk)
      setTimeout(() => resetKiosk(), 1500);
    }
  }

  return (
    <PageShell>
      <AppHeader title="Time Clock" subtitle="Name + PIN · Clock in/out · Breaks" />

      <div style={{ ...card, maxWidth: 560, marginLeft: "auto", marginRight: "auto" }}>
        <div style={{ display: "grid", gap: 12 }}>
          <div>
            <label style={label}>Select your name</label>
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value ? Number(e.target.value) : "")}
              style={input}
            >
              <option value="">-- Choose --</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.full_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={label}>PIN</label>
            <input
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              inputMode="numeric"
              placeholder="4-digit PIN"
              style={input}
            />
          </div>

          {status && (
            <div
              style={{
                padding: 12,
                border: "1px solid #e5e7eb",
                borderRadius: 12,
                background: status.clocked_in ? "#ecfdf5" : "#f9fafb",
              }}
            >
              {status.clocked_in ? (
                <div style={{ fontWeight: 900 }}>
                  Status: CLOCKED IN ✅
                  <div style={{ fontWeight: 600, marginTop: 6 }}>
                    Since: {new Date(status.clock_in as string).toLocaleString()}
                  </div>
                </div>
              ) : (
                <div style={{ fontWeight: 900 }}>Status: NOT CLOCKED IN</div>
              )}
            </div>
          )}

          <div style={{ display: "flex", gap: 12 }}>
            <button onClick={clockIn} disabled={loading} style={btnPrimary}>
              Clock In
            </button>
            <button onClick={clockOut} disabled={loading} style={btn}>
              Clock Out
            </button>
          </div>

          <div style={{ padding: 12, border: "1px solid #e5e7eb", borderRadius: 12 }}>
            <div style={{ fontWeight: 900, marginBottom: 10 }}>
              Breaks (choose when clocking out)
            </div>

            <div style={{ display: "flex", gap: 12 }}>
              <div style={{ flex: 1 }}>
                <label>Break 1</label>
                <select
                  value={break1}
                  onChange={(e) => setBreak1(Number(e.target.value))}
                  style={{ ...input, marginTop: 6 }}
                >
                  <option value={0}>No break</option>
                  <option value={15}>15 minutes</option>
                  <option value={30}>30 minutes</option>
                </select>
              </div>

              <div style={{ flex: 1 }}>
                <label>Break 2</label>
                <select
                  value={break2}
                  onChange={(e) => setBreak2(Number(e.target.value))}
                  style={{ ...input, marginTop: 6 }}
                >
                  <option value={0}>No break</option>
                  <option value={15}>15 minutes</option>
                  <option value={30}>30 minutes</option>
                </select>
              </div>
            </div>
          </div>

          {msg && (
            <div style={{ fontWeight: 800, padding: 12, borderRadius: 12, background: "#f3f4f6" }}>
              {msg}
            </div>
          )}

          <div style={{ opacity: 0.7, fontSize: 13 }}>
            Use this page on the shared computer: <b>/kiosk</b>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
