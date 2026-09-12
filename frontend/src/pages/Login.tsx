import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, type Location } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "@/lib/api";
import { completeLogin } from "@/lib/auth";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthDivider } from "@/components/auth/AuthDivider";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { Button, Field, Input } from "@/components/ui";
import { PageMeta } from "@/components/PageMeta";
import { FormError } from "@/components/auth/FormError";

export function Login() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Separate from `error`: this one is not a message but a state with a way
  // out of it, so it renders differently.
  const [needsActivation, setNeedsActivation] = useState(false);
  const [loading, setLoading] = useState(false);

  const from = (location.state as { from?: Location })?.from?.pathname ?? "/";

  async function afterTokens(access: string, refresh: string) {
    await completeLogin(access, refresh);
    navigate(from, { replace: true });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNeedsActivation(false);
    setLoading(true);
    try {
      const { data } = await api.post("/auth/jwt/create/", { email, password });
      await afterTokens(data.access, data.refresh);
    } catch (caught) {
      // The API answers this one differently on purpose, and only after the
      // password checked out. Every other failure stays a single generic
      // message — a wrong password must never read differently from an email
      // that was never registered.
      const code = (caught as { response?: { data?: { code?: string } } }).response?.data?.code;
      if (code === "account_inactive") {
        setNeedsActivation(true);
      } else {
        setError(t("auth.loginFailed"));
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle(idToken: string) {
    setError(null);
    setNeedsActivation(false);
    setLoading(true);
    try {
      const { data } = await api.post("/api/google/", { token: idToken });
      await afterTokens(data.access, data.refresh);
    } catch {
      setError(t("auth.googleFailed"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title={t("auth.loginTitle")}
      subtitle={t("auth.loginSubtitle")}
      footer={
        <>
          {t("auth.noAccount")}{" "}
          <Link to="/signup" className="font-semibold text-accent hover:underline">
            {t("nav.signup")}
          </Link>
        </>
      }
    >
      <PageMeta title={t("auth.loginCta")} noIndex />

      <GoogleAuthButton onCredential={handleGoogle} disabled={loading} />
      <AuthDivider />

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <FormError message={error} />

        {/* Not a FormError: an error tells you something went wrong, this
            tells you what to do about it. The address is passed on because
            the person just typed it — asking for it again on the next screen
            would be asking them to repeat themselves. */}
        {needsActivation && (
          <div className="rounded-md border border-warning/40 bg-warning-subtle px-3.5 py-3 text-body-sm text-ink">
            <p>{t("auth.notActivated")}</p>
            <Link
              to="/resend-activation"
              state={{ email }}
              className="mt-1.5 inline-block font-semibold text-accent hover:underline"
            >
              {t("auth.resendCta")}
            </Link>
          </div>
        )}

        <Field label={t("auth.email")}>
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

        <Field label={t("auth.password")}>
          {(props) => (
            <PasswordInput
              {...props}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>

        <div className="-mt-1 text-end">
          <Link to="/forgot-password" className="text-caption text-ink-muted hover:text-accent">
            {t("auth.forgotPassword")}
          </Link>
        </div>

        <Button type="submit" block loading={loading} className="mt-1">
          {t("auth.loginCta")}
        </Button>
      </form>
    </AuthLayout>
  );
}
