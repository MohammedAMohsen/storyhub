import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";

export function ImageLightbox({
  src,
  alt,
  onClose,
}: {
  src: string;
  alt: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    // Stop the page behind from scrolling while the image is open.
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      style={{ zIndex: "var(--z-lightbox)" }}
      className="fixed inset-0 flex items-center justify-center p-4 animate-fade-in"
    >
      <div className="absolute inset-0 bg-scrim-strong backdrop-blur-md" onClick={onClose} />
      <button
        type="button"
        onClick={onClose}
        aria-label={t("common.close")}
        className="absolute end-5 top-5 flex size-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors duration-150 hover:bg-white/20"
      >
        <X size={20} aria-hidden="true" />
      </button>
      <img
        src={src}
        alt={alt}
        className="relative max-h-[85vh] max-w-[90vw] rounded-lg object-contain"
      />
    </div>,
    document.body
  );
}
