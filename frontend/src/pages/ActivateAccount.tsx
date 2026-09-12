import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CheckCircle2, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "@/lib/api";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthStatus } from "@/components/auth/AuthStatus";
import { Spinner, buttonVariants } from "@/components/ui";
import { PageMeta } from "@/components/PageMeta";

type Status = "loading" | "success" | "error";

export function ActivateAccount() {
  const { uid = "", token = "" } = useParams();
  const { t } = useTranslation();
  const [status, setStatus] = useState<Status>("loading");
  // StrictMode mounts effects twice in development; the token is single-use.
  const requested = useRef(false);

  useEffect(() => {
    if (requested.current) return;
    requested.current = true;

    api
      .post("/auth/users/activation/", { uid, token })
      .then(() => setStatus("success"))
      .catch(() => setStatus("error"));
  }, [uid, token]);

  return (
    <AuthLayout title={t("auth.activatedTitle")}>
      <PageMeta title={t("auth.activatedTitle")} noIndex />

      {status === "loading" && (
        <div className="flex flex-col items-center gap-3 py-6 text-ink-muted" role="status">
          <Spinner size={22} />
          <p className="text-body-sm">{t("auth.activating")}</p>
        </div>
      )}

      {status === "success" && (
        <AuthStatus
          icon={CheckCircle2}
          title={t("auth.activatedTitle")}
          body={t("auth.activatedBody")}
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
          title={t("auth.activationFailedTitle")}
          body={t("auth.activationFailedBody")}
          // "Sign up" was the wrong way out and the only one offered: the
          // address is already registered, so signing up again is refused for
          // being taken. A link that has expired needs a new link, not a new
          // account.
          action={
            <div className="flex w-full flex-col items-center gap-3">
              <Link to="/resend-activation" className={buttonVariants({ block: true })}>
                {t("auth.resendCta")}
              </Link>
              <Link to="/login" className="text-caption font-semibold text-accent hover:underline">
                {t("auth.backToLogin")}
              </Link>
            </div>
          }
        />
      )}
    </AuthLayout>
  );
}
