'use strict';

/*
 * Fonte única do modelo de planilha formatado.
 *
 * Este arquivo é usado em dois lugares, para o modelo nunca divergir:
 * - no navegador, como script clássico carregado antes do app.js
 *   (script clássico, e não módulo ES, para o jogo continuar abrindo
 *   direto do arquivo, via file://, e offline pelo service worker),
 *   para o botão "Baixar modelo de planilha" funcionar até offline;
 * - na função serverless api/modelo.js, que importa este arquivo e
 *   hospeda o mesmo .xlsx em /api/modelo para o botão "Criar uma
 *   planilha nova" abrir no visualizador do Google com nome padrão
 *   e estrutura pronta.
 *
 * Nos dois casos a API fica em globalThis.CaboTemplateModel.
 *
 * Não há arquivo .xlsx binário no repositório: os bytes são gerados
 * em memória, de forma determinística, nos dois caminhos.
 */

const TEMPLATE_DEFAULT_FILENAME = 'Banco de Perguntas — Cabo de Guerra das Palavras.xlsx';

/* ============================================================
   Modelo de planilha formatado (.xlsx gerado em memória)

   Um CSV não guarda largura de coluna nem formatação e, sem BOM,
   o Excel abre os acentos quebrados — assusta quem abre pela
   primeira vez. Por isso o botão "Baixar modelo de planilha"
   gera um .xlsx de verdade (OOXML: ZIP sem compressão com
   as partes XML), sem biblioteca externa e sem arquivo binário
   no repositório. Funciona offline, pois é só JavaScript.

   A aba "Perguntas" vem primeiro (é a que o jogo lê por padrão)
   e a aba "Como usar" explica tudo em linguagem simples.
   Os cabeçalhos amigáveis ("Alternativa A", "Resposta correta",
   "Explicação"...) são aceitos pelo parser via HEADER_ALIASES,
   assim como os antigos (alternativa_a, resposta_correta...).
   ============================================================ */

const TEMPLATE_HEADERS = [
  'Banco', 'Tema', 'Turma', 'Dificuldade', 'Pergunta', 'Tipo',
  'Alternativa A', 'Alternativa B', 'Alternativa C', 'Alternativa D',
  'Resposta correta', 'Explicação'
];

const TEMPLATE_ROWS = [
  ['Animais em inglês', 'Animais em inglês', '4º ao 5º ano', 'facil', "Como se diz 'cachorro' em inglês?", 'multipla_escolha', 'Dog', 'Cat', 'Bird', 'Fish', 'A', "Cachorro em inglês é 'dog'. Exemplo: It is a dog."],
  ['Animais em inglês', 'Animais em inglês', '4º ao 5º ano', 'facil', "Como se diz 'gato' em inglês?", 'multipla_escolha', 'Horse', 'Cat', 'Cow', 'Duck', 'Cat', "Gato em inglês é 'cat'. Exemplo: It is a cat."],
  ['Animais em inglês', 'Animais em inglês', '4º ao 5º ano', 'facil', "'Horse' significa cavalo.", 'verdadeiro_falso', '', '', '', '', 'Verdadeiro', "Sim! 'Horse' é cavalo em inglês."],
  ['Animais em inglês', 'Animais em inglês', '4º ao 5º ano', 'facil', "Como se diz 'vaca' em inglês?", 'multipla_escolha', 'Goat', 'Rabbit', 'Cow', 'Mouse', 'C', "Vaca em inglês é 'cow'."],
  ['Animais em inglês', 'Animais em inglês', '4º ao 5º ano', 'facil', "Como se diz 'pato' em inglês?", 'multipla_escolha', 'Duck', 'Chicken', 'Frog', 'Snake', 'Duck', "Pato em inglês é 'duck'."],
  ['Animais em inglês', 'Animais em inglês', '4º ao 5º ano', 'facil', "'Mouse' significa elefante.", 'verdadeiro_falso', '', '', '', '', 'Falso', "Não: 'mouse' é rato. Elefante é 'elephant'."],
  ['Animais em inglês', 'Animais em inglês', '4º ao 5º ano', 'facil', "Como se diz 'coelho' em inglês?", 'multipla_escolha', 'Bear', 'Wolf', 'Rabbit', 'Fox', 'C', "Coelho em inglês é 'rabbit'."],
  ['Animais em inglês', 'Animais em inglês', '4º ao 5º ano', 'facil', "Como se diz 'leão' em inglês?", 'multipla_escolha', 'Tiger', 'Lion', 'Zebra', 'Giraffe', 'Lion', "Leão em inglês é 'lion', o rei da selva."],
  ['Frutas e comidas em inglês', 'Frutas e comidas em inglês', '4º ao 5º ano', 'facil', "Como se diz 'maçã' em inglês?", 'multipla_escolha', 'Apple', 'Banana', 'Orange', 'Lemon', 'A', "Maçã em inglês é 'apple'."],
  ['Frutas e comidas em inglês', 'Frutas e comidas em inglês', '4º ao 5º ano', 'facil', "Como se diz 'laranja' (a fruta) em inglês?", 'multipla_escolha', 'Grape', 'Orange', 'Peach', 'Pear', 'Orange', "Laranja em inglês é 'orange', igual ao nome da cor."],
  ['Frutas e comidas em inglês', 'Frutas e comidas em inglês', '4º ao 5º ano', 'facil', "'Banana' em inglês também é banana.", 'verdadeiro_falso', '', '', '', '', 'Verdadeiro', 'Isso mesmo: banana se escreve igual em inglês, só muda a pronúncia.'],
  ['Frutas e comidas em inglês', 'Frutas e comidas em inglês', '4º ao 5º ano', 'facil', "Como se diz 'morango' em inglês?", 'multipla_escolha', 'Cherry', 'Strawberry', 'Watermelon', 'Pineapple', 'B', "Morango em inglês é 'strawberry'."],
  ['Frutas e comidas em inglês', 'Frutas e comidas em inglês', '4º ao 5º ano', 'facil', "Como se diz 'pão' em inglês?", 'multipla_escolha', 'Cake', 'Bread', 'Cheese', 'Butter', 'Bread', "Pão em inglês é 'bread'."],
  ['Frutas e comidas em inglês', 'Frutas e comidas em inglês', '4º ao 5º ano', 'facil', "Como se diz 'leite' em inglês?", 'multipla_escolha', 'Water', 'Juice', 'Milk', 'Coffee', 'C', "Leite em inglês é 'milk'."],
  ['Frutas e comidas em inglês', 'Frutas e comidas em inglês', '4º ao 5º ano', 'facil', "'Egg' significa queijo.", 'verdadeiro_falso', '', '', '', '', 'Falso', "Não: 'egg' é ovo. Queijo é 'cheese'."],
  ['Frutas e comidas em inglês', 'Frutas e comidas em inglês', '4º ao 5º ano', 'facil', "Como se diz 'uva' em inglês?", 'multipla_escolha', 'Grape', 'Lemon', 'Mango', 'Apple', 'Grape', "Uva em inglês é 'grape'."]
];

/* Linhas da aba "Como usar": [rótulo, texto]. A primeira é o título. */
const TEMPLATE_HELP_ROWS = [
  ['Como usar este modelo', ''],
  ['Para que serve', 'Esta planilha vira o banco de perguntas do jogo Cabo de Guerra das Palavras. Você preenche as perguntas aqui, envia para o Google Sheets uma vez e depois joga em sala até sem internet. Os exemplos da aba Perguntas podem ser editados ou apagados à vontade.'],
  ['Aba Perguntas', 'É a primeira aba e a que o jogo lê. Não apague a primeira linha (os nomes das colunas) e mantenha esta aba em primeiro lugar. Cada linha abaixo do cabeçalho é uma pergunta.'],
  ['Banco', 'Nome do conjunto de perguntas, por exemplo "Animais em inglês". Linhas com nomes diferentes nesta coluna viram bancos separados no jogo.'],
  ['Tema', 'Assunto da partida, por exemplo "Animais em inglês". Aparece como título quando o banco é jogado.'],
  ['Turma', 'Turma ou faixa etária, em texto livre (exemplo: 4º ao 5º ano). Pode deixar em branco.'],
  ['Dificuldade', 'Escolha na listinha: facil, medio ou dificil.'],
  ['Pergunta', 'O enunciado que aparece na tela. Esta coluna é obrigatória.'],
  ['Tipo', 'Escolha na listinha: multipla_escolha (com alternativas) ou verdadeiro_falso (a turma decide se a frase é verdadeira ou falsa).'],
  ['Alternativa A a D', 'As opções de resposta da múltipla escolha — preencha pelo menos duas. No verdadeiro/falso, deixe as quatro em branco.'],
  ['Resposta correta', 'Na múltipla escolha, a letra da alternativa certa (A, B, C ou D) ou o texto exato dela. No verdadeiro/falso, escreva Verdadeiro ou Falso. Esta coluna é obrigatória.'],
  ['Explicação', 'Frase curta mostrada depois da rodada, para revisar com a turma. Exemplo: "Cachorro em inglês é \'dog\'."'],
  ['Adicionar perguntas', 'É só continuar escrevendo nas linhas seguintes, uma pergunta por linha. As colunas Dificuldade, Tipo e Resposta correta têm listinha para escolher, mas você também pode digitar. Linhas em branco são ignoradas pelo jogo.'],
  ['Enviar para o Google Sheets', 'Se você abriu este modelo pelo botão "Criar uma planilha nova" do jogo e escolheu abrir com o Planilhas Google, ele já ficou salvo no seu Drive — é só preencher. Se baixou o arquivo, Opção 1: salve este arquivo e, no Google Drive, clique em Novo → Fazer upload, depois abra o arquivo e escolha abrir com o Planilhas Google. Opção 2: crie uma planilha nova no Google Sheets e use Arquivo → Importar para trazer este modelo.'],
  ['Compartilhar', 'Na planilha do Google Sheets, clique em Compartilhar e mude o acesso geral para "Qualquer pessoa com o link", na função Leitor. Sem isso o jogo não consegue baixar as perguntas.'],
  ['Conectar no jogo', 'Copie o link da planilha, volte ao jogo (com internet), cole o link em Configurações da planilha e clique em "Baixar e salvar para jogar offline". Deixe a sincronização automática ligada para as mudanças chegarem sozinhas quando houver internet.'],
  ['Atenção', 'Quem tiver o link da planilha consegue ver as perguntas e as respostas. Compartilhe só com quem deve ver e nunca coloque dados pessoais de alunos na planilha.']
];

function xmlEscape(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function utf8Bytes(text) {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text);
  const encoded = unescape(encodeURIComponent(text));
  const bytes = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i++) bytes[i] = encoded.charCodeAt(i);
  return bytes;
}

const CRC32_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c;
  }
  return table;
})();

function crc32(bytes) {
  let crc = -1;
  for (let i = 0; i < bytes.length; i++) {
    crc = (crc >>> 8) ^ CRC32_TABLE[(crc ^ bytes[i]) & 0xFF];
  }
  return (crc ^ -1) >>> 0;
}

/* ZIP mínimo, sem compressão (método "stored"): suficiente para o XLSX. */
function zipStore(files) {
  const chunks = [];
  const central = [];
  let offset = 0;
  const dosDate = ((2024 - 1980) << 9) | (1 << 5) | 1; // 2024-01-01
  const dosTime = 0;

  function u16(value) { return [value & 0xFF, (value >>> 8) & 0xFF]; }
  function u32(value) {
    return [value & 0xFF, (value >>> 8) & 0xFF, (value >>> 16) & 0xFF, (value >>> 24) & 0xFF];
  }

  files.forEach((file) => {
    const nameBytes = utf8Bytes(file.name);
    const data = utf8Bytes(file.text);
    const crc = crc32(data);

    const local = new Uint8Array([].concat(
      u32(0x04034B50), u16(20), u16(0x0800), u16(0), u16(dosTime), u16(dosDate),
      u32(crc), u32(data.length), u32(data.length),
      u16(nameBytes.length), u16(0)
    ));
    chunks.push(local, nameBytes, data);

    const centralHeader = new Uint8Array([].concat(
      u32(0x02014B50), u16(20), u16(20), u16(0x0800), u16(0), u16(dosTime), u16(dosDate),
      u32(crc), u32(data.length), u32(data.length),
      u16(nameBytes.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset)
    ));
    central.push(centralHeader, nameBytes);
    offset += local.length + nameBytes.length + data.length;
  });

  let centralSize = 0;
  central.forEach((chunk) => { centralSize += chunk.length; });
  const end = new Uint8Array([].concat(
    u32(0x06054B50), u16(0), u16(0), u16(files.length), u16(files.length),
    u32(centralSize), u32(offset), u16(0)
  ));

  let total = offset + centralSize + end.length;
  const out = new Uint8Array(total);
  let pos = 0;
  chunks.concat(central, [end]).forEach((chunk) => {
    out.set(chunk, pos);
    pos += chunk.length;
  });
  return out;
}

function columnLetter(index) { // 0 -> A
  let letter = '';
  let n = index + 1;
  while (n > 0) {
    const rest = (n - 1) % 26;
    letter = String.fromCharCode(65 + rest) + letter;
    n = Math.floor((n - 1) / 26);
  }
  return letter;
}

/* Índices de estilo (cellXfs em styles.xml):
   0 padrão · 1 cabeçalho · 2 texto · 3 texto alternado ·
   4 centralizado · 5 centralizado alternado ·
   6 título da ajuda · 7 rótulo da ajuda · 8 texto da ajuda */
function sheetCellXml(rowNumber, colIndex, value, styleIndex) {
  const ref = columnLetter(colIndex) + rowNumber;
  const style = styleIndex ? ' s="' + styleIndex + '"' : '';
  const text = String(value == null ? '' : value);
  if (text === '') return '<c r="' + ref + '"' + style + '/>';
  return '<c r="' + ref + '"' + style + ' t="inlineStr"><is><t xml:space="preserve">' +
    xmlEscape(text) + '</t></is></c>';
}

function normalizeWorkbookRows(rows) {
  return (Array.isArray(rows) ? rows : []).map((row) =>
    TEMPLATE_HEADERS.map((unused, index) =>
      String(row && row[index] != null ? row[index] : '')));
}

function templateQuestionsSheetXml(inputRows) {
  const dataRows = inputRows === undefined ? TEMPLATE_ROWS : normalizeWorkbookRows(inputRows);
  const widths = [24, 24, 16, 14, 46, 20, 18, 18, 18, 18, 16, 48];
  const centeredCols = new Set([2, 3, 5, 10]); // Turma, Dificuldade, Tipo, Resposta
  const blankRows = 20; // linhas vazias já formatadas para continuar preenchendo
  const lastRow = 1 + dataRows.length + blankRows;
  const validationLastRow = Math.max(201, lastRow);

  let cols = '<cols>';
  widths.forEach((width, i) => {
    cols += '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + width + '" customWidth="1"/>';
  });
  cols += '</cols>';

  let rows = '<row r="1" ht="32" customHeight="1">' +
    TEMPLATE_HEADERS.map((header, i) => sheetCellXml(1, i, header, 1)).join('') + '</row>';

  dataRows.forEach((values, rowIndex) => {
    const rowNumber = rowIndex + 2;
    const alt = rowIndex % 2 === 1;
    const lines = Math.max(
      Math.ceil(String(values[4]).length / 44),
      Math.ceil(String(values[11]).length / 46),
      Math.ceil(String(values[0]).length / 22)
    );
    const height = Math.min(64, Math.max(34, lines * 15 + 10));
    rows += '<row r="' + rowNumber + '" ht="' + height + '" customHeight="1">' +
      values.map((value, colIndex) => sheetCellXml(
        rowNumber, colIndex, value,
        centeredCols.has(colIndex) ? (alt ? 5 : 4) : (alt ? 3 : 2)
      )).join('') + '</row>';
  });

  for (let i = 0; i < blankRows; i++) {
    const rowNumber = dataRows.length + 2 + i;
    const alt = (dataRows.length + i) % 2 === 1;
    rows += '<row r="' + rowNumber + '" ht="30" customHeight="1">' +
      TEMPLATE_HEADERS.map((unused, colIndex) => sheetCellXml(
        rowNumber, colIndex, '',
        centeredCols.has(colIndex) ? (alt ? 5 : 4) : (alt ? 3 : 2)
      )).join('') + '</row>';
  }

  const validations =
    '<dataValidations count="3">' +
    '<dataValidation type="list" allowBlank="1" showErrorMessage="0" ' +
    'promptTitle="Dificuldade" prompt="Escolha: facil, medio ou dificil." sqref="D2:D' + validationLastRow + '">' +
    '<formula1>"facil,medio,dificil"</formula1></dataValidation>' +
    '<dataValidation type="list" allowBlank="1" showErrorMessage="0" ' +
    'promptTitle="Tipo" prompt="multipla_escolha usa as alternativas; verdadeiro_falso deixa as alternativas em branco." sqref="F2:F' + validationLastRow + '">' +
    '<formula1>"multipla_escolha,verdadeiro_falso"</formula1></dataValidation>' +
    '<dataValidation type="list" allowBlank="1" showErrorMessage="0" ' +
    'promptTitle="Resposta correta" prompt="Letra da alternativa certa (A a D) ou Verdadeiro/Falso. Também pode escrever o texto exato da alternativa." sqref="K2:K' + validationLastRow + '">' +
    '<formula1>"A,B,C,D,Verdadeiro,Falso"</formula1></dataValidation>' +
    '</dataValidations>';

  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
    '<dimension ref="A1:L' + lastRow + '"/>' +
    '<sheetViews><sheetView workbookViewId="0">' +
    '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' +
    '<selection pane="bottomLeft" activeCell="A2" sqref="A2"/>' +
    '</sheetView></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="30"/>' +
    cols +
    '<sheetData>' + rows + '</sheetData>' +
    '<autoFilter ref="A1:L' + lastRow + '"/>' +
    validations +
    '<pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>' +
    '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>' +
    '</worksheet>';
}

function templateHelpSheetXml(helpRows) {
  const rowsToUse = Array.isArray(helpRows) && helpRows.length ? helpRows : TEMPLATE_HELP_ROWS;
  let rows = '';
  rowsToUse.forEach((pair, index) => {
    const rowNumber = index + 1;
    if (index === 0) {
      rows += '<row r="1" ht="30" customHeight="1">' +
        sheetCellXml(1, 0, pair[0], 6) + sheetCellXml(1, 1, '', 6) + '</row>';
      return;
    }
    const lines = Math.max(1, Math.ceil(String(pair[1]).length / 92));
    const height = Math.max(32, lines * 15 + 12);
    rows += '<row r="' + rowNumber + '" ht="' + height + '" customHeight="1">' +
      sheetCellXml(rowNumber, 0, pair[0], 7) +
      sheetCellXml(rowNumber, 1, pair[1], 8) + '</row>';
  });

  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
    '<dimension ref="A1:B' + rowsToUse.length + '"/>' +
    '<sheetViews><sheetView workbookViewId="0">' +
    '<selection activeCell="A1" sqref="A1"/></sheetView></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="30"/>' +
    '<cols><col min="1" max="1" width="28" customWidth="1"/>' +
    '<col min="2" max="2" width="96" customWidth="1"/></cols>' +
    '<sheetData>' + rows + '</sheetData>' +
    '<mergeCells count="1"><mergeCell ref="A1:B1"/></mergeCells>' +
    '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>' +
    '<pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>' +
    '</worksheet>';
}

function templateStylesXml() {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="4">' +
    '<font><sz val="11"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="11"/><color rgb="FF1E3A5F"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="15"/><color rgb="FF1D4ED8"/><name val="Calibri"/></font>' +
    '</fonts>' +
    '<fills count="5">' +
    '<fill><patternFill patternType="none"/></fill>' +
    '<fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FF2563EB"/><bgColor rgb="FF2563EB"/></patternFill></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFEFF6FF"/><bgColor rgb="FFEFF6FF"/></patternFill></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFDBEAFE"/><bgColor rgb="FFDBEAFE"/></patternFill></fill>' +
    '</fills>' +
    '<borders count="2">' +
    '<border><left/><right/><top/><bottom/><diagonal/></border>' +
    '<border>' +
    '<left style="thin"><color rgb="FFD7E0EC"/></left>' +
    '<right style="thin"><color rgb="FFD7E0EC"/></right>' +
    '<top style="thin"><color rgb="FFD7E0EC"/></top>' +
    '<bottom style="thin"><color rgb="FFD7E0EC"/></bottom>' +
    '<diagonal/></border>' +
    '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="9">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="2" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '</cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>';
}

/*
 * Gera os bytes de um .xlsx formatado (aba Perguntas + aba Como usar).
 * Sem argumentos, é o modelo com exemplos. Com linhas arbitrárias
 * (12 colunas, na ordem de TEMPLATE_HEADERS), vira a planilha de um
 * banco já salvo, pronta para editar e reenviar ao jogo.
 */
function buildWorkbookBytesFromRows(rows, options) {
  const opts = options || {};
  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
    '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
    '</Types>';

  const rootRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
    '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
    '</Relationships>';

  const workbook =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<bookViews><workbookView activeTab="0"/></bookViews>' +
    '<sheets>' +
    '<sheet name="Perguntas" sheetId="1" r:id="rId1"/>' +
    '<sheet name="Como usar" sheetId="2" r:id="rId2"/>' +
    '</sheets>' +
    '<definedNames>' +
    '<definedName name="_xlnm.Print_Titles" localSheetId="0">Perguntas!$1:$1</definedName>' +
    '</definedNames>' +
    '</workbook>';

  const workbookRels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>' +
    '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
    '</Relationships>';

  const coreProps =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
    'xmlns:dc="http://purl.org/dc/elements/1.1/">' +
    '<dc:title>Banco de Perguntas — Cabo de Guerra das Palavras</dc:title>' +
    '<dc:creator>Cabo de Guerra das Palavras</dc:creator>' +
    '</cp:coreProperties>';

  const appProps =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">' +
    '<Application>Cabo de Guerra das Palavras</Application>' +
    '</Properties>';

  return zipStore([
    { name: '[Content_Types].xml', text: contentTypes },
    { name: '_rels/.rels', text: rootRels },
    { name: 'xl/workbook.xml', text: workbook },
    { name: 'xl/_rels/workbook.xml.rels', text: workbookRels },
    { name: 'xl/worksheets/sheet1.xml', text: templateQuestionsSheetXml(rows) },
    { name: 'xl/worksheets/sheet2.xml', text: templateHelpSheetXml(opts.helpRows) },
    { name: 'xl/styles.xml', text: templateStylesXml() },
    { name: 'docProps/core.xml', text: coreProps },
    { name: 'docProps/app.xml', text: appProps }
  ]);
}

/* Modelo com exemplos: exatamente os bytes de sempre. */
function buildTemplateWorkbookBytes() {
  return buildWorkbookBytesFromRows(undefined);
}

/*
 * Versão CSV do mesmo modelo (alternativa): BOM UTF-8 + ponto e vírgula,
 * para o Excel em português abrir com acentos e colunas certos no clique
 * duplo. O arquivo modelo-banco-perguntas.csv do projeto tem este conteúdo.
 */
function buildTemplateCsvText() {
  const quote = (value) => {
    const text = String(value == null ? '' : value);
    return /[";,\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  };
  const lines = [TEMPLATE_HEADERS].concat(TEMPLATE_ROWS)
    .map((row) => row.map(quote).join(';'));
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

globalThis.CaboTemplateModel = {
  TEMPLATE_DEFAULT_FILENAME,
  TEMPLATE_HEADERS,
  TEMPLATE_ROWS,
  TEMPLATE_HELP_ROWS,
  buildTemplateWorkbookBytes,
  buildWorkbookBytesFromRows,
  buildTemplateCsvText
};
