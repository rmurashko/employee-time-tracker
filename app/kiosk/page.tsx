"use client";

import BigClock from "@/components/BigClock";
import PageShell from "@/components/PageShell";
import AppHeader from "@/components/AppHeader";
import { useEffect, useMemo, useState } from "react";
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

  const IDLE_MS = 60_000;

  const [status, setStatus] = useState<{
    clocked_in: boolean;
    clock_in: string | null;
  } | null>(null);

  const styles = useMemo(() => {
    const navy = "#0b1f3a";
    const silver = "rgba(192,192,192,0.55)";

    const card: React.CSSProperties = {
      marginTop: 10,
      background: "linear-gradient(180deg, rgba(255,255,255,0.96), rgba(255,255,255,0.90))",
      border: "1px solid rgba(255,255,255,0.18)",
      borderRadius: 18,
      padding: 16,
      boxShadow: "0 22px 50px rgba(0,0,0,0.22)",
      backdropFilter: "blur(10px)",
    };

    const sectionTitle: React.CSSProperties = {
      fontWeight: 1000,
      fontSize: 14,
      letterSpacing: 0.3,
      color: navy,
    };

    const label: React.CSSProperties = { fontWeight: 900, color: navy };

    const input: React.CSSProperties = {
      width: "100%",
      padding: 12,
      marginTop: 8,
      fontSize: 16,
      borderRadius: 12,
      border: "1px solid rgba(11,31,58,0.18)",
      background: "rgba(255,255,255,0.98)",
      color: navy,
      outline: "none",
      boxShadow: "0 1px 0 rgba(255,255,255,0.35) inset",
    };

    const btnBase: React.CSSProperties = {
      flex: 1,
      padding: 14,
      fontWeight: 1000,
      fontSize: 16,
      borderRadius: 14,
      border: `1px solid rgba(11,31,58,0.22)`,
      background: "rgba(255,255,255,0.96)",
      color: navy,
      cursor: "pointer",
      boxShadow: "0 10px 20px rgba(0,0,0,0.10)",
    };

    const btnPrimary: React.CSSProperties = {
      ...btnBase,
      background: "linear-gradient(180deg, #0b1f3a, #071428)",
      color: "white",
      border: "1px solid rgba(255,255,255,0.18)",
      boxShadow: "0 16px 30px rgba(11,31,58,0.35)",
    };

    const btnDisabled: React.CSSProperties = {
      opacity: 0.55,
      cursor: "not-allowed",
      boxShadow: "none",
    };

    const badge: React.CSSProperties = {
      display: "inline-flex",
      alignItems: "center",
      gap: 8,
      padding: "6px 10px",
      borderRadius: 999,
      border: `1px solid rgba(11,31,58,0.18)`,
      background: "rgba(255,255,255,0.85)",
      color: navy,
      fontWeight: 900,
      fontSize: 12,
    };

    const hint: React.CSSProperties = {
      marginTop: 10,
      opacity: 0.85,
      fontSize: 13,
      color: "rgba(11,31,58,0.85)",
    };

    const divider: React.CSSProperties = {
      height: 1,
      width: "100%",
      background: `linear-gradient(90deg, transparent, ${silver}, transparent)`,
      margin: "14px 0",
    };

    return { card, sectionTitle, label, input, btnBase, btnPrimary, btnDisabled, badge, hint, divider };
  }, []);

  function resetKiosk() {
    setEmployeeId("");
    setPin("");
    setBreak1(0);
    setBreak2(0);
    setMsg(null);
    setStatus(null);
  }

  // Idle auto-reset
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;

    const bump = () => {
      if (t) clearTimeout(t);
      t = setTimeout(() => resetKiosk(), IDLE_MS);
    };

    bump();

    const events = ["mousemove", "mousedown", "keydown", "touchstart", "scroll"];
    events.forEach((ev) => window.addEventListener(ev, bump, { passive: true }));

    return () => {
      if (t) clearTimeout(t);
      events.forEach((ev) => window.removeEventListener(ev, bump as any));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load employees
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
    if (typeof employeeId === "number" && pin.length === 4) checkStatus(employeeId, pin);
    else setStatus(null);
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
      setTimeout(() => resetKiosk(), 1500);
    }
  }

  const canSubmit = !!employeeId && pin.length === 4 && !loading;

  return (
    <PageShell>
      <AppHeader title="Time Clock" subtitle="Name + PIN · Clock in/out · Breaks" />

      <div style={{ maxWidth: 620, margin: "0 auto" }}>
        <BigClock />

        <div style={styles.card}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <div style={styles.sectionTitle}>KIOSK</div>

            {status && (
              <div style={styles.badge}>
                {status.clocked_in ? "● CLOCKED IN" : "○ NOT CLOCKED IN"}
              </div>
            )}
          </div>

          <div style={styles.divider} />

          <div style={{ display: "grid", gap: 12 }}>
            <div>
              <label style={styles.label}>Select your name</label>
              <select
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value ? Number(e.target.value) : "")}
                style={styles.input}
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
              <label style={styles.label}>PIN</label>
              <input
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                inputMode="numeric"
                placeholder="4-digit PIN"
                style={styles.input}
              />
            </div>

            {status && (
              <div
                style={{
                  padding: 12,
                  borderRadius: 14,
                  border: "1px solid rgba(11,31,58,0.14)",
                  background: status.clocked_in
                    ? "linear-gradient(180deg, rgba(16,185,129,0.10), rgba(255,255,255,0.80))"
                    : "linear-gradient(180deg, rgba(148,163,184,0.10), rgba(255,255,255,0.80))",
                  color: "#0b1f3a",
                }}
              >
                {status.clocked_in ? (
                  <div style={{ fontWeight: 1000 }}>
                    Status: CLOCKED IN ✅
                    <div style={{ fontWeight: 800, marginTop: 6, opacity: 0.85 }}>
                      Since: {new Date(status.clock_in as string).toLocaleString()}
                    </div>
                  </div>
                ) : (
                  <div style={{ fontWeight: 1000 }}>Status: NOT CLOCKED IN</div>
                )}
              </div>
            )}

            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <button
                onClick={clockIn}
                disabled={!canSubmit}
                style={{ ...styles.btnPrimary, ...(canSubmit ? {} : styles.btnDisabled) }}
              >
                Clock In
              </button>
              <button
                onClick={clockOut}
                disabled={!canSubmit}
                style={{ ...styles.btnBase, ...(canSubmit ? {} : styles.btnDisabled) }}
              >
                Clock Out
              </button>
            </div>

            <div
              style={{
                padding: 12,
                borderRadius: 14,
                border: "1px solid rgba(11,31,58,0.14)",
                background: "rgba(255,255,255,0.86)",
              }}
            >
              <div style={{ fontWeight: 1000, color: "#0b1f3a" }}>Breaks (choose when clocking out)</div>

              <div style={{ display: "flex", gap: 12, marginTop: 10, flexWrap: "wrap" }}>
                <div style={{ flex: 1, minWidth: 220 }}>
                  <label style={{ fontWeight: 900, color: "#0b1f3a" }}>Break 1</label>
                  <select
                    value={break1}
                    onChange={(e) => setBreak1(Number(e.target.value))}
                    style={{ ...styles.input, marginTop: 6 }}
                  >
                    <option value={0}>No break</option>
                    <option value={15}>15 minutes</option>
                    <option value={30}>30 minutes</option>
                  </select>
                </div>

                <div style={{ flex: 1, minWidth: 220 }}>
                  <label style={{ fontWeight: 900, color: "#0b1f3a" }}>Break 2</label>
                  <select
                    value={break2}
                    onChange={(e) => setBreak2(Number(e.target.value))}
                    style={{ ...styles.input, marginTop: 6 }}
                  >
                    <option value={0}>No break</option>
                    <option value={15}>15 minutes</option>
                    <option value={30}>30 minutes</option>
                  </select>
                </div>
              </div>
            </div>

            {msg && (
              <div
                style={{
                  fontWeight: 900,
                  padding: 12,
                  borderRadius: 14,
                  background: "rgba(11,31,58,0.06)",
                  border: "1px solid rgba(11,31,58,0.14)",
                  color: "#0b1f3a",
                }}
              >
                {msg}
              </div>
            )}

            <div style={styles.hint}>
              Shared kiosk safety: the page auto-resets after <b>{Math.round(IDLE_MS / 1000)}</b>s of inactivity.
            </div>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
