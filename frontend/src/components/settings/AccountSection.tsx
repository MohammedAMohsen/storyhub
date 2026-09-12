import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button, Field, Input, Skeleton } from "@/components/ui";
import { useCurrentUser, useUpdateAccount } from "@/hooks/useSettings";
import { SettingsSection } from "./SettingsSection";
import type { User } from "@/types";

/**
 * The form is a separate component so its fields can be initialised straight
 * from the loaded user. Copying server data into state from an effect renders
 * the form once with empty values and again with real ones, and a slow save
 * that resolves after a refetch can quietly overwrite what is being typed.
 * Remounting on identity change is both simpler and correct.
 */
export function AccountSection() {
  const { data: user, isLoading } = useCurrentUser();

  if (isLoading || !user) return <Skeleton className="h-72 rounded-lg" />;
  return <AccountForm key={user.id} user={user} />;
}

function AccountForm({ user }: { user: User }) {
  const { t } = useTranslation();
  const updateAccount = useUpdateAccount();

  const [firstName, setFirstName] = useState(user.first_name ?? "");
  const [lastName, setLastName] = useState(user.last_name ?? "");
  const [username, setUsername] = useState(user.username ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrors({});

    // Only what actually changed. Sending all three on every save is not just
    // untidy: every field is re-validated, so a value already stored that no
    // longer passes validation — a first name saved before the name rules
    // existed, say — would block a save the user made to their username, with
    // an error about a field they never touched. PATCH means "these are the
    // fields I am changing"; this makes that true.
    const payload: Partial<Pick<User, "first_name" | "last_name" | "username">> = {};
    if (firstName.trim() !== (user.first_name ?? "")) payload.first_name = firstName.trim();
    if (lastName.trim() !== (user.last_name ?? "")) payload.last_name = lastName.trim();
    if (username.trim() !== (user.username ?? "")) payload.username = username.trim();

    // Nothing to send, and nothing to celebrate: a "Saved" toast for a request
    // that never happened is a small lie.
    if (Object.keys(payload).length === 0) {
      toast(t("settings.nothingChanged"));
      return;
    }

    try {
      await updateAccount.mutateAsync(payload);
      toast.success(t("settings.accountSaved"));
    } catch (error) {
      const data = (error as { response?: { data?: Record<string, string[]> } }).response?.data;
      if (data) {
        setErrors(Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v[0])])));
      } else {
        toast.error(t("error.generic"));
      }
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <SettingsSection
        title={t("settings.account")}
        hint={t("settings.accountHint")}
        footer={
          <Button type="submit" loading={updateAccount.isPending}>
            {t("common.save")}
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("auth.firstName")} error={errors.first_name}>
              {(props) => (
                <Input
                  {...props}
                  dir="auto"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
              )}
            </Field>
            <Field label={t("auth.lastName")} error={errors.last_name}>
              {(props) => (
                <Input
                  {...props}
                  dir="auto"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              )}
            </Field>
          </div>

          <Field
            label={t("settings.username")}
            hint={t("settings.usernameHint")}
            error={errors.username}
          >
            {(props) => (
              <Input {...props} value={username} onChange={(e) => setUsername(e.target.value)} />
            )}
          </Field>
        </div>
      </SettingsSection>
    </form>
  );
}
