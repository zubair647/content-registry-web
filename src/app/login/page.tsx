"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { loginAction } from "../actions";

export default function LoginPage() {
  const router = useRouter();
  const idRef = useRef<HTMLInputElement>(null);
  const pwdRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>("");
  const [busy, setBusy] = useState(false);

  async function doLogin() {
    const id = (idRef.current?.value || "").trim();
    const pwd = pwdRef.current?.value || "";
    setError("");
    if (!id || !pwd) {
      setError("Enter your ID and password.");
      return;
    }
    setBusy(true);
    try {
      const res = await loginAction(id, pwd);
      if (!res.ok) {
        setBusy(false);
        setError(res.error || "Invalid ID or password.");
        return;
      }
      if (pwdRef.current) pwdRef.current.value = "";
      // Cookie is set; go to the app.
      router.replace("/");
      router.refresh();
    } catch {
      setBusy(false);
      setError("Something went wrong. Try again.");
    }
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <div style={{ width: "100%", maxWidth: 380, animation: "fadeIn .35s ease" }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            marginBottom: 24,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="CipherSchools"
            width={52}
            height={52}
            style={{ borderRadius: 13, display: "block", marginBottom: 14 }}
          />
          <h1 style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-.02em" }}>
            Content Registry
          </h1>
          <p style={{ color: "var(--muted)", fontSize: 14, marginTop: 5 }}>
            Sign in to continue
          </p>
        </div>
        <div
          className="card"
          style={{
            borderRadius: 16,
            padding: 24,
            display: "flex",
            flexDirection: "column",
            gap: 16,
          }}
        >
          <div>
            <label className="lbl">Login ID</label>
            <input
              ref={idRef}
              className="inp"
              autoComplete="username"
              placeholder="your ID"
              onKeyDown={(e) => {
                if (e.key === "Enter") pwdRef.current?.focus();
              }}
              autoFocus
            />
          </div>
          <div>
            <label className="lbl">Password</label>
            <input
              ref={pwdRef}
              className="inp"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              onKeyDown={(e) => {
                if (e.key === "Enter") doLogin();
              }}
            />
          </div>
          {error ? <p className="err">{error}</p> : null}
          <button
            className="btn-primary"
            disabled={busy}
            onClick={doLogin}
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </div>
        <p
          style={{
            textAlign: "center",
            color: "var(--faint)",
            fontSize: 12,
            marginTop: 18,
          }}
        >
          CipherSchools Ops · internal tool
        </p>
      </div>
    </div>
  );
}
