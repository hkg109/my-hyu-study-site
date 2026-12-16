"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { lockedViewPath } from "@/lib/access-paths";

type Row = { kind: "lectures" | "practice"; slug: string[]; path: string; title: string; published: boolean; mode: "own" | "default" | "shared"; key: string; set: boolean; password: string | null; subject: string };
type Saved = { password: string | null; set: boolean };

const modeLabel = (row: Row) => row.mode === "own" ? "개별" : row.mode === "default" ? "공용 기본" : `공유 키 (${row.key})`;

// One editable password: shows the current one and saves a new one in place.
function PasswordCell({ endpoint, current, onSaved }: { endpoint: string; current: Saved; onSaved: () => void }) {
  const [value, setValue] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (value.length < 4 || value.length > 100) { setError("4~100자로 입력해 주세요."); return; }
    setPending(true); setError("");
    try {
      const response = await fetch(endpoint, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: value }) });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) { setError(result.error ?? "저장하지 못했습니다."); return; }
      setValue(""); onSaved();
    } catch { setError("저장하지 못했습니다."); }
    finally { setPending(false); }
  };
  return <form className="password-cell" onSubmit={save}>
    <span className="password-current">{!current.set ? <em>없음 (잠김)</em> : current.password ? <code>{current.password}</code> : <em>알 수 없음 · 다시 정하면 보입니다</em>}</span>
    <input value={value} onChange={event => { setValue(event.target.value); setError(""); }} placeholder="새 비밀번호" aria-label="새 비밀번호" maxLength={100} autoComplete="off" disabled={pending} />
    <button type="submit" className="button" disabled={pending || !value}>{pending ? "저장 중…" : "저장"}</button>
    {error && <span className="admin-error" role="alert">{error}</span>}
  </form>;
}

export function PasswordList({ defaultPassword, rows }: { defaultPassword: Saved; rows: Row[] }) {
  const router = useRouter();
  const refresh = () => router.refresh();
  const endpoint = (row: Row) => `/api/admin/practice-access/${row.slug.map(encodeURIComponent).join("/")}?kind=${row.kind}`;
  const unlock = async (row: Row) => {
    if (!window.confirm(`"${row.title}"의 잠금을 풀까요? 누구나 비밀번호 없이 볼 수 있게 됩니다.`)) return;
    const response = await fetch(endpoint(row), { method: "DELETE" });
    if (!response.ok) window.alert(((await response.json().catch(() => ({}))) as { error?: string }).error ?? "잠금을 풀지 못했습니다.");
    refresh();
  };
  return <>
    <section className="password-default">
      <h2>공용 기본 비밀번호</h2>
      <p className="access-help">개별 비밀번호가 없는 족보가 이 비밀번호로 열립니다. 바꾸면 그 족보들을 연 사람 모두 다시 입력해야 합니다.</p>
      <PasswordCell endpoint="/api/admin/practice-access/default" current={defaultPassword} onSaved={refresh} />
    </section>
    <div className="table-scroll"><table className="password-table">
      <thead><tr><th>종류</th><th>과목</th><th>제목</th><th>방식</th><th>비밀번호</th><th /></tr></thead>
      <tbody>{rows.map(row => <tr key={row.path}>
        <td>{row.kind === "lectures" ? "강의" : row.path.startsWith("/problems/") ? "문제" : "족보"}</td>
        <td>{row.subject}</td>
        <td><Link href={row.kind === "lectures" ? lockedViewPath(row.path) : row.path}>{row.title}</Link>{!row.published && <em> (비공개)</em>}</td>
        <td>{modeLabel(row)}</td>
        <td><PasswordCell endpoint={endpoint(row)} current={row} onSaved={refresh} /></td>
        <td>{row.kind === "lectures" && <button type="button" className="button" onClick={() => void unlock(row)}>잠금 풀기</button>}</td>
      </tr>)}</tbody>
    </table></div>
  </>;
}
