import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button, Field, Input } from "@/components/ui";
import { FormError } from "@/components/auth/FormError";
import { useChangeEmail, useCurrentUser } from "@/hooks/useSettings";
import { SettingsSection } from "./SettingsSection";

export function EmailSection() {
  const { t } = useTranslation();
  const { data: user } = useCurrentUser();
  const changeEmail = useChangeEmail();

  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    changeEmail.mutate(email, {
      onSuccess: () => {
        toast.success(t("settings.emailChangeSent", { email }));
        setEmail("");
      },
      onError: (err) => {
        const data = (err as { response?: { data?: { email?: string[] } } }).response?.data;
        setError(data?.email?.[0] ?? t("error.generic"));
      },
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      <SettingsSection
        title={t("settings.email")}
        hint={t("settings.emailHint")}
        footer={
          <Button type="submit" loading={changeEmail.isPending} disabled={!email.trim()}>
            {t("settings.requestEmailChange")}
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <FormError message={error} />

          <Field label={t("settings.currentEmail")}>
            {(props) => <Input {...props} readOnly value={user?.email ?? ""} className="opacity-70" />}
          </Field>

          <Field label={t("settings.newEmail")}>
            {(props) => (
              <Input
                {...props}
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            )}
          </Field>
        </div>
      </SettingsSection>
    </form>
  );
}
