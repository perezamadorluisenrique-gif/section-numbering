/**
 * Numbering through embedded notes, for display only.
 *
 * A note that embeds other notes (`![[chapter]]`, `![[chapter#Section]]`)
 * reads as one long text. This works out the numbers that text would have
 * if the embedded headings were part of it: the headings of the embedding
 * note carry on past each embed, and the embedded headings get their own
 * numbers in place. Nothing is written to any note.
 *
 * Pure: the caller says what a link points at (`Resolve`), so the same code
 * runs under plain Node in the tests and over Obsidian's metadata cache.
 */

import { linkKey } from './links.ts';
import type { LiveEntry, LiveOptions } from './live.ts';
import { inlineCodeRanges, scanLines } from './markdown.ts';
import { parseHeadings, shownNumbersFor } from './numbering.ts';
import type { Heading, NumberingSettings, ShownNumber } from './numbering.ts';

export interface EmbedRef {
  /** Zero-based line of the embed in its note. */
  line: number;
  /** The note it names, as written, with no `#` part. */
  target: string;
  /** The heading it names after `#`, if any. */
  section?: string;
}

/** What numbering needs to know about one note. */
export interface NoteShape {
  headings: Heading[];
  embeds: EmbedRef[];
}

/** A note an embed resolves to: a stable id (its path) and its shape. Null: not a numbered note (image, PDF, missing, left alone). */
export type Resolve = (target: string, from: string) => { path: string; shape: NoteShape } | null;

const EMBED = /!\[\[([^\][|#]*)((?:#[^\][|]*)?)(?:\|[^\][]*)?\]\]/g;

/** Every embed of a note's text that can hold headings: outside code and comments, naming a note or a heading, not a block. */
export function findEmbeds(text: string): EmbedRef[] {
  const out: EmbedRef[] = [];
  scanLines(text).forEach((line, index) => {
    if (line.kind !== 'body' || !line.text.includes('![[')) return;
    const code = inlineCodeRanges(line.text);
    const comment = /%%.*?%%/g;
    for (let c = comment.exec(line.text); c; c = comment.exec(line.text)) code.push([c.index, c.index + c[0].length]);
    const embed = new RegExp(EMBED.source, 'g');
    for (let m = embed.exec(line.text); m; m = embed.exec(line.text)) {
      const at = m.index;
      if (code.some(([from, to]) => at >= from && at < to)) continue;
      const parts = m[2].split('#').filter((p) => p !== '');
      const section = parts.length ? parts[parts.length - 1].trim() : undefined;
      if (section?.startsWith('^')) continue;
      out.push({ line: index, target: m[1].trim(), ...(section ? { section } : {}) });
    }
  });
  return out;
}

/** A note's text as the shape numbering works on. */
export function shapeOf(text: string): NoteShape {
  return { headings: parseHeadings(text), embeds: findEmbeds(text) };
}

/** An embedded note, or one section of it, as the headings it brings and the embeds inside them. */
function slice(shape: NoteShape, section: string | undefined): NoteShape | null {
  if (section === undefined) return shape;
  const key = linkKey(section);
  const start = shape.headings.findIndex((h) => linkKey(h.text) === key);
  if (start === -1) return null;
  const level = shape.headings[start].level;
  let end = shape.headings.findIndex((h, i) => i > start && h.level <= level);
  if (end === -1) end = shape.headings.length;
  const from = shape.headings[start].line;
  const to = end < shape.headings.length ? shape.headings[end].line : Infinity;
  return {
    headings: shape.headings.slice(start, end),
    embeds: shape.embeds.filter((e) => e.line >= from && e.line < to),
  };
}

interface Node {
  /** Resolved note and section, which is what "the same embed twice" means. */
  key: string;
  label: string;
  /** The note the section is in. */
  path: string;
  shape: NoteShape;
  /** Headings and child embeds in the order they read. */
  items: Array<{ line: number; heading: Heading } | { line: number; embed: Node | 'cycle' | 'missing' }>;
}

function build(path: string, shape: NoteShape, resolve: Resolve, chain: string[]): Array<Node['items'][number]> {
  const items: Node['items'] = [];
  for (const heading of shape.headings) items.push({ line: heading.line, heading });
  for (const ref of shape.embeds) {
    const found = resolve(ref.target, path);
    if (!found) continue;
    if (chain.includes(found.path)) {
      items.push({ line: ref.line, embed: 'cycle' });
      continue;
    }
    const part = slice(found.shape, ref.section);
    if (!part) continue;
    const node: Node = {
      key: found.path + (ref.section !== undefined ? '#' + linkKey(ref.section) : ''),
      label: ref.target + (ref.section !== undefined ? '#' + ref.section : ''),
      path: found.path,
      shape: part,
      items: [],
    };
    node.items = build(found.path, part, resolve, [...chain, found.path]);
    items.push({ line: ref.line, embed: node });
  }
  // An embed sits where its line is; a heading on an earlier line comes first.
  return items.sort((a, b) => a.line - b.line);
}

export interface EmbedWarning {
  kind: 'repeated' | 'cycle';
  /** The embed as written: `chapter` or `chapter#Section`. */
  label: string;
}

/** The headings of one top-level embed, in reading order, nested embeds included, with their numbers. */
export interface EmbedNumbers {
  /** Line of the embed in the note that holds it. */
  line: number;
  label: string;
  numbers: ShownNumber[];
}

export interface ThroughEmbeds {
  /** Numbers for the note's own headings; `heading` is the note's own. */
  own: ShownNumber[];
  /** Numbers for what each embed in the note brings. */
  embeds: EmbedNumbers[];
  /** Every numbered heading in reading order, the note's own and the embedded ones, with the note each is in. */
  order: Array<ShownNumber & { path: string }>;
  warnings: EmbedWarning[];
}

/**
 * The numbers of a note and of the notes it embeds, as one text.
 *
 * - A note embedded more than once (same note and section, anywhere in the
 *   tree) is not numbered at all and does not count: which place should
 *   win is a guess, so it is reported instead.
 * - An embed that leads back to a note already being read is left out.
 * - Written numbers anywhere in the text mean nothing is drawn, as in a
 *   single note: a number never shows twice.
 */
export function numbersThroughEmbeds(
  path: string,
  shape: NoteShape,
  settings: NumberingSettings,
  resolve: Resolve,
): ThroughEmbeds {
  const items = build(path, shape, resolve, [path]);

  const counts = new Map<string, number>();
  const labels = new Map<string, string>();
  const count = (list: Node['items']) => {
    for (const item of list) {
      if (!('embed' in item) || typeof item.embed === 'string') continue;
      counts.set(item.embed.key, (counts.get(item.embed.key) ?? 0) + 1);
      labels.set(item.embed.key, item.embed.label);
      count(item.embed.items);
    }
  };
  count(items);
  const warnings: EmbedWarning[] = [];
  for (const [key, n] of counts) if (n > 1) warnings.push({ kind: 'repeated', label: labels.get(key) ?? key });
  const cycle = (list: Node['items']): boolean =>
    list.some((i) => 'embed' in i && (i.embed === 'cycle' || (typeof i.embed !== 'string' && cycle(i.embed.items))));
  if (cycle(items)) warnings.push({ kind: 'cycle', label: path });

  // Flatten in reading order, remembering whose each heading is.
  const flat: Heading[] = [];
  const owner: Array<{ top: number } | null> = [];
  const paths: string[] = [];
  const walk = (list: Node['items'], top: number | null, at: string) => {
    for (const item of list) {
      if ('heading' in item) {
        flat.push({ ...item.heading });
        owner.push(top === null ? null : { top });
        paths.push(at);
      } else if (typeof item.embed !== 'string' && (counts.get(item.embed.key) ?? 0) === 1) {
        walk(item.embed.items, top ?? item.line, item.embed.path);
      }
    }
  };
  walk(items, null, path);

  const numbered = shownNumbersFor(flat, settings);
  const at = new Map(flat.map((h, i) => [h, i] as const));
  const own: ShownNumber[] = [];
  const byLine = new Map<number, EmbedNumbers>();
  const tops = new Map<number, string>();
  for (const item of items) {
    if ('embed' in item && typeof item.embed !== 'string') tops.set(item.line, item.embed.label);
  }
  for (const n of numbered) {
    const who = owner[at.get(n.heading) ?? 0];
    if (!who) {
      own.push(n);
      continue;
    }
    let entry = byLine.get(who.top);
    if (!entry) {
      entry = { line: who.top, label: tops.get(who.top) ?? '', numbers: [] };
      byLine.set(who.top, entry);
    }
    entry.numbers.push(n);
  }
  const order = numbered.map((n) => ({ ...n, path: paths[at.get(n.heading) ?? 0] }));
  return { own, embeds: [...byLine.values()].sort((a, b) => a.line - b.line), order, warnings };
}

/**
 * The live table of contents' entries for a note read through its embeds:
 * one per numbered heading in range, the embedded ones carrying the note
 * they are in so the link can point there.
 */
export function liveEntriesThrough(
  through: ThroughEmbeds,
  path: string,
  settings: NumberingSettings,
  options: LiveOptions,
): LiveEntry[] {
  const first =
    settings.firstLevel !== 'auto'
      ? settings.firstLevel
      : through.order.reduce((m, o) => Math.min(m, o.heading.level), settings.maxLevel);
  const deepest = options.depth === null ? settings.maxLevel : Math.min(settings.maxLevel, first + options.depth - 1);
  return through.order
    .filter((o) => o.heading.level >= first && o.heading.level <= deepest)
    .map((o) => ({
      depth: o.heading.level - first,
      heading: o.heading.text,
      label: ((options.numbers ? o.number : '') + o.heading.text.replace(/\s+\^[\w-]+$/, '')).trim(),
      ...(o.path !== path ? { path: o.path } : {}),
    }));
}
