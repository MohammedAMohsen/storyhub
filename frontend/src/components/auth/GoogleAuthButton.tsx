import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AuthDivider } from "@/components/auth/AuthDivider";

interface GoogleIdentityServices {
  accounts: {
    id: {
      initialize: (config: {
        client_id: string;
        callback: (r: { credential: string }) => void;
      }) => void;
      renderButton: (
        element: HTMLElement,
        options: Record<string, unknown>,
      ) => void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentityServices;
  }
}

let scriptPromise: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error("Google Identity Services failed to load"));
    document.head.appendChild(script);
  });
  return scriptPromise;
}

/**
 * Google insists on rendering its own button. Ours is the visible one; theirs is
 * layered on top at zero opacity so the click still originates from their iframe.
 */
export function GoogleAuthButton({
  onCredential,
  disabled,
}: {
  onCredential: (idToken: string) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const slotRef = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onCredential);
  // Configuration is known before the first render; only a failed script load
  // is genuinely asynchronous.
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
  const [scriptFailed, setScriptFailed] = useState(false);
  const unavailable = !clientId || scriptFailed;

  // Kept current without writing to the ref during render, so the identity of
  // onCredential never forces the Google script to be set up twice.
  useEffect(() => {
    callbackRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!clientId) return;

    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        if (cancelled || !window.google || !slotRef.current) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => callbackRef.current(response.credential),
        });
        window.google.accounts.id.renderButton(slotRef.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          width: 384,
        });
      })
      .catch(() => setScriptFailed(true));

    return () => {
      cancelled = true;
    };
  }, [clientId]);

  // No client id, no Google on this build — and no "or" divider either: a
  // form with one way in needs no "or". This is how the site runs while a
  // client is disabled on Google's side (a new project, under review): a
  // button that opens Google's own error page is worse than no button.
  if (!clientId) return null;

  return (
    <>
      <div className="relative">
        <button
          type="button"
          disabled={disabled || unavailable}
          title={unavailable ? t("auth.googleUnavailable") : undefined}
          className="flex h-11 w-full items-center justify-center gap-3 rounded-md border border-border bg-surface text-label text-ink transition-colors duration-150 hover:border-border-strong hover:bg-surface-subtle disabled:opacity-50"
        >
          <svg className="size-[18px]" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              fill="#4285F4"
            />
            <path
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              fill="#34A853"
            />
            <path
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              fill="#FBBC05"
            />
            <path
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              fill="#EA4335"
            />
          </svg>
          {t("auth.continueWithGoogle")}
        </button>
        <div
          ref={slotRef}
          aria-hidden="true"
          className="absolute inset-0 overflow-hidden opacity-0 [&_iframe]:!w-full"
        />
      </div>
      <AuthDivider />
    </>
  );
}
