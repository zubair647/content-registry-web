"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  logoutAction,
  addRecordAction,
  addSemesterAction,
  addTypeAction,
  renameSemesterAction,
  semesterUsageAction,
  deleteSemesterAction,
  searchAction,
  listUsersAction,
  createUserAction,
  resetPasswordAction,
  setUserRoleAction,
  deleteUserAction,
} from "./actions";
import {
  IconPlus,
  IconSearch,
  IconTag,
  IconUsers,
  IconCal,
  IconExt,
  IconCheck,
  IconWarn,
  IconTrash,
  IconSearchBig,
} from "./icons";
import type { Bootstrap, Rec, AdminUser } from "@/lib/types";

/* ---------- small helpers (ported from Index.html) ---------- */
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
function fmtDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  if (isNaN(d.getTime())) return iso;
  return d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
}
function dot(t: string): string {
  return (
    (
      {
        "Industrial Session": "#F28E1C",
        Webinar: "oklch(0.62 0.12 250)",
        Document: "#1E9E6A",
        Sheet: "oklch(0.58 0.12 300)",
      } as Record<string, string>
    )[t] || "#9aa0ab"
  );
}
function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

type Screen = "capture" | "search" | "tags" | "users";

/** Discriminates the session-expired sentinel returned by guarded actions. */
function isExpired(r: unknown): r is { sessionExpired: true } {
  return !!r && typeof r === "object" && "sessionExpired" in (r as object);
}

export default function AppClient({ initial }: { initial: Bootstrap }) {
  const router = useRouter();
  const user = initial.user!;

  const [types, setTypes] = useState<string[]>(initial.types || []);
  const [records, setRecords] = useState<Rec[]>(initial.records || []);
  const [semesters, setSemesters] = useState<string[]>(initial.semesters || []);
  const [screen, setScreen] = useState<Screen>("search");

  function handleExpired() {
    router.replace("/login");
    router.refresh();
  }

  async function doLogout() {
    await logoutAction();
    router.replace("/login");
    router.refresh();
  }

  function go(key: Screen) {
    if (key === "users" && user.role !== "admin") key = "capture";
    setScreen(key);
  }

  const navItems: { key: Screen; label: string; icon: React.ReactNode }[] = [
    { key: "search", label: "Search", icon: <IconSearch /> },
    { key: "capture", label: "Capture", icon: <IconPlus /> },
    { key: "tags", label: "Tags", icon: <IconTag /> },
  ];
  if (user.role === "admin")
    navItems.push({ key: "users", label: "Users", icon: <IconUsers /> });

  const initials = (user.displayName || user.userId || "?")
    .trim()
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}
    >
      {/* ---------- sticky charcoal top bar ---------- */}
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 30,
          background: "var(--dark)",
          color: "#fff",
        }}
      >
        <div
          style={{
            maxWidth: 1120,
            margin: "0 auto",
            padding: "14px 20px",
            display: "flex",
            alignItems: "center",
            gap: 14,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="CipherSchools"
            width={34}
            height={34}
            style={{ borderRadius: 9, display: "block" }}
          />
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              lineHeight: 1.15,
            }}
          >
            <span
              style={{ fontSize: 15, fontWeight: 700, letterSpacing: "-.01em" }}
            >
              Content Registry
            </span>
            <span
              style={{
                fontSize: 11,
                fontWeight: 500,
                color: "rgba(255,255,255,.55)",
              }}
            >
              CipherSchools Ops
            </span>
          </div>
          <div
            style={{
              marginLeft: "auto",
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 9,
                background: "rgba(255,255,255,.08)",
                border: "1px solid rgba(255,255,255,.1)",
                padding: "5px 10px 5px 6px",
                borderRadius: 999,
              }}
            >
              <div
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: "50%",
                  background: "var(--orange)",
                  color: "var(--dark)",
                  fontWeight: 700,
                  fontSize: 12,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {initials}
              </div>
              <span
                style={{
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: "rgba(255,255,255,.85)",
                }}
              >
                {(user.displayName || user.userId) +
                  (user.role === "admin" ? " · Admin" : "")}
              </span>
            </div>
            <button
              title="Sign out"
              onClick={doLogout}
              style={{
                appearance: "none",
                border: "1px solid rgba(255,255,255,.14)",
                background: "rgba(255,255,255,.06)",
                color: "rgba(255,255,255,.85)",
                fontSize: 12.5,
                fontWeight: 600,
                padding: "7px 12px",
                borderRadius: 999,
                cursor: "pointer",
              }}
            >
              Sign out
            </button>
          </div>
        </div>
        {/* top nav — the only navigation, always in the top bar */}
        <nav
          style={{
            display: "flex",
            flexWrap: "wrap",
            maxWidth: 1120,
            margin: "0 auto",
            padding: "0 12px",
            gap: 2,
          }}
        >
          {navItems.map((n) => (
            <button
              key={n.key}
              className={"topnavitem" + (screen === n.key ? " active" : "")}
              onClick={() => go(n.key)}
            >
              <span
                style={{ display: "flex", alignItems: "center", gap: 7 }}
              >
                {n.icon}
                {n.label}
              </span>
            </button>
          ))}
        </nav>
      </header>

      <div
        style={{
          flex: 1,
          width: "100%",
          maxWidth: 1120,
          margin: "0 auto",
          display: "flex",
          alignItems: "flex-start",
        }}
      >
        <main
          style={{ flex: 1, minWidth: 0, padding: "clamp(20px,4vw,40px) 20px 80px" }}
        >
          {screen === "capture" && (
            <CaptureScreen
              types={types}
              semesters={semesters}
              setTypes={setTypes}
              setSemesters={setSemesters}
              setRecords={setRecords}
              onExpired={handleExpired}
            />
          )}
          {screen === "search" && (
            <SearchScreen
              types={types}
              semesters={semesters}
              records={records}
              geminiOn={!!initial.geminiOn}
              onExpired={handleExpired}
            />
          )}
          {screen === "tags" && (
            <TagsScreen
              semesters={semesters}
              records={records}
              setSemesters={setSemesters}
              setRecords={setRecords}
              onExpired={handleExpired}
            />
          )}
          {screen === "users" && user.role === "admin" && (
            <UsersScreen onExpired={handleExpired} />
          )}
        </main>
      </div>
    </div>
  );
}

/* ============================================================
 * SCREEN 1 — CAPTURE
 * ============================================================ */
interface FormState {
  type: string;
  title: string;
  semester: string;
  link: string;
  description: string;
}
const EMPTY_FORM: FormState = {
  type: "",
  title: "",
  semester: "",
  link: "",
  description: "",
};

function CaptureScreen({
  types,
  semesters,
  setTypes,
  setSemesters,
  setRecords,
  onExpired,
}: {
  types: string[];
  semesters: string[];
  setTypes: (t: string[]) => void;
  setSemesters: (s: string[]) => void;
  setRecords: React.Dispatch<React.SetStateAction<Rec[]>>;
  onExpired: () => void;
}) {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [cErr, setCErr] = useState<Record<string, boolean | string>>({});
  const [addingType, setAddingType] = useState(false);
  const [newType, setNewType] = useState("");
  const [addingSem, setAddingSem] = useState(false);
  const [newSem, setNewSem] = useState("");
  const [saving, setSaving] = useState(false);
  const [dup, setDup] = useState<Rec | null>(null);
  const [toast, setToast] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  function validate(): Record<string, boolean | string> {
    const e: Record<string, boolean | string> = {};
    if (!form.type) e.type = true;
    if (!form.title.trim()) e.title = true;
    if (!form.semester) e.semester = true;
    if (!form.description.trim()) e.description = true;
    if (!form.link.trim()) e.link = "A resource link is required.";
    else {
      try {
        const u = new URL(form.link.trim());
        if (!/^https?:$/.test(u.protocol)) e.link = "Enter a valid http(s) URL.";
      } catch {
        e.link = "That doesn’t look like a valid URL.";
      }
    }
    return e;
  }

  async function confirmAddType() {
    const v = newType.trim();
    if (!v) return;
    const res = await addTypeAction(v);
    if (isExpired(res)) return onExpired();
    if (!res.ok) {
      alert(res.error);
      return;
    }
    setTypes(res.types || []);
    setForm((f) => ({ ...f, type: v }));
    setAddingType(false);
    setNewType("");
    setCErr((e) => ({ ...e, type: 0 as unknown as boolean }));
  }

  async function confirmAddSem() {
    const v = newSem.trim();
    if (!v) return;
    const res = await addSemesterAction(v);
    if (isExpired(res)) return onExpired();
    if (!res.ok) {
      alert(res.error);
      return;
    }
    setSemesters(res.semesters || []);
    setForm((f) => ({ ...f, semester: v }));
    setAddingSem(false);
    setNewSem("");
    setCErr((e) => ({ ...e, semester: 0 as unknown as boolean }));
  }

  async function send(force: boolean) {
    setSaving(true);
    const res = await addRecordAction({ ...form }, force);
    setSaving(false);
    if (isExpired(res)) return onExpired();
    if (res.status === "invalid") {
      setCErr(res.errors);
      return;
    }
    if (res.status === "duplicate") {
      setDup(res.candidate);
      return;
    }
    if (res.status === "ok") {
      setRecords((prev) => [res.record, ...prev]);
      setForm(EMPTY_FORM);
      setCErr({});
      setAddingSem(false);
      setNewSem("");
      showToast();
    }
  }

  function submit() {
    const e = validate();
    if (Object.keys(e).length) {
      setCErr(e);
      return;
    }
    send(false);
  }

  function showToast() {
    setToast(true);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(false), 6000);
  }
  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  return (
    <div style={{ maxWidth: 580, margin: "0 auto", animation: "fadeIn .35s ease" }}>
      <div style={{ marginBottom: 22 }}>
        <h1
          style={{
            fontSize: "clamp(22px,4vw,27px)",
            fontWeight: 800,
            letterSpacing: "-.02em",
          }}
        >
          Log a new record
        </h1>
        <p
          style={{
            color: "var(--muted)",
            fontSize: 14.5,
            marginTop: 6,
            lineHeight: 1.5,
          }}
        >
          Capture it the same day you create it. Takes under a minute.
        </p>
      </div>
      <div
        className="card"
        style={{
          borderRadius: 16,
          padding: "clamp(18px,3vw,26px)",
          display: "flex",
          flexDirection: "column",
          gap: 17,
        }}
      >
        <div>
          <label className="lbl">
            Type <span className="req">*</span>
          </label>
          <select
            className="inp"
            style={{ cursor: "pointer" }}
            value={form.type}
            onChange={(e) => {
              setForm((f) => ({ ...f, type: e.target.value }));
              setCErr((x) => ({ ...x, type: 0 as unknown as boolean }));
            }}
          >
            <option value="">Select a type…</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          {cErr.type ? <p className="err">Please choose a type.</p> : null}
        </div>

        {addingType ? (
          <div
            style={{
              display: "flex",
              gap: 8,
              alignItems: "center",
              background: "var(--tint)",
              border: "1px solid #F6DCB6",
              borderRadius: 10,
              padding: 8,
              marginTop: -8,
            }}
          >
            <input
              className="inp"
              style={{ flex: 1, padding: "9px 11px", borderRadius: 8, fontSize: 14 }}
              placeholder="e.g. Podcast, Blog, Case Study"
              value={newType}
              autoFocus
              onChange={(e) => setNewType(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  confirmAddType();
                }
              }}
            />
            <button
              onClick={confirmAddType}
              style={{
                appearance: "none",
                border: "none",
                background: "var(--orange)",
                color: "#fff",
                fontWeight: 700,
                fontSize: 13,
                padding: "10px 14px",
                borderRadius: 8,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              Add
            </button>
            <button
              onClick={() => {
                setAddingType(false);
                setNewType("");
              }}
              style={{
                appearance: "none",
                border: "none",
                background: "none",
                color: "var(--muted)",
                fontWeight: 600,
                fontSize: 13,
                padding: 10,
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            onClick={() => setAddingType(true)}
            style={{
              alignSelf: "flex-start",
              marginTop: -8,
              appearance: "none",
              border: "none",
              background: "none",
              color: "var(--orange-text)",
              fontWeight: 600,
              fontSize: 13,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            <IconPlus />
            Add new type
          </button>
        )}

        <div>
          <label className="lbl">
            Title <span className="req">*</span>
          </label>
          <input
            ref={titleRef}
            className="inp"
            placeholder="e.g. Industrial Session on AI & ML"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
          />
          {cErr.title ? <p className="err">A title is required.</p> : null}
        </div>

        <div>
          <label className="lbl">
            Semester <span className="req">*</span>
          </label>
          <select
            className="inp"
            style={{ cursor: "pointer" }}
            value={form.semester}
            onChange={(e) => {
              setForm((f) => ({ ...f, semester: e.target.value }));
              setCErr((x) => ({ ...x, semester: 0 as unknown as boolean }));
            }}
          >
            <option value="">Select…</option>
            {semesters.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          {cErr.semester ? (
            <p className="err" style={{ marginTop: 6 }}>
              Pick a semester.
            </p>
          ) : null}
        </div>

        {addingSem ? (
          <div
            style={{
              display: "flex",
              gap: 8,
              alignItems: "center",
              background: "var(--tint)",
              border: "1px solid #F6DCB6",
              borderRadius: 10,
              padding: 8,
            }}
          >
            <input
              className="inp"
              style={{ flex: 1, padding: "9px 11px", borderRadius: 8, fontSize: 14 }}
              placeholder="e.g. SEM 26-2"
              value={newSem}
              autoFocus
              onChange={(e) => setNewSem(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  confirmAddSem();
                }
              }}
            />
            <button
              onClick={confirmAddSem}
              style={{
                appearance: "none",
                border: "none",
                background: "var(--orange)",
                color: "#fff",
                fontWeight: 700,
                fontSize: 13,
                padding: "10px 14px",
                borderRadius: 8,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              Add
            </button>
            <button
              onClick={() => {
                setAddingSem(false);
                setNewSem("");
              }}
              style={{
                appearance: "none",
                border: "none",
                background: "none",
                color: "var(--muted)",
                fontWeight: 600,
                fontSize: 13,
                padding: 10,
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            onClick={() => setAddingSem(true)}
            style={{
              alignSelf: "flex-start",
              marginTop: -8,
              appearance: "none",
              border: "none",
              background: "none",
              color: "var(--orange-text)",
              fontWeight: 600,
              fontSize: 13,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            <IconPlus />
            Add new semester
          </button>
        )}

        <div>
          <label className="lbl">
            Resource link <span className="req">*</span>
          </label>
          <input
            className="inp"
            type="url"
            placeholder="https://docs.google.com/…"
            value={form.link}
            onChange={(e) => setForm((f) => ({ ...f, link: e.target.value }))}
          />
          {cErr.link ? <p className="err">{String(cErr.link)}</p> : null}
        </div>

        <div>
          <label className="lbl">
            Description <span className="req">*</span>
          </label>
          <textarea
            className="inp"
            rows={3}
            style={{ resize: "vertical", lineHeight: 1.5 }}
            placeholder="Taken by …; covered …. Powers search & duplicate detection."
            value={form.description}
            onChange={(e) =>
              setForm((f) => ({ ...f, description: e.target.value }))
            }
          />
          {cErr.description ? (
            <p className="err">A description is required.</p>
          ) : null}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            background: "#F7F8FA",
            border: "1px solid #EDEFF2",
            borderRadius: 10,
            padding: "11px 13px",
            color: "var(--muted)",
            fontSize: 12.5,
            fontWeight: 500,
          }}
        >
          <IconCal />
          <span>
            Dated automatically on save —{" "}
            <strong style={{ color: "var(--text)", fontWeight: 600 }}>
              {fmtDate(todayISO())}
            </strong>
          </span>
        </div>

        <button
          className="btn-primary"
          style={{ marginTop: 4 }}
          disabled={saving}
          onClick={submit}
        >
          {saving ? "Saving…" : "Save record"}
        </button>
      </div>

      {dup ? (
        <DupModal
          candidate={dup}
          onCancel={() => setDup(null)}
          onAdd={() => {
            setDup(null);
            send(true);
          }}
        />
      ) : null}

      {toast ? (
        <Toast
          onClose={() => {
            setToast(false);
            titleRef.current?.focus();
          }}
        />
      ) : null}
    </div>
  );
}

function DupModal({
  candidate: c,
  onCancel,
  onAdd,
}: {
  candidate: Rec;
  onCancel: () => void;
  onAdd: () => void;
}) {
  return (
    <div className="modal-bg">
      <div className="modal">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 11,
            marginBottom: 14,
          }}
        >
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              background: "var(--warn-bg)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <IconWarn />
          </div>
          <h3 style={{ fontSize: 18, fontWeight: 800, letterSpacing: "-.01em" }}>
            A similar record may exist
          </h3>
        </div>
        <p
          style={{
            fontSize: 14,
            color: "var(--muted)",
            lineHeight: 1.55,
            marginBottom: 14,
          }}
        >
          We found a close match. Duplicates are allowed — the manager will see
          both.
        </p>
        <div
          style={{
            background: "#F7F8FA",
            border: "1px solid var(--border)",
            borderRadius: 12,
            padding: 14,
            marginBottom: 20,
          }}
        >
          <div
            style={{
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
              marginBottom: 8,
            }}
          >
            {c.semester ? (
              <span className="chip-sem" style={{ fontSize: 10.5 }}>
                {c.semester}
              </span>
            ) : null}
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 600,
                color: "var(--muted)",
                border: "1px solid var(--border)",
                padding: "3px 9px",
                borderRadius: 999,
              }}
            >
              {c.type}
            </span>
          </div>
          <p style={{ fontSize: 14.5, fontWeight: 700, marginBottom: 3 }}>
            {c.title}
          </p>
          <p style={{ fontSize: 12.5, color: "var(--faint)" }}>
            {fmtDate(c.date)}
          </p>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={onCancel}
            style={{
              flex: 1,
              appearance: "none",
              border: "1px solid var(--border)",
              background: "#fff",
              color: "var(--text)",
              fontWeight: 700,
              fontSize: 14,
              padding: 12,
              borderRadius: 11,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            onClick={onAdd}
            style={{
              flex: 1,
              appearance: "none",
              border: "none",
              background: "var(--orange)",
              color: "#fff",
              fontWeight: 700,
              fontSize: 14,
              padding: 12,
              borderRadius: 11,
              cursor: "pointer",
            }}
          >
            Add anyway
          </button>
        </div>
      </div>
    </div>
  );
}

function Toast({ onClose }: { onClose: () => void }) {
  return (
    <div
      style={{
        position: "fixed",
        left: "50%",
        bottom: 26,
        transform: "translateX(-50%)",
        zIndex: 60,
        animation: "slideUp .3s ease",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 13,
          background: "#fff",
          border: "1px solid var(--border)",
          borderLeft: "4px solid var(--success)",
          boxShadow: "0 8px 28px rgba(31,34,48,.16)",
          borderRadius: 12,
          padding: "13px 16px",
          maxWidth: "90vw",
        }}
      >
        <div
          style={{
            width: 26,
            height: 26,
            borderRadius: "50%",
            background: "var(--success-bg)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <IconCheck />
        </div>
        <span style={{ fontSize: 14, fontWeight: 600, color: "var(--text)" }}>
          Record added
        </span>
        <button
          onClick={onClose}
          style={{
            marginLeft: 6,
            appearance: "none",
            border: "none",
            background: "var(--dark)",
            color: "#fff",
            fontWeight: 700,
            fontSize: 12.5,
            padding: "8px 13px",
            borderRadius: 8,
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          Log another
        </button>
      </div>
    </div>
  );
}

/* ============================================================
 * SCREEN 2 — SEARCH
 * ============================================================ */
function RecordCard({
  r,
  expanded,
  toggle,
}: {
  r: Rec;
  expanded: boolean;
  toggle: () => void;
}) {
  const full = r.description || "";
  const needs = full.length > 150;
  const desc = needs && !expanded ? full.slice(0, 150).trim() + "…" : full;
  return (
    <div className="card" style={{ animation: "slideUp .3s ease" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 9,
          flexWrap: "wrap",
          marginBottom: 10,
        }}
      >
        {r.semester ? <span className="chip-sem">{r.semester}</span> : null}
        <span className="chip-type">
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: dot(r.type),
            }}
          />
          {r.type}
        </span>
        <span
          style={{
            marginLeft: "auto",
            fontSize: 12.5,
            color: "var(--faint)",
            fontWeight: 500,
          }}
        >
          {fmtDate(r.date)}
        </span>
      </div>
      <h3
        style={{
          fontSize: 17,
          fontWeight: 700,
          letterSpacing: "-.01em",
          marginBottom: 6,
        }}
      >
        {r.title}
      </h3>
      <p style={{ fontSize: 14, color: "var(--muted)", lineHeight: 1.55 }}>
        {desc}
      </p>
      {needs ? (
        <button
          onClick={toggle}
          style={{
            appearance: "none",
            border: "none",
            background: "none",
            color: "var(--orange-text)",
            fontWeight: 600,
            fontSize: 13,
            cursor: "pointer",
            marginTop: 4,
            padding: 0,
          }}
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      ) : null}
      <div style={{ marginTop: 14 }}>
        <a
          href={r.link}
          target="_blank"
          rel="noopener noreferrer"
          className="open-link"
        >
          Open link
          <IconExt />
        </a>
      </div>
    </div>
  );
}

function SearchScreen({
  types,
  semesters,
  records,
  geminiOn,
  onExpired,
}: {
  types: string[];
  semesters: string[];
  records: Rec[];
  geminiOn: boolean;
  onExpired: () => void;
}) {
  const [query, setQuery] = useState("");
  const [fType, setFType] = useState("");
  const [fSem, setFSem] = useState("");
  const [fRange, setFRange] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<Rec[] | null>(null);
  const [interpretation, setInterpretation] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const hasFilters = !!(fType || fSem || fRange);
  const ranges: [string, string][] = [
    ["", "Any date"],
    ["q1", "Jan – Mar"],
    ["q2", "Apr – Jun"],
    ["q3", "Jul – Sep"],
    ["q4", "Oct – Dec"],
  ];

  async function runSearch(qOverride?: string) {
    const q = qOverride !== undefined ? qOverride : query;
    if (qOverride !== undefined) setQuery(qOverride);
    setSearching(true);
    setResults(null);
    const res = await searchAction(q, {
      type: fType,
      semester: fSem,
      range: fRange,
    });
    setSearching(false);
    if (isExpired(res)) return onExpired();
    setResults(res.records || []);
    setInterpretation(res.interpretation || []);
  }

  function toggle(id: string) {
    setExpanded((e) => ({ ...e, [id]: !e[id] }));
  }

  // Suggestion rows (initial state) — real example queries built from live data.
  const plural = (t: string) => (t.endsWith("s") ? t : t + "s");
  const suggestions: {
    label: string;
    query: string;
    type?: string;
    tag?: boolean;
  }[] = [];
  types.slice(0, 2).forEach((t) =>
    suggestions.push({ label: plural(t), query: t, type: t }),
  );
  if (semesters[0])
    suggestions.push({
      label: `Everything in ${semesters[0]}`,
      query: semesters[0],
      tag: true,
    });
  if (types[2])
    suggestions.push({ label: plural(types[2]), query: types[2], type: types[2] });

  let body: React.ReactNode = null;
  if (searching) {
    body = (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 14,
          padding: "70px 0",
          color: "var(--faint)",
        }}
      >
        <div
          style={{
            width: 30,
            height: 30,
            border: "3px solid var(--border)",
            borderTopColor: "var(--orange)",
            borderRadius: "50%",
            animation: "spin .7s linear infinite",
          }}
        />
        <span style={{ fontSize: 13.5, fontWeight: 600 }}>
          Interpreting your query…
        </span>
      </div>
    );
  } else if (results === null) {
    const recent = records.slice(0, 4);
    body = (
      <div style={{ marginTop: 26 }}>
        <p
          style={{
            fontSize: 12.5,
            fontWeight: 700,
            color: "var(--faint)",
            textTransform: "uppercase",
            letterSpacing: ".06em",
            marginBottom: 13,
          }}
        >
          Recently added
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {recent.length ? (
            recent.map((r) => (
              <RecordCard
                key={r.id}
                r={r}
                expanded={!!expanded[r.id]}
                toggle={() => toggle(r.id)}
              />
            ))
          ) : (
            <p style={{ color: "var(--faint)", fontSize: 14 }}>
              No records yet — add one from Capture.
            </p>
          )}
        </div>
      </div>
    );
  } else if (results.length === 0) {
    body = (
      <div
        style={{
          marginTop: 22,
          textAlign: "center",
          background: "#fff",
          border: "1px dashed #D9DCE3",
          borderRadius: 16,
          padding: "54px 24px",
          animation: "fadeIn .3s ease",
        }}
      >
        <div
          style={{
            width: 46,
            height: 46,
            borderRadius: "50%",
            background: "var(--bg)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 14px",
          }}
        >
          <IconSearchBig size={22} />
        </div>
        <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 6 }}>
          No records found
        </h3>
        <p
          style={{
            fontSize: 14,
            color: "var(--muted)",
            lineHeight: 1.55,
            maxWidth: 360,
            margin: "0 auto",
          }}
        >
          Try a broader date range or check the semester — the quick filters
          above can help narrow it down.
        </p>
      </div>
    );
  } else {
    const count =
      results.length + " " + (results.length === 1 ? "record" : "records");
    body = (
      <div style={{ marginTop: 22, animation: "fadeIn .3s ease" }}>
        <p
          style={{
            fontSize: 13.5,
            fontWeight: 700,
            color: "var(--text)",
            marginBottom: 14,
          }}
        >
          {count}
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {results.map((r) => (
            <RecordCard
              key={r.id}
              r={r}
              expanded={!!expanded[r.id]}
              toggle={() => toggle(r.id)}
            />
          ))}
        </div>
      </div>
    );
  }

  const showInterp =
    interpretation.length && results !== null && !searching;

  const initial = results === null && !searching;

  return (
    <div style={{ maxWidth: 720, margin: "0 auto", animation: "fadeIn .35s ease" }}>
      {/* heading + pill search bar, with a soft on-brand glow behind */}
      <div style={{ position: "relative", marginTop: "clamp(4px,3vw,28px)" }}>
        <div
          aria-hidden
          style={{
            position: "absolute",
            left: "50%",
            top: 24,
            transform: "translateX(-50%)",
            width: "min(720px,108%)",
            height: 260,
            background:
              "radial-gradient(52% 58% at 50% 42%, rgba(242,142,28,.18), rgba(242,142,28,0) 72%)",
            filter: "blur(4px)",
            pointerEvents: "none",
            zIndex: 0,
          }}
        />
        <div style={{ position: "relative", zIndex: 1 }}>
          <div style={{ textAlign: "center", marginBottom: 22 }}>
            <h1
              style={{
                fontSize: "clamp(26px,5vw,40px)",
                fontWeight: 600,
                letterSpacing: "-.025em",
              }}
            >
              What are you looking for?
            </h1>
            <p style={{ color: "var(--muted)", fontSize: 14.5, marginTop: 8 }}>
              Ask in plain words — type, dates, semester, or topic.
            </p>
            {geminiOn ? (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  marginTop: 12,
                  fontSize: 12,
                  fontWeight: 700,
                  color: "var(--orange-text)",
                  background: "var(--chip-bg)",
                  border: "1px solid #F6DCB6",
                  padding: "5px 12px",
                  borderRadius: 999,
                }}
                title="Queries are interpreted by Gemini (with a keyword fallback)."
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden
                >
                  <path d="M12 2l1.9 5.1L19 9l-5.1 1.9L12 16l-1.9-5.1L5 9l5.1-1.9L12 2Z" />
                  <path d="M19 14l.9 2.4L22 17l-2.1.6L19 20l-.9-2.4L16 17l2.1-.6L19 14Z" />
                </svg>
                AI-powered search on
              </div>
            ) : null}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              background: "#fff",
              border: "1px solid var(--border)",
              borderRadius: 999,
              boxShadow: "0 10px 34px rgba(31,34,48,.12)",
              padding: "7px 7px 7px 18px",
              maxWidth: 640,
              margin: "0 auto",
            }}
          >
            <IconSearchBig size={20} margin="0 4px 0 0" />
            <textarea
              rows={1}
              placeholder="Try: industrial sessions in June–July, or SEM 26-1"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  runSearch();
                }
              }}
              style={{
                flex: 1,
                minWidth: 0,
                border: "none",
                outline: "none",
                fontSize: 16,
                color: "var(--text)",
                resize: "none",
                padding: "12px 0",
                lineHeight: 1.4,
                background: "none",
                maxHeight: 96,
              }}
            />
            <button
              onClick={() => runSearch()}
              style={{
                flexShrink: 0,
                appearance: "none",
                border: "none",
                background: "var(--orange)",
                color: "#fff",
                fontWeight: 700,
                fontSize: 14,
                padding: "12px 22px",
                borderRadius: 999,
                cursor: "pointer",
              }}
            >
              Search
            </button>
          </div>

          {/* filters, centered under the bar */}
          <div
            style={{
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "center",
              marginTop: 14,
            }}
          >
            <select
              className="pill-select"
              value={fType}
              onChange={(e) => setFType(e.target.value)}
            >
              <option value="">Any type</option>
              {types.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              className="pill-select"
              value={fSem}
              onChange={(e) => setFSem(e.target.value)}
            >
              <option value="">Any semester</option>
              {semesters.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              className="pill-select"
              value={fRange}
              onChange={(e) => setFRange(e.target.value)}
            >
              {ranges.map((r) => (
                <option key={r[0]} value={r[0]}>
                  {r[1]}
                </option>
              ))}
            </select>
            {hasFilters ? (
              <button
                onClick={() => {
                  setFType("");
                  setFSem("");
                  setFRange("");
                }}
                style={{
                  appearance: "none",
                  border: "none",
                  background: "none",
                  color: "var(--faint)",
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {showInterp ? (
        <div
          style={{
            display: "flex",
            gap: 7,
            flexWrap: "wrap",
            marginTop: 18,
            alignItems: "center",
            justifyContent: "center",
            animation: "fadeIn .3s ease",
          }}
        >
          <span style={{ fontSize: 12, color: "var(--faint)", fontWeight: 600 }}>
            Read as
          </span>
          {interpretation.map((c, i) => (
            <span
              key={i}
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "var(--orange-text)",
                background: "var(--chip-bg)",
                border: "1px solid #F6DCB6",
                padding: "4px 10px",
                borderRadius: 999,
              }}
            >
              {c}
            </span>
          ))}
        </div>
      ) : null}

      {/* suggestion rows — only on the initial, pre-search state */}
      {initial && suggestions.length ? (
        <div style={{ maxWidth: 560, margin: "26px auto 0" }}>
          {suggestions.map((s, i) => (
            <button
              key={i}
              className="suggestion-row"
              onClick={() => runSearch(s.query)}
            >
              <span
                style={{
                  width: 20,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  color: "var(--faint)",
                }}
              >
                {s.tag ? (
                  <IconTag />
                ) : (
                  <span
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: "50%",
                      background: dot(s.type || ""),
                    }}
                  />
                )}
              </span>
              {s.label}
            </button>
          ))}
        </div>
      ) : null}

      {body}
    </div>
  );
}

/* ============================================================
 * SCREEN 3 — TAGS
 * ============================================================ */
function TagsScreen({
  semesters,
  records,
  setSemesters,
  setRecords,
  onExpired,
}: {
  semesters: string[];
  records: Rec[];
  setSemesters: (s: string[]) => void;
  setRecords: (r: Rec[]) => void;
  onExpired: () => void;
}) {
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState("");
  const [addingTag, setAddingTag] = useState(false);
  const [newTag, setNewTag] = useState("");
  const [del, setDel] = useState<{ name: string; warning: string } | null>(null);

  function tagCount(name: string) {
    return records.filter((r) => r.semester === name).length;
  }

  async function saveRename(oldName: string) {
    const v = renameVal.trim();
    if (!v) {
      setRenaming(null);
      return;
    }
    const res = await renameSemesterAction(oldName, v);
    if (isExpired(res)) return onExpired();
    if (!res.ok) {
      alert(res.error);
      return;
    }
    setSemesters(res.semesters || []);
    setRecords(res.records || []);
    setRenaming(null);
  }

  async function askDelete(name: string) {
    const res = await semesterUsageAction(name);
    if (isExpired(res)) return onExpired();
    const count = res.count || 0;
    const warning =
      count > 0
        ? count +
          " record" +
          (count === 1 ? "" : "s") +
          " use this tag — deleting will leave " +
          (count === 1 ? "it" : "them") +
          " untagged."
        : "This tag isn’t used by any records.";
    setDel({ name, warning });
  }

  async function confirmDelete(name: string) {
    setDel(null);
    const res = await deleteSemesterAction(name);
    if (isExpired(res)) return onExpired();
    if (res.ok) {
      setSemesters(res.semesters || []);
      setRecords(res.records || []);
    }
  }

  async function confirmAddTag() {
    const v = newTag.trim();
    if (!v) return;
    const res = await addSemesterAction(v);
    if (isExpired(res)) return onExpired();
    if (!res.ok) {
      alert(res.error);
      return;
    }
    setSemesters(res.semesters || []);
    setAddingTag(false);
    setNewTag("");
  }

  return (
    <div style={{ maxWidth: 620, margin: "0 auto", animation: "fadeIn .35s ease" }}>
      <div style={{ marginBottom: 22 }}>
        <h1
          style={{
            fontSize: "clamp(22px,4vw,27px)",
            fontWeight: 800,
            letterSpacing: "-.02em",
          }}
        >
          Semester tags
        </h1>
        <p
          style={{
            color: "var(--muted)",
            fontSize: 14.5,
            marginTop: 6,
            lineHeight: 1.5,
          }}
        >
          One controlled list keeps search reliable. Renaming updates every
          record that uses the tag.
        </p>
      </div>
      <div
        style={{
          background: "#fff",
          border: "1px solid var(--border)",
          borderRadius: 16,
          boxShadow: "0 1px 3px rgba(31,34,48,.05)",
          overflow: "hidden",
        }}
      >
        {semesters.map((name) => {
          const c = tagCount(name);
          const cl = c + " record" + (c === 1 ? "" : "s");
          if (renaming === name) {
            return (
              <div
                key={name}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "15px 18px",
                  borderBottom: "1px solid var(--divider)",
                }}
              >
                <input
                  value={renameVal}
                  autoFocus
                  onChange={(e) => setRenameVal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveRename(name);
                  }}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: "9px 12px",
                    border: "1px solid var(--orange)",
                    borderRadius: 8,
                    fontSize: 14,
                    fontWeight: 600,
                    outline: "none",
                    boxShadow: "0 0 0 3px rgba(242,142,28,.15)",
                  }}
                />
                <button
                  onClick={() => saveRename(name)}
                  style={{
                    appearance: "none",
                    border: "none",
                    background: "var(--orange)",
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: 13,
                    padding: "9px 14px",
                    borderRadius: 8,
                    cursor: "pointer",
                  }}
                >
                  Save
                </button>
                <button
                  onClick={() => setRenaming(null)}
                  style={{
                    appearance: "none",
                    border: "none",
                    background: "none",
                    color: "var(--muted)",
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: "pointer",
                    padding: 9,
                  }}
                >
                  Cancel
                </button>
              </div>
            );
          }
          return (
            <div
              key={name}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "15px 18px",
                borderBottom: "1px solid var(--divider)",
              }}
            >
              <span className="chip-sem" style={{ padding: "4px 11px" }}>
                {name}
              </span>
              <span
                style={{ fontSize: 13, color: "var(--faint)", fontWeight: 500 }}
              >
                {cl}
              </span>
              <div style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
                <button
                  onClick={() => {
                    setRenaming(name);
                    setRenameVal(name);
                  }}
                  style={tagBtnStyle}
                >
                  Rename
                </button>
                <button onClick={() => askDelete(name)} style={tagBtnStyle}>
                  Delete
                </button>
              </div>
            </div>
          );
        })}
        <div style={{ padding: "15px 18px" }}>
          {addingTag ? (
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input
                className="inp"
                style={{ padding: "10px 12px", borderRadius: 8, fontSize: 14 }}
                placeholder="e.g. SEM 26-2"
                value={newTag}
                autoFocus
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    confirmAddTag();
                  }
                }}
              />
              <button
                onClick={confirmAddTag}
                style={{
                  appearance: "none",
                  border: "none",
                  background: "var(--orange)",
                  color: "#fff",
                  fontWeight: 700,
                  fontSize: 13,
                  padding: "11px 16px",
                  borderRadius: 8,
                  cursor: "pointer",
                }}
              >
                Add
              </button>
              <button
                onClick={() => {
                  setAddingTag(false);
                  setNewTag("");
                }}
                style={{
                  appearance: "none",
                  border: "none",
                  background: "none",
                  color: "var(--muted)",
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: "pointer",
                  padding: 11,
                }}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setAddingTag(true)}
              style={{
                appearance: "none",
                border: "none",
                background: "none",
                color: "var(--orange-text)",
                fontWeight: 700,
                fontSize: 13.5,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <IconPlus />
              Add a semester tag
            </button>
          )}
        </div>
      </div>

      {del ? (
        <DeleteTagModal
          name={del.name}
          warning={del.warning}
          onCancel={() => setDel(null)}
          onDelete={() => confirmDelete(del.name)}
        />
      ) : null}
    </div>
  );
}

const tagBtnStyle: React.CSSProperties = {
  appearance: "none",
  border: "1px solid var(--border)",
  background: "#fff",
  color: "var(--muted)",
  fontSize: 12.5,
  fontWeight: 600,
  padding: "7px 12px",
  borderRadius: 8,
  cursor: "pointer",
};

function DeleteTagModal({
  name,
  warning,
  onCancel,
  onDelete,
}: {
  name: string;
  warning: string;
  onCancel: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="modal-bg">
      <div className="modal" style={{ maxWidth: 420 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 11,
            marginBottom: 14,
          }}
        >
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              background: "var(--error-bg)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <IconTrash />
          </div>
          <h3 style={{ fontSize: 18, fontWeight: 800, letterSpacing: "-.01em" }}>
            Delete &quot;{name}&quot;?
          </h3>
        </div>
        <p
          style={{
            fontSize: 14,
            color: "var(--muted)",
            lineHeight: 1.55,
            marginBottom: 20,
          }}
        >
          {warning}
        </p>
        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={onCancel}
            style={{
              flex: 1,
              appearance: "none",
              border: "1px solid var(--border)",
              background: "#fff",
              color: "var(--text)",
              fontWeight: 700,
              fontSize: 14,
              padding: 12,
              borderRadius: 11,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            onClick={onDelete}
            style={{
              flex: 1,
              appearance: "none",
              border: "none",
              background: "var(--error)",
              color: "#fff",
              fontWeight: 700,
              fontSize: 14,
              padding: 12,
              borderRadius: 11,
              cursor: "pointer",
            }}
          >
            Delete tag
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
 * SCREEN 4 — USERS (admin only)
 * ============================================================ */
function UsersScreen({ onExpired }: { onExpired: () => void }) {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [nuId, setNuId] = useState("");
  const [nuName, setNuName] = useState("");
  const [nuPwd, setNuPwd] = useState("");
  const [nuRole, setNuRole] = useState("user");
  const [nuErr, setNuErr] = useState("");

  useEffect(() => {
    let alive = true;
    listUsersAction().then((res) => {
      if (!alive) return;
      if (isExpired(res)) return onExpired();
      setUsers(res);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function doCreate() {
    const id = nuId.trim();
    setNuErr("");
    if (!id) {
      setNuErr("Enter a login ID.");
      return;
    }
    if (nuPwd.length < 6) {
      setNuErr("Password must be at least 6 characters.");
      return;
    }
    const res = await createUserAction(id, nuPwd, nuRole, nuName.trim());
    if (isExpired(res)) return onExpired();
    if (!res.ok) {
      setNuErr(res.error || "");
      return;
    }
    setUsers(res.users || []);
    setCreating(false);
    setNuId("");
    setNuName("");
    setNuPwd("");
    setNuRole("user");
  }

  async function doReset(id: string) {
    const pwd = prompt('New password for "' + id + '" (min 6 characters):');
    if (pwd === null) return;
    if (pwd.length < 6) {
      alert("Password must be at least 6 characters.");
      return;
    }
    const res = await resetPasswordAction(id, pwd);
    if (isExpired(res)) return onExpired();
    alert(res.ok ? 'Password updated for "' + id + '".' : res.error);
  }

  async function doRole(id: string, newRole: string) {
    const res = await setUserRoleAction(id, newRole);
    if (isExpired(res)) return onExpired();
    if (!res.ok) {
      alert(res.error);
      return;
    }
    setUsers(res.users || []);
  }

  async function doDelete(id: string) {
    if (
      !confirm(
        'Delete user "' + id + '"? They will no longer be able to sign in.',
      )
    )
      return;
    const res = await deleteUserAction(id);
    if (isExpired(res)) return onExpired();
    if (!res.ok) {
      alert(res.error);
      return;
    }
    setUsers(res.users || []);
  }

  if (users === null) {
    return (
      <div
        style={{
          maxWidth: 620,
          margin: "60px auto",
          textAlign: "center",
          color: "var(--faint)",
        }}
      >
        <div
          style={{
            width: 30,
            height: 30,
            border: "3px solid var(--border)",
            borderTopColor: "var(--orange)",
            borderRadius: "50%",
            animation: "spin .7s linear infinite",
            margin: "0 auto",
          }}
        />
      </div>
    );
  }

  const uBtn: React.CSSProperties = {
    appearance: "none",
    border: "1px solid var(--border)",
    background: "#fff",
    color: "var(--muted)",
    fontSize: 12,
    fontWeight: 600,
    padding: "6px 10px",
    borderRadius: 8,
    cursor: "pointer",
  };

  return (
    <div style={{ maxWidth: 640, margin: "0 auto", animation: "fadeIn .35s ease" }}>
      <div style={{ marginBottom: 22 }}>
        <h1
          style={{
            fontSize: "clamp(22px,4vw,27px)",
            fontWeight: 800,
            letterSpacing: "-.02em",
          }}
        >
          Users
        </h1>
        <p
          style={{
            color: "var(--muted)",
            fontSize: 14.5,
            marginTop: 6,
            lineHeight: 1.5,
          }}
        >
          Create login IDs and passwords. Anyone here can use the whole site;
          admins also manage this list.
        </p>
      </div>
      <div
        style={{
          background: "#fff",
          border: "1px solid var(--border)",
          borderRadius: 16,
          boxShadow: "0 1px 3px rgba(31,34,48,.05)",
          overflow: "hidden",
        }}
      >
        {users.map((u) => (
          <div
            key={u.userId}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "15px 18px",
              borderBottom: "1px solid var(--divider)",
            }}
          >
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: "50%",
                background: u.role === "admin" ? "var(--dark)" : "#E7E9ee",
                color: u.role === "admin" ? "#fff" : "var(--muted)",
                fontWeight: 700,
                fontSize: 12,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              {(u.displayName || u.userId).slice(0, 2).toUpperCase()}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 700 }}>
                {u.userId}
                {u.role === "admin" ? (
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      color: "var(--orange-text)",
                      background: "var(--chip-bg)",
                      padding: "2px 8px",
                      borderRadius: 999,
                      marginLeft: 4,
                    }}
                  >
                    Admin
                  </span>
                ) : null}
                {!u.active ? (
                  <span style={{ fontSize: 10.5, color: "var(--muted)" }}>
                    {" "}
                    (inactive)
                  </span>
                ) : null}
              </div>
              {u.displayName && u.displayName !== u.userId ? (
                <div style={{ fontSize: 12.5, color: "var(--faint)" }}>
                  {u.displayName}
                </div>
              ) : null}
            </div>
            <div
              style={{
                marginLeft: "auto",
                display: "flex",
                gap: 4,
                flexWrap: "wrap",
                justifyContent: "flex-end",
              }}
            >
              <button onClick={() => doReset(u.userId)} style={uBtn}>
                Reset password
              </button>
              <button
                onClick={() =>
                  doRole(u.userId, u.role === "admin" ? "user" : "admin")
                }
                style={uBtn}
              >
                {u.role === "admin" ? "Make user" : "Make admin"}
              </button>
              <button onClick={() => doDelete(u.userId)} style={uBtn}>
                Delete
              </button>
            </div>
          </div>
        ))}

        {creating ? (
          <div style={{ padding: "16px 18px", background: "var(--tint)" }}>
            <div
              style={{ display: "flex", flexDirection: "column", gap: 10 }}
            >
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <input
                  className="inp"
                  style={{
                    flex: 1,
                    minWidth: 140,
                    padding: "10px 12px",
                    borderRadius: 8,
                    fontSize: 14,
                  }}
                  placeholder="Login ID"
                  value={nuId}
                  autoFocus
                  onChange={(e) => setNuId(e.target.value)}
                />
                <input
                  className="inp"
                  style={{
                    flex: 1,
                    minWidth: 140,
                    padding: "10px 12px",
                    borderRadius: 8,
                    fontSize: 14,
                  }}
                  placeholder="Display name (optional)"
                  value={nuName}
                  onChange={(e) => setNuName(e.target.value)}
                />
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <input
                  className="inp"
                  type="text"
                  style={{
                    flex: 1,
                    minWidth: 140,
                    padding: "10px 12px",
                    borderRadius: 8,
                    fontSize: 14,
                  }}
                  placeholder="Password (min 6 chars)"
                  value={nuPwd}
                  onChange={(e) => setNuPwd(e.target.value)}
                />
                <select
                  className="inp"
                  style={{
                    width: "auto",
                    padding: "10px 12px",
                    borderRadius: 8,
                    fontSize: 14,
                    cursor: "pointer",
                  }}
                  value={nuRole}
                  onChange={(e) => setNuRole(e.target.value)}
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              {nuErr ? <p className="err">{nuErr}</p> : null}
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={doCreate}
                  style={{
                    appearance: "none",
                    border: "none",
                    background: "var(--orange)",
                    color: "#fff",
                    fontWeight: 700,
                    fontSize: 13,
                    padding: "11px 18px",
                    borderRadius: 8,
                    cursor: "pointer",
                  }}
                >
                  Create user
                </button>
                <button
                  onClick={() => {
                    setCreating(false);
                    setNuErr("");
                  }}
                  style={{
                    appearance: "none",
                    border: "none",
                    background: "none",
                    color: "var(--muted)",
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: "pointer",
                    padding: 11,
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ padding: "15px 18px" }}>
            <button
              onClick={() => setCreating(true)}
              style={{
                appearance: "none",
                border: "none",
                background: "none",
                color: "var(--orange-text)",
                fontWeight: 700,
                fontSize: 13.5,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <IconPlus />
              Add a user
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
