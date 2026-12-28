"use client";

import { useRouter } from "next/navigation";
import { SignInForm } from "../_components/sign-in-form";

export function SignIn() {
  const router = useRouter();
  return <SignInForm onSignedIn={() => router.replace("/admin")} />;
}
