import { Link2, Share2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui";
import { FacebookIcon, TelegramIcon, WhatsAppIcon, XIcon } from "@/components/profile/BrandIcons";

/**
 * "Share" for a story, the way the reader's device expects it.
 *
 * On a phone the button hands the story to the system's own share sheet
 * (WhatsApp, Telegram, messages, copy — whatever is installed), which is
 * what people mean by "share" there; no drawn list can match it. Where there
 * is no sheet — a desktop — a small menu offers the link and the four places
 * this site's readers actually send things. Each is a plain address; no
 * script from any of those companies is loaded, and nothing is counted.
 */
export function ShareButton({ url, title }: { url: string; title: string }) {
  const { t } = useTranslation();

  // A touch device with a share sheet. `hover: none` rather than a width:
  // a phone in landscape is still a phone, a small laptop window is not.
  const nativeSheet =
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    window.matchMedia("(hover: none)").matches;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("story.linkCopied"));
    } catch {
      toast.error(t("error.generic"));
    }
  }

  async function openSheet() {
    try {
      await navigator.share({ title, url });
    } catch (error) {
      // Closing the sheet is not an error.
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        toast.error(t("error.generic"));
      }
    }
  }

  const encoded = encodeURIComponent(url);
  const withTitle = encodeURIComponent(`${title} ${url}`);
  const targets = [
    { label: "WhatsApp", Icon: WhatsAppIcon, href: `https://wa.me/?text=${withTitle}` },
    {
      label: "Telegram",
      Icon: TelegramIcon,
      href: `https://t.me/share/url?url=${encoded}&text=${encodeURIComponent(title)}`,
    },
    { label: "Facebook", Icon: FacebookIcon, href: `https://www.facebook.com/sharer/sharer.php?u=${encoded}` },
    { label: "X", Icon: XIcon, href: `https://x.com/intent/post?url=${encoded}&text=${encodeURIComponent(title)}` },
  ];

  const button = (
    <Button variant="ghost" shape="pill" onClick={nativeSheet ? () => void openSheet() : undefined}>
      <Share2 size={18} aria-hidden="true" />
      {t("story.share")}
    </Button>
  );

  if (nativeSheet) return button;

  return (
    <Menu>
      <MenuTrigger asChild>{button}</MenuTrigger>
      <MenuContent align="end">
        <MenuItem onSelect={() => void copyLink()}>
          <Link2 size={15} aria-hidden="true" />
          {t("story.copyLink")}
        </MenuItem>
        <MenuSeparator />
        {targets.map(({ label, Icon, href }) => (
          <MenuItem key={label} onSelect={() => window.open(href, "_blank", "noopener,noreferrer")}>
            <Icon size={15} />
            {label}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}
