"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ArrowRight, KeyRound, LockOpen, X } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { Banner } from "@/components/ui/Banner";
import { useFeedback } from "@/components/ui/Feedback";
import { Field } from "@/components/ui/Field";
import { useAdmin } from "./AdminContext";

type Status = { open: boolean; own: boolean; set: boolean; password: string | null };

// Sets an exam's or a lecture's password (a lecture with one is locked). The admin sees the current password;
// changing it applies at once and signs everyone out of this document.
export function PracticeAccessSettings({ slug, title, kind = "practice" }: { slug: string[]; title: string; kind?: "practice" | "lectures" }) {
  const { isAdmin } = useAdmin();
  const { toast, confirm } = useFeedback();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [fileMode, setFileMode] = useState(false);
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<{ password?: string; confirmation?: string; form?: string }>({});
  if (!isAdmin) return null;
  const isLecture = kind === "lectures";
  const label = isLecture ? "강의" : "족보";
  const endpoint = `/api/admin/practice-access/${slug.map(encodeURIComponent).join("/")}?kind=${kind}`;

  const load = async () => {
    setErrors({}); setStatus(undefined); setPassword(""); setConfirmation(""); setFileMode(false);
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      const result = await response.json() as Status & { error?: string };
      if (!response.ok) { setFileMode(response.status === 400); setErrors({ form: result.error ?? "비밀번호 상태를 불러오지 못했습니다." }); return; }
      setStatus(result);
    } catch { setErrors({ form: "비밀번호 상태를 불러오지 못했습니다." }); }
  };

  const send = async (method: "PUT" | "DELETE", done: string) => {
    setPending(true); setErrors({});
    try {
      const response = await fetch(endpoint, { method, headers: { "Content-Type": "application/json" }, ...(method === "PUT" && { body: JSON.stringify({ password }) }) });
      const result = await response.json() as Status & { error?: string };
      if (!response.ok) { setErrors({ form: result.error ?? "저장하지 못했습니다." }); return; }
      setStatus(result); setPassword(""); setConfirmation(""); toast({ message: done });
    } catch { setErrors({ form: "저장하지 못했습니다. 연결을 확인해 주세요." }); }
    finally { setPending(false); }
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (password.length < 4 || password.length > 100) { setErrors({ password: "비밀번호는 4~100자로 입력해 주세요." }); return; }
    if (password !== confirmation) { setErrors({ confirmation: "새 비밀번호가 서로 다릅니다." }); return; }
    void send("PUT", isLecture && status?.open
      ? "강의를 잠갔습니다. 지금부터 이 비밀번호를 입력해야 볼 수 있습니다."
      : "저장했습니다. 지금부터 새 비밀번호로 열리고, 이미 연 사람도 다시 입력해야 합니다.");
  };

  const unlock = async () => {
    if (await confirm({ title: `‘${title}’의 잠금을 풀까요?`, description: "누구나 비밀번호 없이 볼 수 있게 됩니다.", confirmLabel: "잠금 풀기" })) void send("DELETE", "잠금을 풀었습니다. 이제 누구나 볼 수 있습니다.");
  };

  const current = !status ? "불러오는 중…"
    : status.open ? "잠겨 있지 않아 누구나 볼 수 있습니다. 비밀번호를 정하면 이 강의가 잠깁니다."
    : status.own ? `이 ${label}만의 비밀번호가 설정되어 있습니다.`
    : status.set ? `아직 이 ${label}만의 비밀번호가 없어 공통 기본 비밀번호로 열립니다.`
    : "비밀번호가 없어 방문자에게 잠겨 있습니다.";

  return <Dialog.Root open={open} onOpenChange={next => { setOpen(next); if (next) void load(); }}>
    <Dialog.Trigger asChild><button type="button" className="document-access-button"><KeyRound />비밀번호</button></Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay admin-dialog-overlay" />
      <Dialog.Content className="admin-dialog admin-wide-dialog" aria-describedby={`${id}-description`}>
        <Dialog.Title>{label} 비밀번호</Dialog.Title>
        <Dialog.Description id={`${id}-description`}><strong>{title}</strong>을(를) 여는 비밀번호를 정합니다.</Dialog.Description>
        {errors.form ? <Banner tone="warning">{errors.form}</Banner> : <Banner>{current}{status && !status.open && status.set && <p className="access-current-password">현재 비밀번호: {status.password ? <code>{status.password}</code> : <span>알 수 없음 (예전에 정한 비밀번호라 다시 정하면 여기에 보입니다)</span>}</p>}</Banner>}
        <form onSubmit={save} className="form" noValidate>
          <Field label="새 비밀번호" error={errors.password}>{control => <input {...control} type="password" value={password} onChange={event => { setPassword(event.target.value); setErrors({}); }} placeholder="4~100자" autoComplete="new-password" maxLength={100} disabled={pending || fileMode} />}</Field>
          <Field label="새 비밀번호 확인" error={errors.confirmation} help="비밀번호는 관리자만 볼 수 있게 암호화해서 저장합니다. 다른 문서의 비밀번호에는 영향이 없습니다.">{control => <input {...control} type="password" value={confirmation} onChange={event => { setConfirmation(event.target.value); setErrors({}); }} autoComplete="new-password" maxLength={100} disabled={pending || fileMode} />}</Field>
          <button type="submit" className="button primary" disabled={pending || fileMode || !status}>{pending ? "저장 중…" : isLecture && status?.open ? "이 비밀번호로 잠그기" : "새 비밀번호 저장"}</button>
        </form>
        {/* Not part of the form: these act on the document, not on what is typed above. */}
        <div className="access-more">
          {isLecture && status && !status.open && <button type="button" className="text-link" onClick={() => void unlock()} disabled={pending}><LockOpen />잠금 풀기</button>}
          <Link href="/admin/passwords" className="text-link">전체 비밀번호 목록<ArrowRight /></Link>
        </div>
        <Dialog.Close asChild><button className="icon-button admin-dialog-close" aria-label="비밀번호 창 닫기" data-tooltip="닫기"><X /></button></Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
