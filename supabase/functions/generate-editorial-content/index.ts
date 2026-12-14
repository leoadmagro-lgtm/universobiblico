import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const referenceSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    book_slug: { type: 'string' },
    chapter: { type: 'integer' },
    verse_start: { type: 'integer' },
    verse_end: { type: 'integer' },
    relationship_note: { type: 'string' },
  },
  required: ['book_slug', 'chapter', 'verse_start', 'verse_end', 'relationship_note'],
}

const studySchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    study: {
      type: 'object',
      additionalProperties: false,
      properties: {
        title: { type: 'string' },
        explanation: { type: 'string' },
        context_note: { type: 'string' },
        practical_teaching: { type: 'string' },
        historical_context: { type: 'string' },
        original_language_note: { type: 'string' },
        theological_connections: { type: 'string' },
        personal_application: { type: 'string' },
        reflection_questions: { type: 'string' },
      },
      required: ['title', 'explanation', 'context_note', 'practical_teaching', 'historical_context', 'original_language_note', 'theological_connections', 'personal_application', 'reflection_questions'],
    },
    references: { type: 'array', items: referenceSchema },
  },
  required: ['study', 'references'],
}

const sermonSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    sermons: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          title: { type: 'string' },
          sermon_type: { type: 'string', enum: ['expository', 'textual', 'thematic'] },
          central_idea: { type: 'string' },
          objective: { type: 'string' },
          introduction: { type: 'string' },
          conclusion: { type: 'string' },
          estimated_minutes: { type: 'integer' },
          pastoral_application: { type: 'string' },
          response_invitation: { type: 'string' },
          points: {
            type: 'array',
            items: {
              type: 'object', additionalProperties: false,
              properties: {
                heading: { type: 'string' },
                development: { type: 'string' },
                practical_application: { type: 'string' },
              },
              required: ['heading', 'development', 'practical_application'],
            },
          },
          references: { type: 'array', items: referenceSchema },
        },
        required: ['title', 'sermon_type', 'central_idea', 'objective', 'introduction', 'conclusion', 'estimated_minutes', 'pastoral_application', 'response_invitation', 'points', 'references'],
      },
    },
  },
  required: ['sermons'],
}

const topicSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    topics: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false,
        properties: {
          title: { type: 'string' },
          summary: { type: 'string' },
          description: { type: 'string' },
          references: { type: 'array', items: referenceSchema },
        },
        required: ['title', 'summary', 'description', 'references'],
      },
    },
  },
  required: ['topics'],
}


function readDefaultNamedKey(envName: string): string | undefined {
  const raw = Deno.env.get(envName)
  if (!raw) return undefined
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const value = parsed.default
    return typeof value === 'string' && value.length > 0 ? value : undefined
  } catch {
    return undefined
  }
}

function extractRefusal(payload: Record<string, unknown>): string | null {
  const output = Array.isArray(payload.output) ? payload.output as Array<Record<string, unknown>> : []
  for (const item of output) {
    if (item.type !== 'message' || !Array.isArray(item.content)) continue
    for (const content of item.content as Array<Record<string, unknown>>) {
      if (content.type === 'refusal' && typeof content.refusal === 'string') return content.refusal
    }
  }
  return null
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function extractResponseText(payload: Record<string, unknown>) {
  if (typeof payload.output_text === 'string') return payload.output_text
  const output = Array.isArray(payload.output) ? payload.output as Array<Record<string, unknown>> : []
  for (const item of output) {
    if (item.type !== 'message' || !Array.isArray(item.content)) continue
    for (const content of item.content as Array<Record<string, unknown>>) {
      if (content.type === 'output_text' && typeof content.text === 'string') return content.text
    }
  }
  throw new Error('A IA não retornou um texto estruturado. Tente novamente.')
}

function buildPrompt(kind: string, bookName: string, chapter: number, verseNumber: number, verseText: string, chapterText: string, bookSlugs: string[]) {
  const shared = `Produza conteúdo editorial bíblico original em português brasileiro para a plataforma Universo Bíblico.\n\nPASSAGEM PRINCIPAL: ${bookName} ${chapter}:${verseNumber}\nTEXTO DA TRADUÇÃO BLIVRE-2018: ${verseText}\n\nCONTEXTO DO CAPÍTULO (texto bíblico da mesma tradução):\n${chapterText}\n\nLIVROS BÍBLICOS PERMITIDOS PARA REFERÊNCIAS (use exatamente os slugs): ${bookSlugs.join(', ')}\n\nREGRAS EDITORIAIS OBRIGATÓRIAS:\n- Parta do texto bíblico fornecido e respeite o contexto imediato do capítulo.\n- Escreva material original, claro, profundo e pastoral; não copie nem parafraseie comentários protegidos.\n- A Bíblia de Estudo Dake é uma referência editorial desejada pelo proprietário, mas nenhum comentário dela foi fornecido nesta chamada. NÃO afirme que consultou a Dake, não atribua ideias a ela e não imite frases ou a estrutura exclusiva de seus comentários.\n- Não invente citações, fatos históricos, etimologias, significados de hebraico/grego ou referências bíblicas. Se não houver observação linguística segura e relevante, diga que não há ponto lexical necessário para este versículo.\n- Diferencie o que o versículo afirma diretamente, o que é inferência e o que é aplicação. Quando houver mais de uma interpretação evangélica relevante, sinalize a divergência sem apresentar especulação como certeza.\n- Use referências bíblicas reais. Inclua apenas passagens que tenham relação explicável com a passagem principal.\n- Não transcreva longos trechos bíblicos adicionais; cite as referências e explique a conexão.\n- Evite generalidades, frases motivacionais vazias e aplicações que o texto não sustenta.\n- Produza conteúdo suficientemente desenvolvido para ajudar um professor ou pregador a preparar uma aula ou mensagem, mas não use repetição para aumentar o tamanho.\n`

  if (kind === 'study') return `${shared}\nTAREFA: escrever um estudo aprofundado de UM versículo.\n\nQUALIDADE E PROFUNDIDADE: explanation deve ter aproximadamente 450–700 palavras e explicar a afirmação do versículo em partes, o sentido do texto e os limites do que ele permite concluir. context_note deve ter 180–260 palavras. historical_context deve ter 160–240 palavras e não inventar datas ou detalhes não seguros. original_language_note deve ter 100–180 palavras, apenas se houver contribuição verificável. theological_connections deve ter 180–260 palavras. practical_teaching deve ter 180–260 palavras. personal_application deve apresentar 4 a 6 aplicações concretas, desenvolvidas e ligadas ao texto. reflection_questions deve trazer 5 a 7 perguntas úteis para estudo individual, aula ou grupo. Retorne de 4 a 8 referências cruzadas, cada uma com nota explicando a relação.`

  if (kind === 'sermons') return `${shared}\nTAREFA: elaborar EXATAMENTE três sermões diferentes ligados à passagem principal: um expositivo, um textual e um temático.\n\nCada sermão deve ser material de púlpito, não um esboço telegráfico: objetivo claro, introdução desenvolvida, ideia central, 3 ou 4 pontos, desenvolvimento substancial de cada ponto (aproximadamente 100–150 palavras), aplicação prática específica em cada ponto, referências relacionadas com notas de conexão, conclusão pastoral e convite à resposta sem manipulação emocional. Indique duração estimada realista entre 25 e 45 minutos. O sermão expositivo deve acompanhar uma unidade textual suficiente, o textual deve nascer das expressões do versículo ou trecho e o temático deve reunir textos em seus contextos. Não force os três formatos a dizer a mesma coisa.`

  return `${shared}\nTAREFA: sugerir de 3 a 5 temas bíblicos que tenham relação legítima com a passagem principal.\n\nCada tema deve ter título claro, resumo de 1 a 2 frases, descrição de 120–200 palavras e de 4 a 8 referências bíblicas com notas que expliquem a relação. Procure conexões relevantes entre Antigo e Novo Testamento quando elas forem sustentáveis. Não transforme toda semelhança de palavras em conexão doutrinária.`
}

async function validateReferences(rawRefs: unknown, service: any) {
  const references = Array.isArray(rawRefs) ? rawRefs as Array<Record<string, unknown>> : []
  const valid: Array<Record<string, unknown>> = []
  const warnings: string[] = []
  for (const ref of references) {
    const slug = String(ref.book_slug ?? '')
    const chapter = Number(ref.chapter)
    const start = Number(ref.verse_start)
    const end = Number(ref.verse_end)
    if (!slug || !Number.isInteger(chapter) || !Number.isInteger(start) || !Number.isInteger(end) || chapter < 1 || start < 1 || end < start) {
      warnings.push('Uma referência com formato inválido foi descartada.')
      continue
    }
    const { data: book } = await service.from('bible_books').select('id, chapters_count').eq('slug', slug).maybeSingle()
    if (!book || chapter > book.chapters_count) {
      warnings.push(`Referência não reconhecida: ${slug} ${chapter}:${start}-${end}.`)
      continue
    }
    const { data: verseRows, error } = await service.from('bible_verses')
      .select('verse_number').eq('book_id', book.id).eq('chapter', chapter)
      .eq('version_code', 'BLIVRE-2018').gte('verse_number', start).lte('verse_number', end)
      .order('verse_number', { ascending: true })
    const found = new Set((verseRows ?? []).map((row: { verse_number: number }) => row.verse_number))
    if (error || !found.has(start) || !found.has(end)) {
      warnings.push(`Referência sem correspondência exata no texto importado: ${slug} ${chapter}:${start}-${end}.`)
      continue
    }
    valid.push({ ...ref, book_slug: slug, chapter, verse_start: start, verse_end: end })
  }
  return { valid, warnings }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return jsonResponse({ error: 'Método não permitido.' }, 405)

  try {
    const authorization = request.headers.get('Authorization')
    if (!authorization?.startsWith('Bearer ')) return jsonResponse({ error: 'Entre no painel editorial para continuar.' }, 401)

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
      ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY')
      ?? readDefaultNamedKey('SUPABASE_PUBLISHABLE_KEYS')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
      ?? Deno.env.get('SUPABASE_SECRET_KEY')
      ?? readDefaultNamedKey('SUPABASE_SECRET_KEYS')
    const openAiKey = Deno.env.get('OPENAI_API_KEY')
    const model = Deno.env.get('OPENAI_MODEL') ?? 'gpt-6.2-sol'
    if (!supabaseUrl || !anonKey || !serviceKey || !openAiKey) {
      return jsonResponse({ error: 'Configuração incompleta no Supabase. Confira as variáveis e o segredo OPENAI_API_KEY da função.' }, 500)
    }

    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } } })
    const { data: userResult, error: userError } = await userClient.auth.getUser()
    if (userError || !userResult.user) return jsonResponse({ error: 'Sessão inválida. Entre novamente no painel editorial.' }, 401)
    const { data: adminAllowed, error: adminError } = await userClient.rpc('is_content_admin')
    if (adminError || adminAllowed !== true) return jsonResponse({ error: 'Este usuário não tem permissão para gerar conteúdo editorial.' }, 403)

    const service = createClient(supabaseUrl, serviceKey)
    const body = await request.json()
    const kind = String(body.kind ?? '')
    const bookId = String(body.bookId ?? '')
    const chapter = Number(body.chapter)
    const verseNumber = Number(body.verseNumber)
    const versionCode = String(body.versionCode ?? 'BLIVRE-2018')
    if (!['study', 'sermons', 'topics'].includes(kind) || !bookId || !Number.isInteger(chapter) || !Number.isInteger(verseNumber)) {
      return jsonResponse({ error: 'Dados da passagem inválidos.' }, 400)
    }
    if (versionCode !== 'BLIVRE-2018') return jsonResponse({ error: 'Nesta versão, a geração está habilitada somente para a tradução BLIVRE-2018.' }, 400)

    const { data: book, error: bookError } = await service.from('bible_books')
      .select('id, name, slug, chapters_count').eq('id', bookId).maybeSingle()
    if (bookError || !book) return jsonResponse({ error: 'Livro bíblico não encontrado.' }, 404)
    if (chapter < 1 || chapter > book.chapters_count || verseNumber < 1) return jsonResponse({ error: 'Capítulo ou versículo inválido.' }, 400)

    const { data: chapterVerses, error: versesError } = await service.from('bible_verses')
      .select('verse_number, verse_text').eq('book_id', bookId).eq('chapter', chapter)
      .eq('version_code', versionCode).in('content_status', ['licensed', 'public_domain'])
      .order('verse_number', { ascending: true })
    if (versesError) return jsonResponse({ error: `Não foi possível ler o capítulo: ${versesError.message}` }, 500)
    const selected = (chapterVerses ?? []).find((row: { verse_number: number }) => row.verse_number === verseNumber)
    if (!selected) return jsonResponse({ error: 'O versículo selecionado não foi encontrado na tradução cadastrada.' }, 404)

    const { data: books } = await service.from('bible_books').select('slug').order('sort_order', { ascending: true })
    const bookSlugs = (books ?? []).map((row: { slug: string }) => row.slug)
    const chapterText = (chapterVerses ?? []).map((row: { verse_number: number; verse_text: string }) => `${book.name} ${chapter}:${row.verse_number} ${row.verse_text}`).join('\n')
    const instructions = buildPrompt(kind, book.name, chapter, verseNumber, selected.verse_text, chapterText, bookSlugs)
    const schemas: Record<string, unknown> = { study: studySchema, sermons: sermonSchema, topics: topicSchema }
    const schemaNames: Record<string, string> = { study: 'bible_study', sermons: 'sermon_pack', topics: 'bible_topics_pack' }

    const aiResponse = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${openAiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        instructions: 'Você é editor bíblico e homilético do Universo Bíblico. Responda somente de acordo com o formato estruturado solicitado. Seja cuidadoso com o contexto e não invente fontes.',
        input: [{ role: 'user', content: [{ type: 'input_text', text: instructions }] }],
        text: { format: { type: 'json_schema', name: schemaNames[kind], strict: true, schema: schemas[kind] } },
        max_output_tokens: kind === 'sermons' ? 10000 : kind === 'study' ? 6500 : 4500,
        store: false,
      }),
    })
    const aiPayload = await aiResponse.json()
    if (!aiResponse.ok) {
      const apiMessage = aiPayload?.error?.message ?? `A API de IA respondeu com status ${aiResponse.status}.`
      return jsonResponse({ error: String(apiMessage) }, 502)
    }
    if (aiPayload.status === 'incomplete') return jsonResponse({ error: 'A resposta ficou incompleta. Tente gerar novamente ou reduza o conteúdo por solicitação.' }, 502)
    const refusal = extractRefusal(aiPayload)
    if (refusal) return jsonResponse({ error: `A geração não foi concluída: ${refusal}` }, 422)
    const outputText = extractResponseText(aiPayload)
    const parsed = JSON.parse(outputText)
    const warnings: string[] = []

    if (kind === 'study') {
      const checked = await validateReferences(parsed.references, service)
      warnings.push(...checked.warnings)
      return jsonResponse({ study: parsed.study, references: checked.valid, warnings, model })
    }
    if (kind === 'sermons') {
      const generatedSermons = Array.isArray(parsed.sermons) ? parsed.sermons : []
      if (generatedSermons.length !== 3) return jsonResponse({ error: 'A IA não entregou os três formatos de sermão. Gere novamente.' }, 502)
      const sermons = []
      for (const sermon of generatedSermons) {
        const checked = await validateReferences(sermon.references, service)
        warnings.push(...checked.warnings)
        sermons.push({ ...sermon, references: checked.valid })
      }
      return jsonResponse({ sermons, warnings, model })
    }
    const topics = []
    for (const topic of parsed.topics ?? []) {
      const checked = await validateReferences(topic.references, service)
      warnings.push(...checked.warnings)
      topics.push({ ...topic, references: checked.valid })
    }
    return jsonResponse({ topics, warnings, model })
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : 'Erro inesperado ao gerar conteúdo.' }, 500)
  }
})
