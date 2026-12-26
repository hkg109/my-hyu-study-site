import { Field } from "@/components/ui/Field";

/** Optional password for a new exam. Empty means it opens with the shared default password until one is set. */
export function ExamPasswordField({ value, onChange, disabled, error, label = "족보" }: { value: string; onChange: (value: string) => void; disabled?: boolean; error?: string; label?: string }) {
  return <Field label={`${label} 비밀번호`} error={error} help={`비워 두면 공통 기본 비밀번호로 열립니다. 암호화해서 저장하고, 나중에 ${label} 화면의 ‘비밀번호’에서 바꿀 수 있습니다.`}>
    {control => <input {...control} type="password" value={value} onChange={event => onChange(event.target.value)} autoComplete="new-password" maxLength={100} disabled={disabled} />}
  </Field>;
}

export const examPasswordError = (value: string) => value && (value.length < 4 || value.length > 100) ? "비밀번호는 4~100자로 입력해 주세요." : undefined;
