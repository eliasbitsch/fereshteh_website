import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, validateSession } from "~/server/auth";
import { EntryCard } from "../_components/entry-card";
import { SignIn } from "./sign-in";

export default async function LoginPage() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (validateSession(token)) {
    redirect("/admin");
  }
  return (
    <EntryCard title="Sign in">
      <SignIn />
    </EntryCard>
  );
}
