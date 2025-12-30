"use client";

import BigClock from "@/components/BigClock";
import PageShell from "@/components/PageShell";
import AppHeader from "@/components/AppHeader";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

type Employee = { id: number; full_name: string };

type Msg = { text: string; type: "success" | "error" | "info" } | null;

export default function KioskPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeeId, setEmployeeId] = useState<number | "">("");
  const [pin, setPin] = useState("");
  const [break1, setBreak1] = useState(0);
  const [break2, setBreak2] = useState(0);
  const [msg, setMsg] = useState<Msg>(null);
  const [loading, setLoading] = useState(false);

  const IDLE_MS = 60_000; // 60 seconds

  const [status, setStatus] = useState<{
    clocked_in: boolean;
    clock_in: string | null;
  } | null>(null);

  // NEW: refs for better kiosk flow
  const pinRef = useRef<HTMLInputElement>(null);

  // NEW: shake + reset overlay
  const [shake, setShake] = useState(false);
  const [resetCountdown, setResetCountdown] = useState<number | null>(null);

  const card: React.CSSProperties = {
    marginTop: 16,
    background: "rgba(255,255,255,0.92)",
    border: "1px solid rgba(11,31,58,0.12)",
    borderRadius: 18,
    padding: 16,
    boxShadow: "0 10px 22px rgba(0,0,0,0.06)",
    backdropFilter: "blur(6px)",
  };

  const label: React.CSSProperties = { fontWeight: 800, color: "#0b1f3a" };

  const input: React.CSSProperties = {
    width: "100%",
    padding: 12,
    marginTop: 8,
    fontSize: 16,
    borderRadius: 12,
    border: "1px solid rgba(11,31,58,0.18)",
    outline: "none",
    background: "rgba(255,255,255,0.95)",
    color: "#0b1f3a",
  };

  const btn: React.CSSProperties = {
    flex: 1,
    padding: 14,
    fontWeight: 900,
    fontSize: 16,
    borderRadius: 14,
    border: "1px solid rgba(11,31,58,0.18)",
    background: "white",
    color: "#0b1f3a",
    cursor: "pointer",
  };

  const btnPrimary: React.CSSProperties = {
    ...btn,
    background: "linear-gradient(180deg, #0b1f3a, #08162a)",
    color: "white",
    border: "1px solid #0b1f3a",
  };

  function vibrate(pattern: number | number[]) {
    try {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        // @ts-ignore
        navigator.vibrate(pattern);
      }
    } catch {}
  }

  function triggerShake() {
    setShake(true);
    setTimeout(() => setShake(false), 420);
  }

  function resetKiosk() {
    setEmployeeId("");
    setPin("");
    setBreak1(0);
    setBreak2(0);
    setMsg(null);
    setStatus(null);
    setResetCountdown(null);
  }

  function startResetOverlay(seconds = 2) {
    setResetCountdown(seconds);
    const interval = setInterval(() => {
      setResetCountdown((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    // reset after overlay finishes
    setTimeout(() => {
      clearInterval(interval);
      resetKiosk();
    }, seconds * 1000 + 250);
  }

  // ✅ Idle auto-reset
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

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("employees")
        .select("id, full_name")
        .eq("is_active", true)
        .order("full_name", { ascending: true });

      if (error) setMsg({ text: error.message, type: "error" });
      else setEmployees(data ?? []);
    })();
  }, []);

  // NEW: when name is selected, auto-focus PIN
  useEffect(() => {
    if (typeof employeeId === "number" && employeeId > 0) {
      // small delay so mobile keyboard behaves nicely
      setTimeout(() => pinRef.current?.focus(), 50);
    }
  }, [employeeId]);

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

  // auto-check status when PIN complete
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
    if (!employeeId) return setMsg({ text: "Select your name.", type: "error" });
    if (pin.length !== 4) return setMsg({ text: "Enter your 4-digit PIN.", type: "error" });

    setLoading(true);
    const res = await fetch("/api/kiosk/clock-in", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employee_id: employeeId, pin }),
    });
    const json = await res.json();
    setLoading(false);

    if (!res.ok) {
      setMsg({ text: json.error || "Clock in failed", type: "error" });
      vibrate([120, 60, 120]);
      triggerShake();
      return;
    }

    setMsg({ text: "Clocked in ✅", type: "success" });
    vibrate(25);
    setStatus({ clocked_in: true, clock_in: new Date().toISOString() });

    // keep breaks cleared
    setPin("");
    setBreak1(0);
    setBreak2(0);

    // NEW: overlay + reset
    startResetOverlay(2);
  }

  async function clockOut() {
    setMsg(null);
    if (!employeeId) return setMsg({ text: "Select your name.", type: "error" });
    if (pin.length !== 4) return setMsg({ text: "Enter your 4-digit PIN.", type: "error" });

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

    if (!res.ok) {
      setMsg({ text: json.error || "Clock out failed", type: "error" });
      vibrate([120, 60, 120]);
      triggerShake();
      return;
    }

    setMsg({ text: "Clocked out ✅", type: "success" });
    vibrate(25);
    setStatus({ clocked_in: false, clock_in: null });

    setPin("");
    setBreak1(0);
    setBreak2(0);

    // NEW: overlay + reset
    startResetOverlay(2);
  }

  // NEW: Enter-to-submit (chooses Clock In vs Clock Out based on status)
  function onPinKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    if (loading) return;
    if (!employeeId || pin.length !== 4) return;

    if (status?.clocked_in) clockOut();
    else clockIn();
  }

  const bannerStyle: React.CSSProperties = (() => {
    if (!msg) return {};
    if (msg.type === "success") {
      return {
        background: "rgba(16,185,129,0.12)",
        border: "1px solid rgba(16,185,129,0.35)",
        color: "#065f46",
      };
    }
    if (msg.type === "error") {
      return {
        background: "rgba(239,68,68,0.10)",
        border: "1px solid rgba(239,68,68,0.35)",
        color: "#7f1d1d",
      };
    }
    return {
      background: "rgba(11,31,58,0.06)",
      border: "1px solid rgba(11,31,58,0.12)",
      color: "#0b1f3a",
    };
  })();

  return (
    <PageShell>
      <AppHeader title="Time Clock" subtitle="Name + PIN · Clock in/out · Breaks" />

      <div style={{ maxWidth: 560, margin: "0 auto" }}>
        <BigClock />
      </div>

      <div style={{ ...card, maxWidth: 560, marginLeft: "auto", marginRight: "auto", position: "relative" }}>
        {/* NEW: Reset overlay */}
        {resetCountdown !== null && resetCountdown > 0 && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: 18,
              background: "rgba(11,31,58,0.55)",
              backdropFilter: "blur(3px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 20,
              color: "white",
              fontWeight: 900,
              fontSize: 18,
              textAlign: "center",
              padding: 16,
            }}
          >
            Resetting in {resetCountdown}…
          </div>
        )}

        <div style={{ display: "grid", gap: 12 }}>
          <div>
            <label style={label}>Select your name</label>
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value ? Number(e.target.value) : "")}
              style={input}
              disabled={loading || resetCountdown !== null}
            >
              <option value="">-- Choose --</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.full_name}
                </option>
              ))}
            </select>
          </div>

          <div style={{ animation: shake ? "shake 0.35s ease-in-out" : undefined }}>
            <label style={label}>PIN</label>
            <input
              ref={pinRef}
              value={pin}
              onKeyDown={onPinKeyDown}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              inputMode="numeric"
              placeholder="4-digit PIN"
              style={input}
              disabled={loading || resetCountdown !== null}
            />
            <div style={{ marginTop: 6, fontSize: 12, opacity: 0.7 }}>
              Tip: Press <b>Enter</b> to submit.
            </div>
          </div>

          {status && (
            <div
              style={{
                padding: 12,
                border: "1px solid rgba(11,31,58,0.12)",
                borderRadius: 12,
                background: status.clocked_in ? "rgba(16,185,129,0.12)" : "rgba(148,163,184,0.10)",
                color: "#0b1f3a",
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
            <button onClick={clockIn} disabled={loading || resetCountdown !== null} style={btnPrimary}>
              Clock In
            </button>
            <button onClick={clockOut} disabled={loading || resetCountdown !== null} style={btn}>
              Clock Out
            </button>
          </div>

          <div style={{ padding: 12, border: "1px solid rgba(11,31,58,0.12)", borderRadius: 12 }}>
            <div style={{ fontWeight: 900, marginBottom: 10, color: "#0b1f3a" }}>
              Breaks (choose when clocking out)
            </div>

            <div style={{ display: "flex", gap: 12 }}>
              <div style={{ flex: 1 }}>
                <label style={{ color: "#0b1f3a" }}>Break 1</label>
                <select
                  value={break1}
                  onChange={(e) => setBreak1(Number(e.target.value))}
                  style={{ ...input, marginTop: 6 }}
                  disabled={loading || resetCountdown !== null}
                >
                  <option value={0}>No break</option>
                  <option value={15}>15 minutes</option>
                  <option value={30}>30 minutes</option>
                </select>
              </div>

              <div style={{ flex: 1 }}>
                <label style={{ color: "#0b1f3a" }}>Break 2</label>
                <select
                  value={break2}
                  onChange={(e) => setBreak2(Number(e.target.value))}
                  style={{ ...input, marginTop: 6 }}
                  disabled={loading || resetCountdown !== null}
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
                borderRadius: 12,
                ...bannerStyle,
              }}
            >
              {msg.text}
            </div>
          )}

          <div style={{ opacity: 0.75, fontSize: 13, color: "#0b1f3a" }}>
            Use this page on the shared computer: <b>/kiosk</b>
          </div>
        </div>

        {/* inline keyframes for shake */}
        <style jsx>{`
          @keyframes shake {
            0% { transform: translateX(0); }
            20% { transform: translateX(-6px); }
            40% { transform: translateX(6px); }
            60% { transform: translateX(-4px); }
            80% { transform: translateX(4px); }
            100% { transform: translateX(0); }
          }
        `}</style>
      </div>
    </PageShell>
  );
}
