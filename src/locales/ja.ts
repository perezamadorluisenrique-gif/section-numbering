import type { Messages } from '../i18n.ts';

const ja: Messages = {
  // Commands
  'command.toggleShownNumbers': '見出し番号を表示／非表示（ノートは変更しない）',
  'command.insertLiveContents': 'ライブ目次を挿入',
  'command.copyWithNumbers': '見出し番号付きでこのノートをコピー',
  'command.numberHeadings': 'このノートの見出しに番号を付ける',
  'command.removeNumbers': 'このノートの見出し番号を削除',
  'command.tableOfContents': '目次を挿入または更新',
  'command.saveToProperties': '番号付けの設定をこのノートのプロパティに保存',

  // Notices
  'notice.showingNumbers': '見出し番号を表示しています。ノートは変更されません。',
  'notice.hidingNumbers': '見出し番号を表示しなくなりました。',
  'notice.copied': '見出しに番号を付けたノートをコピーしました。ノート自体は変更されていません。',
  'setting.proHints.name': 'Pro のヒントを表示',
  'setting.proHints.desc': '役立つ場面で、Section Numbering Pro（有料）についての一行を、場所ごとに最大14日に1回だけ表示します。固定の文章で、通信も追跡もありません。',
  'proHint.export': 'Word や LaTeX に渡しますか？Section Numbering Pro は番号付きの Word・Pandoc・LaTeX ファイルを書き出し、複数のノートにまたがる相互参照も正しく保ちます。',
  'proHint.more': '詳しく見る',
  'proHint.off': '今後表示しない',
  'notice.clipboardFailed': 'クリップボードに書き込めませんでした。',
  'notice.contentsUpdated': '目次を更新しました。',
  'notice.contentsUpToDate': '目次は最新です。',
  'notice.contentsInserted': '目次を挿入しました。見出しに番号を付けると、目次も最新の状態に保たれます。',
  'notice.propertiesSaved': '番号付けの設定をこのノートのプロパティに保存しました。',
  'notice.propertiesSavedNotFollowed':
    '番号付けの設定をこのノートのプロパティに保存しました。「Follow Number Headings properties」がオンの間だけ有効です。',
  'notice.propertiesFailed': 'このノートのプロパティを書き込めませんでした。有効な YAML か確認してください。',
  'notice.noteOff': 'このノートのプロパティに "number headings: off" があるため、見出しは変更しませんでした。',
  'notice.claimed': '{owner} numbers this note, so its headings were left alone.',
  'notice.embedRepeated': '"{note}" is embedded more than once in this note, so its headings are not numbered.',
  'notice.embedCycle': 'An embed in this note leads back to a note already being read, so it was left out of the numbering.',
  'notice.unknownProfile': 'This note has "numbering profile: {profile}" in its properties and no active plugin handles it, so its headings were left alone.',
  'notice.nothingToChangeContentsUpdated': '変更が必要な見出しはありませんでした。目次を更新しました。',
  'notice.nothingToChange': '変更が必要な見出しはありませんでした。',
  'notice.numbered.one': '1 件の見出しに番号を付けました。',
  'notice.numbered.other': '{count} 件の見出しに番号を付けました。',
  'notice.removed.one': '1 件の見出しから番号を削除しました。',
  'notice.removed.other': '{count} 件の見出しから番号を削除しました。',
  'notice.linksUpdated.one': '他の 1 件のノートで 1 件のリンクを更新しました。',
  'notice.linksUpdated.manyInOne': '他の 1 件のノートで {links} 件のリンクを更新しました。',
  'notice.linksUpdated.manyInMany': '他の {notes} 件のノートで {links} 件のリンクを更新しました。',

  // The live table of contents
  'contents.empty': '一覧にする見出しはまだありません。',

  // Dropdown options
  'option.automatic': '自動',
  'option.level': '見出し {level}',
  'option.chineseNumerals': '一, 二, 三（漢数字）',
  'option.headingExample': '見出し',

  // Settings
  'setting.showNumbers.name': 'ノートを変更せずに番号を表示',
  'setting.showNumbers.desc':
    'ノートに書き込まずに、エディタとリーディングビューで見出しの前に番号を表示します。リンクは書き換えなしでそのまま機能します。見出しにすでに番号が書かれているノートや、プロパティに "number headings: off" があるノートは、そのままにします。',
  'setting.followEmbeds.name': '埋め込みノートをまたいで番号を付ける',
  'setting.followEmbeds.desc':
    '![[ノート]] や ![[ノート#セクション]] で埋め込んだノートをまたいで、表示上の番号を続けます。閲覧ビューとライブ目次に反映されます。表示のみで、ノートは変更されません。複数回埋め込まれたノートには番号を付けません。ノートを変更せずに番号を表示する設定が必要です。',
  'setting.showInOutline.name': 'アウトラインに番号を表示',
  'setting.showInOutline.desc':
    'ノートを変更せずに番号を表示しているとき、アウトラインのサイドバーの見出しの前にも番号を表示します。番号が本文に書かれているノートでは、アウトラインがもともと番号を表示するため、効果はありません。',
  'setting.autoNumber.name': '入力中に番号を最新に保つ',
  'setting.autoNumber.desc':
    '入力が止まると、すでに番号が書かれているノートを目次ごと番号付け直します。これは一度の「元に戻す」で取り消せる一つの操作です。ほかのノートのリンクは、そのノートを離れたときに更新されます。プロパティ number headings に auto を含むノートは、この設定がオフでも最新に保たれます。',
  'setting.firstLevel.name': '番号を付ける最初のレベル',
  'setting.firstLevel.desc':
    '単独の番号を付ける見出しのレベル。「自動」では、各ノートで最も浅い見出しを使います。それより浅い見出しには番号を付けず、カウントをやり直します。',
  'setting.maxLevel.name': '番号を付ける最後のレベル',
  'setting.maxLevel.desc': 'それより深い見出しはそのままにします。',
  'setting.topStyle.name': '最上位レベルの番号',
  'setting.topStyle.desc': '最初の番号の書き方。',
  'setting.otherStyle.name': '下位レベルの番号',
  'setting.otherStyle.desc': '2 つ目以降の各番号の書き方。',
  'setting.separator.name': '区切り文字',
  'setting.separator.desc':
    '番号の後ろに付ける文字。区切り文字なしの場合、"2024 in review" のようにすでに数字で始まる見出しは番号付き済みとみなされ、その数字が取り除かれます。',
  'setting.skipAnchor.name': 'スキップ用アンカー',
  'setting.skipAnchor.desc':
    '行末にこのブロック ID が付いた見出し（例: "## Preface ^skipped"）には番号を付けず、番号も消費しません。目次にも含まれません。空にするとスキップを無効にします。',
  'setting.topTemplate.name': '最上位レベルのテンプレート',
  'setting.topTemplate.desc':
    '最上位の見出しの番号まわりのテキスト。{n} が番号を表します: "Chapter {n}." なら "Chapter 1. Intro" になります。{n} の後ろのテキストは区切り文字の代わりになり、ない場合（"Chapter {n}"）は区切り文字が続きます。再度番号を付けると、以前のテンプレートで書かれたテキストが置き換えられます。',
  'setting.otherTemplate.name': '下位レベルのテンプレート',
  'setting.otherTemplate.desc': '最上位より下のすべての見出しに同様に適用されます。{n} は番号全体で、"Section {n}" なら "Section 1.2" になります。',
  'setting.readFrontMatter.name': 'Follow Number Headings properties',
  'setting.readFrontMatter.desc':
    'Number Headings プラグインが書き込む形式で、プロパティに "number headings" の項目があるノートは、その内容どおりに番号付けされます。"number headings: off" ならそのノートは変更しません。',
  'setting.updateLinks.name': '他のノートのリンクを更新',
  'setting.updateLinks.desc': '見出しの番号が変わったとき、保管庫内の残りのノートにあるそのリンクを書き換えて、リンクが機能し続けるようにします。このノート内のリンクは常に更新されます。',
  'command.addFolderRule': 'このノートのフォルダに番号付けルールを追加',
  'notice.folderOff': 'フォルダ {folder} のルールで番号付けがオフのため、このノートの見出しは変更しませんでした。',
  'setting.folderRules.name': 'フォルダルール',
  'setting.folderRules.desc': 'フォルダに独自の番号付けを設定します。ルールはノートの "number headings" プロパティと同じ書式です（A.1、_.1.1、off など）。最も深いフォルダが優先され、ノート自身のプロパティはどのルールよりも優先されます。',
  'setting.folderRules.button': 'ルールを編集',
  'folderRules.title': 'フォルダルール',
  'folderRules.empty': 'フォルダルールはまだありません。',
  'folderRules.add': 'ルールを追加',
  'folderRules.choose': 'フォルダを選択',
  'folderRules.valuePlaceholder': '番号付け（例: A.1 または off）',
  'folderRules.show.inherit': '画面上の番号: 設定に従う',
  'folderRules.show.on': '画面上の番号: オン',
  'folderRules.show.off': '画面上の番号: オフ',
  'folderRules.missing': 'フォルダが見つかりません',
  'folderRules.delete': 'ルールを削除',
  'folderRules.up': '上へ',
  'folderRules.down': '下へ',
  'command.numberFolder': 'フォルダ内の見出しに番号を付ける…',
  'command.removeFolder': 'フォルダ内の見出し番号を削除…',
  'batch.titleNumber': '{folder} の見出しに番号を付ける',
  'batch.titleRemove': '{folder} の見出し番号を削除',
  'batch.summary': '{notes} 件のノートが変更されます（見出し合計 {headings} 件）。',
  'batch.none': 'このフォルダに変更が必要なノートはありません。',
  'batch.skipped': '{count} 件のノートは対象外です。番号付けがオフか、別のプラグインが番号を付けています。',
  'batch.warning': 'ディスク上のファイルを変更し、1回の元に戻すでは戻せません。不安ならバックアップを取ってください。',
  'batch.apply': '適用',
  'batch.cancel': 'キャンセル',
  'batch.done': '{notes} 件のノートで {headings} 件の見出しを変更しました。',
};

export default ja;
