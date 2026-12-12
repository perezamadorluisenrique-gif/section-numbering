import { App, Editor, FuzzySuggestModal, ItemView, MarkdownRenderChild, MarkdownView, Modal, Notice, Plugin, PluginSettingTab, Setting, TFile, TFolder, editorInfoField } from 'obsidian';
import type { MarkdownPostProcessorContext, SettingDefinitionItem, View } from 'obsidian';

import { NUMBER_CLASS, embedHostsExtension, shownNumbersExtension } from './editor.ts';
import { AUTO_USER_EVENT, autoNumberingListener, isComposing } from './auto-editor.ts';
import type { EditorView } from '@codemirror/view';

import { createExtensions } from './src/api.ts';
import type { SectionNumberingApiV1 } from './src/api.ts';
import { AutoScheduler, autoSource, composeRenames, hasWrittenNumbers, lineCh, liveRenames, mapSelections } from './src/auto.ts';
import type { PassResult } from './src/auto.ts';
import { DEFAULT_ANCHOR, hasContents, newContents, updateContents } from './src/contents.ts';
import { FRONT_MATTER_KEY, contentsAnchor, frontMatterValue, isFrontMatterKey, settingsToValue, valueContentsAnchor } from './src/frontmatter.ts';
import { liveEntriesThrough, numbersThroughEmbeds, shapeOf } from './src/embeds.ts';
import type { Resolve, ThroughEmbeds } from './src/embeds.ts';
import { decideNote } from './src/guard.ts';
import { retargetLinks } from './src/links.ts';
import { LIVE_CONTENTS_LANGUAGE, headingLink, liveContentsEntries, newLiveBlock, parseLiveOptions } from './src/live.ts';
import type { Edit } from './src/markdown.ts';
import { applyEdits } from './src/markdown.ts';
import { DEFAULT_NUMBERING, DEFAULT_TEMPLATE, isValidTemplate, planNumbering, planRemoval, rememberTemplates, shownNumbers } from './src/numbering.ts';
import type { NumberStyle, NumberingSettings, Plan, Separator, ShownNumber } from './src/numbering.ts';
import { t } from './src/i18n.ts';
import { outlineLabels } from './src/outline.ts';
import { contains, normalizeFolder, renameRules, ruleFor, ruleTemplates } from './src/rules.ts';
import type { FolderRule } from './src/rules.ts';
import type { OutlineHeading } from './src/outline.ts';
import { moreDefinitions, renderMore } from './src/more-link.ts';
import { HINT_DEFAULTS, cleanHintSettings, hintDue, hintUrl, hintsOff, markHintShown, renderHint } from './src/pro-hint.ts';
import type { HintSettings } from './src/pro-hint.ts';

interface SectionNumberingSettings extends NumberingSettings, HintSettings {
  /** Rewrite links in other notes that point at a renumbered heading. */
  updateLinks: boolean;
  /** Follow a note's `number headings` front matter, as Number Headings wrote it. */
  readFrontMatter: boolean;
  /** Draw the numbers in front of headings that have none, without changing the note. */
  showNumbers: boolean;
  /** Carry the shown numbers through notes embedded with `![[note]]`. Display only. */
  followEmbeds: boolean;
  /** Also draw the shown numbers in the core Outline pane. */
  showInOutline: boolean;
  /** Numbering of its own for every note under a folder. */
  folderRules: FolderRule[];
  /** Renumber notes that already carry written numbers when typing pauses. */
  autoNumber: boolean;
}

const DEFAULT_SETTINGS: SectionNumberingSettings = {
  ...DEFAULT_NUMBERING,
  topTemplate: DEFAULT_TEMPLATE,
  otherTemplate: DEFAULT_TEMPLATE,
  updateLinks: true,
  readFrontMatter: true,
  showNumbers: false,
  followEmbeds: false,
  showInOutline: true,
  folderRules: [],
  autoNumber: false,
  ...HINT_DEFAULTS,
  proHintShown: {},
};

const LEVELS = [1, 2, 3, 4, 5, 6] as const;

export default class SectionNumberingPlugin extends Plugin {
  settings: SectionNumberingSettings = { ...DEFAULT_SETTINGS };
  /** Bumped whenever the settings change, so editors and live blocks draw again. */
  private version = 0;
  private liveBlocks = new Set<LiveContents>();
  /** The last note text whose shown numbers were worked out, for reading view. */
  private shownCache: { text: string; path: string; byLine: Map<number, string> } | null = null;
  private outline = new OutlineNumbers(this);
  private extensions = createExtensions((message, error) => console.error(message, error));
  /** Renames made by automatic passes that links in other notes have not followed yet, by note path. */
  private autoRenames = new Map<string, { file: TFile; renames: Map<string, string>; text: string }>();
  private auto = new AutoScheduler<EditorView>(
    { set: (callback, ms) => window.setTimeout(callback, ms), clear: (handle) => window.clearTimeout(handle as number) },
    (view) => this.autoPass(view),
    (path) => void this.flushAutoLinks(path),
  );
  /** What other plugins use: `app.plugins.getPlugin('section-numbering').api`. Null while unloaded. */
  api: SectionNumberingApiV1 | null = null;

  async onload() {
    this.api = this.extensions.api(() => this.redraw());
    await this.loadSettings();

    this.registerEditorExtension(
      shownNumbersExtension(
        (text, path) => this.numbersToShow(text, path),
        () => this.version,
        (view) => view.state.field(editorInfoField, false)?.file?.path ?? '',
      ),
    );
    this.registerMarkdownPostProcessor((el, ctx) => this.numberReadingView(el, ctx));
    this.registerEditorExtension(embedHostsExtension((view) => this.numberEditorEmbeds(view), () => this.version));
    this.registerEditorExtension(
      autoNumberingListener((view, kind) => {
        const path = view.state.field(editorInfoField, false)?.file?.path;
        if (path) this.auto.edited(view, path, kind);
      }),
    );
    // An embedded note that changes moves the numbers of the notes that embed it.
    this.registerEvent(
      this.app.vault.on('modify', (file) => {
        if (this.settings.followEmbeds && file instanceof TFile && this.embedTexts.has(file.path)) {
          this.loadEmbed(file);
        }
      }),
    );
    // Leaving a note sends its renamed headings to the links in other notes.
    this.registerEvent(this.app.workspace.on('active-leaf-change', () => this.leaveOtherNotes()));
    this.registerEvent(this.app.workspace.on('file-open', () => this.leaveOtherNotes()));
    this.register(() => this.auto.dispose());
    this.registerMarkdownCodeBlockProcessor(LIVE_CONTENTS_LANGUAGE, (source, el, ctx) => {
      ctx.addChild(new LiveContents(this, el, source, ctx.sourcePath));
    });
    this.registerEvent(
      this.app.metadataCache.on('changed', (file, data) => {
        for (const block of this.liveBlocks) if (block.sourcePath === file.path) block.draw(data);
      }),
    );

    // The Outline pane draws again when the layout, the open note or its
    // headings change; each of these refreshes its numbers soon after.
    this.app.workspace.onLayoutReady(() => this.outline.sync());
    this.registerEvent(this.app.workspace.on('layout-change', () => this.outline.sync()));
    this.registerEvent(this.app.workspace.on('file-open', () => this.outline.sync()));
    this.registerEvent(this.app.metadataCache.on('changed', () => this.outline.sync()));
    this.register(() => this.outline.stop());

    this.addCommand({
      id: 'toggle-shown-numbers',
      name: t('command.toggleShownNumbers'),
      icon: 'hash',
      callback: async () => {
        this.settings.showNumbers = !this.settings.showNumbers;
        await this.saveSettings();
        new Notice(
          this.settings.showNumbers
            ? t('notice.showingNumbers')
            : t('notice.hidingNumbers'),
        );
      },
    });
    this.addCommand({
      id: 'insert-live-contents',
      name: t('command.insertLiveContents'),
      icon: 'list-tree',
      editorCallback: (editor) => {
        const cursor = editor.getCursor();
        const line = editor.getLine(cursor.line);
        const block = newLiveBlock();
        if (line.trim() === '') {
          editor.transaction({ changes: [{ from: { line: cursor.line, ch: 0 }, text: block }] });
        } else {
          editor.transaction({
            changes: [{ from: { line: cursor.line, ch: line.length }, text: '\n' + block.replace(/\n$/, '') }],
          });
        }
      },
    });
    this.addCommand({
      id: 'copy-with-numbers',
      name: t('command.copyWithNumbers'),
      icon: 'clipboard-copy',
      editorCallback: (editor, ctx) => {
        const text = editor.getValue();
        const settings = this.settingsFor(text, ctx.file?.path ?? '');
        if (!settings) return;
        const numbered = applyEdits(text, planNumbering(text, settings).edits);
        navigator.clipboard.writeText(numbered).then(
          () => this.noticeCopied(),
          () => new Notice(t('notice.clipboardFailed')),
        );
      },
    });

    this.addCommand({
      id: 'number-headings',
      name: t('command.numberHeadings'),
      icon: 'list-ordered',
      editorCallback: (editor, ctx) => {
        const settings = this.settingsFor(editor.getValue(), ctx.file?.path ?? '');
        if (settings) void this.apply(editor, ctx.file, planNumbering(editor.getValue(), settings), 'numbered');
      },
    });
    this.addCommand({
      id: 'remove-heading-numbers',
      name: t('command.removeNumbers'),
      icon: 'list-x',
      editorCallback: (editor, ctx) => {
        const settings = this.settingsFor(editor.getValue(), ctx.file?.path ?? '');
        if (settings) void this.apply(editor, ctx.file, planRemoval(editor.getValue(), settings), 'removed');
      },
    });

    this.addCommand({
      id: 'number-folder',
      name: t('command.numberFolder'),
      icon: 'folder-tree',
      callback: () => this.chooseFolderBatch('number'),
    });
    this.addCommand({
      id: 'remove-folder-numbers',
      name: t('command.removeFolder'),
      icon: 'folder-x',
      callback: () => this.chooseFolderBatch('remove'),
    });

    this.addCommand({
      id: 'table-of-contents',
      name: t('command.tableOfContents'),
      icon: 'list-tree',
      editorCallback: (editor, ctx) => {
        const text = editor.getValue();
        const settings = this.settingsFor(text, ctx.file?.path ?? '');
        if (!settings) return;
        const anchor = this.anchorFor(text);
        if (hasContents(text, anchor)) {
          const edit = updateContents(text, text, settings, anchor);
          if (edit) {
            editor.transaction({
              changes: [{ from: editor.offsetToPos(edit.from), to: editor.offsetToPos(edit.to), text: edit.insert }],
            });
          }
          new Notice(edit ? t('notice.contentsUpdated') : t('notice.contentsUpToDate'));
          return;
        }
        const cursor = editor.getCursor();
        const line = editor.getLine(cursor.line);
        const block = newContents(text, settings, anchor);
        if (line.trim() === '') {
          editor.transaction({ changes: [{ from: { line: cursor.line, ch: 0 }, text: block }] });
        } else {
          const end = { line: cursor.line, ch: line.length };
          editor.transaction({ changes: [{ from: end, text: '\n' + block.replace(/\n$/, '') }] });
        }
        new Notice(t('notice.contentsInserted'));
      },
    });

    this.addCommand({
      id: 'save-settings-to-properties',
      name: t('command.saveToProperties'),
      icon: 'save',
      editorCheckCallback: (checking, _editor, ctx) => {
        const file = ctx.file;
        if (!file) return false;
        if (!checking) void this.saveSettingsToProperties(file);
        return true;
      },
    });

    this.addCommand({
      id: 'add-folder-rule',
      name: t('command.addFolderRule'),
      icon: 'folder-cog',
      editorCheckCallback: (checking, _editor, ctx) => {
        const file = ctx.file;
        if (!file) return false;
        if (!checking) void this.addFolderRule(file);
        return true;
      },
    });

    // A renamed or moved folder takes its rules along; a moved note is
    // numbered by its new folder's rule.
    this.registerEvent(
      this.app.vault.on('rename', (file, oldPath) => {
        if (file instanceof TFolder) {
          const next = renameRules(this.settings.folderRules, oldPath, file.path);
          if (next.some((rule, i) => rule !== this.settings.folderRules[i])) {
            this.settings.folderRules = next;
            void this.saveSettings();
            return;
          }
        }
        if (file instanceof TFile && file.extension === 'md') this.redraw();
      }),
    );

    this.addSettingTab(new SectionNumberingSettingTab(this.app, this));

    // Last, so a plugin that listens for this finds a plugin that is ready.
    // A reload drops every claim, which is why they are made again on this.
    this.app.workspace.trigger('section-numbering:api-ready', this.api);
  }

  onunload(): void {
    if (this.embedRedraw !== null) window.clearTimeout(this.embedRedraw);
    this.extensions.close();
    this.api = null;
  }

  /**
   * Writes the plugin's current settings into the note's `number headings`
   * property, in the form `settingsToValue` produces and `noteSettings`
   * reads. An existing `contents ^id` part is kept; any other part is
   * replaced, `off` included. Needs no setting to be on: it is how a note
   * is made to follow its own settings.
   */
  private async saveSettingsToProperties(file: TFile): Promise<void> {
    const s = this.settings;
    const numbering: NumberingSettings = {
      firstLevel: s.firstLevel,
      maxLevel: s.maxLevel,
      topStyle: s.topStyle,
      otherStyle: s.otherStyle,
      separator: s.separator,
      startAt: s.startAt,
      skipAnchor: s.skipAnchor,
      topTemplate: s.topTemplate,
      otherTemplate: s.otherTemplate,
    };
    try {
      await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
        const key = Object.keys(fm).find(isFrontMatterKey) ?? FRONT_MATTER_KEY;
        const old = fm[key];
        const contents = typeof old === 'string' ? valueContentsAnchor(old) : null;
        fm[key] = settingsToValue(numbering, contents);
      });
      new Notice(
        this.settings.readFrontMatter
          ? t('notice.propertiesSaved')
          : t('notice.propertiesSavedNotFollowed'),
      );
    } catch (error) {
      console.error('section-numbering: could not save the settings to the properties', error);
      new Notice(t('notice.propertiesFailed'));
    }
  }

  /**
   * Gives the note's folder a rule that holds the plugin's current settings,
   * unless it has one, and opens the settings to edit it.
   */
  private async addFolderRule(file: TFile): Promise<void> {
    const folder = normalizeFolder(file.parent?.path ?? '');
    if (!this.settings.folderRules.some((rule) => normalizeFolder(rule.folder) === folder)) {
      const s = this.settings;
      const value = settingsToValue({ ...s }, null);
      this.settings.folderRules = [...s.folderRules, { folder, value }];
      await this.saveSettings();
    }
    new FolderRulesModal(this.app, this).open();
  }

  /** The block id the table of contents follows: the note's own, or `^toc`. */
  private anchorFor(text: string): string {
    return (this.settings.readFrontMatter && contentsAnchor(text)) || DEFAULT_ANCHOR;
  }

  /**
   * The settings for one note: the plugin's, then its folder's rule, then the
   * note's own `number headings` property. Null, after saying why unless
   * `quiet`, when the note is left alone: it asks for that, its folder does,
   * or another plugin numbers it (see `decideNote`).
   */
  private settingsFor(text: string, path: string, quiet = false): NumberingSettings | null {
    const decision = decideNote({
      path,
      text,
      base: this.settings,
      rules: this.settings.folderRules,
      readFrontMatter: this.settings.readFrontMatter,
      claim: (note) => this.extensions.claimFor(note),
    });
    switch (decision.kind) {
      case 'number':
        return decision.settings;
      case 'claimed':
        if (!quiet) new Notice(t('notice.claimed', { owner: decision.owner }));
        return null;
      case 'profile':
        if (!quiet) new Notice(t('notice.unknownProfile', { profile: decision.profile }));
        return null;
      case 'off':
        if (!quiet) {
          new Notice(
            decision.reason === 'folder'
              ? t('notice.folderOff', { folder: decision.folder === '' ? '/' : decision.folder })
              : t('notice.noteOff'),
          );
        }
        return null;
    }
  }

  /** The numbers to draw for a note's text: none unless showing is on and the note allows it. */
  numbersToShow(text: string, path: string): ShownNumber[] {
    const through = this.throughEmbeds(text, path);
    if (through) return through.own;
    if (!this.showsNumbers(path)) return [];
    const settings = this.settingsFor(text, path, true);
    return settings ? shownNumbers(text, settings) : [];
  }

  /**
   * The note's numbers read through the notes it embeds, or null when that
   * option is off, numbers are not shown for the note, or the note holds no
   * embed worth following (then the plain numbers apply).
   */
  private throughEmbeds(text: string, path: string): ThroughEmbeds | null {
    if (!this.settings.followEmbeds || !this.showsNumbers(path)) return null;
    const settings = this.settingsFor(text, path, true);
    if (!settings) return null;
    const shape = shapeOf(text);
    if (shape.embeds.length === 0) return null;
    const through = numbersThroughEmbeds(path, shape, settings, this.resolveEmbed);
    for (const warning of through.warnings) {
      const key = `${path}|${warning.kind}|${warning.label}`;
      if (this.warnedEmbeds.has(key)) continue;
      this.warnedEmbeds.add(key);
      new Notice(
        warning.kind === 'repeated' ? t('notice.embedRepeated', { note: warning.label }) : t('notice.embedCycle'),
      );
    }
    return through;
  }

  /** Embeds already warned about, so a notice shows once and not on every keystroke. */
  private warnedEmbeds = new Set<string>();
  /** The text of embedded notes, read ahead of time because drawing numbers cannot wait for the disk. */
  private embedTexts = new Map<string, string>();
  private embedLoading = new Set<string>();
  private embedRedraw: number | null = null;

  /**
   * What an embed in a note points at: a Markdown note that this plugin may
   * number. Notes set to `off`, or numbered by another plugin, are skipped.
   * A note not read yet is skipped for now and drawn once its text arrives.
   */
  private resolveEmbed: Resolve = (target, from) => {
    const file = this.app.metadataCache.getFirstLinkpathDest(target, from);
    if (!file || file.extension !== 'md') return null;
    const text = this.embedTexts.get(file.path);
    if (text === undefined) {
      this.loadEmbed(file);
      return null;
    }
    if (this.settingsFor(text, file.path, true) === null) return null;
    return { path: file.path, shape: shapeOf(text) };
  };

  private loadEmbed(file: TFile): void {
    if (this.embedLoading.has(file.path)) return;
    this.embedLoading.add(file.path);
    void this.app.vault
      .cachedRead(file)
      .then((text) => {
        this.embedTexts.set(file.path, text);
        this.scheduleEmbedRedraw();
      })
      .catch((error: unknown) => console.error('Section Numbering: could not read an embedded note', error))
      .finally(() => this.embedLoading.delete(file.path));
  }

  private scheduleEmbedRedraw(): void {
    if (this.embedRedraw !== null) window.clearTimeout(this.embedRedraw);
    this.embedRedraw = window.setTimeout(() => {
      this.embedRedraw = null;
      this.redraw();
    }, 250);
  }

  /** Whether numbers are drawn for a note: its folder's rule says so, or else the plugin's setting does. */
  showsNumbers(path: string): boolean {
    const show = ruleFor(path, this.settings.folderRules)?.show;
    return show === 'on' || (show !== 'off' && this.settings.showNumbers);
  }

  /** The live table of contents' entries for a note's text. */
  liveEntries(text: string, source: string, path: string) {
    const settings = this.settingsFor(text, path, true) ?? this.settings;
    const through = this.throughEmbeds(text, path);
    if (through) return liveEntriesThrough(through, path, settings, parseLiveOptions(source));
    return liveContentsEntries(text, settings, parseLiveOptions(source), this.numbersToShow(text, path).length > 0);
  }

  addLiveBlock(block: LiveContents) {
    this.liveBlocks.add(block);
  }

  removeLiveBlock(block: LiveContents) {
    this.liveBlocks.delete(block);
  }

  /**
   * Reading view: puts the shown number in front of each rendered heading.
   * A heading's section knows its line in the note, and the note's text,
   * which is what the numbers are worked out from. Where there is no section
   * (an embed, a hover preview), nothing is drawn: the line would be a guess.
   */
  private numberReadingView(el: HTMLElement, ctx: MarkdownPostProcessorContext): void {
    this.numberEmbeds(el, ctx);
    const headings = el.querySelectorAll('h1, h2, h3, h4, h5, h6');
    if (headings.length === 0) return;
    if (!this.showsNumbers(ctx.sourcePath)) return;
    const info = ctx.getSectionInfo(el);
    if (!info) return;
    if (this.shownCache?.text !== info.text || this.shownCache.path !== ctx.sourcePath) {
      const byLine = new Map<number, string>();
      for (const { heading, number } of this.numbersToShow(info.text, ctx.sourcePath)) byLine.set(heading.line, number);
      this.shownCache = { text: info.text, path: ctx.sourcePath, byLine };
    }
    const number = this.shownCache.byLine.get(info.lineStart);
    if (number === undefined) return;
    const heading = headings[0];
    if (heading.querySelector(`.${NUMBER_CLASS}`)) return;
    heading.prepend(createSpan({ cls: NUMBER_CLASS, text: number, attr: { 'aria-hidden': 'true' } }));
  }

  /**
   * Reading view, with "Number through embedded notes" on: puts the numbers
   * in front of the headings an embed shows. The embed is drawn after this
   * runs, so it is watched until its headings arrive. Headings are matched
   * to numbers in reading order and by level; one that does not match is
   * left without a number rather than given a wrong one.
   */
  private numberEmbeds(el: HTMLElement, ctx: MarkdownPostProcessorContext): void {
    if (!this.settings.followEmbeds || !this.showsNumbers(ctx.sourcePath)) return;
    const info = ctx.getSectionInfo(el);
    if (!info) return;
    const hosts = Array.from(el.querySelectorAll<HTMLElement>('.internal-embed')).filter(
      (host) => !host.parentElement?.closest('.internal-embed'),
    );
    if (hosts.length === 0) return;
    const through = this.throughEmbeds(info.text, ctx.sourcePath);
    if (!through) return;
    const refs = shapeOf(info.text).embeds.filter((e) => e.line >= info.lineStart && e.line <= info.lineEnd);
    hosts.forEach((host, index) => {
      const numbers = refs.length === hosts.length ? (through.embeds.find((e) => e.line === refs[index].line)?.numbers ?? []) : [];
      const child = new MarkdownRenderChild(host);
      const apply = () => this.drawEmbedNumbers(host, numbers);
      const observer = new MutationObserver(apply);
      observer.observe(host, { childList: true, subtree: true });
      child.register(() => observer.disconnect());
      ctx.addChild(child);
      apply();
    });
  }

  /**
   * Puts the numbers on the headings inside one embed. An embed draws its
   * own headings with the numbers they would have standing alone, so those
   * are corrected here, and any heading that has no matching number loses
   * the stand-alone one rather than showing a wrong one.
   */
  private drawEmbedNumbers(host: HTMLElement, numbers: ShownNumber[]): void {
    let next = 0;
    host.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6').forEach((heading) => {
      const level = Number(heading.tagName.slice(1));
      const wanted = numbers[next];
      const span = heading.querySelector<HTMLElement>(`.${NUMBER_CLASS}`);
      if (!wanted || wanted.heading.level !== level) {
        span?.remove();
        return;
      }
      next++;
      if (!span) heading.prepend(createSpan({ cls: NUMBER_CLASS, text: wanted.number, attr: { 'aria-hidden': 'true' } }));
      else if (span.textContent !== wanted.number) span.textContent = wanted.number;
    });
  }

  /** Editor (Live Preview): numbers the headings inside each embed widget, found by the line the widget stands on. */
  private numberEditorEmbeds(view: EditorView): void {
    const path = view.state.field(editorInfoField, false)?.file?.path ?? '';
    if (!this.settings.followEmbeds || !this.showsNumbers(path)) return;
    const hosts = Array.from(view.contentDOM.querySelectorAll<HTMLElement>('.internal-embed')).filter(
      (host) => !host.parentElement?.closest('.internal-embed'),
    );
    if (hosts.length === 0) return;
    const through = this.throughEmbeds(view.state.doc.toString(), path);
    for (const host of hosts) {
      const line = view.state.doc.lineAt(view.posAtDOM(host)).number - 1;
      this.drawEmbedNumbers(host, through?.embeds.find((e) => e.line === line)?.numbers ?? []);
    }
  }

  /** Draws every open note again after the settings changed. */
  private redraw(): void {
    this.version++;
    this.shownCache = null;
    this.app.workspace.updateOptions();
    for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
      if (leaf.view instanceof MarkdownView) leaf.view.previewMode.rerender(true);
    }
    for (const block of this.liveBlocks) void block.refresh();
    this.outline.sync();
  }

  async loadSettings() {
    // Whatever is on disk was written by some version of this plugin, or
    // edited by hand, so it is merged over the defaults rather than trusted.
    const stored = (await this.loadData()) as Partial<SectionNumberingSettings> | null;
    this.settings = { ...DEFAULT_SETTINGS, ...stored };
    this.settings.folderRules = cleanRules(this.settings.folderRules);
    Object.assign(this.settings, cleanHintSettings(stored));
  }

  /**
   * The notice "Copy with numbers" already shows. At most once every 14 days it also carries one static Pro
   * tip (fixed text, no network); it is the only place the plugin shows one, because this command has no
   * window of its own.
   */
  private noticeCopied(): void {
    if (!hintDue(this.settings, 'sn-export')) {
      new Notice(t('notice.copied'));
      return;
    }
    Object.assign(this.settings, markHintShown(this.settings, 'sn-export'));
    void this.saveSettings();
    const fragment = createFragment();
    const box = fragment.createDiv();
    box.createDiv({ text: t('notice.copied') });
    const notice = new Notice(fragment, 15000);
    renderHint(
      box,
      { line: t('proHint.export'), more: t('proHint.more'), off: t('proHint.off') },
      hintUrl('section-numbering', 'sn-export'),
      async () => {
        Object.assign(this.settings, hintsOff(this.settings));
        await this.saveSettings();
        notice.hide();
      },
    );
  }

  /** Stores the folder rules, and remembers the templates they write so renumbering a moved note stays clean. */
  async setFolderRules(rules: FolderRule[]): Promise<void> {
    this.settings.folderRules = rules;
    this.settings.knownTemplates = ruleTemplates(rules, this.settings.knownTemplates ?? []);
    await this.saveSettings();
  }

  async saveSettings() {
    await this.saveData(this.settings);
    this.redraw();
    this.extensions.emit('settings-changed', undefined);
  }

  /**
   * Applies a plan to the note in the editor, then fixes the links.
   *
   * The headings and the links within the note change in one editor
   * transaction, so a single undo puts the whole note back. Links in other
   * notes are rewritten on disk afterwards; undo in this note does not
   * reach them, which the notice says.
   */
  private async apply(editor: Editor, file: TFile | null, plan: Plan, verb: 'numbered' | 'removed'): Promise<void> {
    const text = editor.getValue();
    // The table of contents, if the note has one, follows the headings as
    // they will be after this edit, in the same transaction.
    const settings = this.settingsFor(text, file?.path ?? '', true) ?? this.settings;
    const contents = updateContents(text, applyEdits(text, plan.edits), settings, this.anchorFor(text));
    if (plan.changed === 0) {
      if (contents) {
        editor.transaction({
          changes: [{ from: editor.offsetToPos(contents.from), to: editor.offsetToPos(contents.to), text: contents.insert }],
        });
        new Notice(t('notice.nothingToChangeContentsUpdated'));
      } else {
        new Notice(t('notice.nothingToChange'));
      }
      return;
    }

    const edits = this.noteEdits(text, file, plan, contents);
    editor.transaction({
      changes: edits.map((edit) => ({
        from: editor.offsetToPos(edit.from),
        to: editor.offsetToPos(edit.to),
        text: edit.insert,
      })),
    });

    let message =
      plan.changed === 1
        ? t(`notice.${verb}.one`)
        : t(`notice.${verb}.other`, { count: plan.changed });
    if (file && this.settings.updateLinks) {
      const { links, notes } = await this.updateLinksElsewhere(file, plan.renames);
      if (links > 0) message += ` ${linksUpdated(links, notes)}`;
    }
    if (file) {
      this.extensions.emit('renumbered', {
        path: file.path,
        text: editor.getValue(),
        kind: verb,
        renames: new Map(plan.renames),
        changed: plan.changed,
        linksUpdated: this.settings.updateLinks,
      });
    }
    new Notice(message);
    await this.rememberTemplates(settings);
  }

  /** Asks for a folder, then shows what the batch would change before it writes anything. */
  private chooseFolderBatch(mode: BatchMode): void {
    new FolderPicker(this.app, (folder) => {
      void this.previewBatch(folder, mode).then((preview) => new BatchModal(this.app, this, folder, mode, preview).open());
    }).open();
  }

  /**
   * The edits that numbering (or removing numbers from) one note's text
   * comes to, links within the note and its table of contents included, or
   * null when the note is left alone. Worked out from `text`, so it can run
   * again on the freshest text just before writing.
   */
  private batchEdits(file: TFile, text: string, mode: BatchMode): { edits: Edit[]; plan: Plan } | null {
    const settings = this.settingsFor(text, file.path, true);
    if (!settings) return null;
    const plan = mode === 'number' ? planNumbering(text, settings) : planRemoval(text, settings);
    const contents = updateContents(text, applyEdits(text, plan.edits), settings, this.anchorFor(text));
    if (plan.changed === 0 && !contents) return { edits: [], plan };
    return { edits: this.noteEdits(text, file, plan, contents), plan };
  }

  /** Which notes under a folder a batch would change, and which it leaves alone. Reads, never writes. */
  async previewBatch(folder: TFolder, mode: BatchMode): Promise<BatchPreview> {
    const root = normalizeFolder(folder.path === '/' ? '' : folder.path);
    const preview: BatchPreview = { rows: [], skipped: 0 };
    const files = this.app.vault.getMarkdownFiles().filter((file) => contains(root, file.path));
    for (const file of files.sort((a, b) => a.path.localeCompare(b.path))) {
      const text = this.openText(file.path) ?? (await this.app.vault.cachedRead(file));
      const result = this.batchEdits(file, text, mode);
      if (!result) preview.skipped++;
      else if (result.edits.length > 0) preview.rows.push({ file, headings: result.plan.changed });
    }
    return preview;
  }

  /** Writes a batch note by note, each from its freshest text, then fixes the links in the rest of the vault. */
  async applyBatch(rows: BatchRow[], mode: BatchMode): Promise<void> {
    let headings = 0;
    let notes = 0;
    let links = 0;
    let linkNotes = 0;
    for (const { file } of rows) {
      let done: { plan: Plan; settings: NumberingSettings } | null = null;
      let after = '';
      await this.app.vault.process(file, (data) => {
        const result = this.batchEdits(file, data, mode);
        if (!result || result.edits.length === 0) return data;
        after = applyEdits(data, result.edits);
        done = { plan: result.plan, settings: this.settingsFor(data, file.path, true) ?? this.settings };
        return after;
      });
      if (!done) continue;
      const { plan, settings } = done as { plan: Plan; settings: NumberingSettings };
      headings += plan.changed;
      notes++;
      if (this.settings.updateLinks && plan.renames.size > 0) {
        const moved = await this.updateLinksElsewhere(file, plan.renames);
        links += moved.links;
        linkNotes += moved.notes;
      }
      this.extensions.emit('renumbered', {
        path: file.path,
        text: after,
        kind: mode === 'number' ? 'numbered' : 'removed',
        renames: new Map(plan.renames),
        changed: plan.changed,
        linksUpdated: this.settings.updateLinks,
      });
      await this.rememberTemplates(settings);
    }
    let message = t('batch.done', { headings, notes });
    if (links > 0) message += ` ${linksUpdated(links, linkNotes)}`;
    new Notice(message);
  }

  /** The plan's edits, the links within the note that follow them, and the table of contents, as one list. */
  private noteEdits(text: string, file: TFile | null, plan: Plan, contents: Edit | null): Edit[] {
    // Links inside the table of contents are rewritten with it, not here.
    const own = (
      file && plan.renames.size > 0
        ? retargetLinks(text, plan.renames, (path) => path === '' || this.resolves(path, file.path, file))
        : []
    ).filter((edit) => !contents || edit.to <= contents.from || edit.from >= contents.to);
    return [...plan.edits, ...own, ...(contents ? [contents] : [])];
  }

  /**
   * The settings to keep a note numbered with as you write, or null when it
   * is not: nothing asks for it (`autoSource`), the note is left alone
   * (`settingsFor`), its numbers are shown rather than written, or only the
   * global setting asks and the note has no written numbers yet.
   */
  private autoSettingsFor(text: string, path: string): NumberingSettings | null {
    const source = autoSource({
      noteValue: this.settings.readFrontMatter ? frontMatterValue(text) : null,
      ruleValue: ruleFor(path, this.settings.folderRules)?.value ?? null,
      setting: this.settings.autoNumber,
    });
    if (!source) return null;
    const settings = this.settingsFor(text, path, true);
    if (!settings || this.numbersToShow(text, path).length > 0) return null;
    if (source === 'global' && !hasWrittenNumbers(text, settings)) return null;
    return settings;
  }

  /**
   * One automatic pass over the note in `view`, once typing paused: the
   * headings, the links within the note and the table of contents change in
   * one transaction, which one undo takes back. Every caret and selection
   * stays on the text it was on. It waits while an input method is composing
   * or a caret is inside text it would rewrite. Links in other notes are
   * left for `flushAutoLinks`.
   */
  private autoPass(view: EditorView): PassResult {
    const info = view.state.field(editorInfoField, false);
    const file = info?.file;
    const editor = info?.editor;
    if (!file || !editor || !view.dom.isConnected) return 'done';
    const text = editor.getValue();
    const waiting = this.autoRenames.get(file.path);
    if (waiting) waiting.text = text;
    const settings = this.autoSettingsFor(text, file.path);
    if (!settings) return 'done';
    if (isComposing(view)) return 'wait';

    const plan = planNumbering(text, settings);
    const contents = updateContents(text, applyEdits(text, plan.edits), settings, this.anchorFor(text));
    if (plan.changed === 0 && !contents) return 'done';
    const edits = this.noteEdits(text, file, plan, contents);
    const selections = mapSelections(
      editor.listSelections().map((s) => ({ anchor: editor.posToOffset(s.anchor), head: editor.posToOffset(s.head) })),
      edits,
    );
    if (!selections) return 'wait';
    const next = applyEdits(text, edits);
    editor.transaction(
      {
        changes: edits.map((edit) => ({ from: editor.offsetToPos(edit.from), to: editor.offsetToPos(edit.to), text: edit.insert })),
        selections: selections.map((s) => ({ from: lineCh(next, s.anchor), to: lineCh(next, s.head) })),
      },
      AUTO_USER_EVENT,
    );
    if (plan.renames.size > 0) {
      const before = this.autoRenames.get(file.path)?.renames ?? new Map<string, string>();
      this.autoRenames.set(file.path, { file, renames: composeRenames(before, plan.renames), text: next });
      this.auto.linksPending(file.path);
    } else if (waiting) {
      waiting.text = next;
    }
    void this.rememberTemplates(settings);
    return 'done';
  }

  /** Sends the renames of every note other than the active one to the links that point at it. */
  private leaveOtherNotes(): void {
    const active = this.app.workspace.getActiveFile()?.path;
    for (const path of this.auto.pendingPaths()) if (path !== active) this.auto.left(path);
  }

  /**
   * Rewrites links in other notes after automatic passes, in one batch: when
   * the note is left or has been idle a while. Only renames whose new heading
   * is still there and whose old one is gone are carried (`liveRenames`).
   */
  private async flushAutoLinks(path: string): Promise<void> {
    const pending = this.autoRenames.get(path);
    this.autoRenames.delete(path);
    if (!pending) return;
    const text = this.openText(pending.file.path) ?? pending.text;
    const renames = liveRenames(pending.renames, text);
    if (renames.size === 0) return;
    if (this.settings.updateLinks) {
      const { links, notes } = await this.updateLinksElsewhere(pending.file, renames);
      if (links > 0) new Notice(linksUpdated(links, notes));
    }
    this.extensions.emit('renumbered', {
      path: pending.file.path,
      text,
      kind: 'numbered',
      renames: new Map(renames),
      changed: renames.size,
      linksUpdated: this.settings.updateLinks,
    });
  }

  /** The text of a note open in an editor, which may be ahead of the disk. */
  private openText(path: string): string | null {
    for (const leaf of this.app.workspace.getLeavesOfType('markdown')) {
      const view = leaf.view;
      if (view instanceof MarkdownView && view.file?.path === path) return view.editor.getValue();
    }
    return null;
  }

  /**
   * Keeps the templates that were just written into a note, so that after
   * the template setting changes the old text is still recognised and
   * replaced rather than left in front of the new.
   */
  private async rememberTemplates(applied: NumberingSettings): Promise<void> {
    const before = this.settings.knownTemplates ?? [];
    const next = rememberTemplates(before, applied.topTemplate, applied.otherTemplate);
    if (next.join('\n') === before.join('\n')) return;
    this.settings.knownTemplates = next;
    await this.saveData(this.settings);
  }

  private resolves(path: string, sourcePath: string, target: TFile): boolean {
    return this.app.metadataCache.getFirstLinkpathDest(path, sourcePath) === target;
  }

  /**
   * Rewrites links into `target` from every note that links to it.
   *
   * The metadata cache says which notes link to the file at all; each of
   * them is then read afresh inside `vault.process`, and its links are
   * worked out from that text, so an edit never lands on a stale offset.
   */
  private async updateLinksElsewhere(
    target: TFile,
    renames: Map<string, string>,
  ): Promise<{ links: number; notes: number }> {
    let links = 0;
    let notes = 0;
    const resolved = this.app.metadataCache.resolvedLinks;
    for (const sourcePath of Object.keys(resolved)) {
      if (sourcePath === target.path || !resolved[sourcePath][target.path]) continue;
      const source = this.app.vault.getAbstractFileByPath(sourcePath);
      if (!(source instanceof TFile) || source.extension !== 'md') continue;

      let edits: Edit[] = [];
      await this.app.vault.process(source, (data) => {
        edits = retargetLinks(data, renames, (path) => path !== '' && this.resolves(path, sourcePath, target));
        return edits.length ? applyEdits(data, edits) : data;
      });
      if (edits.length) {
        links += edits.length;
        notes++;
      }
    }
    return { links, notes };
  }
}

/**
 * One live table of contents, drawn where its fenced block is. It draws
 * again when the note's headings change, which the metadata cache reports
 * with the note's new text, and when the settings change.
 */
class LiveContents extends MarkdownRenderChild {
  constructor(
    private plugin: SectionNumberingPlugin,
    containerEl: HTMLElement,
    private source: string,
    readonly sourcePath: string,
  ) {
    super(containerEl);
  }

  onload(): void {
    this.plugin.addLiveBlock(this);
    this.containerEl.addClass('section-numbering-contents');
    this.registerDomEvent(this.containerEl, 'click', (event) => {
      const link = (event.target as HTMLElement).closest('a.internal-link');
      if (!(link instanceof HTMLElement)) return;
      event.preventDefault();
      event.stopPropagation();
      const href = link.dataset.href;
      if (href) void this.plugin.app.workspace.openLinkText(href, this.sourcePath);
    });
    void this.refresh();
  }

  onunload(): void {
    this.plugin.removeLiveBlock(this);
  }

  /** Draws from the note as the editor has it, or as it is on disk. */
  async refresh(): Promise<void> {
    const view = this.plugin.app.workspace
      .getLeavesOfType('markdown')
      .map((leaf) => leaf.view)
      .find((v): v is MarkdownView => v instanceof MarkdownView && v.file?.path === this.sourcePath);
    if (view) {
      this.draw(view.editor.getValue());
      return;
    }
    const file = this.plugin.app.vault.getAbstractFileByPath(this.sourcePath);
    if (file instanceof TFile) this.draw(await this.plugin.app.vault.cachedRead(file));
  }

  draw(text: string): void {
    const el = this.containerEl;
    el.empty();
    const entries = this.plugin.liveEntries(text, this.source, this.sourcePath);
    if (entries.length === 0) {
      el.createDiv({ cls: 'section-numbering-contents-empty', text: t('contents.empty') });
      return;
    }
    // Nested lists, one level of nesting per heading level below the first.
    const root = el.createEl('ul');
    const stack: HTMLElement[] = [root];
    let lastItem: HTMLElement | null = null;
    for (const entry of entries) {
      while (stack.length - 1 < entry.depth) {
        const parent: HTMLElement = lastItem ?? stack[stack.length - 1].createEl('li');
        const list = parent.createEl('ul');
        stack.push(list);
        lastItem = null;
      }
      while (stack.length - 1 > entry.depth) stack.pop();
      lastItem = stack[stack.length - 1].createEl('li');
      const href = (entry.path ? entry.path.replace(/\.md$/, '') : '') + headingLink(entry.heading);
      lastItem.createEl('a', { cls: 'internal-link', text: entry.label, href, attr: { 'data-href': href } });
    }
  }
}

/** Stored rules come from disk, so only well-formed ones are kept. */
function cleanRules(stored: unknown): FolderRule[] {
  if (!Array.isArray(stored)) return [];
  const rules: FolderRule[] = [];
  for (const item of stored as unknown[]) {
    const rule = item as Partial<FolderRule> | null;
    if (!rule || typeof rule.folder !== 'string' || typeof rule.value !== 'string') continue;
    const show = rule.show === 'on' || rule.show === 'off' ? rule.show : 'inherit';
    rules.push({ folder: normalizeFolder(rule.folder), value: rule.value, show });
  }
  return rules;
}

type BatchMode = 'number' | 'remove';
interface BatchRow {
  file: TFile;
  headings: number;
}
interface BatchPreview {
  rows: BatchRow[];
  skipped: number;
}

/** What a folder batch would change, listed before anything is written. */
class BatchModal extends Modal {
  constructor(
    app: App,
    private plugin: SectionNumberingPlugin,
    private folder: TFolder,
    private mode: BatchMode,
    private preview: BatchPreview,
  ) {
    super(app);
  }

  onOpen(): void {
    const { contentEl, preview } = this;
    const name = this.folder.path === '/' ? '/' : this.folder.path;
    this.titleEl.setText(t(this.mode === 'number' ? 'batch.titleNumber' : 'batch.titleRemove', { folder: name }));
    if (preview.rows.length === 0) {
      contentEl.createEl('p', { text: t('batch.none') });
    } else {
      const total = preview.rows.reduce((sum, row) => sum + row.headings, 0);
      contentEl.createEl('p', { text: t('batch.summary', { notes: preview.rows.length, headings: total }) });
      const list = contentEl.createEl('ul', { cls: 'section-numbering-batch-list' });
      for (const row of preview.rows) list.createEl('li', { text: `${row.file.path} (${row.headings})` });
      contentEl.createEl('p', { text: t('batch.warning'), cls: 'setting-item-description' });
    }
    if (preview.skipped > 0) {
      contentEl.createEl('p', { text: t('batch.skipped', { count: preview.skipped }), cls: 'setting-item-description' });
    }
    const buttons = new Setting(contentEl);
    if (preview.rows.length > 0) {
      buttons.addButton((button) =>
        button
          .setButtonText(t('batch.apply'))
          .setCta()
          .onClick(() => {
            button.setDisabled(true);
            this.close();
            void this.plugin.applyBatch(preview.rows, this.mode);
          }),
      );
    }
    buttons.addButton((button) => button.setButtonText(t('batch.cancel')).onClick(() => this.close()));
  }

  onClose(): void {
    this.contentEl.empty();
  }
}

/** Picks one folder of the vault, the root included. */
class FolderPicker extends FuzzySuggestModal<TFolder> {
  constructor(app: App, private onPick: (folder: TFolder) => void) {
    super(app);
  }

  getItems(): TFolder[] {
    return this.app.vault.getAllLoadedFiles().filter((file): file is TFolder => file instanceof TFolder);
  }

  getItemText(folder: TFolder): string {
    return folder.path === '/' ? '/' : folder.path;
  }

  onChooseItem(folder: TFolder): void {
    this.onPick(folder);
  }
}

/** The folder rules: one row each, edited in place and saved as they change. */
class FolderRulesModal extends Modal {
  private timer: number | null = null;

  constructor(app: App, private plugin: SectionNumberingPlugin) {
    super(app);
  }

  onOpen(): void {
    this.titleEl.setText(t('folderRules.title'));
    this.draw();
  }

  onClose(): void {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.contentEl.empty();
  }

  private rules(): FolderRule[] {
    return this.plugin.settings.folderRules;
  }

  /** Saves the rules a moment after the last keystroke, so typing does not redraw every note each time. */
  private later(rules: FolderRule[]): void {
    this.plugin.settings.folderRules = rules;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.timer = null;
      void this.plugin.setFolderRules(this.plugin.settings.folderRules);
    }, 400);
  }

  private async now(rules: FolderRule[]): Promise<void> {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    await this.plugin.setFolderRules(rules);
    this.draw();
  }

  private draw(): void {
    const { contentEl } = this;
    contentEl.empty();
    const rules = this.rules();
    if (rules.length === 0) contentEl.createEl('p', { text: t('folderRules.empty'), cls: 'setting-item-description' });
    rules.forEach((rule, index) => {
      const row = new Setting(contentEl);
      const exists = rule.folder === '' || this.app.vault.getAbstractFileByPath(rule.folder) instanceof TFolder;
      row.setDesc(exists ? '' : `${rule.folder}: ${t('folderRules.missing')}`);
      row.addText((text) =>
        text
          .setPlaceholder('/')
          .setValue(rule.folder)
          .onChange((value) => {
            const next = rules.map((r, i) => (i === index ? { ...r, folder: normalizeFolder(value) } : r));
            this.later(next);
          }),
      );
      row.addExtraButton((button) =>
        button.setIcon('folder-search').setTooltip(t('folderRules.choose')).onClick(() => {
          new FolderPicker(this.app, (folder) => {
            const path = folder.path === '/' ? '' : folder.path;
            void this.now(rules.map((r, i) => (i === index ? { ...r, folder: path } : r)));
          }).open();
        }),
      );
      row.addText((text) =>
        text
          .setPlaceholder(t('folderRules.valuePlaceholder'))
          .setValue(rule.value)
          .onChange((value) => this.later(rules.map((r, i) => (i === index ? { ...r, value } : r)))),
      );
      row.addDropdown((dropdown) =>
        dropdown
          .addOptions({
            inherit: t('folderRules.show.inherit'),
            on: t('folderRules.show.on'),
            off: t('folderRules.show.off'),
          })
          .setValue(rule.show ?? 'inherit')
          .onChange((value) => {
            const show = value === 'on' || value === 'off' ? value : 'inherit';
            void this.now(rules.map((r, i) => (i === index ? { ...r, show } : r)));
          }),
      );
      row.addExtraButton((button) =>
        button.setIcon('arrow-up').setTooltip(t('folderRules.up')).setDisabled(index === 0).onClick(() => {
          const next = [...rules];
          [next[index - 1], next[index]] = [next[index], next[index - 1]];
          void this.now(next);
        }),
      );
      row.addExtraButton((button) =>
        button.setIcon('arrow-down').setTooltip(t('folderRules.down')).setDisabled(index === rules.length - 1).onClick(() => {
          const next = [...rules];
          [next[index + 1], next[index]] = [next[index], next[index + 1]];
          void this.now(next);
        }),
      );
      row.addExtraButton((button) =>
        button.setIcon('trash').setTooltip(t('folderRules.delete')).onClick(() => void this.now(rules.filter((_, i) => i !== index))),
      );
    });
    new Setting(contentEl).addButton((button) =>
      button.setButtonText(t('folderRules.add')).setCta().onClick(() => void this.now([...rules, { folder: '', value: '', show: 'inherit' }])),
    );
  }
}

/** The class of a number drawn in the Outline pane, besides `NUMBER_CLASS`. */
const OUTLINE_NUMBER_CLASS = 'section-numbering-outline-number';

/** One heading row of the Outline pane, as its own (undocumented) tree holds it. */
interface OutlineRow {
  innerEl: HTMLElement;
  heading: OutlineHeading;
}

interface Watched {
  root: HTMLElement;
  observer: MutationObserver;
  timer: number | null;
}

/**
 * The shown numbers in the core Outline pane.
 *
 * The pane is not a public API, so everything about it is checked before it
 * is used: a row's heading must say its line, level and text, and the
 * number is only drawn when the plugin's own reading of the note agrees on
 * all three. When the pane is not built the way expected, nothing is drawn.
 * The pane redraws its rows on its own; a MutationObserver on each pane's
 * content puts the numbers back, and is paused while they are written so it
 * never answers its own changes.
 */
class OutlineNumbers {
  private watched = new Map<View, Watched>();

  constructor(private plugin: SectionNumberingPlugin) {}

  private enabled(): boolean {
    const settings = this.plugin.settings;
    return settings.showInOutline && (settings.showNumbers || settings.folderRules.some((rule) => rule.show === 'on'));
  }

  /** Starts or stops watching every open Outline pane, and redraws their numbers soon. */
  sync(): void {
    const views = this.enabled() ? this.plugin.app.workspace.getLeavesOfType('outline').map((leaf) => leaf.view) : [];
    for (const view of [...this.watched.keys()]) if (!views.includes(view)) this.unwatch(view);
    for (const view of views) {
      if (!this.watched.has(view)) this.watch(view);
      this.schedule(view);
    }
  }

  /** Takes every drawn number out of the panes and stops watching them. */
  stop(): void {
    for (const view of [...this.watched.keys()]) this.unwatch(view);
  }

  private watch(view: View): void {
    const root = view instanceof ItemView ? view.contentEl : view.containerEl;
    const observer = new MutationObserver(() => this.schedule(view));
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    this.watched.set(view, { root, observer, timer: null });
  }

  private unwatch(view: View): void {
    const watched = this.watched.get(view);
    if (!watched) return;
    this.watched.delete(view);
    watched.observer.disconnect();
    if (watched.timer !== null) watched.root.win.clearTimeout(watched.timer);
    watched.root.querySelectorAll(`.${OUTLINE_NUMBER_CLASS}`).forEach((el) => el.remove());
  }

  /** Redraws one pane's numbers once its own redraw has settled. */
  private schedule(view: View): void {
    const watched = this.watched.get(view);
    if (!watched || watched.timer !== null) return;
    watched.timer = watched.root.win.setTimeout(() => {
      watched.timer = null;
      this.refresh(view).catch((error) => console.error('section-numbering: could not number the Outline', error));
    }, 50);
  }

  private async refresh(view: View): Promise<void> {
    const path = view.getState().file;
    if (typeof path !== 'string') return this.draw(view, []);
    const file = this.plugin.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile) || file.extension !== 'md') return this.draw(view, []);
    // The text on disk is what the metadata cache, and so the pane, was built from.
    const text = await this.plugin.app.vault.cachedRead(file);
    if (!this.watched.has(view) || view.getState().file !== path) return;
    const rows = outlineRows(view);
    if (!rows) return this.draw(view, []);
    const labels = outlineLabels(
      rows.map((row) => row.heading),
      this.plugin.numbersToShow(text, path),
    );
    this.draw(
      view,
      rows.map((row, i) => ({ el: row.innerEl, label: labels[i] })),
    );
  }

  /** Writes the labels, with the observer paused; rows not listed lose any number. */
  private draw(view: View, rows: Array<{ el: HTMLElement; label: string | null }>): void {
    const watched = this.watched.get(view);
    if (!watched) return;
    const { root, observer } = watched;
    observer.disconnect();
    try {
      const listed = new Set(rows.map((row) => row.el));
      root.querySelectorAll(`.${OUTLINE_NUMBER_CLASS}`).forEach((el) => {
        if (!el.parentElement || !listed.has(el.parentElement)) el.remove();
      });
      for (const { el, label } of rows) setOutlineLabel(el, label);
    } finally {
      observer.takeRecords();
      observer.observe(root, { childList: true, subtree: true, characterData: true });
    }
  }
}

/** Puts `label` in front of a row's text, or takes it away when null. Touches nothing that is already right. */
function setOutlineLabel(el: HTMLElement, label: string | null): void {
  const existing = Array.from(el.children).filter((child) => child.classList.contains(OUTLINE_NUMBER_CLASS));
  if (label !== null && existing.length === 1 && el.firstChild === existing[0] && existing[0].textContent === label) return;
  existing.forEach((child) => child.remove());
  if (label === null) return;
  const span = el.createSpan({ cls: [NUMBER_CLASS, OUTLINE_NUMBER_CLASS], text: label, attr: { 'aria-hidden': 'true' } });
  el.prepend(span);
}

/**
 * Every heading row of an Outline pane, collapsed ones and ones scrolled out
 * of view included, in the pane's order. Null when the pane is not built as
 * expected, so nothing is guessed.
 */
function outlineRows(view: View): OutlineRow[] | null {
  // Obsidian 1.4 keeps the rows under treeView.infinityScroll.rootEl; later
  // versions under tree.root.
  const internals = view as unknown as { tree?: unknown; treeView?: unknown };
  const root = internals.tree !== undefined
    ? field(internals.tree, 'root')
    : field(field(internals.treeView, 'infinityScroll'), 'rootEl');
  if (root === undefined) return null;
  const rows: OutlineRow[] = [];
  const walk = (node: unknown, depth: number): boolean => {
    if (depth > 6) return false;
    const children = field(field(node, 'vChildren'), '_children');
    if (!Array.isArray(children)) return false;
    for (const child of children) {
      const row = outlineRow(child);
      if (!row) return false;
      rows.push(row);
      if (!walk(child, depth + 1)) return false;
    }
    return true;
  };
  return walk(root, 0) ? rows : null;
}

function outlineRow(item: unknown): OutlineRow | null {
  const innerEl = field(item, 'innerEl');
  const heading = field(item, 'heading');
  const text = field(heading, 'heading');
  const level = field(heading, 'level');
  const line = field(field(field(heading, 'position'), 'start'), 'line');
  if (!isElement(innerEl) || typeof text !== 'string') return null;
  if (typeof level !== 'number' || typeof line !== 'number') return null;
  return { innerEl, heading: { line, level, text } };
}

/** `instanceof` that also holds for an element of a pop-out window. */
function isElement(value: unknown): value is HTMLElement {
  return typeof value === 'object' && value !== null && 'instanceOf' in value && (value as Node).instanceOf(HTMLElement);
}

function field(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[key] : undefined;
}

/** "Updated 3 links in 2 other notes.", worded for the numbers: a link is in a note, so there are never more notes than links. */
function linksUpdated(links: number, notes: number): string {
  if (links === 1) return t('notice.linksUpdated.one');
  return notes === 1 ? t('notice.linksUpdated.manyInOne', { links }) : t('notice.linksUpdated.manyInMany', { links, notes });
}

const styleOptions = (): Record<NumberStyle, string> => ({
  '1': '1, 2, 3',
  A: 'A, B, C',
  a: 'a, b, c',
  I: 'I, II, III',
  i: 'i, ii, iii',
  一: t('option.chineseNumerals'),
});

const separatorOptions = (): Record<Separator, string> => {
  const heading = t('option.headingExample');
  return {
    '.': `1.2. ${heading}`,
    ')': `1.2) ${heading}`,
    ':': `1.2: ${heading}`,
    ' —': `1.2 — ${heading}`,
    ' -': `1.2 - ${heading}`,
    '': `1.2 ${heading}`,
  };
};

const levelOptions = (): Record<string, string> => {
  const options: Record<string, string> = {};
  for (const level of LEVELS) options[String(level)] = t('option.level', { level });
  return options;
};

type SettingKey = Exclude<keyof SectionNumberingSettings, 'folderRules' | 'proHintShown'>;

interface SettingRow {
  key: SettingKey;
  name: string;
  desc: string;
  /** A dropdown's options, value to label; with no options this is a toggle, or a text box when `text` is set. */
  options?: Record<string, string>;
  /** A text box, with the text it shows when empty and the value it starts from. */
  text?: { placeholder: string; defaultValue: string };
}

/**
 * Every setting, described once. Both renderings below are built from this
 * table, so the declarative one and the pre-1.13 fallback cannot drift. It is
 * a function so the texts are looked up when the tab is drawn.
 */
function settingRows(): SettingRow[] {
  // The templates' own `{n}` is shown to the user as it is.
  const n = { n: '{n}' };
  return [
    { key: 'showNumbers', name: t('setting.showNumbers.name'), desc: t('setting.showNumbers.desc') },
    { key: 'followEmbeds', name: t('setting.followEmbeds.name'), desc: t('setting.followEmbeds.desc') },
    { key: 'showInOutline', name: t('setting.showInOutline.name'), desc: t('setting.showInOutline.desc') },
    { key: 'autoNumber', name: t('setting.autoNumber.name'), desc: t('setting.autoNumber.desc') },
    {
      key: 'firstLevel',
      name: t('setting.firstLevel.name'),
      desc: t('setting.firstLevel.desc'),
      options: { auto: t('option.automatic'), ...levelOptions() },
    },
    { key: 'maxLevel', name: t('setting.maxLevel.name'), desc: t('setting.maxLevel.desc'), options: levelOptions() },
    { key: 'topStyle', name: t('setting.topStyle.name'), desc: t('setting.topStyle.desc'), options: styleOptions() },
    { key: 'otherStyle', name: t('setting.otherStyle.name'), desc: t('setting.otherStyle.desc'), options: styleOptions() },
    { key: 'separator', name: t('setting.separator.name'), desc: t('setting.separator.desc'), options: separatorOptions() },
    {
      key: 'skipAnchor',
      name: t('setting.skipAnchor.name'),
      desc: t('setting.skipAnchor.desc'),
      text: { placeholder: '^skipped', defaultValue: '^skipped' },
    },
    {
      key: 'topTemplate',
      name: t('setting.topTemplate.name'),
      desc: t('setting.topTemplate.desc', n),
      text: { placeholder: DEFAULT_TEMPLATE, defaultValue: DEFAULT_TEMPLATE },
    },
    {
      key: 'otherTemplate',
      name: t('setting.otherTemplate.name'),
      desc: t('setting.otherTemplate.desc', n),
      text: { placeholder: DEFAULT_TEMPLATE, defaultValue: DEFAULT_TEMPLATE },
    },
    { key: 'readFrontMatter', name: t('setting.readFrontMatter.name'), desc: t('setting.readFrontMatter.desc') },
    { key: 'updateLinks', name: t('setting.updateLinks.name'), desc: t('setting.updateLinks.desc') },
    { key: 'proHints', name: t('setting.proHints.name'), desc: t('setting.proHints.desc') },
  ];
}

/** What a control shows: numbers as strings, the skip anchor with its `^`. */
function displayValue(key: string, value: unknown): unknown {
  if (key === 'skipAnchor') return value ? `^${(value as string)}` : '';
  return typeof value === 'number' ? String(value) : value;
}

/** Levels are stored as numbers, but a dropdown only deals in strings. */
function toStored(key: SettingKey, value: unknown): unknown {
  if ((key === 'firstLevel' || key === 'maxLevel') && value !== 'auto') return Number(value);
  return value;
}

class SectionNumberingSettingTab extends PluginSettingTab {
  constructor(app: App, private plugin: SectionNumberingPlugin) {
    super(app, plugin);
  }

  /**
   * The settings, described rather than drawn, so Obsidian 1.13 and later
   * renders them itself and finds them in the settings search. Older
   * versions do not know this method and call `display()` instead.
   */
  getSettingDefinitions(): SettingDefinitionItem[] {
    const rows: SettingDefinitionItem[] = settingRows().map((row) => ({
      name: row.name,
      desc: row.desc,
      control: row.text
        ? { type: 'text' as const, key: row.key, placeholder: row.text.placeholder, defaultValue: row.text.defaultValue }
        : row.options
        ? { type: 'dropdown' as const, key: row.key, options: row.options, defaultValue: String(DEFAULT_SETTINGS[row.key]) }
        : { type: 'toggle' as const, key: row.key, defaultValue: DEFAULT_SETTINGS[row.key] as boolean },
    }));
    rows.push({
      name: t('setting.folderRules.name'),
      desc: t('setting.folderRules.desc'),
      action: () => new FolderRulesModal(this.app, this.plugin).open(),
    });
    rows.push(...(moreDefinitions() as SettingDefinitionItem[]));
    return rows;
  }

  getControlValue(key: string): unknown {
    return displayValue(key, this.plugin.settings[key as SettingKey]);
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    if (key === 'skipAnchor') {
      // "^skipped" or "skipped"; anything that is not a block id is not taken.
      const id = (typeof value === 'string' ? value : '').trim().replace(/^\^/, '');
      if (id !== '' && !/^[\w-]+$/.test(id)) return;
      value = id;
    }
    if (key === 'topTemplate' || key === 'otherTemplate') {
      // Empty is the plain number; text with no single {n} is not a template yet, so it is not taken.
      const text = (typeof value === 'string' ? value : '').trim();
      value = text === '' ? DEFAULT_TEMPLATE : text;
      if (!isValidTemplate(value as string)) return;
    }
    Object.assign(this.plugin.settings, { [key]: toStored(key as SettingKey, value) });
    await this.plugin.saveSettings();
  }

  /** The pre-1.13 rendering; a current Obsidian never calls it. */
  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    for (const row of settingRows()) {
      const setting = new Setting(containerEl).setName(row.name).setDesc(row.desc);
      const current = this.getControlValue(row.key);
      if (row.options) {
        const options = row.options;
        setting.addDropdown((dropdown) => {
          dropdown
            .addOptions(options)
            .setValue(String(current))
            .onChange((value) => this.setControlValue(row.key, value));
        });
      } else if (row.text) {
        setting.addText((text) => {
          text
            .setPlaceholder(row.text?.placeholder ?? '')
            .setValue(String(current))
            .onChange((value) => this.setControlValue(row.key, value));
        });
      } else {
        setting.addToggle((toggle) => {
          toggle.setValue(current === true).onChange((value) => this.setControlValue(row.key, value));
        });
      }
    }

    new Setting(containerEl)
      .setName(t('setting.folderRules.name'))
      .setDesc(t('setting.folderRules.desc'))
      .addButton((button) => button.setButtonText(t('setting.folderRules.button')).onClick(() => new FolderRulesModal(this.app, this.plugin).open()));

    renderMore(containerEl, (el) => new Setting(el));
  }
}
