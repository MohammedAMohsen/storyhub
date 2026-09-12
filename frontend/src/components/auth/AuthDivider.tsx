import { useTranslation } from "react-i18next";

export function AuthDivider() {
  const { t } = useTranslation();
  return (
    <div className="my-5 flex items-center gap-3" aria-hidden="true">
      <span className="h-px flex-1 bg-border" />
      <span className="text-caption uppercase tracking-wider text-ink-muted">{t("auth.or")}</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}
