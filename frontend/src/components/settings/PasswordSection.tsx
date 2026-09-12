import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button, Field } from "@/components/ui";
import { FormError } from "@/components/auth/FormError";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { PasswordStrength } from "@/components/auth/PasswordStrength";
import { AuthStatus } from "@/components/auth/AuthStatus";
import { fullLogout } from "@/lib/auth";
import { useCurrentUser, useSetNewPassword, useSetPassword } from "@/hooks/useSettings";
import { SettingsSection } from "./SettingsSection";

const REDIRECT_SECONDS = 5;

export function PasswordSection() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();
  const setPassword = useSetPassword();
  const setNewPassword = useSetNewPassword();

  // A Google-only account has no usable password, so it gets "set" rather than "change".
  const hasPassword = user?.has_usable_password ?? true;

  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword_] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [countdown, setCountdown] = useState(REDIRECT_SECONDS);

  // The old password is what authenticated the current tokens, so the session
  // ends with it — the same treatment a confirmed email change gets.
  useEffect(() => {
    if (!done) return;
    if (countdown <= 0) {
      void fullLogout().then(() => navigate("/login", { replace: true }));
      return;
    }
    const id = window.setTimeout(() => setCountdown((value) => value - 1), 1000);
    return () => window.clearTimeout(id);
  }, [done, countdown, navigate]);

  const pending = setPassword.isPending || setNewPassword.isPending;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError(t("auth.passwordsDoNotMatch"));
      return;
    }

    try {
      if (hasPassword) {
        await setPassword.mutateAsync({
          current_password: currentPassword,
          new_password: password,
          re_new_password: confirmPassword,
        });
      } else {
        await setNewPassword.mutateAsync({ new_password: password });
      }
      setCurrentPassword("");
      setPassword_("");
      setConfirmPassword("");
      setDone(true);
    } catch (err) {
      const data = (err as { response?: { data?: Record<string, string[]> } }).response?.data;
      const first = data ? Object.values(data)[0]?.[0] : undefined;
      setError(first ?? t("error.generic"));
    }
  }

  if (done) {
    return (
      <SettingsSection title={t("settings.passwordUpdated")}>
        <AuthStatus
          icon={CheckCircle2}
          title={t("settings.passwordUpdated")}
          body={t("settings.passwordChangedBody", { count: countdown })}
        />
      </SettingsSection>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <SettingsSection
        title={hasPassword ? t("settings.changePasswordTitle") : t("settings.setPasswordTitle")}
        hint={hasPassword ? undefined : t("settings.setPasswordHint")}
        footer={
          <Button type="submit" loading={pending}>
            {t("settings.updatePassword")}
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <FormError message={error} />

          {hasPassword && (
            <Field label={t("settings.currentPassword")}>
              {(props) => (
                <PasswordInput
                  {...props}
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              )}
            </Field>
          )}

          <div>
            <Field label={t("auth.newPassword")}>
              {(props) => (
                <PasswordInput
                  {...props}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword_(e.target.value)}
                />
              )}
            </Field>
            <PasswordStrength value={password} />
          </div>

          <Field label={t("auth.confirmPassword")}>
            {(props) => (
              <PasswordInput
                {...props}
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            )}
          </Field>
        </div>
      </SettingsSection>
    </form>
  );
}
