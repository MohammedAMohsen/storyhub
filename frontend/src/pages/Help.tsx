import { useMemo, useState } from "react";
import * as Accordion from "@radix-ui/react-accordion";
import { ChevronDown, LifeBuoy, Search, SearchX, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button, Input, buttonVariants } from "@/components/ui";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { PageMeta } from "@/components/PageMeta";
import { OWNER_HANDLE, SUPPORT_EMAIL } from "@/lib/site";

interface HelpItem {
  q: string;
  a: string;
}

interface HelpCategory {
  id: string;
  title: string;
  items: HelpItem[];
}

/** Wraps matches in <mark> so the reader sees why a result matched. */
function highlight(text: string, query: string) {
  if (!query) return text;
  const index = text.toLowerCase().indexOf(query.toLowerCase());
  if (index === -1) return text;
  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded-xs bg-accent-subtle px-0.5 text-accent-on-subtle">
        {text.slice(index, index + query.length)}
      </mark>
      {text.slice(index + query.length)}
    </>
  );
}

export function Help() {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");

  // Content lives in the locale files, so the help centre is bilingual like the
  // rest of the app instead of being hard-coded in the component.
  //
  // The owner's handle is interpolated, not written into the text, so it is
  // set in one place. Wrapped in first-strong isolates — the plain-text form
  // of <bdi> — because the answers render as text, and an "@handle" dropped
  // into an Arabic sentence otherwise comes out as "handle@".
  const categories = t("help.categories", {
    returnObjects: true,
    owner: `\u2068@${OWNER_HANDLE}\u2069`,
  }) as HelpCategory[];

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return categories;
    return categories
      .map((category) => ({
        ...category,
        items: category.items.filter(
          (item) =>
            item.q.toLowerCase().includes(needle) || item.a.toLowerCase().includes(needle)
        ),
      }))
      .filter((category) => category.items.length > 0);
  }, [categories, query]);

  const matchCount = results.reduce((total, category) => total + category.items.length, 0);

  return (
    <PageContainer width="wide">
      <PageMeta title={t("help.title")} description={t("help.subtitle")} />
      <PageHeader icon={LifeBuoy} title={t("help.title")} />
      <p className="-mt-3 mb-6 text-body-sm text-ink-muted">{t("help.subtitle")}</p>

      <div className="relative mb-8 max-w-md">
        <Search
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink-muted"
        />
        <Input
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("help.searchPlaceholder")}
          aria-label={t("help.searchPlaceholder")}
          className="ps-9 pe-9"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label={t("help.clearSearch")}
            className="absolute end-1 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted transition-colors duration-150 hover:text-ink"
          >
            <X size={15} aria-hidden="true" />
          </button>
        )}
      </div>

      <p aria-live="polite" className="sr-only">
        {matchCount}
      </p>

      <div className="flex flex-col gap-8 md:flex-row md:items-start">
        {!query && (
          <nav aria-label={t("help.title")} className="hidden md:block md:w-52 md:shrink-0">
            <ul className="sticky top-20 flex flex-col gap-1">
              {categories.map((category) => (
                <li key={category.id}>
                  <a
                    href={`#help-${category.id}`}
                    className="block rounded-md px-3 py-2 text-body-sm text-ink-muted transition-colors duration-150 hover:bg-surface-subtle hover:text-ink"
                  >
                    {category.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <div className="min-w-0 flex-1">
          {results.length === 0 ? (
            <div className="flex flex-col items-center gap-4 rounded-lg border border-border bg-surface px-6 py-14 text-center">
              <SearchX size={24} aria-hidden="true" className="text-ink-muted" />
              <p className="text-body-sm text-ink-muted">{t("help.noResults", { query })}</p>
              <Button variant="secondary" shape="pill" onClick={() => setQuery("")}>
                {t("help.clearSearch")}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-8">
              {results.map((category) => (
                <section key={category.id} id={`help-${category.id}`} className="scroll-mt-20">
                  <h2 className="mb-3 text-label uppercase tracking-wide text-ink-muted">
                    {category.title}
                  </h2>

                  {/* Radix handles keyboard navigation, aria-expanded and the
                      panel relationship that v1's hand-built accordion lacked. */}
                  <Accordion.Root type="multiple" className="flex flex-col gap-2">
                    {category.items.map((item, index) => (
                      <Accordion.Item
                        key={item.q}
                        value={`${category.id}-${index}`}
                        className="overflow-hidden rounded-lg border border-border bg-surface transition-colors duration-150 hover:border-border-strong data-[state=open]:border-border-strong"
                      >
                        <Accordion.Header>
                          {/* `hover:bg-surface-subtle` was the bug: on a white
                              card that tone is darker than the page behind it,
                              so hovering made the question look sunk into the
                              background instead of raised out of it. A faint
                              accent wash reads as "this responds to you". */}
                          <Accordion.Trigger className="group flex w-full items-center gap-3 px-4 py-3.5 text-start text-body-sm font-semibold text-ink transition-colors duration-150 hover:bg-accent-subtle/40 group-hover:text-accent">
                            <span className="flex-1">{highlight(item.q, query.trim())}</span>
                            <ChevronDown
                              size={17}
                              aria-hidden="true"
                              className="shrink-0 text-ink-muted transition-transform duration-200 group-data-[state=open]:rotate-180"
                            />
                          </Accordion.Trigger>
                        </Accordion.Header>
                        {/* Grid-rows animation: no fixed max-height, so long
                            answers are never clipped the way v1 clipped them. */}
                        <Accordion.Content className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-200 data-[state=open]:grid-rows-[1fr]">
                          <div className="overflow-hidden">
                            {/* The answer used to begin the instant the question
                                ended, with nothing between them. A hairline and
                                real breathing room make it read as a reply
                                rather than a second line of the question. */}
                            <div className="mx-4 border-t border-border pt-3.5">
                              <p className="pb-4 text-body-sm leading-relaxed text-ink-secondary">
                                {highlight(item.a, query.trim())}
                              </p>
                            </div>
                          </div>
                        </Accordion.Content>
                      </Accordion.Item>
                    ))}
                  </Accordion.Root>
                </section>
              ))}
            </div>
          )}

          <div className="mt-10 flex flex-col items-center gap-3 border-t border-border pt-8 text-center">
            <p className="text-body-sm text-ink-muted">{t("help.stillStuck")}</p>
            <a
              href={`mailto:${SUPPORT_EMAIL}?subject=StoryHub`}
              className={buttonVariants({ shape: "pill" })}
            >
              {t("help.contactSupport")}
            </a>
            {/* The address in plain sight as well: a mailto link does nothing
                on a machine with no mail app set up, and a reader who copies
                the address into webmail is not left with a dead button. */}
            <p className="text-caption text-ink-muted">
              <bdi>{SUPPORT_EMAIL}</bdi>
            </p>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
