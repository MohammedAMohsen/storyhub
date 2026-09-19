import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCategoryLabel } from "@/lib/categoryLabel";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { plainText, readTimeMinutes } from "@/lib/format";
import { resolveStoryMedia } from "@/lib/storyHtml";
import { Button, Field, Input, Select, Skeleton, TagsInput } from "@/components/ui";
import { AudienceToggle } from "@/components/editor/AudienceToggle";
import { RichTextEditor } from "@/components/editor/RichTextEditor";
import { PageContainer } from "@/components/PageContainer";
import { PageMeta } from "@/components/PageMeta";
import { FormError } from "@/components/auth/FormError";
import { ImageField } from "@/components/settings/ImageField";
import { useCategories } from "@/hooks/useCategories";
import { useStory } from "@/hooks/useStory";
import type { Category, Story, StoryVisibility } from "@/types";

// The API caps a title at 100 characters; the field says so rather than
// silently refusing the next keystroke.
const TITLE_MAX = 100;
// Radix Select has no concept of an empty value, so "none" is explicit.
const NO_CATEGORY = "none";
// Mirrors MAX_TAGS_PER_STORY in the API's story serializer. Told to the writer
// up front, because the API only says it at submit time — by then the whole
// story has been written and the rejection costs real work.
const TAGS_MAX = 10;
// What a story card actually shows: StoryCard slices the list to three. Worth
// saying, or the eight tags after it look ignored rather than stored.
const TAGS_SHOWN_ON_CARD = 3;
// v1's drafts held plain text; the editor speaks HTML. A new key retires them
// rather than restoring a wall of unbroken text into the new editor.
const AUTOSAVE_KEY = "storyhub-draft-v2";
const LEGACY_AUTOSAVE_KEY = "storyhub-draft";
const AUTOSAVE_DELAY_MS = 800;

interface LocalDraft {
  title: string;
  content: string;
  visibility?: StoryVisibility;
}

/** Reads the unsaved draft this browser is holding, if it still parses. */
function readLocalDraft(): LocalDraft | null {
  localStorage.removeItem(LEGACY_AUTOSAVE_KEY);
  const raw = localStorage.getItem(AUTOSAVE_KEY);
  if (!raw) return null;
  try {
    const draft = JSON.parse(raw) as LocalDraft;
    return draft.title || draft.content ? draft : null;
  } catch {
    localStorage.removeItem(AUTOSAVE_KEY);
    return null;
  }
}

/**
 * Waits for everything the form needs, then mounts it once. The editor used to
 * start empty and be filled in by three effects — which meant a refetch could
 * overwrite a half-written story, and the category could not be resolved until
 * the category list happened to arrive.
 */
export function Write() {
  const { slug } = useParams();
  const isEditing = Boolean(slug);
  const { data: existing, isLoading } = useStory(slug ?? "");
  const { data: categories, isLoading: loadingCategories } = useCategories();

  if ((isEditing && (isLoading || !existing)) || loadingCategories) {
    return (
      <PageContainer width="prose">
        <Skeleton className="h-[70vh] rounded-lg" />
      </PageContainer>
    );
  }

  return (
    <StoryForm
      key={slug ?? "new"}
      slug={slug}
      existing={existing}
      categories={categories ?? []}
    />
  );
}

function StoryForm({
  slug,
  existing,
  categories,
}: {
  slug?: string;
  existing?: Story;
  categories: Category[];
}) {
  const isEditing = Boolean(slug);
  const { t } = useTranslation();
  const categoryLabel = useCategoryLabel();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // A lazy initialiser, not a ref: refs must not be read while rendering, and
  // this value is state — computed once, then read by the fields below it.
  const [restored] = useState(() => (isEditing ? null : readLocalDraft()));

  const [title, setTitle] = useState(existing?.title ?? restored?.title ?? "");
  // The body is HTML now, so its word count cannot be read off the markup —
  // the editor reports the text alongside it on every change.
  const [content, setContent] = useState(
    () => resolveStoryMedia(existing?.content ?? restored?.content ?? "")
  );
  const [bodyText, setBodyText] = useState(() => plainText(content));
  const [categoryId, setCategoryId] = useState<string>(() => {
    const match = categories.find((category) => category.name === existing?.category);
    return match ? String(match.id) : NO_CATEGORY;
  });
  const [tags, setTags] = useState<string[]>(existing?.tags ?? []);
  const [visibility, setVisibility] = useState<StoryVisibility>(
    existing?.visibility ?? restored?.visibility ?? "Public"
  );
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverCleared, setCoverCleared] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<"Draft" | "Published" | null>(null);

  // Announcing the restore is a side effect, not state, so it belongs here.
  useEffect(() => {
    if (restored) toast(t("editor.draftRestored"));
    // Announced once, on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // v1 saved nothing until you pressed a button; a refresh lost the whole story.
  useEffect(() => {
    if (isEditing) return;
    const id = window.setTimeout(() => {
      if (title || content) {
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify({ title, content, visibility }));
      }
    }, AUTOSAVE_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [isEditing, title, content, visibility]);

  const wordCount = useMemo(
    () => bodyText.trim().split(/\s+/).filter(Boolean).length,
    [bodyText]
  );

  async function submit(status: "Draft" | "Published") {
    setErrors({});
    // An empty editor still submits `<p></p>`, so emptiness is a question
    // about the text, not about the markup.
    if (!bodyText.trim() && !content.includes("<img")) {
      setErrors({ content: t("editor.contentRequired") });
      return;
    }

    setSubmitting(status);
    try {
      let response;

      if (coverFile) {
        // multipart cannot carry the tags list reliably through Django's
        // QueryDict, so the image goes first and the tags follow as JSON.
        const form = new FormData();
        form.append("title", title.trim());
        form.append("content", content);
        form.append("status", status);
        form.append("visibility", visibility);
        if (categoryId !== NO_CATEGORY) form.append("category", categoryId);
        form.append("cover", coverFile);

        response = isEditing
          ? await api.patch(`/api/stories/${slug}/`, form)
          : await api.post("/api/stories/", form);

        const createdSlug = (response.data as { slug?: string }).slug ?? slug;
        if (createdSlug) {
          response = await api.patch(`/api/stories/${createdSlug}/`, { tags });
        }
      } else {
        const payload: Record<string, unknown> = {
          title: title.trim(),
          content,
          status,
          visibility,
          category: categoryId !== NO_CATEGORY ? Number(categoryId) : null,
          tags,
        };
        // Clearing a stored cover is a separate signal from simply not
        // uploading a new one.
        if (coverCleared) payload.cover = null;
        response = isEditing
          ? await api.patch(`/api/stories/${slug}/`, payload)
          : await api.post("/api/stories/", payload);
      }

      localStorage.removeItem(AUTOSAVE_KEY);
      void queryClient.invalidateQueries({ queryKey: ["stories"] });
      void queryClient.invalidateQueries({ queryKey: ["my-stories"] });
      if (isEditing) void queryClient.invalidateQueries({ queryKey: ["story", slug] });

      const finalSlug = (response.data as { slug?: string }).slug ?? slug;
      toast.success(status === "Published" ? t("editor.publishedToast") : t("editor.savedToast"));
      navigate(status === "Published" && finalSlug ? `/story/${finalSlug}` : "/my-stories");
    } catch (error) {
      const data = (error as { response?: { data?: Record<string, unknown> } }).response?.data;
      if (data && typeof data === "object") {
        setErrors(
          Object.fromEntries(
            Object.entries(data).map(([key, value]) => [
              key,
              Array.isArray(value) ? String(value[0]) : String(value),
            ])
          )
        );
      } else {
        setErrors({ detail: t("error.generic") });
      }
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <PageContainer width="prose">
      <PageMeta title={isEditing ? t("editor.editTitle") : t("editor.newTitle")} noIndex />

      <Button variant="ghost" size="sm" className="-ms-3 mb-5" onClick={() => navigate(-1)}>
        <ArrowLeft size={16} aria-hidden="true" className="rtl:-scale-x-100" />
        {t("common.back")}
      </Button>

      <div className="flex flex-col gap-6">
        <FormError message={errors.detail ?? errors.non_field_errors} />

        {/* Optional: some people never find a title for what they wrote and
            gave up rather than publish. Untitled, the text is the story's
            face — on the card, on its page, and in its address. */}
        <Field
          label={t("editor.titlePlaceholder")}
          optional
          hint={t("editor.titleOptionalHint")}
          error={errors.title}
          counter={`${title.length} / ${TITLE_MAX}`}
        >
          {(props) => (
            <Input
              {...props}
              dir="auto"
              maxLength={TITLE_MAX}
              value={title}
              placeholder={t("editor.titlePlaceholder")}
              onChange={(event) => setTitle(event.target.value)}
              className="h-12 text-h3"
            />
          )}
        </Field>

        <ImageField
          label={t("editor.coverImage")}
          shape="banner"
          currentUrl={existing?.cover}
          file={coverFile}
          cleared={coverCleared}
          hint={t("editor.coverHint")}
          onSelect={(next) => {
            setCoverFile(next);
            setCoverCleared(false);
          }}
          onClear={() => {
            setCoverFile(null);
            setCoverCleared(true);
          }}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("editor.category")} error={errors.category}>
            {(props) => (
              <Select
                {...props}
                value={categoryId}
                onValueChange={setCategoryId}
                placeholder={t("editor.selectCategory")}
                options={[
                  { value: NO_CATEGORY, label: t("editor.noCategory") },
                  ...(categories ?? []).map((category) => ({
                    value: String(category.id),
                    label: categoryLabel(category.name),
                  })),
                ]}
              />
            )}
          </Field>

          <Field
            label={t("editor.tags")}
            error={errors.tags}
            counter={`${tags.length} / ${TAGS_MAX}`}
            hint={t("editor.tagsHint", { max: TAGS_MAX, shown: TAGS_SHOWN_ON_CARD })}
          >
            {(props) => (
              <TagsInput
                {...props}
                value={tags}
                onChange={setTags}
                maxTags={TAGS_MAX}
                placeholder={t("editor.tagsPlaceholder")}
              />
            )}
          </Field>
        </div>

        <Field label={t("editor.body")} error={errors.content}>
          {(props) => (
            <RichTextEditor
              {...props}
              initialContent={content}
              label={t("editor.body")}
              placeholder={t("editor.bodyPlaceholder")}
              onChange={({ html, text }) => {
                setContent(html);
                setBodyText(text);
              }}
            />
          )}
        </Field>

        {/* The publish bar: who it is for, how long it is, and the two ways
            out. The audience switch leads the row on purpose — it is the one
            choice here that changes who can ever see the story. */}
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
          <AudienceToggle value={visibility} onChange={setVisibility} />
          <p className="text-caption text-ink-muted">
            {t("editor.wordCount", { count: wordCount })}
            {" · "}
            {t("common.minRead", { count: readTimeMinutes(content) })}
          </p>

          <div className="ms-auto flex gap-2">
            <Button
              variant="secondary"
              loading={submitting === "Draft"}
              disabled={submitting !== null}
              onClick={() => void submit("Draft")}
            >
              {t("editor.saveDraft")}
            </Button>
            <Button
              loading={submitting === "Published"}
              disabled={submitting !== null}
              onClick={() => void submit("Published")}
            >
              {t("editor.publish")}
            </Button>
          </div>
        </div>
        {visibility === "Followers" && (
          <p className="-mt-3 text-caption text-ink-muted">{t("editor.audience.followersHint")}</p>
        )}
      </div>
    </PageContainer>
  );
}
