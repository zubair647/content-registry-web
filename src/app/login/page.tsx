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
  const [showPwd, setShowPwd] = useState(false);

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
            <div style={{ position: "relative" }}>
              <input
                ref={pwdRef}
                className="inp"
                type={showPwd ? "text" : "password"}
                autoComplete="current-password"
                placeholder="••••••••"
                style={{ paddingRight: 44 }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") doLogin();
                }}
              />
              <button
                type="button"
                onClick={() => setShowPwd((s) => !s)}
                aria-label={showPwd ? "Hide password" : "Show password"}
                title={showPwd ? "Hide password" : "Show password"}
                style={{
                  position: "absolute",
                  right: 6,
                  top: "50%",
                  transform: "translateY(-50%)",
                  appearance: "none",
                  border: "none",
                  background: "none",
                  cursor: "pointer",
                  padding: 8,
                  display: "flex",
                  alignItems: "center",
                  color: "var(--faint)",
                  lineHeight: 0,
                }}
              >
                {showPwd ? (
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <path d="M6.61 6.61A18.5 18.5 0 0 0 2 12s3 8 10 8a9.12 9.12 0 0 0 5.39-1.61" />
                    <path d="M2 2l20 20" />
                  </svg>
                ) : (
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M2 12s3-8 10-8 10 8 10 8-3 8-10 8-10-8-10-8Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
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
