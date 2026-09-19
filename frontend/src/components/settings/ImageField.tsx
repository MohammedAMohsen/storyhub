import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { ImagePlus, RefreshCw, Trash2, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { mediaUrl } from "@/lib/media";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

interface ImageFieldProps {
  label: string;
  /** Avatars preview as a circle, covers as a wide banner. */
  shape: "avatar" | "banner";
  /** The stored image, if the record already has one. */
  currentUrl?: string | null;
  file: File | null;
  /** True once the stored image has been removed but not yet saved. */
  cleared?: boolean;
  onSelect: (file: File) => void;
  onClear: () => void;
  hint?: string;
}

/**
 * v1's cover control, restored: a dashed drop target when empty, and the image
 * itself with Replace / Remove revealed on hover once one is chosen. The flat
 * thumbnail-plus-Change-button version lost both the affordance and the ability
 * to remove an image at all.
 */
export function ImageField({
  label,
  shape,
  currentUrl,
  file,
  cleared,
  onSelect,
  onClear,
  hint,
}: ImageFieldProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  // Derived, not stored: the URL is a pure function of the file. The effect
  // exists only to release it, which is the one thing rendering cannot do.
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  const shown = preview ?? (cleared ? null : (mediaUrl(currentUrl) ?? null));
  const isBanner = shape === "banner";

  function accept(next: File | null | undefined) {
    if (!next) return;
    if (next.size > MAX_BYTES) {
      toast.error(t("settings.imageTooLarge"));
      return;
    }
    if (!ALLOWED.includes(next.type)) {
      toast.error(t("settings.imageWrongType"));
      return;
    }
    onSelect(next);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    accept(event.dataTransfer.files?.[0]);
  }

  function clear() {
    onClear();
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-label text-ink">{label}</span>

      <input
        ref={inputRef}
        type="file"
        tabIndex={-1}
        accept={ALLOWED.join(",")}
        className="sr-only"
        aria-label={label}
        onChange={(event) => accept(event.target.files?.[0])}
      />

      {shown ? (
        <div
          className={cn(
            "group relative overflow-hidden bg-surface-muted",
            isBanner ? "h-44 w-full rounded-lg" : "mx-auto size-28 rounded-full"
          )}
        >
          <img src={shown} alt="" className="size-full object-cover" />

          <div
            className={cn(
              "absolute inset-0 flex items-center justify-center gap-2 bg-scrim opacity-0 transition-opacity duration-150",
              // Always shown where there is no pointer to hover with.
              "group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100"
            )}
          >
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full bg-surface text-label text-ink transition-colors duration-150 hover:bg-surface-subtle",
                isBanner ? "px-3.5 py-2" : "size-9 justify-center"
              )}
              aria-label={t("settings.changeImage")}
            >
              <RefreshCw size={15} aria-hidden="true" />
              {isBanner && t("settings.changeImage")}
            </button>

            <button
              type="button"
              onClick={clear}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full bg-danger text-label text-danger-contrast transition-opacity duration-150 hover:opacity-90",
                isBanner ? "px-3.5 py-2" : "size-9 justify-center"
              )}
              aria-label={t("settings.removeImage")}
            >
              <Trash2 size={15} aria-hidden="true" />
              {isBanner && t("settings.removeImage")}
            </button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "flex flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed transition-colors duration-150",
            isBanner ? "h-44 w-full" : "mx-auto size-28 rounded-full",
            dragging ? "border-accent bg-accent-subtle/40" : "border-border hover:border-accent/50"
          )}
        >
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex flex-col items-center gap-1.5 text-ink-muted transition-colors duration-150 hover:text-accent"
          >
            {isBanner ? (
              <Upload size={22} aria-hidden="true" />
            ) : (
              <ImagePlus size={20} aria-hidden="true" />
            )}
            {isBanner && (
              <>
                <span className="text-body-sm font-semibold">{t("settings.uploadImage")}</span>
                <span className="text-caption">{hint ?? t("editor.coverHint")}</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
