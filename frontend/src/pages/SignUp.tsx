import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MailCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "@/lib/api";
import { completeLogin } from "@/lib/auth";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthDivider } from "@/components/auth/AuthDivider";
import { AuthStatus } from "@/components/auth/AuthStatus";
import { FormError } from "@/components/auth/FormError";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { Button, Field, Input, buttonVariants } from "@/components/ui";
import { PageMeta } from "@/components/PageMeta";

type FieldErrors = Record<string, string>;

function flattenErrors(data: unknown): FieldErrors {
  if (!data || typeof data !== "object") return {};
  return Object.fromEntries(
    Object.entries(data as Record<string, unknown>).map(([key, value]) => [
      key,
      Array.isArray(value) ? String(value[0]) : String(value),
    ])
  );
}

export function SignUp() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrors({});

    if (password !== confirmPassword) {
      setErrors({ re_password: t("auth.passwordsDoNotMatch") });
      return;
    }

    setLoading(true);
    try {
      await api.post("/auth/users/", {
        first_name: firstName,
        last_name: lastName,
        email,
        password,
        re_password: confirmPassword,
      });
      setSent(true);
    } catch (error) {
      const data = (error as { response?: { data?: unknown } }).response?.data;
      const flat = flattenErrors(data);
      setErrors(Object.keys(flat).length ? flat : { detail: t("auth.signupFailed") });
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle(idToken: string) {
    setErrors({});
    setLoading(true);
    try {
      const { data } = await api.post("/api/google/", { token: idToken });
      await completeLogin(data.access, data.refresh);
      navigate("/");
    } catch {
      setErrors({ detail: t("auth.googleFailed") });
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <AuthLayout title={t("auth.signupTitle")}>
        <PageMeta title={t("auth.signupCta")} noIndex />
        <AuthStatus
          icon={MailCheck}
          title={t("auth.checkEmailTitle")}
          body={t("auth.checkEmailBody", { email })}
          action={
            <div className="flex w-full flex-col items-center gap-3">
              <Link to="/login" className={buttonVariants({ block: true })}>
                {t("auth.backToLogin")}
              </Link>
              {/* The screen used to end here. If the message never arrived
                  there was nothing to do about it. The address travels in
                  router state so the next page can prefill it. */}
              <Link
                to="/resend-activation"
                state={{ email }}
                className="text-caption font-semibold text-accent hover:underline"
              >
                {t("auth.didntGetIt")}
              </Link>
            </div>
          }
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={t("auth.signupTitle")}
      subtitle={t("auth.signupSubtitle")}
      footer={
        <>
          {t("auth.haveAccount")}{" "}
          <Link to="/login" className="font-semibold text-accent hover:underline">
            {t("nav.login")}
          </Link>
        </>
      }
    >
      <PageMeta title={t("auth.signupCta")} noIndex />

      <GoogleAuthButton onCredential={handleGoogle} disabled={loading} />
      <AuthDivider />

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <FormError message={errors.detail ?? errors.non_field_errors} />

        <div className="grid grid-cols-2 gap-3">
          <Field label={t("auth.firstName")} error={errors.first_name}>
            {(props) => (
              <Input
                {...props}
                required
                autoComplete="given-name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
              />
            )}
          </Field>
          <Field label={t("auth.lastName")} error={errors.last_name}>
            {(props) => (
              <Input
                {...props}
                required
                autoComplete="family-name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
              />
            )}
          </Field>
        </div>

        <Field label={t("auth.email")} error={errors.email}>
          {(props) => (
            <Input
              {...props}
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </Field>

        <Field label={t("auth.password")} error={errors.password}>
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

        <Field label={t("auth.confirmPassword")} error={errors.re_password}>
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

        <Button type="submit" block loading={loading} className="mt-1">
          {t("auth.signupCta")}
        </Button>
      </form>
      <p className="mt-4 text-center text-caption text-ink-muted">
        {t("auth.agreePrefix")}{" "}
        <Link to="/privacy" className="underline hover:text-ink">
          {t("auth.agreeLink")}
        </Link>
      </p>
    </AuthLayout>
  );
}
