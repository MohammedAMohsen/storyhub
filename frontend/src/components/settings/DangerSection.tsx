import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button, Field } from "@/components/ui";
import { FormError } from "@/components/auth/FormError";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { useCurrentUser, useDeleteAccount } from "@/hooks/useSettings";
import { useAuthStore } from "@/store/authStore";
import { SettingsSection } from "./SettingsSection";

/**
 * Confirmation happens inline rather than in a modal: the warning, the password
 * field and the button stay in one place, and the reader never loses the context
 * that explains what is about to be destroyed.
 */
export function DangerSection({ onGoToPassword }: { onGoToPassword: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();
  const deleteAccount = useDeleteAccount();

  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const hasPassword = user?.has_usable_password ?? true;

  function confirmDelete() {
    setError(null);
    if (!password.trim()) {
      setError(t("settings.deleteConfirmLabel"));
      return;
    }
    deleteAccount.mutate(password, {
      onSuccess: () => {
        useAuthStore.getState().logout();
        navigate("/", { replace: true });
        toast.success(t("settings.deletedToast"));
      },
      onError: (err) => {
        const data = (err as { response?: { data?: Record<string, string[] | string> } }).response
          ?.data;
        const first = data ? Object.values(data)[0] : undefined;
        setError(Array.isArray(first) ? String(first[0]) : (first ?? t("error.generic")));
      },
    });
  }

  if (!hasPassword) {
    return (
      <SettingsSection
        tone="danger"
        title={t("settings.deleteTitle")}
        hint={t("settings.deleteBody")}
        footer={
          <Button variant="secondary" onClick={onGoToPassword}>
            {t("settings.setPasswordTitle")}
          </Button>
        }
      >
        <p className="text-body-sm text-ink-muted">{t("settings.deleteNoPassword")}</p>
      </SettingsSection>
    );
  }

  return (
    <SettingsSection
      tone="danger"
      title={t("settings.deleteTitle")}
      hint={t("settings.deleteBody")}
      footer={
        confirming ? (
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setConfirming(false);
                setPassword("");
                setError(null);
              }}
            >
              {t("common.cancel")}
            </Button>
            <Button variant="danger" loading={deleteAccount.isPending} onClick={confirmDelete}>
              {t("settings.deleteCta")}
            </Button>
          </>
        ) : (
          <Button variant="danger" onClick={() => setConfirming(true)}>
            {t("settings.deleteCta")}
          </Button>
        )
      }
    >
      {confirming ? (
        <div className="flex flex-col gap-4 animate-slide-up">
          <p className="flex items-start gap-2.5 rounded-md border border-danger/25 bg-danger-subtle px-3 py-2.5 text-body-sm text-danger">
            <AlertTriangle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            {t("settings.deleteWarning")}
          </p>

          <FormError message={error} />

          <Field label={t("settings.deleteConfirmLabel")}>
            {(props) => (
              <PasswordInput
                {...props}
                autoFocus
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            )}
          </Field>
        </div>
      ) : (
        <p className="text-body-sm text-ink-muted">{t("settings.deleteHint")}</p>
      )}
    </SettingsSection>
  );
}
