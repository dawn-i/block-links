import { Editor, MarkdownView, Menu, Notice } from "obsidian";

// Obsidian's i18next instance, not in the public typings, for looking up titles in the current UI language.
type I18n = { exists?: (key: string) => boolean; t?: (key: string) => string };
const TITLE_KEYS = { heading: "interface.menu.rename-heading", block: "interface.menu.rename-blockid" } as const;

/** Looks up Obsidian's rename title in the current UI language. Returns null when it can't be looked up. */
function liveTitle(kind: "heading" | "block"): string | null {
  try {
    const i18n = (window as unknown as { i18next?: I18n }).i18next;
    const key = TITLE_KEYS[kind];
    return i18n?.exists?.(key) ? (i18n.t?.(key) ?? null) : null;
  } catch {
    return null;
  }
}

/**
 Opens Obsidian's `Rename this heading...` or `Rename this block ID...` dialog, which rewrites links across the vault.
 
 No public API.
 
 Method: move the text cursor to the end of the line, build a hidden menu, trigger the `editor-menu` workspace event, find the appropriate "Rename" item by title, and invoke the item's callback. Guard each step and fall back to a notice.
 */
export function openRenameDialog(
  view: MarkdownView,
  line: number,
  kind: "heading" | "block"
): boolean {
  const editor: Editor = view.editor;

  // Places cursor at the end of the line. Ensures click is within any block ID and any heading, to access respective renames.
  const ch = editor.getLine(line).length;
  editor.setCursor({ line, ch });
  editor.focus();

  const menu = new Menu();
  // Uses Obsidian's menu instead of a native menu, which might not expose the items read below. Native menus are the default on mobile since Obsidian 1.16. Here for quick uncommenting in case I lose the undocumented route through native menus but can still go through Obsidian's menu.
  // menu.setUseNativeMenu(false);
  view.app.workspace.trigger("editor-menu", menu, editor, view);

  // Matches the title in English or in the current UI language per Obsidian's i18next. Untranslated languages use the English title.
  const wanted = kind === "heading" ? /Rename this heading/i : /Rename this block/i;
  const live = liveTitle(kind);
  // `items` and `titleEl` are not in the public typings.
  const items = ((menu as unknown as { items?: unknown[] }).items ?? []) as Array<{
    titleEl?: HTMLElement;
    callback?: () => void;
  }>;
  const item = items.find((i) => {
    const title = (i.titleEl?.textContent ?? "").trim();
    return wanted.test(title) || title === live;
  });

  if (!item || typeof item.callback !== "function") {
    new Notice(
      "Couldn't open Obsidian's rename dialog. Right-click the " +
        (kind === "heading" ? "heading" : "block ID") +
        " and choose Rename instead."
    );
    return false;
  }

  item.callback.call(item);
  return true;
}
