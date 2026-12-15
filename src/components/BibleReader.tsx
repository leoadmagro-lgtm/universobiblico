import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  AlertCircle,
  ArrowUpRight,
  BookMarked,
  BookOpen,
  BookText,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  LoaderCircle,
  Mic,
  Minus,
  Plus,
  Printer,
  Search,
  Sparkles,
  Tags,
  X,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import ContentStudio from './ContentStudio'

type BibleBook = {
  id: string
  testament: 'AT' | 'NT'
  name: string
  slug: string
  sort_order: number
  chapters_count: number
}

type BibleVerse = {
  id: string
  version_code: string
  chapter: number
  verse_number: number
  verse_text: string
}

type StudyEntry = {
  id: string
  title: string
  explanation: string
  context_note: string | null
  practical_teaching: string | null
  historical_context: string | null
  original_language_note: string | null
  theological_connections: string | null
  personal_application: string | null
  reflection_questions: string | null
}

type StudyReference = {
  id: string
  target_book_id: string
  target_chapter: number
  target_verse_start: number | null
  target_verse_end: number | null
  relationship_note: string | null
}

type SermonIdea = {
  id: string
  slug: string
  title: string
  sermon_type: 'expository' | 'thematic' | 'textual' | 'doctrinal' | 'devotional'
  central_idea: string
  objective: string | null
  introduction: string | null
  conclusion: string | null
  estimated_minutes: number | null
  sort_order: number
  pastoral_application: string | null
  response_invitation: string | null
}

type SermonOutlinePoint = {
  id: string
  sermon_idea_id: string
  sort_order: number
  heading: string
  development: string
  practical_application: string | null
}

type SermonIdeaReference = {
  id: string
  sermon_idea_id: string
  target_book_id: string
  target_chapter: number
  target_verse_start: number
  target_verse_end: number
  relationship_note: string | null
}

type BibleTopic = {
  id: string
  title: string
  slug: string
  summary: string
  description: string | null
}

type BibleTopicReference = {
  id: string
  topic_id: string
  book_id: string
  chapter: number
  verse_start: number
  verse_end: number
  relationship_note: string | null
}

type ReferenceSelection = {
  bookId: string
  chapter: number
  verseStart: number | null
  verseEnd: number | null
  label: string
  relationshipNote: string | null
}

type StudyTab = 'explanation' | 'sermons' | 'topics'
type SermonTypeFilter = 'all' | 'expository' | 'textual' | 'thematic'

type PrintSectionKey =
  | 'verseText'
  | 'explanation'
  | 'context'
  | 'originalLanguage'
  | 'references'
  | 'applications'
  | 'sermon'

type PrintSectionOption = {
  key: PrintSectionKey
  label: string
  description: string
}

const PRINT_SECTION_OPTIONS: PrintSectionOption[] = [
  { key: 'verseText', label: 'Texto bíblico e versículo', description: 'Inclui a referência e o texto da passagem selecionada.' },
  { key: 'explanation', label: 'Explicação aprofundada', description: 'Inclui o título, a explicação e as perguntas para reflexão.' },
  { key: 'context', label: 'Contexto bíblico', description: 'Inclui o contexto da passagem e do livro.' },
  { key: 'originalLanguage', label: 'Palavras originais', description: 'Inclui observações sobre hebraico, aramaico ou grego, quando disponíveis.' },
  { key: 'references', label: 'Referências cruzadas', description: 'Inclui as passagens relacionadas ao versículo.' },
  { key: 'applications', label: 'Aplicações práticas', description: 'Inclui ensinamentos e aplicações para a vida cristã.' },
  { key: 'sermon', label: 'Sermão completo', description: 'Inclui os sermões relacionados, com desenvolvimento, referências e conclusão.' },
]

const DEFAULT_PRINT_SECTIONS: Record<PrintSectionKey, boolean> = {
  verseText: true,
  explanation: true,
  context: true,
  originalLanguage: true,
  references: true,
  applications: true,
  sermon: true,
}

function normalizeText(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

function formatReference(
  bookId: string,
  chapter: number,
  verseStart: number | null,
  verseEnd: number | null,
  books: BibleBook[],
) {
  const book = books.find((item) => item.id === bookId)
  if (!book) return null

  let label = `${book.name} ${chapter}`
  if (verseStart) {
    label += `:${verseStart}`
    if (verseEnd && verseEnd !== verseStart) label += `-${verseEnd}`
  }
  return label
}

function sermonTypeLabel(type: SermonIdea['sermon_type']) {
  const labels: Record<SermonIdea['sermon_type'], string> = {
    expository: 'Expositivo',
    thematic: 'Temático',
    textual: 'Textual',
    doctrinal: 'Doutrinário',
    devotional: 'Devocional',
  }
  return labels[type] ?? 'Estudo para pregação'
}

function sermonTypeDescription(type: Exclude<SermonTypeFilter, 'all'>) {
  const descriptions: Record<Exclude<SermonTypeFilter, 'all'>, string> = {
    expository: 'Expõe o sentido de uma passagem em seu contexto, acompanhando o desenvolvimento do próprio texto.',
    textual: 'Parte de um versículo ou pequeno trecho e organiza os pontos a partir das afirmações presentes nele.',
    thematic: 'Reúne diferentes passagens para desenvolver um assunto bíblico, respeitando o contexto de cada referência.',
  }
  return descriptions[type]
}

export default function BibleReader() {
  const [editorialOpen, setEditorialOpen] = useState(false)
  const [books, setBooks] = useState<BibleBook[]>([])
  const [selectedBookId, setSelectedBookId] = useState('')
  const [selectedChapter, setSelectedChapter] = useState(1)
  const [searchTerm, setSearchTerm] = useState('')
  const [verses, setVerses] = useState<BibleVerse[]>([])
  const [loadingBooks, setLoadingBooks] = useState(true)
  const [loadingVerses, setLoadingVerses] = useState(false)
  const [booksError, setBooksError] = useState('')
  const [versesError, setVersesError] = useState('')
  const [selectedVerse, setSelectedVerse] = useState<BibleVerse | null>(null)

  const [studyEntry, setStudyEntry] = useState<StudyEntry | null>(null)
  const [studyReferences, setStudyReferences] = useState<StudyReference[]>([])
  const [loadingStudy, setLoadingStudy] = useState(false)
  const [studyError, setStudyError] = useState('')
  const [referencesError, setReferencesError] = useState('')
  const [selectedReference, setSelectedReference] = useState<ReferenceSelection | null>(null)
  const [referenceVerses, setReferenceVerses] = useState<BibleVerse[]>([])
  const [referenceLoading, setReferenceLoading] = useState(false)
  const [referenceError, setReferenceError] = useState('')

  const [activeStudyTab, setActiveStudyTab] = useState<StudyTab>('explanation')
  const [sermonIdeas, setSermonIdeas] = useState<SermonIdea[]>([])
  const [sermonPoints, setSermonPoints] = useState<SermonOutlinePoint[]>([])
  const [sermonReferences, setSermonReferences] = useState<SermonIdeaReference[]>([])
  const [loadingSermons, setLoadingSermons] = useState(false)
  const [sermonsError, setSermonsError] = useState('')
  const [expandedSermonId, setExpandedSermonId] = useState('')
  const [sermonTypeFilter, setSermonTypeFilter] = useState<SermonTypeFilter>('all')
  const [studyFontScale, setStudyFontScale] = useState(1.15)
  const [printDialogOpen, setPrintDialogOpen] = useState(false)
  const [printSections, setPrintSections] = useState<Record<PrintSectionKey, boolean>>({ ...DEFAULT_PRINT_SECTIONS })

  const [topics, setTopics] = useState<BibleTopic[]>([])
  const [topicReferences, setTopicReferences] = useState<BibleTopicReference[]>([])
  const [topicSearch, setTopicSearch] = useState('')
  const [loadingTopics, setLoadingTopics] = useState(false)
  const [topicsError, setTopicsError] = useState('')
  const [expandedTopicId, setExpandedTopicId] = useState('')

  const studyPanelRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    let active = true

    async function loadBooks() {
      setLoadingBooks(true)
      setBooksError('')

      const { data, error } = await supabase
        .from('bible_books')
        .select('id, testament, name, slug, sort_order, chapters_count')
        .order('sort_order', { ascending: true })

      if (!active) return

      if (error) {
        setBooksError(`Não foi possível carregar os livros bíblicos. Verifique a conexão e as permissões do Supabase. (${error.message})`)
        setBooks([])
      } else {
        const loadedBooks = (data ?? []) as BibleBook[]
        setBooks(loadedBooks)
        setSelectedBookId((current) => current || loadedBooks[0]?.id || '')
      }

      setLoadingBooks(false)
    }

    void loadBooks()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!selectedBookId) return

    let active = true

    async function loadVerses() {
      setLoadingVerses(true)
      setVersesError('')
      setVerses([])
      setSelectedVerse(null)

      const { data, error } = await supabase
        .from('bible_verses')
        .select('id, version_code, chapter, verse_number, verse_text')
        .eq('book_id', selectedBookId)
        .eq('chapter', selectedChapter)
        .eq('version_code', 'BLIVRE-2018')
        .in('content_status', ['licensed', 'public_domain'])
        .order('verse_number', { ascending: true })

      if (!active) return

      if (error) {
        setVersesError(`Não foi possível consultar os versículos. Verifique as permissões da tabela bible_verses. (${error.message})`)
      } else {
        setVerses((data ?? []) as BibleVerse[])
      }

      setLoadingVerses(false)
    }

    void loadVerses()
    return () => { active = false }
  }, [selectedBookId, selectedChapter])

  useEffect(() => {
    if (selectedVerse) {
      studyPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [selectedVerse?.id])

  useEffect(() => {
    if (!selectedReference) {
      setReferenceVerses([])
      setReferenceError('')
      setReferenceLoading(false)
      return
    }

    const reference = selectedReference
    let active = true

    async function loadReferenceVerses() {
      setReferenceLoading(true)
      setReferenceError('')
      setReferenceVerses([])

      let query = supabase
        .from('bible_verses')
        .select('id, version_code, chapter, verse_number, verse_text')
        .eq('book_id', reference.bookId)
        .eq('chapter', reference.chapter)
        .eq('version_code', 'BLIVRE-2018')
        .in('content_status', ['licensed', 'public_domain'])

      if (reference.verseStart !== null && reference.verseEnd !== null) {
        query = query
          .gte('verse_number', reference.verseStart)
          .lte('verse_number', reference.verseEnd)
      } else if (reference.verseStart !== null) {
        query = query.eq('verse_number', reference.verseStart)
      } else if (reference.verseEnd !== null) {
        query = query.lte('verse_number', reference.verseEnd)
      }

      const { data, error } = await query.order('verse_number', { ascending: true }).limit(250)
      if (!active) return

      if (error) {
        setReferenceError(`Nao foi possivel carregar o texto desta referencia. (${error.message})`)
      } else {
        setReferenceVerses((data ?? []) as BibleVerse[])
      }
      setReferenceLoading(false)
    }

    void loadReferenceVerses()
    return () => { active = false }
  }, [selectedReference])

  useEffect(() => {
    if (!selectedVerse || !selectedBookId) {
      setStudyEntry(null)
      setStudyReferences([])
      setStudyError('')
      setReferencesError('')
      setLoadingStudy(false)
      return
    }

    let active = true

    async function loadStudy() {
      setLoadingStudy(true)
      setStudyEntry(null)
      setStudyReferences([])
      setStudyError('')
      setReferencesError('')
      setActiveStudyTab('explanation')

      const { data, error } = await supabase
        .from('study_entries')
        .select('id, title, explanation, context_note, practical_teaching, historical_context, original_language_note, theological_connections, personal_application, reflection_questions')
        .eq('book_id', selectedBookId)
        .eq('chapter', selectedChapter)
        .eq('verse_number', selectedVerse!.verse_number)
        .eq('status', 'published')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (!active) return

      if (error) {
        setStudyError(`Não foi possível consultar o estudo deste versículo. (${error.message})`)
        setLoadingStudy(false)
        return
      }

      if (data) {
        setStudyEntry(data as StudyEntry)
        const { data: references, error: referenceError } = await supabase
          .from('study_references')
          .select('id, target_book_id, target_chapter, target_verse_start, target_verse_end, relationship_note')
          .eq('study_entry_id', data.id)

        if (!active) return
        if (referenceError) {
          setReferencesError(`As referências cruzadas não puderam ser carregadas. (${referenceError.message})`)
        } else {
          setStudyReferences((references ?? []) as StudyReference[])
        }
      }

      if (active) setLoadingStudy(false)
    }

    void loadStudy()
    return () => { active = false }
  }, [selectedVerse, selectedBookId, selectedChapter])

  useEffect(() => {
    if (!selectedVerse || !selectedBookId) {
      setSermonIdeas([])
      setSermonPoints([])
      setSermonReferences([])
      setSermonsError('')
      setLoadingSermons(false)
      return
    }

    let active = true

    async function loadSermons() {
      setLoadingSermons(true)
      setSermonsError('')
      setSermonIdeas([])
      setSermonPoints([])
      setSermonReferences([])
      setExpandedSermonId('')

      const { data, error } = await supabase
        .from('sermon_ideas')
        .select('id, slug, title, sermon_type, central_idea, objective, introduction, conclusion, estimated_minutes, sort_order, pastoral_application, response_invitation')
        .eq('book_id', selectedBookId)
        .eq('chapter', selectedChapter)
        .eq('verse_number', selectedVerse!.verse_number)
        .eq('status', 'published')
        .order('sort_order', { ascending: true })

      if (!active) return
      if (error) {
        setSermonsError(`Não foi possível consultar as aplicações em sermão. (${error.message})`)
        setLoadingSermons(false)
        return
      }

      const loadedIdeas = (data ?? []) as SermonIdea[]
      setSermonIdeas(loadedIdeas)
      setSermonTypeFilter('all')
      if (loadedIdeas.length > 0) {
        const ids = loadedIdeas.map((idea) => idea.id)
        const [pointsResult, referencesResult] = await Promise.all([
          supabase
            .from('sermon_outline_points')
            .select('id, sermon_idea_id, sort_order, heading, development, practical_application')
            .in('sermon_idea_id', ids)
            .order('sort_order', { ascending: true }),
          supabase
            .from('sermon_idea_references')
            .select('id, sermon_idea_id, target_book_id, target_chapter, target_verse_start, target_verse_end, relationship_note')
            .in('sermon_idea_id', ids),
        ])

        if (!active) return
        if (pointsResult.error) {
          setSermonsError(`Os tópicos dos sermões não puderam ser carregados. (${pointsResult.error.message})`)
        } else {
          setSermonPoints((pointsResult.data ?? []) as SermonOutlinePoint[])
        }
        if (referencesResult.error) {
          setSermonsError((current) => current || `As referências dos sermões não puderam ser carregadas. (${referencesResult.error.message})`)
        } else {
          setSermonReferences((referencesResult.data ?? []) as SermonIdeaReference[])
        }
      }

      if (active) setLoadingSermons(false)
    }

    void loadSermons()
    return () => { active = false }
  }, [selectedVerse, selectedBookId, selectedChapter])

  useEffect(() => {
    if (activeStudyTab !== 'topics') return

    let active = true

    async function loadTopics() {
      setLoadingTopics(true)
      setTopicsError('')
      const term = topicSearch.trim()
      let query = supabase
        .from('bible_topics')
        .select('id, title, slug, summary, description')
        .eq('status', 'published')
        .order('title', { ascending: true })
        .limit(60)

      if (term) query = query.ilike('title', `%${term}%`)

      const { data, error } = await query
      if (!active) return

      if (error) {
        setTopicsError(`Não foi possível consultar o banco de temas bíblicos. (${error.message})`)
        setTopics([])
        setTopicReferences([])
        setLoadingTopics(false)
        return
      }

      const loadedTopics = (data ?? []) as BibleTopic[]
      setTopics(loadedTopics)
      setExpandedTopicId('')

      if (loadedTopics.length > 0) {
        const ids = loadedTopics.map((topic) => topic.id)
        const { data: references, error: referencesError } = await supabase
          .from('bible_topic_references')
          .select('id, topic_id, book_id, chapter, verse_start, verse_end, relationship_note')
          .in('topic_id', ids)

        if (!active) return
        if (referencesError) {
          setTopicsError(`Os textos relacionados aos temas não puderam ser carregados. (${referencesError.message})`)
        } else {
          setTopicReferences((references ?? []) as BibleTopicReference[])
        }
      } else {
        setTopicReferences([])
      }

      if (active) setLoadingTopics(false)
    }

    void loadTopics()
    return () => { active = false }
  }, [activeStudyTab, topicSearch])

  const selectedBook = useMemo(
    () => books.find((book) => book.id === selectedBookId),
    [books, selectedBookId],
  )

  const filteredBooks = useMemo(() => {
    const term = normalizeText(searchTerm.trim())
    if (!term) return books
    return books.filter((book) => normalizeText(book.name).includes(term))
  }, [books, searchTerm])

  const oldTestamentBooks = filteredBooks.filter((book) => book.testament === 'AT')
  const newTestamentBooks = filteredBooks.filter((book) => book.testament === 'NT')

  function chooseBook(book: BibleBook) {
    setSelectedBookId(book.id)
    setSelectedChapter(1)
    setSelectedVerse(null)
  }

  function chooseChapter(chapter: number) {
    setSelectedChapter(chapter)
    setSelectedVerse(null)
  }

  const bookMap = useMemo(() => new Map(books.map((book) => [book.id, book])), [books])

  const visibleSermonIdeas = useMemo(
    () => sermonTypeFilter === 'all' ? sermonIdeas : sermonIdeas.filter((sermon) => sermon.sermon_type === sermonTypeFilter),
    [sermonIdeas, sermonTypeFilter],
  )

  const studyPanelStyle: CSSProperties & { '--study-font-scale': number } = { '--study-font-scale': studyFontScale }
  const selectedPrintCount = Object.values(printSections).filter(Boolean).length

  function togglePrintSection(key: PrintSectionKey) {
    setPrintSections((current) => ({ ...current, [key]: !current[key] }))
  }

  function handlePrintSelectedMaterial() {
    if (!selectedVerse || selectedPrintCount === 0) return
    setPrintDialogOpen(false)
    // Aguarda o fechamento do diálogo antes de abrir a janela nativa de impressão.
    window.setTimeout(() => window.print(), 120)
  }

  function formatReferenceFromIds(
    bookId: string,
    chapter: number,
    verseStart: number,
    verseEnd: number,
  ) {
    const book = bookMap.get(bookId)
    if (!book) return null
    return `${book.name} ${chapter}:${verseStart}${verseEnd !== verseStart ? `-${verseEnd}` : ''}`
  }

  function openReference(
    bookId: string,
    chapter: number,
    verseStart: number | null,
    verseEnd: number | null,
    relationshipNote: string | null,
  ) {
    const book = bookMap.get(bookId)
    if (!book) return

    let label = `${book.name} ${chapter}`
    if (verseStart !== null) {
      label += `:${verseStart}`
      if (verseEnd !== null && verseEnd !== verseStart) label += `-${verseEnd}`
    }

    setSelectedReference({ bookId, chapter, verseStart, verseEnd, label, relationshipNote })
  }

  function closeReference() {
    setSelectedReference(null)
  }

  if (editorialOpen) {
    return (
      <ContentStudio
        onClose={() => setEditorialOpen(false)}
        initialBookId={selectedBookId}
        initialChapter={selectedChapter}
        initialVerseNumber={selectedVerse?.verse_number ?? 1}
      />
    )
  }

  return (
    <section className="reader-page">
      <div className="reader-intro">
        <div>
          <span className="eyebrow"><span className="eyebrow-line" />LEITURA DAS ESCRITURAS</span>
          <h1>Explore a Bíblia.</h1>
          <p>Leia os livros e capítulos das Escrituras. Selecione um versículo para abrir sua área de estudo, com explicações, referências e aplicações para o ensino da Palavra.</p>
        </div>
        <div className="reader-intro-actions">
          <div className="reader-catalog-status"><CheckCircle2 size={17} /><span>Catálogo conectado</span><strong>{books.length || '—'} livros</strong></div>
          <button type="button" className="reader-editorial-open" onClick={() => setEditorialOpen(true)}>
            <Sparkles size={15} /> Painel editorial
          </button>
        </div>
      </div>

      {booksError ? (
        <div className="reader-error"><AlertCircle size={20} /><div><strong>Não foi possível conectar ao catálogo</strong><p>{booksError}</p><button type="button" onClick={() => window.location.reload()}>Tentar novamente</button></div></div>
      ) : (
        <div className="reader-layout">
          <aside className="reader-books-panel">
            <div className="reader-panel-heading">
              <div><span className="eyebrow small-eyebrow">BIBLIOTECA</span><h2>Livros bíblicos</h2></div>
              <span className="reader-count">{books.length}</span>
            </div>
            <label className="reader-search">
              <Search size={16} />
              <input value={searchTerm} onChange={(event: { target: { value: string } }) => setSearchTerm(event.target.value)} placeholder="Buscar livro..." aria-label="Buscar livro bíblico" />
            </label>

            {loadingBooks ? (
              <div className="reader-loading"><LoaderCircle size={20} className="reader-spinner" /><span>Carregando os livros...</span></div>
            ) : (
              <div className="reader-book-list">
                <div className="reader-testament-title">ANTIGO TESTAMENTO <span>{oldTestamentBooks.length}</span></div>
                {oldTestamentBooks.map((book) => (
                  <button type="button" key={book.id} className={`reader-book-item ${selectedBookId === book.id ? 'selected' : ''}`} onClick={() => chooseBook(book)}>
                    <span>{book.name}</span><small>{book.chapters_count}</small>
                  </button>
                ))}
                <div className="reader-testament-title new-testament-title">NOVO TESTAMENTO <span>{newTestamentBooks.length}</span></div>
                {newTestamentBooks.map((book) => (
                  <button type="button" key={book.id} className={`reader-book-item ${selectedBookId === book.id ? 'selected' : ''}`} onClick={() => chooseBook(book)}>
                    <span>{book.name}</span><small>{book.chapters_count}</small>
                  </button>
                ))}
                {filteredBooks.length === 0 && <p className="reader-no-results">Nenhum livro encontrado.</p>}
              </div>
            )}
            <div className="reader-panel-foot"><BookText size={14} /><span>39 livros no Antigo e 27 no Novo Testamento</span></div>
          </aside>

          <div className="reader-main-panel">
            {selectedBook ? (
              <>
                <div className="reader-book-header">
                  <div className="reader-book-symbol"><BookOpen size={23} /></div>
                  <div className="reader-book-title">
                    <span>{selectedBook.testament === 'AT' ? 'ANTIGO TESTAMENTO' : 'NOVO TESTAMENTO'}</span>
                    <h2>{selectedBook.name}</h2>
                    <p>{selectedBook.chapters_count} capítulos</p>
                  </div>
                  <span className="reader-chapter-total">{selectedBook.chapters_count} capítulos</span>
                </div>

                <div className="reader-chapters-section">
                  <div className="reader-section-title"><div><span className="eyebrow small-eyebrow">NAVEGAÇÃO</span><h3>Escolha o capítulo</h3></div><span>Capítulo {selectedChapter} de {selectedBook.chapters_count}</span></div>
                  <div className="reader-chapter-grid">
                    {Array.from({ length: selectedBook.chapters_count }, (_, index) => index + 1).map((chapter) => (
                      <button type="button" key={chapter} className={selectedChapter === chapter ? 'active' : ''} aria-pressed={selectedChapter === chapter} onClick={() => chooseChapter(chapter)}>{chapter}</button>
                    ))}
                  </div>
                </div>

                <div className="reader-text-card">
                  <div className="reader-text-heading">
                    <div><span className="eyebrow small-eyebrow">LEITURA BÍBLICA · BÍBLIA LIVRE 2018</span><h3>{selectedBook.name} {selectedChapter}</h3></div>
                    <span className="reader-text-status">{verses.length > 0 ? `${verses.length} versículos` : 'Texto em preparação'}</span>
                  </div>

                  {loadingVerses ? (
                    <div className="reader-loading reader-verses-loading"><LoaderCircle size={21} className="reader-spinner" /><span>Consultando os versículos...</span></div>
                  ) : versesError ? (
                    <div className="reader-empty-state reader-inline-error"><AlertCircle size={27} /><strong>Não foi possível carregar este capítulo</strong><p>{versesError}</p></div>
                  ) : verses.length > 0 ? (
                    <div className="reader-verses-list">
                      {verses.map((verse) => (
                        <article className={`reader-verse ${selectedVerse?.id === verse.id ? 'selected' : ''}`} key={verse.id}>
                          <span>{verse.verse_number}</span>
                          <div className="reader-verse-body">
                            <p>{verse.verse_text}</p>
                            <button type="button" className="reader-verse-action" onClick={() => setSelectedVerse(verse)} aria-pressed={selectedVerse?.id === verse.id}>
                              <BookMarked size={14} /> {selectedVerse?.id === verse.id ? 'Estudo selecionado' : 'Estudar este versículo'}
                            </button>
                          </div>
                        </article>
                      ))}
                      <div className="reader-version-note">
                        Bíblia Livre (BL), edição 2018. Copyright © 2018 Diego Santos, Mario Sérgio e Marco Teles. Licença CC BY 3.0 Brasil.{' '}
                        <a href="https://ebible.org/find/show.php?id=porbr2018" target="_blank" rel="noreferrer">Informações da tradução <ArrowUpRight size={11} /></a>
                      </div>
                    </div>
                  ) : (
                    <div className="reader-empty-state">
                      <div className="reader-empty-icon"><BookOpen size={27} /></div>
                      <strong>Não encontramos versículos neste capítulo.</strong>
                      <p>Confira se o capítulo existe na tradução Bíblia Livre 2018 e se a consulta ao Supabase está liberada.</p>
                      <span>O Universo Bíblico não exibirá textos inventados ou sem origem verificada.</span>
                    </div>
                  )}
                </div>

                {selectedVerse && (
                  <section ref={studyPanelRef} className="reader-study-panel" aria-live="polite" style={studyPanelStyle}>
                    <div className="reader-study-header">
                      <div>
                        <span className="eyebrow small-eyebrow">ÁREA DE ESTUDO</span>
                        <h3>{selectedBook.name} {selectedChapter}:{selectedVerse.verse_number}</h3>
                      </div>
                      <div className="reader-study-header-actions">
                        <div className="reader-font-controls" role="group" aria-label="Tamanho do texto do estudo">
                          <button type="button" onClick={() => setStudyFontScale((current) => Math.max(0.9, Math.round((current - 0.1) * 100) / 100))} disabled={studyFontScale <= 0.9} aria-label="Diminuir tamanho da letra" title="Diminuir letra"><Minus size={16} /><span>A−</span></button>
                          <span className="reader-font-percent" aria-live="polite">{Math.round(studyFontScale * 100)}%</span>
                          <button type="button" onClick={() => setStudyFontScale((current) => Math.min(1.6, Math.round((current + 0.1) * 100) / 100))} disabled={studyFontScale >= 1.6} aria-label="Aumentar tamanho da letra" title="Aumentar letra"><Plus size={16} /><span>A+</span></button>
                          <button type="button" className="reader-font-reset" onClick={() => setStudyFontScale(1.15)} aria-label="Restaurar tamanho padrão" title="Restaurar tamanho padrão">Padrão</button>
                        </div>
                        <button type="button" className="reader-print-trigger" onClick={() => setPrintDialogOpen(true)} aria-label="Imprimir ou salvar estudo em PDF" title="Imprimir ou salvar em PDF">
                          <Printer size={16} /><span>Imprimir / PDF</span>
                        </button>
                        <button type="button" className="reader-study-close" onClick={() => setSelectedVerse(null)} aria-label="Fechar estudo"><X size={18} /></button>
                      </div>
                    </div>
                    <blockquote className="reader-study-verse">“{selectedVerse.verse_text}”</blockquote>

                    <div className="reader-study-tabs" role="tablist" aria-label="Ferramentas de estudo">
                      <button type="button" role="tab" aria-selected={activeStudyTab === 'explanation'} className={activeStudyTab === 'explanation' ? 'active' : ''} onClick={() => setActiveStudyTab('explanation')}><BookOpen size={15} />Estudo</button>
                      <button type="button" role="tab" aria-selected={activeStudyTab === 'sermons'} className={activeStudyTab === 'sermons' ? 'active' : ''} onClick={() => setActiveStudyTab('sermons')}><Mic size={15} />Aplicações em sermão <span>{sermonIdeas.length || ''}</span></button>
                      <button type="button" role="tab" aria-selected={activeStudyTab === 'topics'} className={activeStudyTab === 'topics' ? 'active' : ''} onClick={() => setActiveStudyTab('topics')}><Tags size={15} />Banco de temas</button>
                    </div>

                    {activeStudyTab === 'explanation' && (
                      <div className="reader-study-tab-content">
                        {loadingStudy ? (
                          <div className="reader-loading"><LoaderCircle size={19} className="reader-spinner" /><span>Consultando a biblioteca de estudos...</span></div>
                        ) : studyError ? (
                          <div className="reader-study-empty reader-study-error"><AlertCircle size={20} /><strong>Não foi possível carregar o estudo</strong><p>{studyError}</p></div>
                        ) : studyEntry ? (
                          <div className="reader-study-content">
                            <h4>{studyEntry.title}</h4>
                            <div className="reader-study-section"><span>EXPLICAÇÃO DO VERSÍCULO</span><p>{studyEntry.explanation}</p></div>
                            {studyEntry.context_note && <div className="reader-study-section"><span>CONTEXTO</span><p>{studyEntry.context_note}</p></div>}
                            {studyEntry.practical_teaching && <div className="reader-study-section"><span>ENSINAMENTO BÍBLICO</span><p>{studyEntry.practical_teaching}</p></div>}
                            {studyEntry.historical_context && <div className="reader-study-section"><span>CONTEXTO DO LIVRO E DA PASSAGEM</span><p>{studyEntry.historical_context}</p></div>}
                            {studyEntry.original_language_note && <div className="reader-study-section"><span>OBSERVAÇÕES SOBRE O TEXTO ORIGINAL</span><p>{studyEntry.original_language_note}</p></div>}
                            {studyEntry.theological_connections && <div className="reader-study-section"><span>CONEXÕES BÍBLICAS E DOUTRINÁRIAS</span><p>{studyEntry.theological_connections}</p></div>}
                            {studyEntry.personal_application && <div className="reader-study-section reader-personal-application"><span>APLICAÇÃO PESSOAL</span><p>{studyEntry.personal_application}</p></div>}
                            {studyEntry.reflection_questions && <div className="reader-study-section"><span>PERGUNTAS PARA REFLEXÃO E ENSINO</span><p>{studyEntry.reflection_questions}</p></div>}
                            {studyReferences.length > 0 && (
                              <div className="reader-study-section">
                                <span>REFERÊNCIAS CRUZADAS</span>
                                <div className="reader-study-references">
                                  {studyReferences.map((reference) => {
                                    const label = formatReference(reference.target_book_id, reference.target_chapter, reference.target_verse_start, reference.target_verse_end, books)
                                    if (!label) return null
                                    return <button type="button" className="reader-study-reference reader-reference-link" key={reference.id} onClick={() => openReference(reference.target_book_id, reference.target_chapter, reference.target_verse_start, reference.target_verse_end, reference.relationship_note)}><strong>{label}</strong>{reference.relationship_note && <p>{reference.relationship_note}</p>}</button>
                                  })}
                                </div>
                              </div>
                            )}
                            {referencesError && <p className="reader-study-muted">{referencesError}</p>}
                            <p className="reader-study-authorship">Estudo original do Universo Bíblico. A interpretação é apresentada em linguagem própria, com referências bíblicas identificadas e revisão editorial.</p>
                          </div>
                        ) : (
                          <div className="reader-study-empty">
                            <div className="reader-empty-icon"><BookMarked size={24} /></div>
                            <strong>O estudo deste versículo está em preparação.</strong>
                            <p>A passagem já está disponível para leitura. A explicação, o contexto e as referências cruzadas aparecerão aqui assim que o conteúdo for elaborado e revisado.</p>
                            <span>Leitura bíblica: Bíblia Livre 2018 · BLIVRE-2018</span>
                          </div>
                        )}
                      </div>
                    )}

                    {activeStudyTab === 'sermons' && (
                      <div className="reader-study-tab-content">
                        <div className="reader-tab-intro">
                          <span className="eyebrow small-eyebrow">DO TEXTO À PREGAÇÃO</span>
                          <h4>Aplicações em sermão</h4>
                          <p>Temas de mensagem relacionados a esta passagem, com estrutura, desenvolvimento e referências para preparar a pregação.</p>
                        </div>
                        {!loadingSermons && !sermonsError && sermonIdeas.length > 0 && (
                          <div className="reader-sermon-type-filter" role="group" aria-label="Filtrar por tipo de sermão">
                            <span>TIPO DE SERMÃO</span>
                            <div>
                              <button type="button" className={sermonTypeFilter === 'all' ? 'active' : ''} onClick={() => setSermonTypeFilter('all')}>Todos</button>
                              <button type="button" className={sermonTypeFilter === 'expository' ? 'active' : ''} onClick={() => setSermonTypeFilter('expository')}>Expositivo</button>
                              <button type="button" className={sermonTypeFilter === 'textual' ? 'active' : ''} onClick={() => setSermonTypeFilter('textual')}>Textual</button>
                              <button type="button" className={sermonTypeFilter === 'thematic' ? 'active' : ''} onClick={() => setSermonTypeFilter('thematic')}>Temático</button>
                            </div>
                            {sermonTypeFilter !== 'all' && <p>{sermonTypeDescription(sermonTypeFilter)}</p>}
                          </div>
                        )}
                        {loadingSermons ? (
                          <div className="reader-loading"><LoaderCircle size={19} className="reader-spinner" /><span>Buscando aplicações em sermão...</span></div>
                        ) : sermonsError ? (
                          <div className="reader-study-empty reader-study-error"><AlertCircle size={20} /><strong>Não foi possível carregar os sermões</strong><p>{sermonsError}</p></div>
                        ) : sermonIdeas.length === 0 ? (
                          <div className="reader-study-empty">
                            <div className="reader-empty-icon"><Mic size={24} /></div>
                            <strong>Ainda não há sermões publicados para este versículo.</strong>
                            <p>Novas sugestões serão acrescentadas à biblioteca à medida que os estudos forem elaborados e revisados.</p>
                          </div>
                        ) : visibleSermonIdeas.length === 0 ? (
                          <div className="reader-study-empty"><div className="reader-empty-icon"><Mic size={24} /></div><strong>Não há sermões deste tipo para este versículo.</strong><p>Escolha outro formato ou volte para a opção Todos. A biblioteca receberá novas mensagens conforme os estudos forem revisados.</p></div>
                        ) : (
                          <div className="reader-sermon-list">
                            {visibleSermonIdeas.map((sermon) => {
                              const expanded = expandedSermonId === sermon.id
                              const points = sermonPoints.filter((point) => point.sermon_idea_id === sermon.id)
                              const references = sermonReferences.filter((reference) => reference.sermon_idea_id === sermon.id)
                              return (
                                <article className={`reader-sermon-card ${expanded ? 'expanded' : ''}`} key={sermon.id}>
                                  <button type="button" className="reader-sermon-toggle" onClick={() => setExpandedSermonId(expanded ? '' : sermon.id)} aria-expanded={expanded}>
                                    <span className="reader-sermon-icon"><Mic size={18} /></span>
                                    <span className="reader-sermon-title-wrap">
                                      <span className="reader-sermon-type">{sermonTypeLabel(sermon.sermon_type)}{sermon.estimated_minutes ? ` · ${sermon.estimated_minutes} min` : ''}</span>
                                      <strong>{sermon.title}</strong>
                                      <small>{sermon.central_idea}</small>
                                    </span>
                                    {expanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                                  </button>
                                  {expanded && (
                                    <div className="reader-sermon-detail">
                                      {sermon.objective && <div className="reader-study-section"><span>OBJETIVO DA MENSAGEM</span><p>{sermon.objective}</p></div>}
                                      {sermon.introduction && <div className="reader-study-section"><span>INTRODUÇÃO</span><p>{sermon.introduction}</p></div>}
                                      {points.length > 0 && (
                                        <div className="reader-study-section">
                                          <span>DESENVOLVIMENTO</span>
                                          <div className="reader-sermon-points">
                                            {points.map((point) => (
                                              <div className="reader-sermon-point" key={point.id}>
                                                <strong>{point.sort_order}. {point.heading}</strong>
                                                <p>{point.development}</p>
                                                {point.practical_application && <div className="reader-sermon-application"><b>Aplicação:</b> {point.practical_application}</div>}
                                              </div>
                                            ))}
                                          </div>
                                        </div>
                                      )}
                                      {references.length > 0 && (
                                        <div className="reader-study-section">
                                          <span>REFERÊNCIAS PARA APROFUNDAR</span>
                                          <div className="reader-study-references">
                                            {references.map((reference) => {
                                              const label = formatReferenceFromIds(reference.target_book_id, reference.target_chapter, reference.target_verse_start, reference.target_verse_end)
                                              if (!label) return null
                                              return <button type="button" className="reader-study-reference reader-reference-link" key={reference.id} onClick={() => openReference(reference.target_book_id, reference.target_chapter, reference.target_verse_start, reference.target_verse_end, reference.relationship_note)}><strong>{label}</strong>{reference.relationship_note && <p>{reference.relationship_note}</p>}</button>
                                            })}
                                          </div>
                                        </div>
                                      )}
                                      {sermon.conclusion && <div className="reader-study-section"><span>CONCLUSÃO</span><p>{sermon.conclusion}</p></div>}
                                      {sermon.pastoral_application && <div className="reader-study-section reader-personal-application"><span>APLICAÇÃO À VIDA E À IGREJA</span><p>{sermon.pastoral_application}</p></div>}
                                      {sermon.response_invitation && <div className="reader-study-section"><span>APELO E RESPOSTA</span><p>{sermon.response_invitation}</p></div>}
                                      <p className="reader-study-authorship">Esboço original do Universo Bíblico. O pregador deve conferir o contexto das passagens e desenvolver a mensagem com responsabilidade pastoral.</p>
                                    </div>
                                  )}
                                </article>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {activeStudyTab === 'topics' && (
                      <div className="reader-study-tab-content">
                        <div className="reader-tab-intro">
                          <span className="eyebrow small-eyebrow">PESQUISA TEMÁTICA</span>
                          <h4>Banco de temas bíblicos</h4>
                          <p>Pesquise assuntos e encontre uma seleção de passagens relacionadas em diferentes livros da Bíblia.</p>
                        </div>
                        <label className="reader-topic-search">
                          <Search size={16} />
                          <input value={topicSearch} onChange={(event: { target: { value: string } }) => setTopicSearch(event.target.value)} placeholder="Ex.: fé, oração, criação, perdão..." aria-label="Pesquisar temas bíblicos" />
                        </label>
                        {loadingTopics ? (
                          <div className="reader-loading"><LoaderCircle size={19} className="reader-spinner" /><span>Pesquisando temas bíblicos...</span></div>
                        ) : topicsError ? (
                          <div className="reader-study-empty reader-study-error"><AlertCircle size={20} /><strong>Não foi possível consultar os temas</strong><p>{topicsError}</p></div>
                        ) : topics.length === 0 ? (
                          <div className="reader-study-empty"><div className="reader-empty-icon"><Tags size={24} /></div><strong>Nenhum tema encontrado.</strong><p>Tente outra palavra ou consulte novamente quando novos temas forem publicados.</p></div>
                        ) : (
                          <div className="reader-topic-list">
                            {topics.map((topic) => {
                              const expanded = expandedTopicId === topic.id
                              const references = topicReferences.filter((reference) => reference.topic_id === topic.id)
                              const isRelated = Boolean(selectedVerse && references.some((reference) =>
                                reference.book_id === selectedBookId &&
                                reference.chapter === selectedChapter &&
                                reference.verse_start <= selectedVerse.verse_number &&
                                reference.verse_end >= selectedVerse.verse_number
                              ))
                              return (
                                <article className={`reader-topic-card ${expanded ? 'expanded' : ''}`} key={topic.id}>
                                  <button type="button" className="reader-topic-toggle" onClick={() => setExpandedTopicId(expanded ? '' : topic.id)} aria-expanded={expanded}>
                                    <span className="reader-topic-icon"><Tags size={17} /></span>
                                    <span className="reader-topic-title-wrap"><strong>{topic.title}</strong><small>{topic.summary}</small>{isRelated && <em>Relacionado ao versículo atual</em>}</span>
                                    {expanded ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
                                  </button>
                                  {expanded && (
                                    <div className="reader-topic-detail">
                                      {topic.description && <p>{topic.description}</p>}
                                      {references.length > 0 ? (
                                        <div className="reader-topic-references">
                                          <span>PASSAGENS RELACIONADAS</span>
                                          {references.map((reference) => {
                                            const label = formatReferenceFromIds(reference.book_id, reference.chapter, reference.verse_start, reference.verse_end)
                                            if (!label) return null
                                            return <button type="button" className="reader-reference-link" key={reference.id} onClick={() => openReference(reference.book_id, reference.chapter, reference.verse_start, reference.verse_end, reference.relationship_note)}><strong>{label}</strong>{reference.relationship_note && <p>{reference.relationship_note}</p>}</button>
                                          })}
                                        </div>
                                      ) : <small>As referências deste tema ainda estão sendo organizadas.</small>}
                                    </div>
                                  )}
                                </article>
                              )
                            })}
                          </div>
                        )}
                        <p className="reader-study-authorship">Os temas são organizados a partir de passagens bíblicas relacionadas. A associação não substitui a leitura do contexto de cada texto.</p>
                      </div>
                    )}

                    <div className="reader-study-footer">
                      <Sparkles size={14} />
                      <span>Conhecimento bíblico organizado para leitura, estudo e ensino das Escrituras.</span>
                    </div>
                  </section>
                )}

                {selectedVerse && printDialogOpen && (
                  <div className="reader-print-dialog-backdrop" role="presentation" onMouseDown={(event) => {
                    if (event.target === event.currentTarget) setPrintDialogOpen(false)
                  }}>
                    <section className="reader-print-dialog" role="dialog" aria-modal="true" aria-labelledby="reader-print-dialog-title">
                      <div className="reader-print-dialog-header">
                        <div className="reader-print-dialog-icon"><Printer size={20} /></div>
                        <div>
                          <span className="eyebrow small-eyebrow">UNIVERSO BÍBLICO</span>
                          <h3 id="reader-print-dialog-title">Preparar material para impressão</h3>
                          <p>Escolha as partes que deseja incluir no documento.</p>
                        </div>
                        <button type="button" className="reader-study-close" onClick={() => setPrintDialogOpen(false)} aria-label="Fechar preparação de impressão"><X size={18} /></button>
                      </div>

                      <div className="reader-print-dialog-actions">
                        <span>{selectedPrintCount} de {PRINT_SECTION_OPTIONS.length} seções selecionadas</span>
                        <div>
                          <button type="button" onClick={() => setPrintSections({ ...DEFAULT_PRINT_SECTIONS })}>Selecionar tudo</button>
                          <button type="button" onClick={() => setPrintSections({ verseText: false, explanation: false, context: false, originalLanguage: false, references: false, applications: false, sermon: false })}>Limpar seleção</button>
                        </div>
                      </div>

                      <div className="reader-print-options">
                        {PRINT_SECTION_OPTIONS.map((option) => (
                          <label className="reader-print-option" key={option.key}>
                            <input type="checkbox" checked={printSections[option.key]} onChange={() => togglePrintSection(option.key)} />
                            <span className="reader-print-option-copy">
                              <strong>{option.label}</strong>
                              <small>{option.description}</small>
                            </span>
                          </label>
                        ))}
                      </div>

                      <div className="reader-print-dialog-footer">
                        <button type="button" className="reader-print-cancel" onClick={() => setPrintDialogOpen(false)}>Cancelar</button>
                        <button type="button" className="reader-print-confirm" onClick={handlePrintSelectedMaterial} disabled={selectedPrintCount === 0}>
                          <Printer size={16} /> Imprimir / Salvar em PDF
                        </button>
                      </div>
                      <p className="reader-print-help">Na janela seguinte, selecione uma impressora ou escolha “Salvar como PDF”.</p>
                    </section>
                  </div>
                )}

                {selectedVerse && (
                  <article className="reader-print-document" aria-hidden="true">
                    <header className="reader-print-document-header">
                      <div className="reader-print-brand">UNIVERSO BÍBLICO</div>
                      <div className="reader-print-subtitle">Estudo das Escrituras</div>
                    </header>
                    <h1>{selectedBook.name} {selectedChapter}:{selectedVerse.verse_number}</h1>
                    <p className="reader-print-document-meta">Bíblia Livre (BL), edição 2018 · BLIVRE-2018</p>

                    {printSections.verseText && (
                      <section className="reader-print-section">
                        <h2>Texto bíblico</h2>
                        <blockquote>{selectedVerse.verse_text}</blockquote>
                      </section>
                    )}

                    {printSections.explanation && (
                      <section className="reader-print-section">
                        <h2>Explicação aprofundada</h2>
                        {studyEntry ? <>
                          <h3>{studyEntry.title}</h3>
                          <p>{studyEntry.explanation}</p>
                          {studyEntry.reflection_questions && <><h3>Perguntas para reflexão e ensino</h3><p>{studyEntry.reflection_questions}</p></>}
                        </> : <p>O estudo deste versículo ainda não está disponível na biblioteca.</p>}
                      </section>
                    )}

                    {printSections.context && (
                      <section className="reader-print-section">
                        <h2>Contexto bíblico</h2>
                        {studyEntry?.context_note && <p>{studyEntry.context_note}</p>}
                        {studyEntry?.historical_context && <p>{studyEntry.historical_context}</p>}
                        {!studyEntry?.context_note && !studyEntry?.historical_context && <p>Não há notas de contexto publicadas para este versículo.</p>}
                      </section>
                    )}

                    {printSections.originalLanguage && (
                      <section className="reader-print-section">
                        <h2>Palavras originais</h2>
                        <p>{studyEntry?.original_language_note || 'Não há observações sobre os idiomas originais publicadas para este versículo.'}</p>
                      </section>
                    )}

                    {printSections.references && (
                      <section className="reader-print-section">
                        <h2>Referências cruzadas</h2>
                        {studyReferences.length > 0 ? studyReferences.map((reference) => {
                          const label = formatReference(reference.target_book_id, reference.target_chapter, reference.target_verse_start, reference.target_verse_end, books)
                          if (!label) return null
                          return <div className="reader-print-reference" key={reference.id}><strong>{label}</strong>{reference.relationship_note && <p>{reference.relationship_note}</p>}</div>
                        }) : <p>Não há referências cruzadas publicadas para este versículo.</p>}
                      </section>
                    )}

                    {printSections.applications && (
                      <section className="reader-print-section">
                        <h2>Aplicações práticas</h2>
                        {studyEntry?.practical_teaching && <p>{studyEntry.practical_teaching}</p>}
                        {studyEntry?.personal_application && <p>{studyEntry.personal_application}</p>}
                        {!studyEntry?.practical_teaching && !studyEntry?.personal_application && <p>Não há aplicações práticas publicadas para este versículo.</p>}
                      </section>
                    )}

                    {printSections.sermon && (
                      <section className="reader-print-section">
                        <h2>Sermões relacionados</h2>
                        {sermonIdeas.length > 0 ? sermonIdeas.map((sermon) => {
                          const points = sermonPoints.filter((point) => point.sermon_idea_id === sermon.id)
                          const references = sermonReferences.filter((reference) => reference.sermon_idea_id === sermon.id)
                          return (
                            <div className="reader-print-sermon" key={sermon.id}>
                              <h3>{sermon.title}</h3>
                              <p className="reader-print-sermon-type">{sermonTypeLabel(sermon.sermon_type)}{sermon.estimated_minutes ? ` · ${sermon.estimated_minutes} minutos` : ''}</p>
                              <h4>Ideia central</h4><p>{sermon.central_idea}</p>
                              {sermon.objective && <><h4>Objetivo da mensagem</h4><p>{sermon.objective}</p></>}
                              {sermon.introduction && <><h4>Introdução</h4><p>{sermon.introduction}</p></>}
                              {points.length > 0 && <><h4>Desenvolvimento</h4>{points.map((point) => <div className="reader-print-sermon-point" key={point.id}><strong>{point.sort_order}. {point.heading}</strong><p>{point.development}</p>{point.practical_application && <p><strong>Aplicação:</strong> {point.practical_application}</p>}</div>)}</>}
                              {references.length > 0 && <><h4>Referências bíblicas</h4>{references.map((reference) => {
                                const label = formatReferenceFromIds(reference.target_book_id, reference.target_chapter, reference.target_verse_start, reference.target_verse_end)
                                return label ? <p key={reference.id}><strong>{label}.</strong> {reference.relationship_note || ''}</p> : null
                              })}</>}
                              {sermon.conclusion && <><h4>Conclusão</h4><p>{sermon.conclusion}</p></>}
                              {sermon.pastoral_application && <><h4>Aplicação à vida e à igreja</h4><p>{sermon.pastoral_application}</p></>}
                              {sermon.response_invitation && <><h4>Apelo e resposta</h4><p>{sermon.response_invitation}</p></>}
                            </div>
                          )
                        }) : <p>Não há sermões publicados para este versículo.</p>}
                      </section>
                    )}

                    <footer className="reader-print-document-footer">
                      <p>Universo Bíblico · Conhecimento, compreensão e aprofundamento das Escrituras.</p>
                      <p>Texto bíblico: Bíblia Livre (BL), edição 2018. Copyright © 2018 Diego Santos, Mario Sérgio e Marco Teles. Licença CC BY 3.0 Brasil. <span>https://ebible.org/find/show.php?id=porbr2018</span></p>
                      <p>Material de estudo elaborado para consulta e ensino bíblico.</p>
                    </footer>
                  </article>
                )}
              </>

            ) : (
              <div className="reader-empty-state reader-no-book"><BookOpen size={30} /><strong>{loadingBooks ? 'Carregando a biblioteca...' : 'Nenhum livro disponível'}</strong><p>Quando o catálogo estiver disponível, os livros aparecerão aqui.</p></div>
            )}
          </div>
        </div>
      )}
      {selectedReference && (
        <div className="reader-reference-backdrop" onClick={closeReference}>
          <aside
            className="reader-reference-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={`Texto biblico: ${selectedReference.label}`}
            onClick={(event) => event.stopPropagation()}
          >
            <header className="reader-reference-header">
              <div>
                <span>TEXTO BIBLICO RELACIONADO</span>
                <h3>{selectedReference.label}</h3>
                {selectedReference.relationshipNote && <p>{selectedReference.relationshipNote}</p>}
              </div>
              <button type="button" className="reader-reference-close" onClick={closeReference} aria-label="Fechar referencia"><X size={20} /></button>
            </header>
            <div className="reader-reference-content">
              {referenceLoading ? (
                <div className="reader-reference-state"><LoaderCircle size={22} className="reader-reference-spinner" /><span>Carregando o texto biblico...</span></div>
              ) : referenceError ? (
                <div className="reader-reference-state reader-reference-error"><AlertCircle size={21} /><p>{referenceError}</p><button type="button" onClick={() => setSelectedReference((current) => current ? { ...current } : null)}>Tentar novamente</button></div>
              ) : referenceVerses.length > 0 ? (
                <div className="reader-reference-verses">
                  {referenceVerses.map((verse) => (
                    <article key={verse.id}>
                      <strong>{verse.verse_number}</strong>
                      <p>{verse.verse_text}</p>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="reader-reference-state"><BookOpen size={22} /><p>O texto desta referencia ainda nao esta disponivel nesta traducao.</p></div>
              )}
            </div>
            <p className="reader-reference-source">Texto biblico: Biblia Livre 2018 (BLIVRE-2018).</p>
          </aside>
        </div>
      )}
    </section>
  )
}
