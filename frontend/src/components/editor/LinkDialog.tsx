import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Field, Input, Modal } from "@/components/ui";

/** Only these can be a link. Anything else — `javascript:` above all — is script. */
const SAFE_SCHEME = /^(https?:|mailto:)/i;

/** "example.com" is what people type; "https://example.com" is what they mean. */
function normalise(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  return SAFE_SCHEME.test(candidate) ? candidate : null;
}

/**
 * Mounted only while open, so the field is seeded from whatever link the caret
 * sits in by `useState`'s initial value — no effect, and nothing to reset when
 * it closes, because closing unmounts it.
 */
export function LinkDialog({
  initialUrl,
  onClose,
  onSubmit,
  onRemove,
}: {
  initialUrl: string;
  onClose: () => void;
  onSubmit: (url: string) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState<string>();

  function confirm() {
    const href = normalise(url);
    if (!href) {
      setError(t("editor.linkInvalid"));
      return;
    }
    onSubmit(href);
    onClose();
  }

  return (
    <Modal
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={t("editor.link")}
      footer={
        <>
          {initialUrl && (
            <Button
              variant="ghost"
              onClick={() => {
                onRemove();
                onClose();
              }}
            >
              {t("editor.removeLink")}
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={confirm}>{t("common.save")}</Button>
        </>
      }
    >
      <Field label={t("editor.linkUrl")} error={error}>
        {(props) => (
          <Input
            {...props}
            autoFocus
            dir="ltr"
            inputMode="url"
            placeholder="https://example.com"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                confirm();
              }
            }}
          />
        )}
      </Field>
    </Modal>
  );
}
