/** Errors of the new-document forms, shown under the field they belong to; `form` is for anything else. */
export type DocumentFormErrors = Partial<Record<"title" | "order" | "password" | "markdown" | "form", string>>;

/** The API answers with one sentence. Put it under the field it names. */
export function placeServerError(message: string): DocumentFormErrors {
  if (message.startsWith("제목")) return { title: message };
  if (message.startsWith("순서")) return { order: message };
  if (message.startsWith("비밀번호")) return { password: message };
  return { form: message };
}
