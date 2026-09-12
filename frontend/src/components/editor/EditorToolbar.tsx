import type { Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";
import {
  Bold,
  Code,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Undo2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/cn";

interface ToolButtonProps {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

function ToolButton({ label, active, disabled, onClick, children }: ToolButtonProps) {
  return (
    <button
      type="button"
      // Without this the button steals focus and the selection collapses
      // before the command it is about to run can see it.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-md transition-colors duration-150",
        "disabled:pointer-events-none disabled:opacity-40",
        active
          ? "bg-accent-subtle text-accent-on-subtle"
          : "text-ink-secondary hover:bg-surface-muted hover:text-ink"
      )}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-border" />;
}

/**
 * Reads the editor through `useEditorState` rather than re-rendering on every
 * transaction: typing a paragraph should not re-render fourteen buttons.
 */
export function EditorToolbar({
  editor,
  onLink,
  onImage,
  busy,
}: {
  editor: Editor;
  onLink: () => void;
  onImage: () => void;
  busy?: boolean;
}) {
  const { t } = useTranslation();

  const state = useEditorState({
    editor,
    selector: ({ editor: instance }) => ({
      bold: instance.isActive("bold"),
      italic: instance.isActive("italic"),
      strike: instance.isActive("strike"),
      code: instance.isActive("code"),
      h2: instance.isActive("heading", { level: 2 }),
      h3: instance.isActive("heading", { level: 3 }),
      quote: instance.isActive("blockquote"),
      bulletList: instance.isActive("bulletList"),
      orderedList: instance.isActive("orderedList"),
      link: instance.isActive("link"),
      canUndo: instance.can().undo(),
      canRedo: instance.can().redo(),
    }),
  });

  if (!state) return null;
  const chain = () => editor.chain().focus();

  return (
    <div
      role="toolbar"
      aria-label={t("editor.toolbar")}
      className="sticky top-16 z-10 flex flex-wrap items-center gap-0.5 rounded-t-md border border-border bg-surface-subtle/95 px-2 py-1.5 backdrop-blur-sm"
    >
      <ToolButton label={t("editor.bold")} active={state.bold} onClick={() => chain().toggleBold().run()}>
        <Bold size={16} aria-hidden="true" />
      </ToolButton>
      <ToolButton label={t("editor.italic")} active={state.italic} onClick={() => chain().toggleItalic().run()}>
        <Italic size={16} aria-hidden="true" />
      </ToolButton>
      <ToolButton label={t("editor.strike")} active={state.strike} onClick={() => chain().toggleStrike().run()}>
        <Strikethrough size={16} aria-hidden="true" />
      </ToolButton>
      <ToolButton label={t("editor.code")} active={state.code} onClick={() => chain().toggleCode().run()}>
        <Code size={16} aria-hidden="true" />
      </ToolButton>

      <Divider />

      <ToolButton
        label={t("editor.heading2")}
        active={state.h2}
        onClick={() => chain().toggleHeading({ level: 2 }).run()}
      >
        <Heading2 size={16} aria-hidden="true" />
      </ToolButton>
      <ToolButton
        label={t("editor.heading3")}
        active={state.h3}
        onClick={() => chain().toggleHeading({ level: 3 }).run()}
      >
        <Heading3 size={16} aria-hidden="true" />
      </ToolButton>
      <ToolButton label={t("editor.quote")} active={state.quote} onClick={() => chain().toggleBlockquote().run()}>
        <Quote size={16} aria-hidden="true" />
      </ToolButton>

      <Divider />

      <ToolButton
        label={t("editor.bulletList")}
        active={state.bulletList}
        onClick={() => chain().toggleBulletList().run()}
      >
        <List size={16} aria-hidden="true" />
      </ToolButton>
      <ToolButton
        label={t("editor.orderedList")}
        active={state.orderedList}
        onClick={() => chain().toggleOrderedList().run()}
      >
        <ListOrdered size={16} aria-hidden="true" />
      </ToolButton>

      <Divider />

      <ToolButton label={t("editor.link")} active={state.link} onClick={onLink}>
        <Link2 size={16} aria-hidden="true" />
      </ToolButton>
      <ToolButton label={t("editor.image")} disabled={busy} onClick={onImage}>
        <ImageIcon size={16} aria-hidden="true" />
      </ToolButton>
      <ToolButton label={t("editor.divider")} onClick={() => chain().setHorizontalRule().run()}>
        <Minus size={16} aria-hidden="true" />
      </ToolButton>

      <div className="ms-auto flex items-center gap-0.5">
        <ToolButton label={t("editor.undo")} disabled={!state.canUndo} onClick={() => chain().undo().run()}>
          <Undo2 size={16} aria-hidden="true" className="rtl:-scale-x-100" />
        </ToolButton>
        <ToolButton label={t("editor.redo")} disabled={!state.canRedo} onClick={() => chain().redo().run()}>
          <Redo2 size={16} aria-hidden="true" className="rtl:-scale-x-100" />
        </ToolButton>
      </div>
    </div>
  );
}
