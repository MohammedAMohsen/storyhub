import { useCallback, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { Placeholder } from "@tiptap/extension-placeholder";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { EditorToolbar } from "./EditorToolbar";
import { LinkDialog } from "./LinkDialog";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export interface RichTextValue {
  html: string;
  text: string;
}

interface RichTextEditorProps {
  /** Seeded once. The editor owns its document from then on. */
  initialContent: string;
  placeholder: string;
  /** Named explicitly: `<label for>` does not name a contenteditable div. */
  label: string;
  onChange: (value: RichTextValue) => void;
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  className?: string;
}

/**
 * The story body.
 *
 * Deliberately uncontrolled: TipTap holds the document and reports changes
 * upward. Feeding a `value` back in on every keystroke would re-parse the
 * document and throw the caret to the end of it — the classic rich-text bug.
 * `Write.tsx` mounts this once per story (`key={slug}`), so one seeding is all
 * it ever needs.
 *
 * The markup it produces is *not* trusted on arrival: the API sanitises every
 * body on write. This component only decides what is easy to author.
 */
export function RichTextEditor({
  initialContent,
  placeholder,
  label,
  onChange,
  id,
  className,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
}: RichTextEditorProps) {
  const { t } = useTranslation();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // Underline reads as a link and the reader's allow-list has no <u>,
        // so Ctrl+U would silently lose formatting on save.
        underline: false,
        heading: { levels: [2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
          protocols: ["http", "https", "mailto"],
          HTMLAttributes: { rel: "noopener noreferrer" },
        },
      }),
      Image.configure({ HTMLAttributes: { alt: "" } }),
      Placeholder.configure({ placeholder }),
    ],
    content: initialContent,
    editorProps: {
      attributes: {
        // Same class the reader uses, so the page you write is the page you get.
        class: "prose-story max-w-none min-h-[45vh] px-4 py-4 focus:outline-none",
        dir: "auto",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": label,
        ...(id ? { id } : {}),
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
        ...(invalid ? { "aria-invalid": "true" } : {}),
      },
    },
    onUpdate: ({ editor: instance }) => {
      onChange({ html: instance.getHTML(), text: instance.getText() });
    },
  });

  const openLinkDialog = useCallback(() => {
    if (!editor) return;
    setLinkUrl((editor.getAttributes("link").href as string | undefined) ?? "");
    setLinkOpen(true);
  }, [editor]);

  const upload = useCallback(
    async (file: File) => {
      if (!editor) return;
      if (file.size > MAX_IMAGE_BYTES) {
        toast.error(t("settings.imageTooLarge"));
        return;
      }
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        toast.error(t("settings.imageWrongType"));
        return;
      }

      setUploading(true);
      try {
        const form = new FormData();
        form.append("image", file);
        const { data } = await api.post<{ url: string }>("/api/story-images/", form);
        editor.chain().focus().setImage({ src: data.url, alt: "" }).run();
      } catch {
        toast.error(t("editor.imageFailed"));
      } finally {
        setUploading(false);
      }
    },
    [editor, t]
  );

  if (!editor) return null;

  return (
    <div
      className={cn(
        "rounded-md border border-border bg-surface-subtle transition-colors duration-150",
        "focus-within:border-accent focus-within:bg-surface",
        invalid && "border-danger",
        className
      )}
    >
      <EditorToolbar
        editor={editor}
        busy={uploading}
        onLink={openLinkDialog}
        onImage={() => fileRef.current?.click()}
      />

      <input
        ref={fileRef}
        type="file"
        tabIndex={-1}
        className="sr-only"
        accept={ALLOWED_IMAGE_TYPES.join(",")}
        aria-label={t("editor.image")}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Cleared so choosing the same file twice in a row still fires.
          event.target.value = "";
          if (file) void upload(file);
        }}
      />

      <EditorContent editor={editor} />

      {linkOpen && (
        <LinkDialog
          initialUrl={linkUrl}
          onClose={() => setLinkOpen(false)}
          onSubmit={(href) =>
            editor.chain().focus().extendMarkRange("link").setLink({ href }).run()
          }
          onRemove={() => editor.chain().focus().extendMarkRange("link").unsetLink().run()}
        />
      )}
    </div>
  );
}
