import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "@/lib/api";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthStatus } from "@/components/auth/AuthStatus";
import { FormError } from "@/components/auth/FormError";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { PasswordStrength } from "@/components/auth/PasswordStrength";
import { Button, Field } from "@/components/ui";
import { PageMeta } from "@/components/PageMeta";

export function ResetPassword() {
  const { uid = "", token = "" } = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError(t("auth.passwordsDoNotMatch"));
      return;
    }

    setLoading(true);
    try {
      await api.post("/auth/users/reset_password_confirm/", {
        uid,
        token,
        new_password: password,
        re_new_password: confirmPassword,
      });
      setDone(true);
      window.setTimeout(() => navigate("/login"), 2500);
    } catch (err) {
      const data = (err as { response?: { data?: Record<string, string[]> } }).response?.data;
      const first = data ? Object.values(data)[0]?.[0] : undefined;
      setError(first ?? t("auth.resetFailed"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title={t("auth.resetTitle")}
      footer={
        done ? undefined : (
          <Link to="/login" className="font-semibold text-accent hover:underline">
            {t("auth.backToLogin")}
          </Link>
        )
      }
    >
      <PageMeta title={t("auth.resetTitle")} noIndex />

      {done ? (
        <AuthStatus
          icon={CheckCircle2}
          title={t("auth.resetDoneTitle")}
          body={t("auth.resetDoneBody")}
        />
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <FormError message={error} />

          <div>
            <Field label={t("auth.newPassword")}>
              {(props) => (
                <PasswordInput
                  {...props}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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

          <Button type="submit" block loading={loading}>
            {t("auth.resetCta")}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
