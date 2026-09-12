import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { MailCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "@/lib/api";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthStatus } from "@/components/auth/AuthStatus";
import { Button, Field, Input, buttonVariants } from "@/components/ui";
import { PageMeta } from "@/components/PageMeta";

export function ForgotPassword() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    try {
      await api.post("/auth/users/reset_password/", { email });
    } finally {
      // Always report success: whether an account exists is not ours to disclose.
      setSent(true);
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title={t("auth.forgotTitle")}
      subtitle={sent ? undefined : t("auth.forgotBody")}
      footer={
        sent ? undefined : (
          <Link to="/login" className="font-semibold text-accent hover:underline">
            {t("auth.backToLogin")}
          </Link>
        )
      }
    >
      <PageMeta title={t("auth.forgotTitle")} noIndex />

      {sent ? (
        <AuthStatus
          icon={MailCheck}
          title={t("auth.resetSentTitle")}
          body={t("auth.resetSentBody", { email })}
          action={
            <Link to="/login" className={buttonVariants({ block: true })}>
              {t("auth.backToLogin")}
            </Link>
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
                onChange={(e) => setEmail(e.target.value)}
              />
            )}
          </Field>
          <Button type="submit" block loading={loading}>
            {t("auth.sendResetLink")}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
