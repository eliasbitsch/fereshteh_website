import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getAdminState } from "~/server/admin-state";
import { SESSION_COOKIE, validateSession } from "~/server/auth";
import { Editor } from "./_components/editor";

export default async function AdminPage() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!validateSession(token)) {
    redirect("/admin/login");
  }
  return <Editor initial={getAdminState()} />;
}
