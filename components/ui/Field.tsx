import { CircleAlert } from "lucide-react";
import { useId } from "react";
import { FocusInvalid } from "./FocusInvalid";

interface Control { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined }

/** One form row: the name above the control, what is wrong right below it, then the hint. */
export function Field({ label, error, help, children }: { label: string; error?: string; help?: React.ReactNode; children: (control: Control) => React.ReactNode }) {
  const id = useId();
  const describedBy = [error && `${id}-error`, help && `${id}-help`].filter(Boolean).join(" ") || undefined;
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    {children({ id, "aria-invalid": Boolean(error), "aria-describedby": describedBy })}
    {error && <p id={`${id}-error`} className="field-error" role="alert"><CircleAlert />{error}<FocusInvalid id={id} error={error} /></p>}
    {help && <p id={`${id}-help`} className="field-help">{help}</p>}
  </div>;
}
