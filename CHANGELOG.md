# Changelog

The release workflow uses the section named after the version being released
as the release description, so every version needs one. `npm version <x.y.z>`
renames the `Unreleased` heading below to that version.

## 0.14.2

- Pro links (the Pro tip and "Pro and templates" in settings) open the Pro page in the shop.

## 0.14.1

- New README opening with a short demo, and a clearer description. The README no longer mentions a free trial of the Pro version, which does not exist.

## 0.14.0

- Optional, static Pro tip after Copy with numbers. Turn it off with Show Pro tips.

## 0.13.0

- **Number through embedded notes.** A new setting, off by default, carries the shown numbers through notes embedded with `![[note]]` or `![[note#Section]]`: the headings of the embedding note carry on past each embed, and the embedded headings get their numbers in place, in reading view and in the live table of contents (whose entries for embedded headings link to the embedded note). Display only: no note is written to. Embeds inside embeds are followed, a loop is cut, and a note embedded more than once is not numbered and a notice says so. The headings inside an embed are numbered in Live Preview and reading view.

## 0.12.0

- **Number a whole folder.** The new commands *Number headings in a folder…* and *Remove heading numbers in a folder…* list the notes that would change, then number (or strip) them all in one go, subfolders included. Each note keeps its own settings and table of contents, links to renumbered headings in the rest of the vault follow, and notes set to `off` or numbered by another plugin are left alone.

## 0.11.0

- **Keep numbers up to date as you write.** An opt-in setting renumbers a note that already has written numbers when typing pauses, with its table of contents and the links within the note, in one edit that one undo takes back; the caret stays where you are. Links in other notes follow in one batch when you leave the note or after a longer pause. `number headings: auto` (as Number Headings writes it) now turns this on for a note, even with the setting off. Notes that are `off`, numbered by another plugin, or shown without changing the note are never touched.

## 0.10.1

- Settings: a link to more plugins, the optional Pro versions and template vaults (opens a web page when clicked).

## 0.10.0

- New: an API for other plugins (`app.plugins.getPlugin('section-numbering').api`, version 1): a plugin can take over the notes it numbers and hear when a note is renumbered. See *For developers* in the README.
- A note with a `numbering profile` property that no active plugin handles is now left alone by every numbering command and by the shown numbers, with a notice that says why. `numbering profile: off` means no profile.

## 0.9.0

- New: **Folder rules.** Give a folder its own numbering, written like a note's `number headings` property (`A.1`, `_.1.1`, `off`, templates…). The deepest matching folder wins and a note's own property still wins over any rule. A rule can also turn the shown numbers on or off for its folder, and it follows the folder when you rename or move it.
- New command: **Add a numbering rule for this note's folder**.

## 0.8.2

- Heading numbers now show in the Outline on Obsidian 1.4 too.

## 0.8.1

- A heading inside an HTML comment (`<!--` … `-->` over several lines) is no longer numbered, so it no longer shifts the numbers of the headings you can see.
- With the separator set to none, a heading whose text starts with a dash (`# - Interlude`) keeps the dash when renumbered or when numbers are removed.
- Links inside code blocks in callouts or list items are no longer rewritten when the heading they name is renumbered.

## 0.8.0

- Interface available in 8 more languages (Simplified Chinese, Japanese, Korean, Spanish, German, French, Brazilian Portuguese and Russian), following Obsidian's language setting.

## 0.7.0

- **Numbers in the Outline.** While numbers are shown without changing notes, the core Outline sidebar shows the same numbers in front of each heading, with the same styles, templates and skipped headings, and keeps them up to date as you edit. A new setting, Show numbers in the Outline (on by default), turns this off. Notes are never changed.

## 0.6.0

- **Text around the number.** Two new settings, Top-level template and Lower-level template, write text such as `Chapter {n}.` or `第{n}章` around the number (`template-level-1` and `template-level-other` in a note's `number headings` property). Numbering again, removing numbers, the table of contents, shown numbers, copying with numbers and link rewriting all recognise that text, so it is never repeated, and changing a template replaces the old text.
- **More number styles.** Lowercase letters (`a`), lowercase Roman numerals (`i`) and Chinese numerals (`一`, 二, ... 十一, 二十一, 一百), also as `a`, `i` and `一` in the style of a `number headings` property.

## 0.5.0

- **Show numbers without changing the note.** A new setting, and the command *Show or hide heading numbers*, draw the outline numbers in front of your headings in the editor and in reading view without writing them into the note. They follow your edits as you type, use the same settings and `number headings` property as written numbers, and leave notes that already have written numbers alone. Nothing is rewritten, so no link can break.
- **Live table of contents.** *Insert live table of contents* adds a `section-contents` block that lists the note's headings as links, numbered like the headings, and updates itself whenever they change. Options: `depth: N` and `numbers: off`.
- **Copy this note with heading numbers.** Puts the note on the clipboard with the numbers written in, for pasting or exporting elsewhere, without changing it.

## 0.4.0

- **Skip individual headings.** A heading whose line ends with `^skipped` (the anchor Number Headings uses; change it in the settings or with `skip ^name` in a note's `number headings` property) is not numbered and takes no number, and a number it already had is removed. Its subheadings are still numbered, as in Number Headings. The anchor is never touched and links to the heading are left alone.
- **Table of contents.** It now leaves out skipped headings and the heading that carries its own anchor, such as `## Contents ^toc`.
- **Save numbering settings to this note's properties.** A new command writes the current settings into the note's `number headings` property, in the form the plugin reads back, keeping an existing `contents ^id`. This needs Obsidian 1.4.4 or later.

## 0.3.0

- **Table of contents.** The new command *Insert or update table of contents*
  writes a list of links to the headings after a `^toc` line. Numbering,
  renumbering or removing numbers updates it in the same edit, so its links
  keep working. A note with Number Headings' `contents ^id` property keeps its
  table of contents where it was.

## 0.2.0

- Notes numbered by the Number Headings plugin keep their own settings. A
  `number headings` property in a note's front matter (`first-level`, `max`,
  `start-at`, and a style such as `1.1`, `A.1` or `I.1` with an optional
  separator) now overrides the plugin's settings for that note, and
  `number headings: off` leaves the note alone. A new setting, **Follow
  Number Headings properties**, turns this off.
- New per-note option `start-at N` sets the first top-level number.

## 0.1.5

- A changelog-style note, where every heading starts with a version listed
  newest first (`## 2.0.1`, `## 2.0.0`, `## 1.9.0`), keeps its versions when
  numbered or when numbers are removed. They were taken for outline numbers
  and replaced, because every heading started with one. A numbered note
  whose sections were moved out of order is still renumbered as before.

## 0.1.4

- Both commands have an icon, so they show what they do instead of a
  question mark when added to the mobile toolbar (Settings → Mobile →
  Manage toolbar options).

## 0.1.3

- A heading that starts with a version or a decimal, such as `## 2.0
  migration`, no longer loses it when the note is numbered: it becomes
  `## 1.1. 2.0 migration`. A dotted number with no separator after it is now
  only replaced when every heading in the note is numbered, which is how a
  note numbered by the original Number Headings plugin looks. Removing
  numbers leaves such a version alone too.

## 0.1.2

- A link with an alias inside a table, written `[[Note#Heading\|alias]]` so
  the pipe does not end the cell, lost its backslash when the heading was
  renumbered, which split the table cell in two. The backslash now stays.

## 0.1.1

- Settings now turn up in Obsidian's settings search on 1.13 and later: the
  tab is described with the declarative settings API. The settings and what
  they do are unchanged.
- The source no longer relies on Node's type definitions for
  `String.prototype.trimEnd`, which the plugin review flagged as an unsafe
  call. The behaviour is identical.

## 0.1.0

First release.

- **Number headings in this note** numbers every heading as an outline
  (`1.`, `1.1.`, `1.2.`) and renumbers them after sections move or change
  level. Running it twice changes nothing the second time.
- **Remove heading numbers in this note** takes them off again.
- Links to a renumbered heading are rewritten so they keep working: wikilinks,
  embeds, Markdown links and nested heading paths, within the note and, unless
  switched off, in every other note that links to it. Links inside code are
  left alone.
- The headings and the links within the note change in a single edit, so one
  undo puts the note back.
- Settings for the first and last numbered level, arabic numbers, letters or
  Roman numerals, and the separator after the number.
