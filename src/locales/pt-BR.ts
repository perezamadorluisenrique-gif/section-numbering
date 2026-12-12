import type { Messages } from '../i18n.ts';

const ptBR: Messages = {
  // Commands
  'command.toggleShownNumbers': 'Mostrar ou ocultar a numeração dos títulos (sem alterar as notas)',
  'command.insertLiveContents': 'Inserir índice dinâmico',
  'command.copyWithNumbers': 'Copiar esta nota com a numeração dos títulos',
  'command.numberHeadings': 'Numerar os títulos desta nota',
  'command.removeNumbers': 'Remover a numeração dos títulos desta nota',
  'command.tableOfContents': 'Inserir ou atualizar o índice',
  'command.saveToProperties': 'Salvar as configurações de numeração nas propriedades desta nota',

  // Notices
  'notice.showingNumbers': 'Mostrando a numeração dos títulos. Suas notas não foram alteradas.',
  'notice.hidingNumbers': 'A numeração dos títulos não é mais mostrada.',
  'notice.copied': 'A nota foi copiada com os títulos numerados. A nota em si não foi alterada.',
  'setting.proHints.name': 'Mostrar dicas Pro',
  'setting.proHints.desc': 'De vez em quando, uma linha sobre o Section Numbering Pro (pago) bem onde ajudaria, no máximo uma vez a cada 14 dias por lugar. Texto fixo: sem rede e sem rastreamento.',
  'proHint.export': 'Vai enviar isto para o Word ou LaTeX? O Section Numbering Pro exporta arquivos numerados do Word, Pandoc e LaTeX e mantém as referências cruzadas corretas entre várias notas.',
  'proHint.more': 'Saiba mais',
  'proHint.off': 'Não mostrar novamente',
  'notice.clipboardFailed': 'Não foi possível escrever na área de transferência.',
  'notice.contentsUpdated': 'Índice atualizado.',
  'notice.contentsUpToDate': 'O índice está atualizado.',
  'notice.contentsInserted': 'Índice inserido. Numerar os títulos o mantém atualizado.',
  'notice.propertiesSaved': 'Configurações de numeração salvas nas propriedades desta nota.',
  'notice.propertiesSavedNotFollowed':
    'Configurações de numeração salvas nas propriedades desta nota. Elas só valem enquanto "Follow Number Headings properties" estiver ativado.',
  'notice.propertiesFailed': 'Não foi possível escrever as propriedades desta nota. Verifique se são YAML válido.',
  'notice.noteOff': 'Esta nota tem "number headings: off" nas propriedades, então seus títulos foram deixados como estavam.',
  'notice.claimed': '{owner} numbers this note, so its headings were left alone.',
  'notice.embedRepeated': '"{note}" is embedded more than once in this note, so its headings are not numbered.',
  'notice.embedCycle': 'An embed in this note leads back to a note already being read, so it was left out of the numbering.',
  'notice.unknownProfile': 'This note has "numbering profile: {profile}" in its properties and no active plugin handles it, so its headings were left alone.',
  'notice.nothingToChangeContentsUpdated': 'Nenhum título precisou de alteração. Índice atualizado.',
  'notice.nothingToChange': 'Nenhum título precisou de alteração.',
  'notice.numbered.one': '1 título numerado.',
  'notice.numbered.other': '{count} títulos numerados.',
  'notice.removed.one': 'Numeração removida de 1 título.',
  'notice.removed.other': 'Numeração removida de {count} títulos.',
  'notice.linksUpdated.one': '1 link atualizado em 1 outra nota.',
  'notice.linksUpdated.manyInOne': '{links} links atualizados em 1 outra nota.',
  'notice.linksUpdated.manyInMany': '{links} links atualizados em {notes} outras notas.',

  // The live table of contents
  'contents.empty': 'Ainda não há títulos para listar.',

  // Dropdown options
  'option.automatic': 'Automático',
  'option.level': 'Título {level}',
  'option.chineseNumerals': '一, 二, 三 (chinês)',
  'option.headingExample': 'Título',

  // Settings
  'setting.showNumbers.name': 'Mostrar números sem alterar as notas',
  'setting.showNumbers.desc':
    'Desenha os números na frente dos títulos, no editor e na visualização de leitura, sem escrevê-los na nota. Os links continuam funcionando sem nada para reescrever. Uma nota cujos títulos já têm números escritos, ou cujas propriedades dizem "number headings: off", fica como está.',
  'setting.followEmbeds.name': 'Numerar através de notas incorporadas',
  'setting.followEmbeds.desc':
    'Continua os números exibidos através das notas incorporadas com ![[nota]] ou ![[nota#Seção]], na leitura e no sumário dinâmico. Apenas exibição: nenhuma nota é alterada. Uma nota incorporada mais de uma vez não é numerada. Requer exibir os números sem alterar as notas.',
  'setting.showInOutline.name': 'Mostrar números no Sumário',
  'setting.showInOutline.desc':
    'Quando os números são mostrados sem alterar as notas, também os mostra na frente dos títulos na barra lateral do Sumário. Não tem efeito em notas cujos números estão escritos no texto, que o Sumário já mostra.',
  'setting.autoNumber.name': 'Manter os números atualizados enquanto você escreve',
  'setting.autoNumber.desc':
    'Quando você pausa a digitação, uma nota que já tem números escritos é renumerada, com o sumário, em um único passo que um só desfazer reverte. Os links em outras notas acompanham quando você sai da nota. Uma nota cuja propriedade number headings inclui auto é mantida atualizada mesmo com isto desativado.',
  'setting.firstLevel.name': 'Primeiro nível numerado',
  'setting.firstLevel.desc':
    'O nível de título que recebe um único número. Automático usa o título de nível mais alto de cada nota. Títulos de nível mais alto ficam sem número e reiniciam a contagem.',
  'setting.maxLevel.name': 'Último nível numerado',
  'setting.maxLevel.desc': 'Títulos mais profundos são deixados como estão.',
  'setting.topStyle.name': 'Números do nível superior',
  'setting.topStyle.desc': 'Como o primeiro número é escrito.',
  'setting.otherStyle.name': 'Números dos níveis inferiores',
  'setting.otherStyle.desc': 'Como cada número depois do primeiro é escrito.',
  'setting.separator.name': 'Separador',
  'setting.separator.desc':
    'O que vem depois do número. Sem separador, um título que já começa com um número, como "2024 in review", é tomado como numerado e o perde.',
  'setting.skipAnchor.name': 'Âncora para ignorar',
  'setting.skipAnchor.desc':
    'Um título cuja linha termina com este id de bloco, como "## Preface ^skipped", não é numerado e não ocupa número. Fica fora do índice. Deixe vazio para desativar a omissão.',
  'setting.topTemplate.name': 'Modelo do nível superior',
  'setting.topTemplate.desc':
    'Texto em volta do número dos títulos de nível superior, com {n} para o número: "Chapter {n}." resulta em "Chapter 1. Intro". O texto depois de {n} substitui o separador; sem ele ("Chapter {n}"), o separador continua depois. Numerar de novo substitui o texto escrito por um modelo anterior.',
  'setting.otherTemplate.name': 'Modelo dos níveis inferiores',
  'setting.otherTemplate.desc':
    'O mesmo para cada título abaixo do nível superior, onde {n} é o número inteiro, como em "Section {n}" para "Section 1.2".',
  'setting.readFrontMatter.name': 'Follow Number Headings properties',
  'setting.readFrontMatter.desc':
    'Uma nota cujas propriedades têm uma entrada "number headings", como o plugin Number Headings a escreve, é numerada do jeito que essa entrada diz, e "number headings: off" deixa a nota em paz.',
  'setting.updateLinks.name': 'Atualizar links em outras notas',
  'setting.updateLinks.desc':
    'Quando um título é renumerado, reescreve os links para ele no restante do cofre para que continuem funcionando. Os links dentro da própria nota são sempre atualizados.',
  'command.addFolderRule': 'Adicionar uma regra de numeração para a pasta desta nota',
  'notice.folderOff': 'A regra da pasta {folder} desativa a numeração, então os títulos desta nota foram deixados como estavam.',
  'setting.folderRules.name': 'Regras por pasta',
  'setting.folderRules.desc': 'Dê a uma pasta a sua própria numeração. Uma regra é escrita como a propriedade "number headings" de uma nota (A.1, _.1.1, off, ...). Vence a pasta mais profunda, e a propriedade da nota vence qualquer regra.',
  'setting.folderRules.button': 'Editar regras',
  'folderRules.title': 'Regras por pasta',
  'folderRules.empty': 'Ainda não há regras por pasta.',
  'folderRules.add': 'Adicionar regra',
  'folderRules.choose': 'Escolher pasta',
  'folderRules.valuePlaceholder': 'Numeração, p. ex. A.1 ou off',
  'folderRules.show.inherit': 'Números na tela: conforme o ajuste',
  'folderRules.show.on': 'Números na tela: ligados',
  'folderRules.show.off': 'Números na tela: desligados',
  'folderRules.missing': 'pasta não encontrada',
  'folderRules.delete': 'Excluir regra',
  'folderRules.up': 'Subir',
  'folderRules.down': 'Descer',
  'command.numberFolder': 'Numerar os títulos de uma pasta…',
  'command.removeFolder': 'Remover os números dos títulos de uma pasta…',
  'batch.titleNumber': 'Numerar títulos em {folder}',
  'batch.titleRemove': 'Remover números de títulos em {folder}',
  'batch.summary': '{notes} notas seriam alteradas ({headings} títulos no total).',
  'batch.none': 'Nenhuma nota desta pasta precisa de alteração.',
  'batch.skipped': '{count} notas ficam como estão: a numeração está desativada para elas, ou outro plugin as numera.',
  'batch.warning': 'Isto altera os arquivos no disco, e um único desfazer não o reverte. Faça um backup antes se tiver dúvida.',
  'batch.apply': 'Aplicar',
  'batch.cancel': 'Cancelar',
  'batch.done': '{headings} títulos alterados em {notes} notas.',
};

export default ptBR;
