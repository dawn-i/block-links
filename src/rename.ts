import { Editor, MarkdownView, Menu, Notice } from "obsidian";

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
  const text = editor.getLine(line);

  // Places cursor at the end of the line. Ensures click is within both block ID and heading, to access the respective rename.
  const ch = kind === "heading" ? text.length : Math.max(0, text.length);
  editor.setCursor({ line, ch });
  editor.focus();

  const menu = new Menu();
  // Uses Obsidian's menu instead of a native menu, which might not expose the items read below. Native menus are the default on mobile since Obsidian 1.16. Here for quick uncommenting in case I lose the undocumented route through native menus but can still go through Obsidian's menu.
  // menu.setUseNativeMenu(false);
  view.app.workspace.trigger("editor-menu", menu, editor, view);

  const wanted = kind === "heading" ? /Rename this heading/i : /Rename this block/i;
  // `items` and `titleEl` are not in the public typings.
  const items = ((menu as unknown as { items?: unknown[] }).items ?? []) as Array<{
    titleEl?: HTMLElement;
    callback?: () => void;
  }>;
  const item = items.find((i) => wanted.test(i.titleEl?.textContent ?? ""));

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
