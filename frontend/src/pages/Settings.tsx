import { useState } from "react";
import { KeyRound, Mail, Settings as SettingsIcon, Trash2, User } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { PageMeta } from "@/components/PageMeta";
import { ProfileSection } from "@/components/settings/ProfileSection";
import { AccountSection } from "@/components/settings/AccountSection";
import { EmailSection } from "@/components/settings/EmailSection";
import { PasswordSection } from "@/components/settings/PasswordSection";
import { DangerSection } from "@/components/settings/DangerSection";

type Tab = "profile" | "account" | "email" | "password" | "danger";

const TABS: { value: Tab; icon: typeof User; labelKey: string; danger?: boolean }[] = [
  { value: "profile", icon: User, labelKey: "settings.profile" },
  { value: "account", icon: SettingsIcon, labelKey: "settings.account" },
  { value: "email", icon: Mail, labelKey: "settings.email" },
  { value: "password", icon: KeyRound, labelKey: "settings.password" },
  { value: "danger", icon: Trash2, labelKey: "settings.danger", danger: true },
];

/**
 * Each panel owns its own save button. v1 lifted dirty state into this page and
 * reached back down through refs and useImperativeHandle to trigger saves — a lot
 * of machinery for something a plain form already does.
 */
export function Settings() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>("profile");

  return (
    <PageContainer width="wide">
      <PageMeta title={t("settings.title")} noIndex />
      <PageHeader title={t("settings.title")} />

      <div className="flex flex-col gap-6 md:flex-row md:items-start">
        <nav
          aria-label={t("settings.title")}
          className="flex gap-1 overflow-x-auto md:w-56 md:shrink-0 md:flex-col md:overflow-visible"
        >
          {TABS.map(({ value, icon: Icon, labelKey, danger }) => {
            const active = tab === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setTab(value)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-10 shrink-0 items-center gap-2.5 rounded-md px-3 text-body-sm transition-colors duration-150",
                  active
                    ? danger
                      ? "bg-danger-subtle font-semibold text-danger"
                      : "bg-accent-subtle font-semibold text-accent-on-subtle"
                    : cn(
                        "hover:bg-surface-subtle",
                        danger ? "text-danger/80 hover:text-danger" : "text-ink-muted hover:text-ink"
                      )
                )}
              >
                <Icon size={16} aria-hidden="true" />
                {t(labelKey)}
              </button>
            );
          })}
        </nav>

        <div className="min-w-0 flex-1">
          {tab === "profile" && <ProfileSection />}
          {tab === "account" && <AccountSection />}
          {tab === "email" && <EmailSection />}
          {tab === "password" && <PasswordSection />}
          {tab === "danger" && <DangerSection onGoToPassword={() => setTab("password")} />}
        </div>
      </div>
    </PageContainer>
  );
}
