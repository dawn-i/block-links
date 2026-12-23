import { App, TFile, parseLinktext, resolveSubpath } from "obsidian";

/** Gathers characteristics of each incoming block link and heading link, for showing in the links list. */
export interface IncomingRef {
  /** Stores the path of the note that contains the link. */
  sourcePath: string;
  /** Stores line and column numbers, for sorting the links. Frontmatter is treated as line 0. */
  line: number;
  col: number;
  /** Stores the link's raw text, including the leading `!` of an embed, for finding and highlighting the link in its line. */
  original: string;
  /** Stores any property name. */
  frontmatterKey?: string;
  /** Stores whether or not the link is an embded. */
  embed?: boolean;
  /** Stores the block ID of block links to heading lines. */
  viaBlock?: string;
}

interface RawLink {
  targetPath: string;
  /** Stores the block- or heading-link text, including the leading `#` and any `^`. */
  subpath: string;
  line: number;
  col: number;
  original: string;
  frontmatterKey?: string;
  embed?: boolean;
}

export const headingKey = (line: number) => `h:${line}`;
export const blockKey = (id: string) => `b:${id.toLowerCase()}`;

/**
  Builds a reverse index of links to a heading or block.
  
  - Stores raw links per source note.
  - Lazily resolves subpaths against the target's metadata, using Obsidian's `resolveSubpath`. Matching rules: case, punctuation, duplicate headings--first one wins.
  - For heading targets, keys results by the line number or block ID, not by the heading text.
 */
export class LinkIndex {
  /** Increments on any change, for consumers to know when to repaint. */
  rev = 0;

  private raw = new Map<string, RawLink[]>();
  private incoming = new Map<string, Set<string>>();
  private memo = new Map<string, { rev: number; refs: Map<string, IncomingRef[]> }>();

  constructor(private app: App) {}

  rebuildAll() {
    this.raw.clear();
    this.incoming.clear();
    for (const file of this.app.vault.getMarkdownFiles()) this.scan(file);
    this.rev++;
  }

  indexFile(file: TFile) {
    if (file.extension !== "md") return;
    this.unscan(file.path);
    this.scan(file);
    this.rev++;
  }

  removeFile(path: string) {
    this.unscan(path);
    this.rev++;
  }

  /** Sets key as value of headingKey or blockKey, for incoming refs to one target file. */
  refsFor(target: TFile): Map<string, IncomingRef[]> {
    const hit = this.memo.get(target.path);
    if (hit && hit.rev === this.rev) return hit.refs;

    const refs = new Map<string, IncomingRef[]>();
    const cache = this.app.metadataCache.getFileCache(target);
    if (cache) {
      for (const sourcePath of this.incoming.get(target.path) ?? []) {
        for (const rl of this.raw.get(sourcePath) ?? []) {
          if (rl.targetPath !== target.path) continue;
          const res = resolveSubpath(cache, rl.subpath);
          if (!res) continue;
          let key: string;
          if (res.type === "heading") key = headingKey(res.current.position.start.line);
          else if (res.type === "block") key = blockKey(res.block.id);
          else continue; // footnotes aren't tracked
          const list = refs.get(key) ?? [];
          list.push({
            sourcePath,
            line: rl.line,
            col: rl.col,
            original: rl.original,
            frontmatterKey: rl.frontmatterKey,
            embed: rl.embed,
          });
          refs.set(key, list);
        }
      }
    }
    this.memo.set(target.path, { rev: this.rev, refs });
    return refs;
  }

  private scan(file: TFile) {
    const cache = this.app.metadataCache.getFileCache(file);
    if (!cache) return;

    const found: RawLink[] = [];
    const add = (
      link: string,
      original: string,
      line: number,
      col: number,
      frontmatterKey?: string,
      embed?: boolean
    ) => {
      const { path, subpath } = parseLinktext(link);
      if (!subpath) return; // plain link, not a heading or block link
      const target = path
        ? this.app.metadataCache.getFirstLinkpathDest(path, file.path)
        : file; // heading link to this note
      if (!target) return;
      found.push({ targetPath: target.path, subpath, line, col, original, frontmatterKey, embed });
    };

    for (const l of cache.links ?? []) {
      add(l.link, l.original, l.position.start.line, l.position.start.col);
    }
    for (const l of cache.embeds ?? []) {
      add(l.link, l.original, l.position.start.line, l.position.start.col, undefined, true);
    }
    for (const l of cache.frontmatterLinks ?? []) {
      add(l.link, l.original, 0, 0, l.key);
    }

    this.raw.set(file.path, found);
    for (const rl of found) {
      const set = this.incoming.get(rl.targetPath) ?? new Set<string>();
      set.add(file.path);
      this.incoming.set(rl.targetPath, set);
    }
  }

  private unscan(path: string) {
    for (const rl of this.raw.get(path) ?? []) {
      this.incoming.get(rl.targetPath)?.delete(path);
    }
    this.raw.delete(path);
  }
}
