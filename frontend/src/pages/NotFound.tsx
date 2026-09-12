import { Link } from "react-router-dom";
import { FileQuestion } from "lucide-react";
import { useTranslation } from "react-i18next";
import { buttonVariants, EmptyState } from "@/components/ui";
import { PageMeta } from "@/components/PageMeta";

export function NotFound() {
  const { t } = useTranslation();
  return (
    <div className="w-full max-w-lg py-16">
      <PageMeta title={t("error.notFoundTitle")} noIndex />
      <EmptyState
        icon={FileQuestion}
        title={t("error.notFoundTitle")}
        body={t("error.notFoundBody")}
        action={
          <Link to="/" className={buttonVariants({ variant: "secondary", shape: "pill" })}>
            {t("error.goHome")}
          </Link>
        }
      />
    </div>
  );
}
