"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import { useAdmin } from "@/components/admin/AdminContext";

export function EditPostLink({ id }: { id: string }) {
  return useAdmin().isAdmin ? <Link prefetch={false} href={`/admin/blog/${id}`} className="button"><Pencil />수정</Link> : null;
}
