import { useState } from "react";
import { Maximize2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";
import { ImageLightbox } from "./ImageLightbox";

interface ZoomableImageProps {
  src: string;
  alt: string;
  /** Classes for the button that wraps the image. */
  className?: string;
  /** Classes for the image itself. */
  imgClassName?: string;
  width?: number;
  height?: number;
  /** A round subject gets a round hover veil. */
  rounded?: "image" | "full";
}

/** Any picture worth showing is worth being able to open. */
export function ZoomableImage({
  src,
  alt,
  className,
  imgClassName,
  width,
  height,
  rounded = "image",
}: ZoomableImageProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("common.viewImage")}
        className={cn("group relative block cursor-zoom-in overflow-hidden", className)}
      >
        <img
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading="lazy"
          decoding="async"
          className={cn("size-full object-cover", imgClassName)}
        />
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-0 flex items-center justify-center bg-scrim text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100",
            rounded === "full" && "rounded-full"
          )}
        >
          <Maximize2 size={18} />
        </span>
      </button>

      {open && <ImageLightbox src={src} alt={alt} onClose={() => setOpen(false)} />}
    </>
  );
}
