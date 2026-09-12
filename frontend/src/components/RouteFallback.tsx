import { useTranslation } from "react-i18next";
import { Skeleton } from "@/components/ui";
import { PageContainer } from "./PageContainer";

export function RouteFallback() {
  const { t } = useTranslation();
  return (
    <PageContainer>
      <div role="status" aria-busy="true" aria-label={t("common.loading")} className="flex flex-col gap-4">
        <Skeleton className="h-6 w-1/3 rounded-full" />
        <Skeleton className="h-32 w-full rounded-lg" />
        <Skeleton className="h-32 w-full rounded-lg" />
      </div>
    </PageContainer>
  );
}
