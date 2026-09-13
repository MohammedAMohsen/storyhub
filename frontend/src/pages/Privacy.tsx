import { ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { PageMeta } from "@/components/PageMeta";
import { SUPPORT_EMAIL } from "@/lib/site";

interface PolicySection {
  h: string;
  p: string[];
}

/**
 * The privacy policy and the terms, on one page.
 *
 * The text lives in the locale files like the help centre's, so it is
 * bilingual and editable without touching code. The support address is
 * interpolated rather than written into the text, so it is set once.
 */
export function Privacy() {
  const { t } = useTranslation();
  const vars = { returnObjects: true, email: SUPPORT_EMAIL } as const;
  const sections = t("privacy.sections", vars) as PolicySection[];
  const terms = t("privacy.terms", vars) as PolicySection[];

  return (
    <PageContainer width="prose">
      <PageMeta title={t("privacy.title")} description={t("privacy.subtitle")} />
      <PageHeader icon={ShieldCheck} title={t("privacy.title")} />
      <p className="-mt-3 mb-2 text-body-sm text-ink-muted">{t("privacy.subtitle")}</p>
      <p className="mb-8 text-caption text-ink-muted">{t("privacy.updated")}</p>

      <Policy sections={sections} />

      <h2 className="mb-6 mt-12 text-h3 text-ink">{t("privacy.termsTitle")}</h2>
      <Policy sections={terms} />
    </PageContainer>
  );
}

function Policy({ sections }: { sections: PolicySection[] }) {
  return (
    <div className="flex flex-col gap-8">
      {sections.map((section) => (
        <section key={section.h}>
          <h3 className="mb-2 text-body font-semibold text-ink">{section.h}</h3>
          {section.p.map((paragraph) => (
            <p key={paragraph} className="mb-3 text-body-sm leading-relaxed text-ink-secondary">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
    </div>
  );
}
