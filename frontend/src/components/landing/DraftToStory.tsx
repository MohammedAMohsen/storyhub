import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { EditorDemo, type DemoStory } from "./EditorDemo";
import { Reveal } from "./Reveal";
import { SectionHead } from "./SectionHead";

/**
 * The one section that answers the writer's actual question, and it answers
 * it by showing the editor at work instead of describing it.
 *
 * The stories it writes live in the locale files like every other string, so
 * the Arabic visitor watches an Arabic story being written, right to left,
 * with the hand dragging selections in the reading direction.
 */
export function DraftToStory() {
  const { t, i18n } = useTranslation();

  // The array identity changes on every `t` call; memoise on the language so
  // the demonstration restarts only when the words actually change.
  const stories = useMemo(
    () => t("landing.demo.stories", { returnObjects: true }) as DemoStory[],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [i18n.resolvedLanguage]
  );

  return (
    <div className="mx-auto w-full max-w-[1100px] px-5 py-section md:px-8">
      <SectionHead
        eyebrow={t("landing.editor.eyebrow")}
        title={t("landing.editor.title")}
        body={t("landing.editor.body")}
      />

      <Reveal delay={120} className="mt-12">
        <EditorDemo stories={stories} />
      </Reveal>
    </div>
  );
}
