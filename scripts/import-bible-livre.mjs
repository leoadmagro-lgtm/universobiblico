import { createClient } from '@supabase/supabase-js'
import { readFileSync, existsSync, appendFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

const root = process.cwd()
const configPath = join(root, '.env.import.local')
const publicEnvPath = join(root, '.env.local')
const sourceFile = join(
  homedir(),
  'Downloads',
  'universo-biblico-blivre',
  'extraido',
  'porbr2018_vpl.txt',
)
const VERSION_CODE = 'BLIVRE-2018'
const BATCH_SIZE = 500

const bookCodeToSlug = {
  // Códigos exatamente como aparecem no arquivo porbr2018_vpl.txt.
  '1CH': '1-cronicas', '1CO': '1-corintios', '1JO': '1-joao', '1KI': '1-reis',
  '1PE': '1-pedro', '1SA': '1-samuel', '1TH': '1-tessalonicenses', '1TI': '1-timoteo',
  '2CH': '2-cronicas', '2CO': '2-corintios', '2JO': '2-joao', '2KI': '2-reis',
  '2PE': '2-pedro', '2SA': '2-samuel', '2TH': '2-tessalonicenses', '2TI': '2-timoteo',
  '3JO': '3-joao', ACT: 'atos', AMO: 'amos', COL: 'colossenses', DAN: 'daniel',
  DEU: 'deuteronomio', ECC: 'eclesiastes', EPH: 'efesios', EST: 'ester', EXO: 'exodo',
  EZE: 'ezequiel', EZR: 'esdras', GAL: 'galatas', GEN: 'genesis', HAB: 'habacuque',
  HAG: 'ageu', HEB: 'hebreus', HOS: 'oseias', ISA: 'isaias', JAM: 'tiago', JDG: 'juizes',
  JER: 'jeremias', JOB: 'jo', JOE: 'joel', JOH: 'joao', JON: 'jonas', JOS: 'josue',
  JUD: 'judas', LAM: 'lamentacoes', LEV: 'levitico', LUK: 'lucas', MAL: 'malaquias',
  MAR: 'marcos', MAT: 'mateus', MIC: 'miqueias', NAH: 'naum', NEH: 'neemias', NUM: 'numeros',
  OBA: 'obadias', PHI: 'filipenses', PHM: 'filemom', PRO: 'proverbios', PSA: 'salmos',
  REV: 'apocalipse', ROM: 'romanos', RUT: 'rute', SOL: 'canticos', TIT: 'tito',
  ZEC: 'zacarias', ZEP: 'sofonias',
}

function readEnvFile(path) {
  if (!existsSync(path)) return {}
  const content = readFileSync(path, 'utf8').replace(/^\uFEFF/, '')
  const result = {}
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
    if (!match) continue
    let value = match[2].trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    result[match[1]] = value
  }
  return result
}

function ensureSecretFileIgnored() {
  const gitignorePath = join(root, '.gitignore')
  if (!existsSync(gitignorePath)) writeFileSync(gitignorePath, '.env.import.local\n', 'utf8')
  else {
    const current = readFileSync(gitignorePath, 'utf8')
    if (!current.split(/\r?\n/).includes('.env.import.local')) {
      appendFileSync(gitignorePath, `${current.endsWith('\n') ? '' : '\n'}.env.import.local\n`)
    }
  }
}

function fail(message) {
  console.error(`\nERRO: ${message}`)
  process.exit(1)
}

async function main() {
  ensureSecretFileIgnored()

  if (!existsSync(sourceFile)) fail(`Não encontrei o arquivo da Bíblia Livre: ${sourceFile}`)

  console.log('Lendo e validando o arquivo da Bíblia Livre...')
  const rawText = readFileSync(sourceFile, 'utf8').replace(/^\uFEFF/, '')
  const lines = rawText.split(/\r?\n/)
  const parsed = []
  const malformed = []
  const emptyReferences = []
  const seen = new Set()
  const encounteredCodes = new Set()

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim()
    if (!line) continue

    // Linha normal: código, capítulo, versículo e texto.
    let match = line.match(/^([A-Z0-9]{3})\s+(\d+):(\d+)\s+(.+)$/)
    let verseTextContent = null

    if (match) {
      verseTextContent = match[4].trim()
    } else {
      // A BLIVRE traz ACT 28:29 apenas como referência vazia, sem texto.
      // Registramos a ocorrência, mas não inventamos nem importamos um texto vazio.
      const emptyMatch = line.match(/^([A-Z0-9]{3})\s+(\d+):(\d+)\s*$/)
      if (emptyMatch) {
        match = emptyMatch
        emptyReferences.push({ line: index + 1, code: emptyMatch[1], chapter: Number(emptyMatch[2]), verse: Number(emptyMatch[3]) })
      } else {
        malformed.push({ line: index + 1, value: line.slice(0, 120) })
        continue
      }
    }

    const [, code, chapterText, verseText] = match
    const slug = bookCodeToSlug[code]
    if (!slug) {
      malformed.push({ line: index + 1, value: `Código de livro não mapeado: ${code}` })
      continue
    }

    encounteredCodes.add(code)
    const chapter = Number(chapterText)
    const verseNumber = Number(verseText)
    const key = `${slug}|${chapter}|${verseNumber}`
    if (seen.has(key)) fail(`Referência repetida no arquivo: ${code} ${chapter}:${verseNumber}. Nenhum dado foi enviado ainda.`)
    seen.add(key)

    if (verseTextContent === null) continue
    if (!verseTextContent) {
      malformed.push({ line: index + 1, value: `Texto vazio não esperado: ${code} ${chapter}:${verseNumber}` })
      continue
    }

    parsed.push({ slug, chapter, verse_number: verseNumber, verse_text: verseTextContent })
  }

  if (malformed.length) {
    console.error('\nLinhas que não puderam ser interpretadas:')
    for (const item of malformed.slice(0, 12)) console.error(`Linha ${item.line}: ${item.value}`)
    fail(`${malformed.length} linha(s) não reconhecidas. Interrompi antes de importar para evitar perda de conteúdo.`)
  }
  if (!parsed.length) fail('Nenhum versículo foi identificado no arquivo.')

  const expectedCodes = new Set(Object.keys(bookCodeToSlug))
  const missingCodes = [...expectedCodes].filter((code) => !encounteredCodes.has(code))
  const unexpectedCodes = [...encounteredCodes].filter((code) => !expectedCodes.has(code))
  if (encounteredCodes.size !== 66 || missingCodes.length || unexpectedCodes.length) {
    console.error(`Códigos encontrados (${encounteredCodes.size}): ${[...encounteredCodes].sort().join(', ')}`)
    if (missingCodes.length) console.error(`Códigos ausentes: ${missingCodes.join(', ')}`)
    if (unexpectedCodes.length) console.error(`Códigos inesperados: ${unexpectedCodes.join(', ')}`)
    fail('O conjunto de códigos não corresponde aos 66 livros esperados. Nenhum dado foi enviado.')
  }

  // No arquivo obtido, a única referência sem texto é Atos 28:29.
  // Mantemos a ausência explicitamente documentada e não fabricamos conteúdo.
  const unexpectedEmptyReferences = emptyReferences.filter(
    (item) => !(item.code === 'ACT' && item.chapter === 28 && item.verse === 29),
  )
  if (unexpectedEmptyReferences.length || emptyReferences.length !== 1) {
    console.error('Referências vazias encontradas:', emptyReferences)
    fail('A lista de referências sem texto mudou. Revise o arquivo antes de importar.')
  }

  console.log(`Versículos identificados: ${parsed.length.toLocaleString('pt-BR')}`)
  console.log(`Códigos de livros encontrados: ${encounteredCodes.size}/66`)
  console.log(`Referência sem texto no arquivo: ACT 28:29 (linha ${emptyReferences[0].line}); será omitida, sem inventar texto.`)

  if (process.argv.includes('--check')) {
    console.log('VALIDAÇÃO LOCAL CONCLUÍDA. Nenhum dado foi enviado ao Supabase.')
    process.exit(0)
  }

  const publicEnv = readEnvFile(publicEnvPath)
  const importEnv = readEnvFile(configPath)
  const supabaseUrl = publicEnv.VITE_SUPABASE_URL || importEnv.SUPABASE_URL
  const secretKey = importEnv.SUPABASE_SECRET_KEY || importEnv.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl) fail('Não encontrei VITE_SUPABASE_URL no .env.local.')
  if (!secretKey) fail('Não encontrei SUPABASE_SECRET_KEY em .env.import.local.')

  const supabase = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })

  console.log('\nConsultando os 66 livros cadastrados no Supabase...')
  const { data: books, error: booksError } = await supabase
    .from('bible_books')
    .select('id, slug, name, chapters_count')
    .order('sort_order', { ascending: true })

  if (booksError) fail(`Falha ao consultar bible_books: ${booksError.message}`)
  if (!books || books.length !== 66) fail(`O Supabase retornou ${books?.length ?? 0} livros; esperava 66. Não importei nada.`)

  const bookBySlug = new Map(books.map((book) => [book.slug, book]))
  const missingBooks = [...new Set(parsed.map((row) => row.slug))].filter((slug) => !bookBySlug.has(slug))
  if (missingBooks.length) fail(`Estes livros do arquivo não existem no catálogo: ${missingBooks.join(', ')}`)

  for (const row of parsed) {
    const book = bookBySlug.get(row.slug)
    if (row.chapter > book.chapters_count) {
      fail(`Referência inválida: ${book.name} capítulo ${row.chapter}; o catálogo informa ${book.chapters_count} capítulos.`)
    }
  }

  const rows = parsed.map((row) => ({
    version_code: VERSION_CODE,
    book_id: bookBySlug.get(row.slug).id,
    chapter: row.chapter,
    verse_number: row.verse_number,
    verse_text: row.verse_text,
    content_status: 'licensed',
  }))

  const sourceTitle = 'Bíblia Livre (BL) — edição 2018'
  const sourceMetadata = {
    title: sourceTitle,
    author: 'Diego Santos, Mario Sérgio e Marco Teles',
    publisher: 'Bíblia Livre / eBible.org',
    source_type: 'translation',
    source_url: 'https://ebible.org/find/show.php?id=porbr2018',
    rights_status: 'licensed',
    permitted_uses: 'Creative Commons Atribuição 3.0 Brasil (CC BY 3.0 BR), observando os termos da licença e a atribuição dos autores.',
    rights_notes: 'Copyright © 2018 Diego Santos, Mario Sérgio e Marco Teles. Atribuição: Bíblia Livre (BL), edição 2018. Fonte: https://ebible.org/find/show.php?id=porbr2018. Licença: https://creativecommons.org/licenses/by/3.0/br/. Arquivo VPL obtido do pacote porbr2018_vpl.zip.',
  }

  console.log('\nRegistrando a origem e a licença na biblioteca de fontes...')
  const { data: existingSource, error: sourceLookupError } = await supabase
    .from('knowledge_sources')
    .select('id')
    .eq('title', sourceTitle)
    .limit(1)
    .maybeSingle()
  if (sourceLookupError) fail(`Falha ao consultar knowledge_sources: ${sourceLookupError.message}`)

  const sourceWrite = existingSource
    ? await supabase.from('knowledge_sources').update(sourceMetadata).eq('id', existingSource.id)
    : await supabase.from('knowledge_sources').insert(sourceMetadata)
  if (sourceWrite.error) fail(`Falha ao registrar os créditos da tradução: ${sourceWrite.error.message}`)

  console.log(`\nImportando ${rows.length.toLocaleString('pt-BR')} versículos em lotes de ${BATCH_SIZE}...`)
  const totalBatches = Math.ceil(rows.length / BATCH_SIZE)
  for (let start = 0; start < rows.length; start += BATCH_SIZE) {
    const batch = rows.slice(start, start + BATCH_SIZE)
    const batchNumber = Math.floor(start / BATCH_SIZE) + 1
    const { error } = await supabase
      .from('bible_verses')
      .upsert(batch, {
        onConflict: 'version_code,book_id,chapter,verse_number',
        ignoreDuplicates: false,
      })
    if (error) {
      fail(`Falha no lote ${batchNumber}/${totalBatches}: ${error.message}. É seguro executar o importador novamente; ele atualiza as mesmas referências sem duplicar.`)
    }
    console.log(`Lote ${batchNumber}/${totalBatches} concluído (${Math.min(start + batch.length, rows.length).toLocaleString('pt-BR')}/${rows.length.toLocaleString('pt-BR')}).`)
  }

  const { count, error: countError } = await supabase
    .from('bible_verses')
    .select('id', { count: 'exact', head: true })
    .eq('version_code', VERSION_CODE)
  if (countError) fail(`Importação enviada, mas não consegui conferir a contagem: ${countError.message}`)

  console.log('\nIMPORTAÇÃO CONCLUÍDA!')
  console.log(`Tradução: ${VERSION_CODE}`)
  console.log(`Versículos identificados no arquivo: ${rows.length.toLocaleString('pt-BR')}`)
  console.log(`Versículos cadastrados nesta tradução: ${(count ?? 0).toLocaleString('pt-BR')}`)
  console.log('Créditos e licença registrados em knowledge_sources.')
  console.log('A chave secreta permaneceu somente neste computador.')
}

main().catch((error) => {
  console.error('\nFalha inesperada na importação:', error?.message || error)
  process.exit(1)
})
