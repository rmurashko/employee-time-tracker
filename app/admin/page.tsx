"use client";

import PageShell from "@/components/PageShell";
import AppHeader from "@/components/AppHeader";
import { useEffect, useMemo, useState } from "react";

type Employee = {
  id: number;
  full_name: string;
  is_active: boolean;
  created_at: string;
};

export default function AdminPage() {
  // ✅ unlocked key (used for API calls ONLY after Unlock button)
  const [adminKey, setAdminKey] = useState<string>("");

  // ✅ what user types (does NOT trigger refresh fetches)
  const [adminKeyInput, setAdminKeyInput] = useState<string>("");

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [newName, setNewName] = useState("");
  const [pinPopup, setPinPopup] = useState<{ title: string; name: string; pin: string } | null>(
    null
  );

  const card: React.CSSProperties = {
    marginTop: 16,
    background: "white",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 16,
    boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
  };

  const input: React.CSSProperties = {
    flex: 1,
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

  const headers = useMemo(
    () => ({
      "Content-Type": "application/json",
      "x-admin-key": adminKey,
    }),
    [adminKey]
  );

  async function loadEmployees() {
    if (!adminKey) return; // ✅ only load when unlocked

    setLoading(true);
    setMsg(null);

    const res = await fetch("/api/admin/employees", { headers });
    const json = await res.json();

    setLoading(false);

    if (!res.ok) return setMsg(json.error || "Failed to load employees");
    setEmployees(json.employees || []);
  }

  // ✅ Load stored key after mount (SSR safe) — and auto-load employees once
  useEffect(() => {
    try {
      const key = sessionStorage.getItem("ADMIN_KEY") || "";
      const exp = Number(sessionStorage.getItem("ADMIN_KEY_EXPIRES_AT") || "0");

      if (!key || !exp || Date.now() > exp) {
        sessionStorage.removeItem("ADMIN_KEY");
        sessionStorage.removeItem("ADMIN_KEY_EXPIRES_AT");
        return;
      }

      setAdminKey(key);       // unlocked key
      setAdminKeyInput(key);  // show it in the input
      // load employees once
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      Promise.resolve().then(() => loadEmployees());
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function saveKey() {
    const key = adminKeyInput.trim();
    if (!key) return setMsg("Enter ADMIN_KEY first.");

    const expiresAt = Date.now() + 30 * 60 * 1000; // 30 min
    sessionStorage.setItem("ADMIN_KEY", key);
    sessionStorage.setItem("ADMIN_KEY_EXPIRES_AT", String(expiresAt));

    setAdminKey(key); // ✅ unlock happens here (NOT on every keystroke)

    window.dispatchEvent(new Event("admin-key-updated"));
    loadEmployees();
  }

  function lockAdmin() {
    try {
      sessionStorage.removeItem("ADMIN_KEY");
      sessionStorage.removeItem("ADMIN_KEY_EXPIRES_AT");
    } catch {
      // ignore
    }

    setAdminKey("");
    setAdminKeyInput(""); // ✅ clear typed value too
    setEmployees([]);
    setMsg("Admin locked 🔒");

    window.dispatchEvent(new Event("admin-key-updated"));
  }

  async function addEmployee() {
    setMsg(null);
    if (!newName.trim()) return setMsg("Enter a name.");

    setLoading(true);
    const res = await fetch("/api/admin/employees", {
      method: "POST",
      headers,
      body: JSON.stringify({ full_name: newName.trim() }),
    });
    const json = await res.json();
    setLoading(false);

    if (!res.ok) return setMsg(json.error || "Failed to add employee");

    setPinPopup({
      title: "New employee PIN (shown once)",
      name: json.created.full_name,
      pin: json.created.pin,
    });

    setNewName("");
    await loadEmployees();
  }

  async function resetPin(employee_id: number, full_name: string) {
    setMsg(null);
    setLoading(true);
    const res = await fetch("/api/admin/reset-pin", {
      method: "POST",
      headers,
      body: JSON.stringify({ employee_id }),
    });
    const json = await res.json();
    setLoading(false);

    if (!res.ok) return setMsg(json.error || "Failed to reset PIN");

    setPinPopup({
      title: "Reset PIN (shown once)",
      name: json.reset.full_name || full_name,
      pin: json.reset.new_pin,
    });
  }

  async function setActive(employee_id: number, is_active: boolean) {
    setMsg(null);
    setLoading(true);
    const res = await fetch("/api/admin/set-active", {
      method: "POST",
      headers,
      body: JSON.stringify({ employee_id, is_active }),
    });
    const json = await res.json();
    setLoading(false);

    if (!res.ok) return setMsg(json.error || "Failed to update status");
    await loadEmployees();
  }

  async function deleteEmployee(employee_id: number, full_name: string) {
    setMsg(null);
    const ok = window.confirm(`Delete ${full_name}?\n\nThis will archive them and keep history.`);
    if (!ok) return;

    setLoading(true);
    const res = await fetch(`/api/admin/employees/${employee_id}`, {
      method: "DELETE",
      headers,
    });
    const json = await res.json();
    setLoading(false);

    if (!res.ok) return setMsg(json.error || "Failed to delete employee");

    await loadEmployees();
    setMsg(`${full_name} deleted (archived).`);
  }

  return (
    <PageShell>
      <AppHeader title="Admin" subtitle="Employees · PINs · Status · Delete" />

      <div style={{ maxWidth: 980, margin: "0 auto" }}>
        {/* Admin Key */}
        <div style={card}>
          <div style={{ fontWeight: 900 }}>Admin Key</div>
          <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
            <input
              value={adminKeyInput}
              onChange={(e) => setAdminKeyInput(e.target.value)}
              placeholder="Enter ADMIN_KEY"
              style={input}
            />
            <button onClick={saveKey} style={btnPrimary}>
              Unlock
            </button>
            <button onClick={lockAdmin} style={btn}>
              Lock
            </button>
          </div>

          <div style={{ marginTop: 8, opacity: 0.7, fontSize: 13 }}>
            {adminKey ? "Unlocked ✅" : "Locked 🔒"} · Expires after 30 minutes
          </div>
        </div>

        {/* Add Employee */}
        <div style={card}>
          <div style={{ fontWeight: 900 }}>Add Employee</div>
          <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Full name"
              style={input}
            />
            <button onClick={addEmployee} disabled={!adminKey || loading} style={btnPrimary}>
              Add + Generate PIN
            </button>
          </div>
        </div>

        {msg && <div style={{ ...card, background: "#f3f4f6" }}>{msg}</div>}

        {/* Employee Table */}
        <div style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontWeight: 900 }}>Employees</div>
            <button onClick={loadEmployees} disabled={!adminKey || loading} style={btn}>
              Refresh
            </button>
          </div>

          <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 12 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 10, borderBottom: "1px solid #e5e7eb" }}>
                  Name
                </th>
                <th style={{ textAlign: "left", padding: 10, borderBottom: "1px solid #e5e7eb" }}>
                  Status
                </th>
                <th style={{ textAlign: "right", padding: 10, borderBottom: "1px solid #e5e7eb" }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {employees.map((e) => (
                <tr key={e.id}>
                  <td style={{ padding: 10, borderBottom: "1px solid #f1f5f9" }}>{e.full_name}</td>
                  <td style={{ padding: 10, borderBottom: "1px solid #f1f5f9" }}>
                    {e.is_active ? "Active" : "Inactive"}
                  </td>
                  <td style={{ padding: 10, textAlign: "right", whiteSpace: "nowrap", borderBottom: "1px solid #f1f5f9" }}>
                    <button
                      onClick={() => resetPin(e.id, e.full_name)}
                      disabled={!adminKey || loading}
                      style={btn}
                    >
                      Reset PIN
                    </button>{" "}
                    <button
                      onClick={() => setActive(e.id, !e.is_active)}
                      disabled={!adminKey || loading}
                      style={btn}
                    >
                      {e.is_active ? "Deactivate" : "Reactivate"}
                    </button>{" "}
                    <button
                      onClick={() => deleteEmployee(e.id, e.full_name)}
                      disabled={!adminKey || loading}
                      style={{ ...btn, border: "1px solid #ef4444", color: "#ef4444" }}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}

              {employees.length === 0 && (
                <tr>
                  <td colSpan={3} style={{ padding: 14, opacity: 0.7 }}>
                    {adminKey ? "No employees found." : "Unlock admin to view employees."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* PIN Popup */}
        {pinPopup && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,0.45)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 50,
              padding: 16,
            }}
            onClick={() => setPinPopup(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                background: "white",
                padding: 20,
                borderRadius: 12,
                minWidth: 320,
                border: "1px solid #e5e7eb",
              }}
            >
              <div style={{ fontWeight: 900 }}>{pinPopup.title}</div>
              <div style={{ marginTop: 8 }}>{pinPopup.name}</div>
              <div style={{ fontSize: 24, fontWeight: 900, marginTop: 10 }}>PIN: {pinPopup.pin}</div>

              <div style={{ display: "flex", gap: 10, marginTop: 12, justifyContent: "flex-end" }}>
                <button
                  style={btnPrimary}
                  onClick={() => navigator.clipboard.writeText(pinPopup.pin)}
                >
                  Copy PIN
                </button>
                <button style={btn} onClick={() => setPinPopup(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageShell>
  );
}
