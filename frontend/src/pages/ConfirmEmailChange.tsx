import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CheckCircle2, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "@/lib/api";
import { fullLogout } from "@/lib/auth";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthStatus } from "@/components/auth/AuthStatus";
import { Spinner, buttonVariants } from "@/components/ui";
import { PageMeta } from "@/components/PageMeta";

type Status = "loading" | "success" | "error";
const REDIRECT_SECONDS = 5;

export function ConfirmEmailChange() {
  const { uid = "", token = "" } = useParams();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [status, setStatus] = useState<Status>("loading");
  const [countdown, setCountdown] = useState(REDIRECT_SECONDS);
  const requested = useRef(false);

  useEffect(() => {
    if (requested.current) return;
    requested.current = true;

    api
      .post("/auth/users/confirm-email-change/", { uid, token })
      .then(() => {
        setStatus("success");
        // The address on the token changed, so the session must start over.
        return fullLogout();
      })
      .catch(() => setStatus("error"));
  }, [uid, token]);

  useEffect(() => {
    if (status !== "success") return;
    if (countdown <= 0) {
      navigate("/login", { replace: true });
      return;
    }
    const id = window.setTimeout(() => setCountdown((value) => value - 1), 1000);
    return () => window.clearTimeout(id);
  }, [status, countdown, navigate]);

  return (
    <AuthLayout title={t("auth.emailChangedTitle")}>
      <PageMeta title={t("auth.emailChangedTitle")} noIndex />

      {status === "loading" && (
        <div className="flex flex-col items-center gap-3 py-6 text-ink-muted" role="status">
          <Spinner size={22} />
          <p className="text-body-sm">{t("auth.confirmingEmail")}</p>
        </div>
      )}

      {status === "success" && (
        <AuthStatus
          icon={CheckCircle2}
          title={t("auth.emailChangedTitle")}
          body={t("auth.emailChangedBody", { count: countdown })}
          action={
            <Link to="/login" className={buttonVariants({ block: true })}>
              {t("auth.loginCta")}
            </Link>
          }
        />
      )}

      {status === "error" && (
        <AuthStatus
          icon={XCircle}
          tone="danger"
          title={t("auth.emailChangeFailedTitle")}
          body={t("auth.activationFailedBody")}
          action={
            <Link to="/" className={buttonVariants({ block: true, variant: "secondary" })}>
              {t("error.goHome")}
            </Link>
          }
        />
      )}
    </AuthLayout>
  );
}
