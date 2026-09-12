import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * v1 printed the raw stack trace and component tree straight to the user. Those
 * details belong in the console; the screen gets a plain apology and a way out.
 *
 * The copy here is intentionally not translated. This screen renders precisely
 * when something in the tree has already failed, and reaching for i18n at that
 * moment risks a second failure inside the handler for the first one.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
     
    console.error("ErrorBoundary caught:", error, info.componentStack);
  }

  override render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-6 text-ink">
        <div className="w-full max-w-sm text-center">
          <span className="mx-auto mb-5 flex size-14 items-center justify-center rounded-full bg-danger-subtle text-danger">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>

          <h1 className="text-h3">Something went wrong</h1>
          <p className="mt-2 text-body-sm text-ink-muted">
            The page hit an unexpected error. Reloading usually fixes it.
          </p>

          {import.meta.env.DEV && (
            <pre className="mt-5 max-h-48 overflow-auto rounded-md bg-surface-subtle p-3 text-start text-caption text-ink-muted">
              {error.name}: {error.message}
              {"\n"}
              {error.stack}
            </pre>
          )}

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 inline-flex h-10 items-center justify-center rounded-md bg-accent-solid px-5 text-label text-on-accent-solid transition-colors duration-150 hover:brightness-110"
          >
            Reload page
          </button>
        </div>
      </div>
    );
  }
}
