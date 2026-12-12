import type { Messages } from '../i18n.ts';

const ru: Messages = {
  // Commands
  'command.toggleShownNumbers': 'Показать или скрыть номера заголовков (без изменения заметок)',
  'command.insertLiveContents': 'Вставить динамическое оглавление',
  'command.copyWithNumbers': 'Скопировать эту заметку с номерами заголовков',
  'command.numberHeadings': 'Пронумеровать заголовки в этой заметке',
  'command.removeNumbers': 'Удалить номера заголовков в этой заметке',
  'command.tableOfContents': 'Вставить или обновить оглавление',
  'command.saveToProperties': 'Сохранить настройки нумерации в свойствах этой заметки',

  // Notices
  'notice.showingNumbers': 'Номера заголовков показаны. Ваши заметки не изменены.',
  'notice.hidingNumbers': 'Номера заголовков больше не показываются.',
  'notice.copied': 'Заметка скопирована с пронумерованными заголовками. Сама заметка не изменена.',
  'setting.proHints.name': 'Показывать подсказки о Pro',
  'setting.proHints.desc': 'Время от времени одна строка о Section Numbering Pro (платный) там, где она может пригодиться, не чаще одного раза в 14 дней для каждого места. Фиксированный текст: без сети и без отслеживания.',
  'proHint.export': 'Отправляете это в Word или LaTeX? Section Numbering Pro экспортирует нумерованные файлы Word, Pandoc и LaTeX и сохраняет верные перекрёстные ссылки между несколькими заметками.',
  'proHint.more': 'Подробнее',
  'proHint.off': 'Больше не показывать',
  'notice.clipboardFailed': 'Не удалось записать в буфер обмена.',
  'notice.contentsUpdated': 'Оглавление обновлено.',
  'notice.contentsUpToDate': 'Оглавление актуально.',
  'notice.contentsInserted': 'Оглавление вставлено. Нумерация заголовков поддерживает его актуальным.',
  'notice.propertiesSaved': 'Настройки нумерации сохранены в свойствах этой заметки.',
  'notice.propertiesSavedNotFollowed':
    'Настройки нумерации сохранены в свойствах этой заметки. Они действуют, только пока включено «Follow Number Headings properties».',
  'notice.propertiesFailed': 'Не удалось записать свойства этой заметки. Проверьте, что это корректный YAML.',
  'notice.noteOff': 'В свойствах этой заметки есть "number headings: off", поэтому её заголовки не тронуты.',
  'notice.claimed': '{owner} numbers this note, so its headings were left alone.',
  'notice.embedRepeated': '"{note}" is embedded more than once in this note, so its headings are not numbered.',
  'notice.embedCycle': 'An embed in this note leads back to a note already being read, so it was left out of the numbering.',
  'notice.unknownProfile': 'This note has "numbering profile: {profile}" in its properties and no active plugin handles it, so its headings were left alone.',
  'notice.nothingToChangeContentsUpdated': 'Ни один заголовок менять не потребовалось. Оглавление обновлено.',
  'notice.nothingToChange': 'Ни один заголовок менять не потребовалось.',
  'notice.numbered.one': 'Пронумерован 1 заголовок.',
  'notice.numbered.other': 'Пронумеровано заголовков: {count}.',
  'notice.removed.one': 'Номер удалён у 1 заголовка.',
  'notice.removed.other': 'Номера удалены у заголовков: {count}.',
  'notice.linksUpdated.one': 'Обновлена 1 ссылка в 1 другой заметке.',
  'notice.linksUpdated.manyInOne': 'Обновлено ссылок: {links}, в 1 другой заметке.',
  'notice.linksUpdated.manyInMany': 'Обновлено ссылок: {links}, в других заметках: {notes}.',

  // The live table of contents
  'contents.empty': 'Пока нет заголовков для списка.',

  // Dropdown options
  'option.automatic': 'Автоматически',
  'option.level': 'Заголовок {level}',
  'option.chineseNumerals': '一, 二, 三 (китайские)',
  'option.headingExample': 'Заголовок',

  // Settings
  'setting.showNumbers.name': 'Показывать номера, не изменяя заметки',
  'setting.showNumbers.desc':
    'Рисует номера перед заголовками в редакторе и в режиме просмотра, не записывая их в заметку. Ссылки продолжают работать, переписывать ничего не нужно. Заметка, у заголовков которой номера уже написаны, или в свойствах которой указано "number headings: off", остаётся как есть.',
  'setting.followEmbeds.name': 'Нумерация через встроенные заметки',
  'setting.followEmbeds.desc':
    'Продолжает показываемые номера через заметки, встроенные как ![[заметка]] или ![[заметка#Раздел]], в режиме чтения и в живом оглавлении. Только отображение: заметки не меняются. Заметка, встроенная больше одного раза, не нумеруется. Требуется показ номеров без изменения заметок.',
  'setting.showInOutline.name': 'Показывать номера в структуре',
  'setting.showInOutline.desc':
    'Если номера показываются без изменения заметок, показывает их и перед заголовками на боковой панели «Структура». Не действует на заметки, номера которых записаны в тексте: их структура и так показывает.',
  'setting.autoNumber.name': 'Обновлять номера во время набора',
  'setting.autoNumber.desc':
    'Когда вы делаете паузу в наборе, заметка, в которой уже записаны номера, перенумеровывается вместе с оглавлением за один шаг, который отменяется одним «Отменить». Ссылки в других заметках обновляются, когда вы уходите из заметки. Заметка, у которой свойство number headings содержит auto, обновляется, даже если этот параметр выключен.',
  'setting.firstLevel.name': 'Первый нумеруемый уровень',
  'setting.firstLevel.desc':
    'Уровень заголовков, получающий одиночный номер. «Автоматически» берёт самый верхний уровень заголовков в каждой заметке. Более высокие заголовки остаются без номеров и начинают счёт заново.',
  'setting.maxLevel.name': 'Последний нумеруемый уровень',
  'setting.maxLevel.desc': 'Более глубокие заголовки остаются как есть.',
  'setting.topStyle.name': 'Номера верхнего уровня',
  'setting.topStyle.desc': 'Как записывается первый номер.',
  'setting.otherStyle.name': 'Номера нижних уровней',
  'setting.otherStyle.desc': 'Как записывается каждый номер после первого.',
  'setting.separator.name': 'Разделитель',
  'setting.separator.desc':
    'Что стоит после номера. Без разделителя заголовок, который уже начинается с числа, например "2024 in review", считается пронумерованным и теряет его.',
  'setting.skipAnchor.name': 'Якорь пропуска',
  'setting.skipAnchor.desc':
    'Заголовок, строка которого заканчивается этим идентификатором блока, например "## Preface ^skipped", не нумеруется и не занимает номер. В оглавление он не попадает. Оставьте пустым, чтобы отключить пропуск.',
  'setting.topTemplate.name': 'Шаблон верхнего уровня',
  'setting.topTemplate.desc':
    'Текст вокруг номера заголовков верхнего уровня, где {n} — номер: "Chapter {n}." даёт "Chapter 1. Intro". Текст после {n} заменяет разделитель; если его нет ("Chapter {n}"), разделитель всё равно идёт следом. Повторная нумерация заменяет текст, записанный прежним шаблоном.',
  'setting.otherTemplate.name': 'Шаблон нижних уровней',
  'setting.otherTemplate.desc':
    'То же для каждого заголовка ниже верхнего уровня, где {n} — полный номер, например "Section {n}" для "Section 1.2".',
  'setting.readFrontMatter.name': 'Follow Number Headings properties',
  'setting.readFrontMatter.desc':
    'Заметка, в свойствах которой есть запись "number headings", в том виде, как её пишет плагин Number Headings, нумеруется так, как сказано в этой записи, а "number headings: off" оставляет заметку в покое.',
  'setting.updateLinks.name': 'Обновлять ссылки в других заметках',
  'setting.updateLinks.desc':
    'Когда заголовок получает новый номер, переписывает ссылки на него в остальном хранилище, чтобы они продолжали работать. Ссылки внутри самой заметки обновляются всегда.',
  'command.addFolderRule': 'Добавить правило нумерации для папки этой заметки',
  'notice.folderOff': 'Правило папки {folder} отключает нумерацию, поэтому заголовки этой заметки не тронуты.',
  'setting.folderRules.name': 'Правила для папок',
  'setting.folderRules.desc': 'Задайте папке собственную нумерацию. Правило записывается как свойство «number headings» заметки (A.1, _.1.1, off, ...). Побеждает самая глубокая папка, а свойство заметки сильнее любого правила.',
  'setting.folderRules.button': 'Изменить правила',
  'folderRules.title': 'Правила для папок',
  'folderRules.empty': 'Правил для папок пока нет.',
  'folderRules.add': 'Добавить правило',
  'folderRules.choose': 'Выбрать папку',
  'folderRules.valuePlaceholder': 'Нумерация, например A.1 или off',
  'folderRules.show.inherit': 'Номера на экране: по настройке',
  'folderRules.show.on': 'Номера на экране: вкл.',
  'folderRules.show.off': 'Номера на экране: выкл.',
  'folderRules.missing': 'папка не найдена',
  'folderRules.delete': 'Удалить правило',
  'folderRules.up': 'Вверх',
  'folderRules.down': 'Вниз',
  'command.numberFolder': 'Пронумеровать заголовки в папке…',
  'command.removeFolder': 'Убрать номера заголовков в папке…',
  'batch.titleNumber': 'Нумерация заголовков в {folder}',
  'batch.titleRemove': 'Удаление номеров заголовков в {folder}',
  'batch.summary': 'Изменится заметок: {notes} (заголовков всего: {headings}).',
  'batch.none': 'В этой папке нет заметок, которые нужно менять.',
  'batch.skipped': 'Не затронуто заметок: {count}. Для них нумерация отключена или их нумерует другой плагин.',
  'batch.warning': 'Файлы на диске изменятся, и одно отмена не вернёт их. Если сомневаетесь, сначала сделайте копию.',
  'batch.apply': 'Применить',
  'batch.cancel': 'Отмена',
  'batch.done': 'Изменено заголовков: {headings}, заметок: {notes}.',
};

export default ru;
