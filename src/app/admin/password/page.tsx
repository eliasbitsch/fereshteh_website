import { EntryCard } from "../_components/entry-card";
import { PasswordForm } from "./password-form";

export default function PasswordPage() {
  return (
    <EntryCard title="Choose a new password">
      <PasswordForm />
    </EntryCard>
  );
}
