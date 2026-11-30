import assert from 'node:assert/strict';
import test from 'node:test';

import { findEmbeds, liveEntriesThrough, numbersThroughEmbeds, shapeOf } from '../src/embeds.ts';
import type { Resolve } from '../src/embeds.ts';
import { DEFAULT_NUMBERING, shownNumbers } from '../src/numbering.ts';

const S = DEFAULT_NUMBERING;

function vault(notes: Record<string, string>): Resolve {
  return (target) => {
    const path = target.endsWith('.md') ? target : target + '.md';
    return path in notes ? { path, shape: shapeOf(notes[path]) } : null;
  };
}

const lines = (r: ReturnType<typeof numbersThroughEmbeds>) => ({
  own: r.own.map((n) => n.number + n.heading.text),
  embeds: r.embeds.map((e) => e.numbers.map((n) => n.number + n.heading.text)),
});

test('finds embeds of notes and sections, not blocks, images in code or comments', () => {
  const text = ['![[a]]', '![[b#Part|alias]]', '![[c#^block]]', '`![[d]]`', '```', '![[e]]', '```', '%% ![[f]] %%', '![[g#One#Two]]'].join('\n');
  assert.deepEqual(findEmbeds(text), [
    { line: 0, target: 'a' },
    { line: 1, target: 'b', section: 'Part' },
    { line: 8, target: 'g', section: 'Two' },
  ]);
});

test("the issue's case: H1 and H2 in the main note, blocks with H3 embedded", () => {
  const main = '# Book\n## Part one\n![[one]]\n## Part two\n![[two]]\n';
  const notes = { 'one.md': '### Alpha\ntext\n### Beta\n', 'two.md': '### Gamma\n' };
  const r = numbersThroughEmbeds('main.md', shapeOf(main), S, vault(notes));
  assert.deepEqual(lines(r), {
    own: ['1. Book', '1.1. Part one', '1.2. Part two'],
    embeds: [['1.1.1. Alpha', '1.1.2. Beta'], ['1.2.1. Gamma']],
  });
});

test('headings after an embed carry on from what the embed brought', () => {
  const main = '## A\n![[x]]\n## B\n';
  const r = numbersThroughEmbeds('m.md', shapeOf(main), S, vault({ 'x.md': '## Inner\n' }));
  assert.deepEqual(lines(r), { own: ['1. A', '3. B'], embeds: [['2. Inner']] });
});

test('a note with no embeds numbers exactly as before', () => {
  const text = '# A\n## B\n### C\n## D\n';
  const r = numbersThroughEmbeds('m.md', shapeOf(text), S, vault({}));
  assert.deepEqual(r.own, shownNumbers(text, S));
  assert.deepEqual(r.embeds, []);
});

test('an embedded section brings only that section', () => {
  const main = '# T\n![[n#Two]]\n';
  const notes = { 'n.md': '## One\n### 1a\n## Two\n### 2a\n#### 2a-i\n## Three\n' };
  const r = numbersThroughEmbeds('m.md', shapeOf(main), S, vault(notes));
  assert.deepEqual(lines(r).embeds, [['1.1. Two', '1.1.1. 2a', '1.1.1.1. 2a-i']]);
});

test('nested embeds are followed, in order', () => {
  const main = '# T\n![[a]]\n## End\n';
  const notes = { 'a.md': '## A1\n![[b]]\n## A2\n', 'b.md': '### B1\n' };
  const r = numbersThroughEmbeds('m.md', shapeOf(main), S, vault(notes));
  assert.deepEqual(lines(r), {
    own: ['1. T', '1.3. End'],
    embeds: [['1.1. A1', '1.1.1. B1', '1.2. A2']],
  });
});

test('a cycle is cut and reported', () => {
  const notes = { 'a.md': '## A\n![[b]]\n', 'b.md': '## B\n![[a]]\n' };
  const r = numbersThroughEmbeds('a.md', shapeOf(notes['a.md']), S, vault(notes));
  assert.deepEqual(lines(r), { own: ['1. A'], embeds: [['2. B']] });
  assert.deepEqual(r.warnings, [{ kind: 'cycle', label: 'a.md' }]);
  const self = numbersThroughEmbeds('s.md', shapeOf('## S\n![[s]]\n'), S, vault({ 's.md': '## S\n![[s]]\n' }));
  assert.deepEqual(lines(self), { own: ['1. S'], embeds: [] });
});

test('a note embedded twice is not numbered and is reported', () => {
  const main = '# T\n![[x]]\n## M\n![[x]]\n![[y]]\n';
  const notes = { 'x.md': '## X\n', 'y.md': '## Y\n' };
  const r = numbersThroughEmbeds('m.md', shapeOf(main), S, vault(notes));
  assert.deepEqual(lines(r), { own: ['1. T', '1.1. M'], embeds: [['1.2. Y']] });
  assert.deepEqual(r.warnings, [{ kind: 'repeated', label: 'x' }]);
});

test('the same note twice through different parents counts as repeated', () => {
  const notes = { 'a.md': '## A\n![[c]]\n', 'b.md': '## B\n![[c]]\n', 'c.md': '### C\n' };
  const r = numbersThroughEmbeds('m.md', shapeOf('# T\n![[a]]\n![[b]]\n'), S, vault(notes));
  assert.deepEqual(r.warnings, [{ kind: 'repeated', label: 'c' }]);
  assert.deepEqual(lines(r).embeds.flat(), ['1.1. A', '1.2. B']);
});

test('different sections of one note are different embeds', () => {
  const notes = { 'n.md': '## P\n## Q\n' };
  const r = numbersThroughEmbeds('m.md', shapeOf('# T\n![[n#P]]\n![[n#Q]]\n'), S, vault(notes));
  assert.deepEqual(r.warnings, []);
  assert.deepEqual(lines(r).embeds, [['1.1. P'], ['1.2. Q']]);
});

test('embeds that resolve to nothing, or to a missing section, are ignored', () => {
  const r = numbersThroughEmbeds('m.md', shapeOf('# T\n![[pic.png]]\n![[n#Nope]]\n## U\n'), S, vault({ 'n.md': '## P\n' }));
  assert.deepEqual(lines(r), { own: ['1. T', '1.1. U'], embeds: [] });
});

test('written numbers anywhere mean nothing is drawn', () => {
  const r = numbersThroughEmbeds('m.md', shapeOf('# 1. T\n![[x]]\n'), S, vault({ 'x.md': '## X\n' }));
  assert.deepEqual(r.own, []);
  assert.deepEqual(r.embeds, []);
});

test('a note and a section of the same note do not share numbers', () => {
  const notes = { 'n.md': '## P\n## Q\n' };
  const r = numbersThroughEmbeds('m.md', shapeOf('# T\n![[n#Q]]\n![[n#P]]\n'), S, vault(notes));
  assert.deepEqual(lines(r).embeds, [['1.1. Q'], ['1.2. P']]);
});

test('the live contents list reads through embeds and names the note of embedded entries', () => {
  const notes = { 'one.md': '### Alpha\n### Beta\n' };
  const r = numbersThroughEmbeds('main.md', shapeOf('# Book\n## Part\n![[one]]\n'), S, vault(notes));
  const all = liveEntriesThrough(r, 'main.md', S, { depth: null, numbers: true });
  assert.deepEqual(
    all.map((e) => [e.depth, e.label, e.path]),
    [[0, '1. Book', undefined], [1, '1.1. Part', undefined], [2, '1.1.1. Alpha', 'one.md'], [2, '1.1.2. Beta', 'one.md']],
  );
  const two = liveEntriesThrough(r, 'main.md', S, { depth: 2, numbers: false });
  assert.deepEqual(two.map((e) => e.label), ['Book', 'Part']);
});
