import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { MailCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "@/lib/api";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthStatus } from "@/components/auth/AuthStatus";
import { Button, Field, Input } from "@/components/ui";
import { PageMeta } from "@/components/PageMeta";

const RESEND_COOLDOWN_SECONDS = 60;

/**
 * The way out of the dead end.
 *
 * Without this page an account whose activation email never arrived was lost
 * for good: its owner could not sign in (not activated), could not sign up
 * again (the address is taken), and had nowhere to ask for another link.
 */
export function ResendActivation() {
  const { t } = useTranslation();
  // Arrives from the "check your email" screen, which already knows the
  // address. Passed in router state rather than the query string: an email
  // address does not belong in a URL, in browser history, or in a server log.
  const location = useLocation();
  const initialEmail = (location.state as { email?: string } | null)?.email ?? "";

  const [email, setEmail] = useState(initialEmail);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // The person who needs this page is, by definition, the person whose email
  // did not arrive — so "try again" has to be on the success screen itself,
  // not behind a fresh navigation. The wait is what keeps that from turning
  // into a send button people hammer: it is a pause, not a limit, and it does
  // not replace the server's own rate limit, which is still what enforces it.
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(id);
  }, [cooldown]);

  async function send() {
    setLoading(true);
    try {
      await api.post("/auth/users/resend_activation/", { email });
    } finally {
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    try {
      await api.post("/auth/users/resend_activation/", { email });
    } finally {
      setCooldown(RESEND_COOLDOWN_SECONDS);
      // The same answer every time, on purpose. The API returns 204 whether
      // the address exists, is already active, or is unknown — deliberately,
      // so nobody can use this endpoint to discover who has an account here.
      // Reporting "no such account" in the interface would hand back exactly
      // what the API refuses to tell.
      setSent(true);
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title={t("auth.resendTitle")}
      subtitle={sent ? undefined : t("auth.resendBody")}
      footer={
        sent ? undefined : (
          <Link to="/login" className="font-semibold text-accent hover:underline">
            {t("auth.backToLogin")}
          </Link>
        )
      }
    >
      <PageMeta title={t("auth.resendTitle")} noIndex />

      {sent ? (
        <AuthStatus
          icon={MailCheck}
          title={t("auth.resendSentTitle")}
          body={t("auth.resendSentBody", { email })}
          action={
            <div className="flex w-full flex-col items-center gap-3">
              <Button
                variant="secondary"
                block
                loading={loading}
                disabled={cooldown > 0 || loading}
                onClick={() => void send()}
              >
                {cooldown > 0
                  ? t("auth.resendAgainIn", { count: cooldown })
                  : t("auth.resendAgain")}
              </Button>
              <Link to="/login" className="text-caption font-semibold text-accent hover:underline">
                {t("auth.backToLogin")}
              </Link>
            </div>
          }
        />
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Field label={t("auth.email")}>
            {(props) => (
              <Input
                {...props}
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            )}
          </Field>
          <Button type="submit" block loading={loading}>
            {t("auth.resendCta")}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
