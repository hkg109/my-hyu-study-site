import { Field } from "@/components/ui/Field";

/** Optional position in the subject. Empty puts the document last; a taken number pushes that one and the rest back by one. */
export function DocumentOrderField({ value, onChange, disabled, error }: { value: string; onChange: (value: string) => void; disabled?: boolean; error?: string }) {
  return <Field label="순서" error={error} help="비워 두면 맨 뒤에 추가됩니다. 이미 있는 번호를 넣으면 그 자리에 들어가고, 원래 있던 문서부터 뒤로 한 칸씩 밀립니다.">
    {control => <input {...control} inputMode="numeric" autoComplete="off" value={value} onChange={event => onChange(event.target.value)} disabled={disabled} />}
  </Field>;
}

export const documentOrderError = (value: string) => value && !(/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 999) ? "순서는 1~999 사이의 정수로 입력해 주세요." : undefined;
