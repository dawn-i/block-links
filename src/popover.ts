import { App, HoverParent, Keymap, Menu, Platform, Scope, TFile, setIcon } from "obsidian";
import { IncomingRef } from "./linkIndex";

export interface PopoverOptions {
  anchor: HTMLElement;
  /** The heading name. */
  heading?: string;
  /** The block ID. */
  blockId?: string;
  refs: IncomingRef[];
  /** The registered `hover-link` source, for applying Page preview's per-source settings to link rows. */
  hoverSource?: string;
  /** The note the popover opened from, for making the this-note group. */
  currentPath?: string;
  /** Opened by a mouse click, for hiding the keyboard focus-highlight until a key is pressed. */
  pointer?: boolean;
  /** The available rename kinds, for running the appropriate dialog or opening a menu to select from. */
  renames: RenameChoice[];
}

export interface RenameChoice {
  label: string;
  run: () => void;
  /** Menu hints, for warning when a rename will break links. */
  hints?: { text: string; safe?: boolean }[];
}

let current: HTMLElement | null = null;
let cleanup: (() => void) | null = null;

const scrollbarWidths = new WeakMap<Document, number>();

/** Measures scrollbar width once per document, for offsetting the popover's right edge. */
function scrollbarWidth(doc: Document): number {
  let width = scrollbarWidths.get(doc);
  if (width === undefined) {
    const probe = doc.body.createDiv();
    probe.setCssStyles({ height: "100px", overflow: "scroll", position: "absolute", visibility: "hidden", width: "100px" });
    width = probe.offsetWidth - probe.clientWidth;
    probe.remove();
    scrollbarWidths.set(doc, width);
  }
  return width;
}

const CONTEXT_LIMIT = 160;

/**
 Shows the link's line for context. Places the link in a `blx-popover-match` span. Windows long context around the link, with `...` for cutoffs. Falls back to plain, start-truncated text when the link isn't where the index says, e.g., the note changed since it was indexed.
 */
function renderContext(el: HTMLElement, line: string, ref: IncomingRef) {
  const lead = line.length - line.trimStart().length;
  const text = line.trim();
  const start = ref.col - lead;
  if (start < 0 || !text.startsWith(ref.original, start)) {
    el.setText(text.length > CONTEXT_LIMIT ? text.slice(0, CONTEXT_LIMIT - 3) + "..." : text);
    return;
  }

  const end = start + ref.original.length;
  const match = ref.original.length > CONTEXT_LIMIT ? ref.original.slice(0, CONTEXT_LIMIT - 3) + "..." : ref.original;
  // Splits any remaining room around the link, giving unused room to the other side.
  const room = Math.max(CONTEXT_LIMIT - match.length, 0);
  const availAfter = text.length - end;
  const before = Math.min(start, Math.max(Math.floor(room / 2), room - availAfter));
  const after = Math.min(availAfter, room - before);

  el.empty();
  el.appendText((start - before > 0 ? "..." : "") + text.slice(start - before, start));
  el.createSpan({ cls: "blx-popover-match", text: match });
  el.appendText(text.slice(end, end + after) + (end + after < text.length ? "..." : ""));
}

export function closePopover() {
  cleanup?.();
  cleanup = null;
  current?.remove();
  current = null;
}

export function showPopover(app: App, opts: PopoverOptions) {
  closePopover();

  // Moves keyboard focus into the popover; Escape returns focus where it was. Accounts for pop-out windows by using the anchor's doc and window instead of relying on the globals.
  const doc = opts.anchor.doc;
  const win = opts.anchor.win;

  const returnTo = doc.activeElement as HTMLElement | null;

  // Owns the page preview shown for a hovered link.
  const hoverParent: HoverParent = { hoverPopover: null };

  // Keeps a reference to the rename menu if it's open, for closing the menu when an outside click closes the popover.
  let renameMenu: Menu | null = null;
  // Flags when the renameMenu is hidden, for keeping the popover open when Escape closes the menu.
  let menuJustHid = false;

  const el = doc.createElement("div");
  el.className = "blx-popover";
  el.tabIndex = -1;
  if (opts.pointer) el.classList.add("blx-popover-pointer");
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-labelledby", "blx-popover-title");

  // On mobile, adds popover backdrop to prevent outside taps from landing in the editor and raising the virtual keyboard. Caught taps close the popover.
  const scrim = Platform.isMobile ? doc.body.createDiv({ cls: "blx-popover-scrim" }) : null;
  scrim?.addEventListener("click", (e) => {
    e.preventDefault();
    closePopover();
  });
  // Closes popver on and cancels scrim `touchend` to prevent the tap from also reaching the editor, for iPad.
  scrim?.addEventListener(
    "touchend",
    (e) => {
      e.preventDefault();
      closePopover();
    },
    { passive: false }
  );

  const header = el.createDiv({ cls: "blx-popover-header" });
  header.createSpan({
    cls: "blx-popover-title",
    attr: { id: "blx-popover-title" },
    text: `${opts.refs.length} link${opts.refs.length === 1 ? "" : "s"}`,
  });
  const actions = header.createDiv({ cls: "blx-popover-actions" });
  if (opts.renames.length > 0) {
    const rename = actions.createEl("button", { cls: "blx-popover-rename", text: "Rename..." });
    rename.addEventListener("click", () => {
      if (opts.renames.length === 1) {
        closePopover();
        opts.renames[0].run();
        return;
      }
      const menu = new Menu();
      menu.setNoIcon();
      renameMenu = menu;
      menu.onHide(() => {
        if (renameMenu === menu) renameMenu = null;
        menuJustHid = true;
        win.setTimeout(() => (menuJustHid = false), 0);
      });
      // Assigns a `[data-section]`.
      const section = "blx-rename";
      for (const choice of opts.renames) {
        menu.addItem((item) =>
          item.setSection(section).setTitle(choice.label).onClick(() => {
            renameMenu = null;
            closePopover();
            choice.run();
          })
        );
        for (const hint of choice.hints ?? []) {
          // Wraps the hint in a div, for capping its width, otherwise the label stretches the menu.
          const frag = document.createDocumentFragment();
          const cls = ["blx-popover-hint", hint.safe ? "blx-hint-safe" : "blx-hint-warning"];
          frag.append(createDiv({ cls, text: hint.text }));
          // Disables the hint menu item so clicking it doesn't close the menu.
          menu.addItem((item) => item.setSection(section).setTitle(frag).setIsLabel(true).setDisabled(true).setIcon(hint.safe ? "link" : "unlink"));
        }
      }
      const rect = rename.getBoundingClientRect();
      menu.showAtPosition({ x: rect.left, y: rect.bottom });
    });
  }
  if (Platform.isMobile) {
    const close = actions.createEl("button", { cls: "blx-popover-close clickable-icon", attr: { "aria-label": "Close" } });
    setIcon(close, "x");
    close.addEventListener("click", () => closePopover());
  }

  if (opts.heading) el.createDiv({ cls: "blx-popover-subtitle blx-popover-heading", text: opts.heading });
  if (opts.blockId) el.createDiv({ cls: "blx-popover-subtitle blx-popover-blockid", text: opts.blockId });

  const list = el.createDiv({ cls: "blx-popover-list" });

  // Groups by source note. Notes sort alphabetically by name, but with the current note first. Links sort by position in the note, with frontmatter links first.
  const loads: Promise<void>[] = [];
  const groups = new Map<string, { file: TFile; refs: IncomingRef[] }>();
  for (const ref of opts.refs) {
    const file = app.vault.getAbstractFileByPath(ref.sourcePath);
    if (!(file instanceof TFile)) continue;
    const group = groups.get(file.path) ?? { file, refs: [] };
    group.refs.push(ref);
    groups.set(file.path, group);
  }
  const isCurrent = (path: string) => path === opts.currentPath;
  const sorted = [...groups.values()].sort(
    (a, b) =>
      Number(isCurrent(b.file.path)) - Number(isCurrent(a.file.path)) ||
      a.file.basename.localeCompare(b.file.basename, undefined, { sensitivity: "base", numeric: true }) ||
      a.file.path.localeCompare(b.file.path)
  );

  // Sets each row's follow action, so Enter can pass along modifier keys the way a click would.
  const followers = new Map<HTMLElement, (e: MouseEvent | KeyboardEvent) => void>();

  for (const { file, refs } of sorted) {
    refs.sort((a, b) => a.line - b.line || a.col - b.col);

    const isThisNote = isCurrent(file.path);
    const group = list.createEl("details", {
      cls: "blx-popover-group" + (isThisNote ? " blx-popover-group-current" : ""),
    });
    group.open = true;
    const summary = group.createEl("summary", { cls: "blx-popover-note" });
    setIcon(summary.createSpan({ cls: "blx-popover-chevron" }), "chevron-down");
    summary.createSpan({ cls: "blx-popover-name", text: isThisNote ? "This note" : file.basename });
    summary.createSpan({ cls: "blx-popover-count", text: String(refs.length) });

    for (const ref of refs) {
      const row = group.createDiv({ cls: "blx-popover-inlink" });
      row.tabIndex = 0;
      row.setAttribute("role", "link");
      const isFrontmatter = ref.frontmatterKey !== undefined;

      // Shows context chips on links that are embedded, in a property, and/or to a heading's block ID.
      const chips: Array<[text: string, kind: string, hint: string]> = [];
      if (ref.viaBlock) chips.push(["block", "block", `To the block ID rather than the heading`]);
      if (ref.embed) chips.push(["embed", "embed", "Embedded"]);
      if (isFrontmatter) chips.push(["property", "property", `In the property "${ref.frontmatterKey}"`]);
      if (chips.length > 0) {
        const chipsEl = row.createDiv({ cls: "blx-popover-chips" });
        for (const [text, kind, hint] of chips) {
          chipsEl.createSpan({ cls: `blx-popover-chip blx-popover-chip-${kind}`, text, attr: { title: hint } });
        }
      }

      // Starts with just the link, rendered in the match style, until the line loads.
      const ctx = row.createDiv({ cls: "blx-popover-context" });
      if (isFrontmatter) ctx.appendText(`${ref.frontmatterKey}: `);
      ctx.createSpan({ cls: "blx-popover-match", text: ref.original });
      const follow = (e: MouseEvent | KeyboardEvent) => {
        closePopover();
        // Uses Obsidian's modifier-key + click rules for opening links.
        app.workspace
          .getLeaf(Keymap.isModEvent(e))
          .openFile(file, isFrontmatter ? undefined : { eState: { line: ref.line } });
      };
      followers.set(row, follow);
      // Previews the linking note at the link's line, subject to the plugin's Page preview require-Ctrl setting.
      row.addEventListener("mouseover", (event) => {
        // Lets a tap synthesize `mouseover`. Does not handle hover on mobile.
        if (!opts.hoverSource || Platform.isMobile) return;
        app.workspace.trigger("hover-link", {
          event,
          source: opts.hoverSource,
          hoverParent,
          targetEl: row,
          linktext: file.path,
          sourcePath: file.path,
          state: isFrontmatter ? undefined : { scroll: ref.line },
        });
      });
      row.addEventListener("click", follow);
      row.addEventListener("mousedown", (e) => {
        if (e.button === 1) e.preventDefault();
      });
      row.addEventListener("auxclick", (e) => {
        if (e.button !== 1) return;
        e.preventDefault();
        follow(e);
      });

      // Fills in the surrounding line asynchronously. Sets Frontmatter link context to the property name and link text, since it has no meaningful line.
      if (!isFrontmatter) {
        loads.push(
          app.vault
            .cachedRead(file)
            .then((content) => {
              const line = content.split("\n")[ref.line];
              if (line?.trim()) renderContext(ctx, line, ref);
            })
            .catch(() => {})
        );
      }
    }
  }

  // Starts popover invisible until context lines load.
  el.style.opacity = "0";
  doc.body.appendChild(el);
  current = el;

  // Opens popover below the anchor if it fits or there's more room below, otherwise above. Clamps to the viewport. Limits the height to the room on the chosen side, letting the list scroll inside a fixed header.
  let side: "below" | "above" = "below";
  const place = (keepSide = false) => {
    if (!opts.anchor.isConnected) return;
    const margin = 8;
    const gap = 4;
    // Keeps the popover clear of a scrollbar at the right edge.
    const right = margin + scrollbarWidth(doc);
    const rect = opts.anchor.getBoundingClientRect();
    el.style.maxHeight = "";
    const natural = el.offsetHeight;
    const below = win.innerHeight - rect.bottom - gap - margin;
    const above = rect.top - gap - margin;
    if (!keepSide) side = natural <= below || below >= above ? "below" : "above";
    const room = Math.max(side === "below" ? below : above, 80);
    if (natural > room) el.style.maxHeight = `${room}px`;
    const height = el.offsetHeight;
    const width = el.offsetWidth;
    el.style.left = `${Math.max(margin, Math.min(rect.left, win.innerWidth - width - right))}px`;
    if (side === "below") {
      el.style.top = `${Math.min(Math.max(rect.bottom + gap, margin), win.innerHeight - margin - height)}px`;
      el.style.bottom = "auto";
    } else {
      el.style.bottom = `${Math.min(Math.max(win.innerHeight - rect.top + gap, margin), win.innerHeight - margin - height)}px`;
      el.style.top = "auto";
    }
  };
  place();

  // Places the popover again, now at its final size, and shows it.
  void Promise.race([Promise.all(loads), new Promise((resolve) => win.setTimeout(resolve, 200))]).then(() => {
    if (current !== el) return;
    place();
    el.style.opacity = "";
  });

  // Follows the anchor during scroll or window resize. Scrolling inside the popover or a page preview doesn't move the anchor.
  const followAnchor = (e?: Event) => {
    const target = e?.target;
    if (target instanceof Element && (el.contains(target) || target.closest(".hover-popover"))) return;
    place();
  };
  doc.addEventListener("scroll", followAnchor, true);
  win.addEventListener("resize", followAnchor);
  // Maintains the chosen side during note-group fold and unfold.
  el.addEventListener("toggle", () => place(true), true);

  // Establishes keyboard navigation. Up and down arrows, Tab, and Shift + Tab navigate among the Rename button, notes, and links. Left and right arrows collapse and expand notes. Home goes to the first note. End goes to the last link. Enter and Space select. (Since Obsidian 1.16.1) Tab from the last item in the popover's tab order goes to Obsidian's left sidebar toggle button; Shift + Tab from the first item goes to the editor, which is irreversible.
  const items = () =>
    Array.from(
      el.querySelectorAll<HTMLElement>(".blx-popover-rename, summary, details[open] > .blx-popover-inlink")
    );
  el.addEventListener("keydown", (e) => {
    // The first key press after a click reveals the already focused first note rather than moving on from it.
    const reveal = el.classList.contains("blx-popover-pointer");
    el.classList.remove("blx-popover-pointer");
    const target = e.target as HTMLElement;
    const all = items();
    const i = all.indexOf(target);
    const first = el.querySelector<HTMLElement>("summary") ?? all[0];
    const isRow = target.classList.contains("blx-popover-inlink");
    const isSummary = target.tagName === "SUMMARY";
    let next: HTMLElement | undefined;
    switch (e.key) {
      case "ArrowDown":
        next = reveal || i < 0 ? first : all[Math.min(i + 1, all.length - 1)];
        break;
      case "ArrowUp":
        next = reveal || i < 0 ? first : all[Math.max(i - 1, 0)];
        break;
      case "Home":
        next = first;
        break;
      case "End":
        next = all[all.length - 1];
        break;
      case "ArrowRight":
        if (!isSummary) return;
        (target.parentElement as HTMLDetailsElement).open = true;
        break;
      case "ArrowLeft":
        if (isSummary) (target.parentElement as HTMLDetailsElement).open = false;
        else if (isRow) next = target.parentElement?.querySelector<HTMLElement>("summary") ?? undefined;
        else return;
        break;
      case "Enter":
      case " ":
        if (!isRow) return;
        followers.get(target)?.(e);
        break;
      default:
        return;
    }
    e.preventDefault();
    next?.focus();
  });
  (el.querySelector<HTMLElement>("summary") ?? el).focus();

  // Pushes a `Scope`, imitating Obsidian's modals, to allow the popover to act on Ctrl + Enter and Ctrl + Alt + Enter, otherwise Obsidian swallows the hotkeys before the popover sees them.
  const scope = new Scope(app.scope);
  const followFocused = (e: KeyboardEvent) => {
    const follow = followers.get(doc.activeElement as HTMLElement);
    if (!follow) return true;
    follow(e);
    return false;
  };
  for (const mods of [["Mod"], ["Mod", "Alt"], ["Mod", "Alt", "Shift"]] as const) {
    scope.register([...mods], "Enter", followFocused);
  }
  app.keymap.pushScope(scope);

  const onDown = (e: MouseEvent) => {
    const target = e.target as Element;
    // Prevents clicks inside page previews or the rename menu from closing the popover.
    if (!el.contains(target) && !target.closest?.(".hover-popover, .menu")) closePopover();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    // Closes an open rename menu and returns focus to the Rename button, without closing the popover. Seems sufficient to check only menuJustHid: Obsidian's Escape handler runs before this one, and onHide fires synchronously. But checks renameMenu too in case Obsidian's undocumented handling of Escape changes.
    if (renameMenu || menuJustHid) {
      e.preventDefault();
      e.stopPropagation();
      renameMenu?.hide();
      el.querySelector<HTMLElement>(".blx-popover-rename")?.focus();
      return;
    }
    closePopover();
    returnTo?.focus();
  };
  // Defers so a click that opens the popover doesn't close it.
  setTimeout(() => {
    doc.addEventListener("mousedown", onDown, true);
    doc.addEventListener("keydown", onKey, true);
  }, 0);
  cleanup = () => {
    // `hide` isn't in the public typings.
    (hoverParent.hoverPopover as unknown as { hide?: () => void } | null)?.hide?.();
    // Closes menu on outside mouse events, otherwise a cancelled scrim `touchend` leaves the split-rename menu open.
    renameMenu?.hide();
    app.keymap.popScope(scope);
    doc.removeEventListener("mousedown", onDown, true);
    doc.removeEventListener("keydown", onKey, true);
    doc.removeEventListener("scroll", followAnchor, true);
    win.removeEventListener("resize", followAnchor);
    scrim?.remove();
  };
}
