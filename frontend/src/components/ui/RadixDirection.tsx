import type { ReactNode } from "react";
import { DirectionProvider } from "@radix-ui/react-direction";
import { useTranslation } from "react-i18next";

/**
 * Tells every Radix primitive which way the page runs.
 *
 * Radix does not read `<html dir>`. Tabs, menus, selects and tooltips each
 * ask an internal direction context, and with no provider that context
 * answers "ltr" — which is why the feed's tabs sat on the left of an Arabic
 * page and a submenu would open towards the wrong edge. One provider at the
 * root, fed from the active language, and every primitive agrees with the
 * document.
 */
export function RadixDirection({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  return <DirectionProvider dir={i18n.dir()}>{children}</DirectionProvider>;
}
