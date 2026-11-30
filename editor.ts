/**
 * Shown numbers in the editor: a widget in front of each heading's text, in
 * Live Preview and in source mode. The note's text is never changed.
 */

import { RangeSetBuilder } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, WidgetType } from '@codemirror/view';
import type { DecorationSet, ViewUpdate } from '@codemirror/view';

import type { ShownNumber } from './src/numbering.ts';

export const NUMBER_CLASS = 'section-numbering-number';

class NumberWidget extends WidgetType {
  constructor(private readonly number: string) {
    super();
  }

  eq(other: NumberWidget): boolean {
    return other.number === this.number;
  }

  toDOM(): HTMLElement {
    return createSpan({ cls: NUMBER_CLASS, text: this.number, attr: { 'aria-hidden': 'true' } });
  }
}

/**
 * `numbersFor` gives the numbers to show for a note's text, or none when
 * showing is off or the note asks to be left alone. `version` changes when
 * the settings do; the plugin then calls `workspace.updateOptions()`, which
 * reaches every editor, and the numbers are worked out again.
 */
export function shownNumbersExtension(numbersFor: (text: string, path: string) => ShownNumber[], version: () => number, pathOf: (view: EditorView) => string) {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      private seen: number;

      constructor(view: EditorView) {
        this.seen = version();
        this.decorations = this.build(view);
      }

      update(update: ViewUpdate) {
        if (update.docChanged || this.seen !== version()) {
          this.seen = version();
          this.decorations = this.build(update.view);
        }
      }

      build(view: EditorView): DecorationSet {
        const builder = new RangeSetBuilder<Decoration>();
        const length = view.state.doc.length;
        const path = pathOf(view);
        for (const { heading, number } of numbersFor(view.state.doc.toString(), path)) {
          if (heading.from > length) break;
          builder.add(heading.from, heading.from, Decoration.widget({ widget: new NumberWidget(number), side: -1 }));
        }
        return builder.finish();
      }
    },
    { decorations: (plugin) => plugin.decorations },
  );
}

/**
 * Calls `apply` whenever the editor's DOM may have gained an embed or its
 * headings, which Obsidian draws after the fact, and when the note or the
 * settings change. `apply` must be safe to repeat: it runs again on the
 * changes it makes itself, and stops when it changes nothing.
 */
export function embedHostsExtension(apply: (view: EditorView) => void, version: () => number) {
  return ViewPlugin.fromClass(
    class {
      private timer: number | null = null;
      private seen = version();
      private readonly observer: MutationObserver;

      constructor(private readonly view: EditorView) {
        this.observer = new MutationObserver(() => this.schedule());
        this.observer.observe(view.contentDOM, { childList: true, subtree: true });
        this.schedule();
      }

      update(update: ViewUpdate) {
        if (update.docChanged || update.viewportChanged || this.seen !== version()) {
          this.seen = version();
          this.schedule();
        }
      }

      schedule() {
        if (this.timer !== null) return;
        this.timer = window.setTimeout(() => {
          this.timer = null;
          apply(this.view);
        }, 60);
      }

      destroy() {
        this.observer.disconnect();
        if (this.timer !== null) window.clearTimeout(this.timer);
      }
    },
  );
}
