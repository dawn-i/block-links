import { Editor, MarkdownFileInfo, MarkdownView, Notice, Plugin, TFile, debounce } from "obsidian";
import { EditorView } from "@codemirror/view";
import { BadgeTarget, badgeExtension, lineTarget, refreshEffect, refsForTarget } from "./badge";
import { LinkIndex } from "./linkIndex";
import { closePopover, showPopover } from "./popover";
import { openRenameDialog } from "./rename";

// Obsidian's typings don't include command aliases yet.
declare module "obsidian" {
  interface Command {
    aliases?: string[];
  }
}

export default class BlockLinksPlugin extends Plugin {
  index!: LinkIndex;

  async onload() {
    this.index = new LinkIndex(this.app);

    this.registerEditorExtension(
      badgeExtension(this.index, (t) => this.openFor(t, true))
    );

    // Registers the plugin as a hover-link source with a require-Ctrl toggle in `Settings > Page preview`.
    this.registerHoverLinkSource(this.manifest.id, { display: this.manifest.name, defaultMod: true });

    this.addCommand({
      id: "show-incoming-links",
      name: "Show incoming links under cursor",
	  aliases: ["Show backlinks to block or heading under cursor", "Show incoming links to block or heading under cursor"],
      editorCallback: (editor, ctx) => this.showUnderCursor(editor, ctx),
    });

    const refresh = debounce(() => this.refreshEditors(), 150, true);
    const rebuild = debounce(() => {
      this.index.rebuildAll();
      this.refreshEditors();
    }, 300, true);

    // The metadata cache isn't ready at load time on a cold start.
    this.app.workspace.onLayoutReady(() => {
      this.index.rebuildAll();
      this.refreshEditors();
    });

    this.registerEvent(
      this.app.metadataCache.on("changed", (file) => {
        this.index.indexFile(file);
        refresh();
      })
    );
    this.registerEvent(
      this.app.metadataCache.on("deleted", (file) => {
        this.index.removeFile(file.path);
        refresh();
      })
    );
    this.registerEvent(this.app.vault.on("rename", () => rebuild()));
    this.registerEvent(this.app.metadataCache.on("resolved", () => rebuild()));
  }

  onunload() {
    // Cleans up in case the popover is still open.
    closePopover();
  }

  private refreshEditors() {
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (!(leaf.view instanceof MarkdownView)) return;
      const cm = (leaf.view.editor as unknown as { cm?: EditorView }).cm;
      cm?.dispatch({ effects: refreshEffect.of(null) });
    });
  }

  private showUnderCursor(editor: Editor, ctx: MarkdownView | MarkdownFileInfo) {
    const cm = (editor as unknown as { cm?: EditorView }).cm;
    const line = editor.getCursor().line;
    const target = lineTarget(editor.getLine(line), line);
    const refs =
      ctx.file instanceof TFile && target ? refsForTarget(this.index.refsFor(ctx.file), target) : [];
    if (!cm || !target || refs.length === 0) {
      new Notice("There are no links to the line under the cursor.");
      return;
    }

    // Anchors the popover to the line's badge; falls back to the line, then the editor.
    const node = cm.domAtPos(cm.state.doc.line(line + 1).from).node;
    const lineEl = (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>(".cm-line");
    const anchor = lineEl?.querySelector<HTMLElement>(".blx-badge") ?? lineEl ?? cm.dom;
    this.openFor({ view: cm, anchor, line, kind: target.kind, refs, title: target.title });
  }

  private openFor(t: BadgeTarget, pointer = false) {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    const rename = (kind: "heading" | "block") => () => {
      if (!view || !(view.file instanceof TFile)) {
        new Notice("Open the note in the editor first.");
        return;
      }
      openRenameDialog(view, t.line, kind);
    };

    // Offers heading and/or block-ID rename dialogs according to the incoming-link kinds.
    const idCount = t.refs.filter((r) => r.viaBlock).length;
    const headingCount = t.refs.length - idCount;
    const viaId = idCount > 0;
    const viaHeading = t.kind === "heading" && headingCount > 0;
    const plural = (n: number, type: "heading" | "block") => `${n} ${type} link${n === 1 ? "" : "s"}`;

    // Shows hints when renaming will leave behind links.
    const hintsHeading = [
      { text: `Changing the ^block-ID at the end will break ${plural(idCount, "block")}.` },
      { text: `Changing only the heading text keeps all links working.`, safe: true },
    ];
    const hintsId = [{ text: `Renaming this block ID will break ${plural(headingCount, "heading")}.` }];
    const renames =
      t.kind === "block" || (viaId && !viaHeading)
        ? [{ label: "Rename block ID...", run: rename("block") }]
        : viaId
          ? [
              { label: "Rename heading...", run: rename("heading"), hints: hintsHeading },
              { label: "Rename block ID...", run: rename("block"), hints: hintsId },
            ]
          : [{ label: "Rename heading...", run: rename("heading") }];

    showPopover(this.app, {
      anchor: t.anchor,
      heading: t.kind === "heading" ? t.title : undefined,
      blockId: t.kind === "block" ? t.title : viaHeading ? t.refs.find((r) => r.viaBlock)?.viaBlock : undefined,
      refs: t.refs,
      currentPath: view?.file?.path,
      hoverSource: this.manifest.id,
      pointer,
      renames,
    });
  }
}
