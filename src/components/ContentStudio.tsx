import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  ArrowLeft, BookOpen, CheckCircle2, CircleAlert, ClipboardList, FileText,
  LoaderCircle, LogOut, Mic, Play, ShieldCheck, Sparkles, Tags,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import './ContentStudio.css'

type Book = { id: string; name: string; slug: string; testament: 'AT' | 'NT'; chapters_count: number; sort_order: number }
type Verse = { id: string; verse_number: number; verse_text: string }
type Kind = 'study' | 'sermons' | 'topics'
type Draft = { id: string; kind: Kind; title: string; subtitle: string; status: string; detail: string }
type StudyPayload = {
  title: string; explanation: string; context_note: string; practical_teaching: string
  historical_context: string; original_language_note: string; theological_connections: string
  personal_application: string; reflection_questions: string
  references: { book_slug: string; chapter: number; verse_start: number; verse_end: number; relationship_note: string }[]
}
type SermonPayload = {
  title: string; sermon_type: 'expository' | 'textual' | 'thematic'; central_idea: string
  objective: string; introduction: string; conclusion: string; estimated_minutes: number
  pastoral_application: string; response_invitation: string
  points: { heading: string; development: string; practical_application: string }[]
  references: { book_slug: string; chapter: number; verse_start: number; verse_end: number; relationship_note: string }[]
}
type TopicPayload = {
  title: string; summary: string; description: string
  references: { book_slug: string; chapter: number; verse_start: number; verse_end: number; relationship_note: string }[]
}

const KIND_LABEL: Record<Kind, string> = { study: 'Estudos por versículo', sermons: 'Sermões', topics: 'Temas bíblicos' }

function slugify(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function errorMessage(error: unknown) {
  if (error && typeof error === 'object' && 'message' in error) return String((error as { message: unknown }).message)
  return String(error)
}

export default function ContentStudio({
  onClose,
  initialBookId = '',
  initialChapter = 1,
  initialVerseNumber = 1,
}: {
  onClose: () => void
  initialBookId?: string
  initialChapter?: number
  initialVerseNumber?: number
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [sessionReady, setSessionReady] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [authBusy, setAuthBusy] = useState(false)
  const [authError, setAuthError] = useState('')

  const [books, setBooks] = useState<Book[]>([])
  const [bookId, setBookId] = useState(initialBookId)
  const [chapter, setChapter] = useState(initialChapter)
  const [verseNumber, setVerseNumber] = useState(initialVerseNumber)
  const [verses, setVerses] = useState<Verse[]>([])
  const [loadingBooks, setLoadingBooks] = useState(false)
  const [loadingVerses, setLoadingVerses] = useState(false)
  const [kind, setKind] = useState<Kind>('study')
  const [batchSize, setBatchSize] = useState(3)
  const [generating, setGenerating] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [expandedDraft, setExpandedDraft] = useState('')

  const selectedBook = useMemo(() => books.find((book) => book.id === bookId) ?? null, [books, bookId])
  const selectedVerse = useMemo(() => verses.find((verse) => verse.verse_number === verseNumber) ?? null, [verses, verseNumber])

  useEffect(() => {
    let alive = true
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!alive) return
      if (sessionError) setAuthError(sessionError.message)
      if (data.session) {
        setSignedIn(true)
        void verifyAdmin()
      }
      setSessionReady(true)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!alive) return
      setSignedIn(Boolean(session))
      if (session) setSignedIn(true)
      else { setIsAdmin(false); setSignedIn(false) }
    })
    return () => {
      alive = false
      listener.subscription.unsubscribe()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function verifyAdmin() {
    setAuthBusy(true)
    setAuthError('')
    const { data, error: adminError } = await supabase.rpc('is_content_admin')
    if (adminError) {
      setIsAdmin(false)
      setAuthError(`Não foi possível confirmar a permissão de administrador. ${adminError.message}`)
    } else if (data !== true) {
      setIsAdmin(false)
      setAuthError('Este usuário ainda não está autorizado como administrador do Universo Bíblico. Cadastre-o na tabela content_admins pelo procedimento de configuração.')
    } else {
      setIsAdmin(true)
      void loadBooks()
    }
    setAuthBusy(false)
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAuthBusy(true)
    setAuthError('')
    const { error: loginError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (loginError) {
      setAuthError(`Não foi possível entrar: ${loginError.message}`)
      setAuthBusy(false)
      return
    }
    await verifyAdmin()
    setPassword('')
  }

  async function signOut() {
    await supabase.auth.signOut()
    setIsAdmin(false)
    setSignedIn(false)
    setDrafts([])
  }

  async function loadBooks() {
    setLoadingBooks(true)
    const { data, error: loadError } = await supabase
      .from('bible_books')
      .select('id, name, slug, testament, chapters_count, sort_order')
      .order('sort_order', { ascending: true })
    if (loadError) setError(`Não foi possível carregar os livros: ${loadError.message}`)
    else {
      const rows = (data ?? []) as Book[]
      setBooks(rows)
      if (!bookId && rows.length) setBookId(rows[0].id)
    }
    setLoadingBooks(false)
  }

  useEffect(() => {
    if (!isAdmin || !bookId) return
    let alive = true
    async function loadChapterVerses() {
      setLoadingVerses(true)
      setVerses([])
      const { data, error: loadError } = await supabase
        .from('bible_verses')
        .select('id, verse_number, verse_text')
        .eq('book_id', bookId)
        .eq('chapter', chapter)
        .eq('version_code', 'BLIVRE-2018')
        .in('content_status', ['licensed', 'public_domain'])
        .order('verse_number', { ascending: true })
      if (!alive) return
      if (loadError) setError(`Não foi possível carregar os versículos deste capítulo: ${loadError.message}`)
      else {
        const rows = (data ?? []) as Verse[]
        setVerses(rows)
        if (!rows.some((row) => row.verse_number === verseNumber) && rows.length) setVerseNumber(rows[0].verse_number)
      }
      setLoadingVerses(false)
    }
    void loadChapterVerses()
    return () => { alive = false }
  }, [isAdmin, bookId, chapter])

  useEffect(() => {
    if (!isAdmin || !bookId) return
    let alive = true
    async function loadExistingDrafts() {
      const [studiesResult, sermonsResult, topicsResult] = await Promise.all([
        supabase.from('study_entries').select('id, title, verse_number, explanation, status')
          .eq('book_id', bookId).eq('chapter', chapter).in('status', ['draft', 'review']),
        supabase.from('sermon_ideas').select('id, title, verse_number, sermon_type, central_idea, introduction, conclusion, status')
          .eq('book_id', bookId).eq('chapter', chapter).in('status', ['draft', 'review']),
        supabase.from('bible_topics').select('id, title, summary, description, status')
          .in('status', ['draft', 'review']).order('created_at', { ascending: false }).limit(30),
      ])
      if (!alive) return
      const draftErrors = [studiesResult.error, sermonsResult.error, topicsResult.error].filter(Boolean)
      if (draftErrors.length) {
        setError(`Não foi possível carregar todos os rascunhos: ${draftErrors.map((item) => item?.message).join(' · ')}`)
      }
      const loaded: Draft[] = []
      for (const row of studiesResult.data ?? []) loaded.push({
        id: row.id, kind: 'study', title: row.title,
        subtitle: `${selectedBook?.name ?? 'Passagem'} ${chapter}:${row.verse_number}`, status: row.status,
        detail: row.explanation ?? '',
      })
      for (const row of sermonsResult.data ?? []) loaded.push({
        id: row.id, kind: 'sermons', title: row.title,
        subtitle: `${row.sermon_type} · ${selectedBook?.name ?? 'Passagem'} ${chapter}:${row.verse_number}`, status: row.status,
        detail: [row.central_idea, row.introduction, row.conclusion].filter(Boolean).join('\n\n'),
      })
      for (const row of topicsResult.data ?? []) loaded.push({
        id: row.id, kind: 'topics', title: row.title,
        subtitle: 'Tema bíblico · rascunho', status: row.status,
        detail: [row.summary, row.description].filter(Boolean).join('\n\n'),
      })
      setDrafts(loaded)
    }
    void loadExistingDrafts()
    return () => { alive = false }
  }, [isAdmin, bookId, chapter, selectedBook?.name])

  async function invokeGenerator(requestKind: Kind, targetVerse: Verse) {
    const { data, error: invokeError } = await supabase.functions.invoke('generate-editorial-content', {
      body: {
        kind: requestKind,
        bookId,
        chapter,
        verseNumber: targetVerse.verse_number,
        versionCode: 'BLIVRE-2018',
      },
    })
    if (invokeError) throw new Error(invokeError.message || 'Falha ao chamar a inteligência artificial.')
    if (data?.error) throw new Error(String(data.error))
    return data
  }

  async function saveStudy(targetVerse: Verse, generated: StudyPayload) {
    const baseQuery = supabase.from('study_entries').select('id, status')
      .eq('book_id', bookId).eq('chapter', chapter).eq('verse_number', targetVerse.verse_number)
      .in('status', ['draft', 'review']).order('updated_at', { ascending: false }).limit(1)
    const { data: existing, error: findError } = await baseQuery.maybeSingle()
    if (findError) throw new Error(`Falha ao localizar rascunho do estudo: ${findError.message}`)
    const row = {
      book_id: bookId, chapter, verse_number: targetVerse.verse_number,
      title: generated.title, explanation: generated.explanation, context_note: generated.context_note,
      practical_teaching: generated.practical_teaching, historical_context: generated.historical_context,
      original_language_note: generated.original_language_note, theological_connections: generated.theological_connections,
      personal_application: generated.personal_application, reflection_questions: generated.reflection_questions,
      status: 'draft', updated_at: new Date().toISOString(),
    }
    let savedId = existing?.id ?? ''
    if (existing?.id) {
      const { error: updateError } = await supabase.from('study_entries').update(row).eq('id', existing.id)
      if (updateError) throw new Error(`Falha ao atualizar rascunho: ${updateError.message}`)
    } else {
      const { data: inserted, error: insertError } = await supabase.from('study_entries').insert(row).select('id').single()
      if (insertError) throw new Error(`Falha ao salvar estudo: ${insertError.message}`)
      savedId = inserted.id
    }

    const { error: deleteReferencesError } = await supabase.from('study_references').delete().eq('study_entry_id', savedId)
    if (deleteReferencesError) throw new Error(`Estudo salvo, mas não foi possível atualizar as referências antigas: ${deleteReferencesError.message}`)
    const referenceRows = (generated.references ?? []).flatMap((reference) => {
      const target = books.find((book) => book.slug === reference.book_slug)
      return target ? [{
        study_entry_id: savedId,
        target_book_id: target.id,
        target_chapter: reference.chapter,
        target_verse_start: reference.verse_start,
        target_verse_end: reference.verse_end,
        relationship_note: reference.relationship_note,
      }] : []
    })
    if (referenceRows.length) {
      const { error: referencesError } = await supabase.from('study_references').insert(referenceRows)
      if (referencesError) throw new Error(`Estudo salvo, mas as referências não foram salvas: ${referencesError.message}`)
    }
    return { id: savedId, title: generated.title, kind: 'study' as Kind, subtitle: `${selectedBook?.name} ${chapter}:${targetVerse.verse_number}`, detail: generated.explanation }
  }

  function makeSermonSlug(title: string, type: string, targetVerse: Verse) {
    const base = `${selectedBook?.slug}-${chapter}-${targetVerse.verse_number}-${type}-${slugify(title)}`
    return `${base}-${Date.now().toString(36)}`
  }

  async function saveSermons(targetVerse: Verse, generated: SermonPayload[]) {
    const saved: Draft[] = []
    for (const sermon of generated) {
      const slug = makeSermonSlug(sermon.title, sermon.sermon_type, targetVerse)
      const { data: inserted, error: insertError } = await supabase.from('sermon_ideas').insert({
        slug, book_id: bookId, chapter, verse_number: targetVerse.verse_number,
        title: sermon.title, sermon_type: sermon.sermon_type, central_idea: sermon.central_idea,
        objective: sermon.objective, introduction: sermon.introduction, conclusion: sermon.conclusion,
        estimated_minutes: sermon.estimated_minutes, pastoral_application: sermon.pastoral_application,
        response_invitation: sermon.response_invitation,
        sort_order: ({ expository: 1, textual: 2, thematic: 3 } as const)[sermon.sermon_type],
        status: 'draft',
      }).select('id').single()
      if (insertError) throw new Error(`Falha ao salvar sermão “${sermon.title}”: ${insertError.message}`)
      const points = (sermon.points ?? []).map((point, index) => ({
        sermon_idea_id: inserted.id, sort_order: index + 1, heading: point.heading,
        development: point.development, practical_application: point.practical_application,
      }))
      if (points.length) {
        const { error: pointsError } = await supabase.from('sermon_outline_points').insert(points)
        if (pointsError) throw new Error(`Sermão salvo, mas os tópicos falharam: ${pointsError.message}`)
      }
      const refs = (sermon.references ?? []).flatMap((reference) => {
        const target = books.find((book) => book.slug === reference.book_slug)
        return target ? [{
          sermon_idea_id: inserted.id, target_book_id: target.id, target_chapter: reference.chapter,
          target_verse_start: reference.verse_start, target_verse_end: reference.verse_end,
          relationship_note: reference.relationship_note,
        }] : []
      })
      if (refs.length) {
        const { error: refsError } = await supabase.from('sermon_idea_references').insert(refs)
        if (refsError) throw new Error(`Sermão salvo, mas as referências falharam: ${refsError.message}`)
      }
      saved.push({ id: inserted.id, kind: 'sermons', title: sermon.title, subtitle: `${sermon.sermon_type} · ${selectedBook?.name} ${chapter}:${targetVerse.verse_number}`, status: 'draft', detail: [sermon.central_idea, sermon.introduction, ...sermon.points.map((point) => `${point.heading}\n${point.development}\nAplicação: ${point.practical_application}`), sermon.conclusion, sermon.pastoral_application].filter(Boolean).join('\n\n') })
    }
    return saved
  }

  async function saveTopics(generated: TopicPayload[]) {
    const saved: Draft[] = []
    for (const topic of generated) {
      const slug = `${slugify(topic.title)}-${Date.now().toString(36)}`
      const { data: inserted, error: insertError } = await supabase.from('bible_topics').insert({
        slug, title: topic.title, summary: topic.summary, description: topic.description, status: 'draft',
      }).select('id').single()
      if (insertError) throw new Error(`Falha ao salvar tema “${topic.title}”: ${insertError.message}`)
      const refs = (topic.references ?? []).flatMap((reference) => {
        const target = books.find((book) => book.slug === reference.book_slug)
        return target ? [{
          topic_id: inserted.id, book_id: target.id, chapter: reference.chapter,
          verse_start: reference.verse_start, verse_end: reference.verse_end,
          relationship_note: reference.relationship_note,
        }] : []
      })
      if (refs.length) {
        const { error: refsError } = await supabase.from('bible_topic_references').insert(refs)
        if (refsError) throw new Error(`Tema salvo, mas as referências falharam: ${refsError.message}`)
      }
      saved.push({ id: inserted.id, kind: 'topics', title: topic.title, subtitle: `${refs.length} passagens relacionadas`, status: 'draft', detail: [topic.summary, topic.description].filter(Boolean).join('\n\n') })
    }
    return saved
  }

  async function generateSelected() {
    if (!selectedVerse) return
    setGenerating(true)
    setError('')
    setNotice('')
    setProgress(`Produzindo ${KIND_LABEL[kind].toLowerCase()} para ${selectedBook?.name} ${chapter}:${verseNumber}...`)
    try {
      const result = await invokeGenerator(kind, selectedVerse)
      let saved: Draft[] = []
      if (kind === 'study') {
        const item = await saveStudy(selectedVerse, result.study as StudyPayload)
        saved = [{ ...item, status: 'draft' }]
      } else if (kind === 'sermons') {
        const generatedSermons = (result.sermons ?? []) as SermonPayload[]
        if (generatedSermons.length !== 3) throw new Error(`A geração retornou ${generatedSermons.length} sermão(ões), mas esperávamos três formatos. Tente novamente.`)
        saved = await saveSermons(selectedVerse, generatedSermons)
      } else {
        saved = await saveTopics((result.topics ?? []) as TopicPayload[])
      }
      setDrafts((current) => [...saved, ...current])
      const warningCount = Array.isArray(result?.warnings) ? result.warnings.length : 0
      setNotice(`${saved.length} rascunho(s) salvo(s). Confira o conteúdo antes de publicar.${warningCount ? ` ${warningCount} referência(s) sugerida(s) foram descartadas por não terem correspondência exata na Bíblia cadastrada.` : ''}`)
      setProgress('')
    } catch (generationError) {
      setError(errorMessage(generationError))
      setProgress('')
    } finally {
      setGenerating(false)
    }
  }

  async function generateStudyBatch() {
    if (!selectedBook || verses.length === 0) return
    setGenerating(true)
    setError('')
    setNotice('')
    const candidates = verses.filter((verse) => verse.verse_number >= verseNumber)
    if (!candidates.length) {
      setError('Não há versículos disponíveis a partir da seleção atual.')
      setGenerating(false)
      return
    }
    let completed = 0
    try {
      const { data: existing, error: existingError } = await supabase.from('study_entries')
        .select('verse_number, status').eq('book_id', bookId).eq('chapter', chapter)
        .in('status', ['draft', 'review', 'published'])
      if (existingError) throw new Error(`Não foi possível verificar estudos existentes: ${existingError.message}`)
      const existingNumbers = new Set((existing ?? []).map((row: { verse_number: number }) => row.verse_number))
      const pending = candidates.filter((verse) => !existingNumbers.has(verse.verse_number)).slice(0, batchSize)
      if (!pending.length) {
        setNotice('Os versículos selecionados já possuem estudo ou rascunho. Não gerei cópias.')
        return
      }
      for (const verse of pending) {
        setProgress(`Gerando estudo ${completed + 1} de ${pending.length}: ${selectedBook.name} ${chapter}:${verse.verse_number}`)
        const result = await invokeGenerator('study', verse)
        const saved = await saveStudy(verse, result.study as StudyPayload)
        completed += 1
        setDrafts((current) => [ { ...saved, status: 'draft' }, ...current ])
      }
      setNotice(`${completed} estudo(s) criado(s) como rascunho. Revise antes de publicar.`)
    } catch (batchError) {
      setError(`${errorMessage(batchError)} ${completed} estudo(s) foram salvos antes da falha.`)
    } finally {
      setProgress('')
      setGenerating(false)
    }
  }

  async function publishDraft(draft: Draft) {
    setError('')
    const table = draft.kind === 'study' ? 'study_entries' : draft.kind === 'sermons' ? 'sermon_ideas' : 'bible_topics'
    const { error: publishError } = await supabase.from(table).update({ status: 'published', updated_at: new Date().toISOString() }).eq('id', draft.id)
    if (publishError) {
      setError(`Não foi possível publicar “${draft.title}”: ${publishError.message}`)
      return
    }
    setDrafts((current) => current.map((item) => item.id === draft.id ? { ...item, status: 'published' } : item))
    setNotice(`“${draft.title}” foi publicado.`)
  }

  async function archiveDraft(draft: Draft) {
    const table = draft.kind === 'study' ? 'study_entries' : draft.kind === 'sermons' ? 'sermon_ideas' : 'bible_topics'
    const { error: archiveError } = await supabase.from(table).update({ status: 'archived', updated_at: new Date().toISOString() }).eq('id', draft.id)
    if (archiveError) setError(`Não foi possível arquivar: ${archiveError.message}`)
    else setDrafts((current) => current.filter((item) => item.id !== draft.id))
  }

  if (!sessionReady || authBusy) {
    return <main className="ub-studio-shell"><div className="ub-studio-loading"><LoaderCircle className="ub-spin" />Verificando acesso...</div></main>
  }

  if (!signedIn || !isAdmin) {
    return (
      <main className="ub-studio-shell">
        <header className="ub-studio-topbar">
          <button className="ub-studio-back" onClick={onClose}><ArrowLeft size={17} /> Voltar ao leitor</button>
          <div className="ub-studio-brand"><BookOpen size={21} /><span>Universo Bíblico</span></div>
        </header>
        <section className="ub-studio-login-card">
          <div className="ub-studio-login-icon"><ShieldCheck size={28} /></div>
          <span className="ub-studio-kicker">ÁREA RESTRITA</span>
          <h1>Painel editorial</h1>
          <p>Entre com a conta de administrador autorizada para produzir, revisar e publicar o conteúdo bíblico.</p>
          <form onSubmit={signIn} className="ub-studio-form">
            <label>E-mail de administrador<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="seu@email.com" /></label>
            <label>Senha<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required placeholder="Sua senha" /></label>
            {authError && <div className="ub-studio-alert error"><CircleAlert size={17} />{authError}</div>}
            <button type="submit" className="ub-studio-primary" disabled={authBusy}><ShieldCheck size={17} /> Entrar no painel</button>
          </form>
          <small>O acesso é controlado pelo Supabase. Somente usuários cadastrados como administradores podem gravar ou publicar conteúdo.</small>
        </section>
      </main>
    )
  }

  return (
    <main className="ub-studio-shell">
      <header className="ub-studio-topbar">
        <button className="ub-studio-back" onClick={onClose}><ArrowLeft size={17} /> Voltar ao leitor</button>
        <div className="ub-studio-brand"><BookOpen size={21} /><span>Universo Bíblico</span><em>Painel editorial</em></div>
        <button className="ub-studio-logout" onClick={signOut}><LogOut size={16} /> Sair</button>
      </header>

      <div className="ub-studio-content">
        <section className="ub-studio-heading">
          <div><span className="ub-studio-kicker">CENTRAL DE PRODUÇÃO</span><h1>Produção de conhecimento bíblico</h1><p>Gere conteúdo em lotes, revise cada rascunho e publique somente depois da sua aprovação.</p></div>
          <div className="ub-studio-admin-chip"><ShieldCheck size={16} /> Administrador autorizado</div>
        </section>

        <section className="ub-studio-selector-card">
          <div className="ub-studio-card-heading"><div><span className="ub-studio-kicker">PASSAGEM DE TRABALHO</span><h2>Escolha onde produzir</h2></div><BookOpen size={22} /></div>
          <div className="ub-studio-select-grid">
            <label>Livro<select value={bookId} onChange={(event) => { setBookId(event.target.value); setChapter(1); setVerseNumber(1) }} disabled={loadingBooks}><option value="">Selecione o livro</option>{books.map((book) => <option key={book.id} value={book.id}>{book.name}</option>)}</select></label>
            <label>Capítulo<select value={chapter} onChange={(event) => { setChapter(Number(event.target.value)); setVerseNumber(1) }} disabled={!selectedBook}>{Array.from({ length: selectedBook?.chapters_count ?? 0 }, (_, index) => index + 1).map((number) => <option key={number} value={number}>{number}</option>)}</select></label>
            <label>Versículo<select value={verseNumber} onChange={(event) => setVerseNumber(Number(event.target.value))} disabled={loadingVerses || verses.length === 0}>{verses.map((verse) => <option key={verse.id} value={verse.verse_number}>{verse.verse_number}</option>)}</select></label>
          </div>
          <div className="ub-studio-verse-preview">{loadingVerses ? 'Carregando os versículos...' : selectedVerse ? <><strong>{selectedBook?.name} {chapter}:{selectedVerse.verse_number}</strong><p>{selectedVerse.verse_text}</p></> : 'Nenhum versículo disponível para esta seleção.'}</div>
        </section>

        <section className="ub-studio-workspace">
          <div className="ub-studio-tabs" role="tablist" aria-label="Tipo de conteúdo">
            <button className={kind === 'study' ? 'active' : ''} onClick={() => setKind('study')}><BookOpen size={17} /> Estudos</button>
            <button className={kind === 'sermons' ? 'active' : ''} onClick={() => setKind('sermons')}><Mic size={17} /> Sermões</button>
            <button className={kind === 'topics' ? 'active' : ''} onClick={() => setKind('topics')}><Tags size={17} /> Temas</button>
          </div>
          {kind === 'study' ? (
            <div className="ub-studio-generator-card">
              <div className="ub-studio-card-heading"><div><span className="ub-studio-kicker">ESTUDO VERSÍCULO POR VERSÍCULO</span><h2>Produzir estudo aprofundado</h2></div><Sparkles size={23} /></div>
              <p>A IA prepara explicação, contexto, observações dos idiomas originais quando relevantes, conexões bíblicas, aplicações pessoais, perguntas e referências. O resultado será salvo como rascunho.</p>
              <div className="ub-studio-actions">
                <button className="ub-studio-primary" onClick={generateSelected} disabled={generating || !selectedVerse}><Sparkles size={17} /> Gerar estudo deste versículo</button>
                <div className="ub-studio-batch-control"><label>Por lote<select value={batchSize} onChange={(event) => setBatchSize(Number(event.target.value))}><option value={1}>1 versículo</option><option value={3}>3 versículos</option><option value={5}>5 versículos</option><option value={10}>10 versículos</option></select></label><button className="ub-studio-secondary" onClick={generateStudyBatch} disabled={generating || verses.length === 0}><Play size={16} /> Gerar próximos estudos</button></div>
              </div>
              <div className="ub-studio-note"><ShieldCheck size={16} /> Rascunhos não aparecem para o público. Você decide quando publicar.</div>
              <div className="ub-studio-note ub-studio-cost-note"><CircleAlert size={16} /> Cada geração usa créditos da API da OpenAI. Comece com poucos versículos, revise a qualidade e acompanhe o consumo antes de ampliar os lotes.</div>
            </div>
          ) : kind === 'sermons' ? (
            <div className="ub-studio-generator-card">
              <div className="ub-studio-card-heading"><div><span className="ub-studio-kicker">PREGAÇÃO FUNDAMENTADA</span><h2>Produzir três formatos de sermão</h2></div><Mic size={23} /></div>
              <p>Para o versículo selecionado, a IA prepara um sermão expositivo, um textual e um temático, cada um com ideia central, objetivo, introdução, desenvolvimento, aplicações, referências e conclusão.</p>
              <button className="ub-studio-primary" onClick={generateSelected} disabled={generating || !selectedVerse}><Sparkles size={17} /> Gerar os três sermões</button>
              <div className="ub-studio-note"><ShieldCheck size={16} /> Os três sermões serão salvos como rascunhos para sua revisão.</div>
              <div className="ub-studio-note ub-studio-cost-note"><CircleAlert size={16} /> A geração dos três formatos consome créditos da API da OpenAI. Nada será publicado sem sua aprovação.</div>
            </div>
          ) : (
            <div className="ub-studio-generator-card">
              <div className="ub-studio-card-heading"><div><span className="ub-studio-kicker">CONEXÕES DAS ESCRITURAS</span><h2>Produzir temas relacionados</h2></div><Tags size={23} /></div>
              <p>A IA identifica temas bíblicos que surgem do texto e organiza passagens do Antigo e do Novo Testamento, explicando a relação de cada referência com o assunto.</p>
              <button className="ub-studio-primary" onClick={generateSelected} disabled={generating || !selectedVerse}><Sparkles size={17} /> Gerar temas deste versículo</button>
              <div className="ub-studio-note"><ShieldCheck size={16} /> Os temas serão salvos como rascunhos e só serão exibidos após aprovação.</div>
              <div className="ub-studio-note ub-studio-cost-note"><CircleAlert size={16} /> A geração consome créditos da API da OpenAI. Os temas só serão exibidos após revisão e publicação.</div>
            </div>
          )}
        </section>

        {(generating || progress) && <div className="ub-studio-progress"><LoaderCircle className="ub-spin" size={19} /><span>{progress || 'Aguarde...'}</span></div>}
        {error && <div className="ub-studio-alert error"><CircleAlert size={17} />{error}</div>}
        {notice && <div className="ub-studio-alert success"><CheckCircle2 size={17} />{notice}</div>}

        <section className="ub-studio-drafts-card">
          <div className="ub-studio-card-heading"><div><span className="ub-studio-kicker">REVISÃO EDITORIAL</span><h2>Rascunhos desta sessão</h2></div><ClipboardList size={22} /></div>
          {drafts.length === 0 ? <div className="ub-studio-empty"><FileText size={24} /><strong>Nenhum rascunho gerado nesta sessão.</strong><span>Quando você produzir estudos, sermões ou temas, eles aparecerão aqui.</span></div> : (
            <div className="ub-studio-draft-list">
              {drafts.map((draft) => <article className="ub-studio-draft-item" key={`${draft.kind}-${draft.id}`}>
                <div className="ub-studio-draft-icon">{draft.kind === 'study' ? <BookOpen size={18} /> : draft.kind === 'sermons' ? <Mic size={18} /> : <Tags size={18} />}</div>
                <div className="ub-studio-draft-copy"><strong>{draft.title}</strong><span>{KIND_LABEL[draft.kind]} · {draft.subtitle}</span><small>{draft.status === 'published' ? 'Publicado' : 'Rascunho aguardando revisão'}</small>{expandedDraft === `${draft.kind}-${draft.id}` && <p className="ub-studio-draft-preview">{draft.detail || 'Prévia não disponível nesta sessão.'}</p>}</div>
                <div className="ub-studio-draft-actions"><button className="preview" onClick={() => setExpandedDraft(expandedDraft === `${draft.kind}-${draft.id}` ? '' : `${draft.kind}-${draft.id}`)}>{expandedDraft === `${draft.kind}-${draft.id}` ? 'Fechar prévia' : 'Revisar'}</button>{draft.status !== 'published' && <button onClick={() => publishDraft(draft)}>Publicar</button>}<button className="archive" onClick={() => archiveDraft(draft)}>Arquivar</button></div>
              </article>)}
            </div>
          )}
        </section>
        <footer className="ub-studio-footer">Conteúdo gerado por IA deve ser revisado biblicamente e editorialmente antes da publicação. A IA não consulta nem reproduz automaticamente comentários protegidos da Bíblia de Estudo Dake.</footer>
      </div>
    </main>
  )
}
