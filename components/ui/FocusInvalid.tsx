"use client";

import { useEffect } from "react";

/** Takes the cursor to the first wrong field of a form when its error appears. */
export function FocusInvalid({ id, error }: { id: string; error: string }) {
  useEffect(() => {
    const control = document.getElementById(id);
    if (control && control === (control.closest("form") ?? control.parentElement)?.querySelector("[aria-invalid=true]")) control.focus();
  }, [id, error]);
  return null;
}
