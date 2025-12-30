"use client";

import { useState } from "react";
import { supabase } from "../../../lib/supabaseClient";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function sendMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: `${window.location.origin}/clock`,
      },
    });

    setLoading(false);

    if (error) setMsg(error.message);
    else setMsg("Check your email for the sign-in link.");
  }

  return (
    <div style={{ maxWidth: 420, margin: "40px auto", padding: 16 }}>
      <h1 style={{ fontSize: 24, fontWeight: 700 }}>Employee Time Tracker</h1>
      <p style={{ marginTop: 8 }}>Enter your email. We’ll send you a login link.</p>

      <form onSubmit={sendMagicLink} style={{ marginTop: 16 }}>
        <label>Full Name (first time only)</label>
        <input
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Jane Doe"
          style={{ width: "100%", padding: 10, margin: "6px 0 12px" }}
        />

        <label>Email</label>
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="jane@company.com"
          type="email"
          required
          style={{ width: "100%", padding: 10, margin: "6px 0 12px" }}
        />

        <button
          disabled={loading}
          style={{ width: "100%", padding: 12, fontWeight: 700 }}
        >
          {loading ? "Sending..." : "Send login link"}
        </button>
      </form>

      {msg && <p style={{ marginTop: 12 }}>{msg}</p>}

      <button
        onClick={() => router.push("/clock")}
        style={{ marginTop: 16, width: "100%", padding: 10 }}
      >
        Go to Clock (if already logged in)
      </button>
    </div>
  );
}
