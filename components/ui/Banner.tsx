import { Info, TriangleAlert } from "lucide-react";

/** A message that stays in place for as long as it is true. */
export function Banner({ tone = "info", children }: { tone?: "info" | "warning"; children: React.ReactNode }) {
  return <div className={`banner ${tone}`} role={tone === "warning" ? "alert" : "status"}>{tone === "warning" ? <TriangleAlert /> : <Info />}<div>{children}</div></div>;
}
