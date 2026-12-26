"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Check, CircleAlert, X } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { Field } from "./Field";

interface ToastInput { message: string; tone?: "error"; action?: { label: string; run: () => void } }
interface Toast extends ToastInput { id: number; closing?: boolean }
interface ConfirmInput { title: string; description?: string; confirmLabel: string; cancelLabel?: string; danger?: boolean }
interface PromptInput { title: string; label: string; value?: string; submitLabel: string; maxLength: number }
type Request = { kind: "confirm"; input: ConfirmInput; resolve: (value: boolean) => void } | { kind: "prompt"; input: PromptInput; resolve: (value: string | undefined) => void };

interface Feedback {
  toast: (input: ToastInput) => void;
  confirm: (input: ConfirmInput) => Promise<boolean>;
  prompt: (input: PromptInput) => Promise<string | undefined>;
}

const FeedbackContext = createContext<Feedback>({ toast: () => undefined, confirm: async () => false, prompt: async () => undefined });
export const useFeedback = () => useContext(FeedbackContext);

const TOAST_TIME = 6000, TOAST_LIMIT = 3;

/** Toasts, the confirm dialog and the one-field name dialog, in place of the browser's alert, confirm and prompt. */
export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [request, setRequest] = useState<Request>();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const nextId = useRef(0);

  const close = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    setToasts(current => current.map(toast => toast.id === id ? { ...toast, closing: true } : toast));
    timers.current.set(id, setTimeout(() => { timers.current.delete(id); setToasts(current => current.filter(toast => toast.id !== id)); }, 200));
  }, []);
  const hold = (id: number) => clearTimeout(timers.current.get(id));
  const release = useCallback((id: number) => { clearTimeout(timers.current.get(id)); timers.current.set(id, setTimeout(() => close(id), TOAST_TIME)); }, [close]);

  const feedback = useMemo<Feedback>(() => ({
    toast: input => {
      const id = ++nextId.current;
      setToasts(current => [...current, { ...input, id }].slice(-TOAST_LIMIT));
      release(id);
    },
    confirm: input => new Promise(resolve => { setRequest({ kind: "confirm", input, resolve }); setOpen(true); }),
    prompt: input => new Promise(resolve => { setText(input.value ?? ""); setError(""); setRequest({ kind: "prompt", input, resolve }); setOpen(true); }),
  }), [release]);

  // The request stays in state after closing so its text doesn't vanish during the exit animation.
  const dismiss = () => { setOpen(false); if (request?.kind === "confirm") request.resolve(false); else request?.resolve(undefined); };
  const submitName = (event: React.FormEvent) => {
    event.preventDefault();
    if (request?.kind !== "prompt") return;
    const name = text.trim();
    if (!name) { setError(`${request.input.label}을 입력해 주세요.`); return; }
    setOpen(false); request.resolve(name);
  };

  return <FeedbackContext.Provider value={feedback}>
    {children}
    <Dialog.Root open={open} onOpenChange={next => { if (!next) dismiss(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        {request?.kind === "confirm" && <Dialog.Content className="admin-dialog" role="alertdialog" {...(!request.input.description && { "aria-describedby": undefined })}>
          <Dialog.Title>{request.input.title}</Dialog.Title>
          {request.input.description && <Dialog.Description>{request.input.description}</Dialog.Description>}
          <div className="admin-dialog-actions">
            <button type="button" className="button" onClick={dismiss}>{request.input.cancelLabel ?? "그대로 두기"}</button>
            <button type="button" className={`button ${request.input.danger ? "danger" : "primary"}`} onClick={() => { setOpen(false); request.resolve(true); }}>{request.input.confirmLabel}</button>
          </div>
        </Dialog.Content>}
        {request?.kind === "prompt" && <Dialog.Content className="admin-dialog" aria-describedby={undefined}>
          <Dialog.Title>{request.input.title}</Dialog.Title>
          <form className="form" onSubmit={submitName} noValidate>
            <Field label={request.input.label} error={error}>{control => <input {...control} value={text} maxLength={request.input.maxLength} autoFocus onChange={event => { setText(event.target.value); setError(""); }} />}</Field>
            <button type="submit" className="button primary">{request.input.submitLabel}</button>
          </form>
          <Dialog.Close asChild><button type="button" className="icon-button admin-dialog-close" aria-label="창 닫기" data-tooltip="닫기"><X /></button></Dialog.Close>
        </Dialog.Content>}
      </Dialog.Portal>
    </Dialog.Root>
    <div className="toasts" role="region" aria-label="알림" aria-live="polite">{toasts.map(toast =>
      <div key={toast.id} className={`toast${toast.tone ? ` ${toast.tone}` : ""}`} data-closing={toast.closing || undefined} role={toast.tone === "error" ? "alert" : undefined} onPointerEnter={() => hold(toast.id)} onPointerLeave={() => { if (!toast.closing) release(toast.id); }} onFocus={() => hold(toast.id)} onBlur={() => { if (!toast.closing) release(toast.id); }}>
        {toast.tone === "error" ? <CircleAlert /> : <Check />}<span>{toast.message}</span>
        {toast.action && <button type="button" onClick={() => { toast.action!.run(); close(toast.id); }}>{toast.action.label}</button>}
        <button type="button" className="toast-close" aria-label="알림 닫기" onClick={() => close(toast.id)}><X /></button>
      </div>)}</div>
  </FeedbackContext.Provider>;
}
