import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { EmptyState, buttonVariants } from "@/components/ui";
import { PageContainer } from "@/components/PageContainer";
import { PageMeta } from "@/components/PageMeta";

export function FollowRequired() {
  const { t } = useTranslation();

  return (
    <PageContainer>
      <PageMeta title={t("gate.title")} noIndex />
      <EmptyState
        icon={Lock}
        title={t("gate.title")}
        body={t("gate.body")}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Link to="/login" className={buttonVariants({ shape: "pill" })}>
              {t("nav.login")}
            </Link>
            <Link to="/signup" className={buttonVariants({ shape: "pill", variant: "secondary" })}>
              {t("gate.createAccount")}
            </Link>
          </div>
        }
      />
    </PageContainer>
  );
}
