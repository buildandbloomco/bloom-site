"use client";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { toHtml } from "@/lib/rich";

const I = {
  bullet: <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="4" cy="5" r="1.6" /><circle cx="4" cy="10" r="1.6" /><circle cx="4" cy="15" r="1.6" /><path d="M8 5h9M8 10h9M8 15h9" /></svg>,
  number: <svg viewBox="0 0 20 20" aria-hidden="true"><text x="1.5" y="7.5" fontSize="6.5" stroke="none">1</text><text x="1.5" y="12.8" fontSize="6.5" stroke="none">2</text><text x="1.5" y="18" fontSize="6.5" stroke="none">3</text><path d="M8 5h9M8 10h9M8 15h9" /></svg>,
  check: <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="3" width="5" height="5" rx="1" /><path d="M3.2 5.4l1.2 1.2 2-2.2" /><rect x="2" y="12" width="5" height="5" rx="1" /><path d="M10 5.5h8M10 14.5h8" /></svg>,
  quote: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4v12" strokeWidth="2.4" /><path d="M9 7h8M9 11h8M9 15h5" /></svg>,
  undo: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 5L3 9l4 4" /><path d="M3 9h9a5 5 0 010 10h-2" /></svg>,
  redo: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13 5l4 4-4 4" /><path d="M17 9H8a5 5 0 000 10h2" /></svg>,
};

/** Lined-paper editor with a small formatting toolbar. Stores simple HTML. */
export default function RichEditor({ value, onChange, id, label, placeholder = "Start writing…" }: { value: string; onChange: (html: string) => void; id: string; label: string; placeholder?: string }) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, link: false, code: false, codeBlock: false }),
      TaskList, TaskItem.configure({ nested: true }),
    ],
    content: toHtml(value),
    editorProps: { attributes: { id, class: "nb-body nb-rich", role: "textbox", "aria-multiline": "true", "aria-label": label, "data-placeholder": placeholder } },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
  });
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => !e ? null : ({
      bold: e.isActive("bold"), italic: e.isActive("italic"), underline: e.isActive("underline"), strike: e.isActive("strike"),
      h: e.isActive("heading", { level: 2 }), bullet: e.isActive("bulletList"), number: e.isActive("orderedList"), check: e.isActive("taskList"), quote: e.isActive("blockquote"),
      undo: e.can().undo(), redo: e.can().redo(), empty: e.isEmpty,
    }),
  });
  const btn = (key: string, name: string, on: boolean | undefined, run: () => void, face: React.ReactNode, disabled = false) => (
    <button key={key} type="button" className={`nb-tool ${on ? "on" : ""}`} aria-label={name} title={name} aria-pressed={on === undefined ? undefined : !!on} disabled={!editor || disabled}
      onMouseDown={(e) => e.preventDefault()} onClick={run}>{face}</button>
  );
  const c = () => editor!.chain().focus();
  return (
    <div className={`nb-editor ${s?.empty ? "is-empty" : ""}`}>
      <div className="nb-toolbar" role="toolbar" aria-label="Formatting" aria-controls={id}>
        {btn("b", "Bold", s?.bold, () => c().toggleBold().run(), <strong>B</strong>)}
        {btn("i", "Italic", s?.italic, () => c().toggleItalic().run(), <em>I</em>)}
        {btn("u", "Underline", s?.underline, () => c().toggleUnderline().run(), <span style={{ textDecoration: "underline" }}>U</span>)}
        {btn("s", "Strikethrough", s?.strike, () => c().toggleStrike().run(), <span style={{ textDecoration: "line-through" }}>S</span>)}
        <span className="nb-tool-sep" aria-hidden="true" />
        {btn("h", "Heading", s?.h, () => c().toggleHeading({ level: 2 }).run(), <span style={{ fontFamily: "var(--serif)", fontWeight: 700 }}>H</span>)}
        {btn("ul", "Bulleted list", s?.bullet, () => c().toggleBulletList().run(), I.bullet)}
        {btn("ol", "Numbered list", s?.number, () => c().toggleOrderedList().run(), I.number)}
        {btn("cl", "Checklist", s?.check, () => c().toggleTaskList().run(), I.check)}
        {btn("q", "Quote", s?.quote, () => c().toggleBlockquote().run(), I.quote)}
        <span className="nb-tool-sep" aria-hidden="true" />
        {btn("un", "Undo", undefined, () => c().undo().run(), I.undo, !s?.undo)}
        {btn("re", "Redo", undefined, () => c().redo().run(), I.redo, !s?.redo)}
      </div>
      <EditorContent editor={editor} />
      {!editor && <div className="nb-body nb-rich" aria-hidden="true" />}
    </div>
  );
}

/** Read-only page. html must already be cleaned on the server (showBody). */
export function RichView({ html, empty = "Nothing written yet." }: { html: string; empty?: string }) {
  return html ? <div className="nb-body nb-read nb-rich" dangerouslySetInnerHTML={{ __html: html }} /> : <div className="nb-body nb-read nb-rich"><p className="muted">{empty}</p></div>;
}
