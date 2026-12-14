import { useState } from 'react'
import {
  ArrowRight, BookOpen, BookText, Bookmark, ChevronDown, ChevronRight,
  CircleHelp, Cross, FileText, Home, Library, Menu, MessageCircle,
  PanelLeftClose, Search, Send, Settings2, Sparkles, X
} from 'lucide-react'
import BibleReader from './components/BibleReader'

type Section = 'inicio' | 'biblia' | 'estudos' | 'sermoes' | 'biblioteca'

const navigation: { id: Section; label: string; icon: typeof Home }[] = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'biblia', label: 'Ler a Bíblia', icon: BookOpen },
  { id: 'estudos', label: 'Estudos bíblicos', icon: BookText },
  { id: 'sermoes', label: 'Preparar sermão', icon: FileText },
  { id: 'biblioteca', label: 'Minha biblioteca', icon: Library },
]

const sectionCopy: Record<Section, { eyebrow: string; title: string; description: string }> = {
  inicio: {
    eyebrow: 'SEU ESPAÇO DE ESTUDO',
    title: 'A Palavra no centro.',
    description: 'Um lugar para ler, compreender e aprofundar seu conhecimento das Escrituras, com clareza e fidelidade ao texto bíblico.',
  },
  biblia: {
    eyebrow: 'LEITURA DAS ESCRITURAS',
    title: 'Leia e compreenda.',
    description: 'Escolha um livro e capítulo para iniciar sua leitura.',
  },
  estudos: {
    eyebrow: 'APRENDIZADO BÍBLICO',
    title: 'Estude com profundidade.',
    description: 'Estudos organizados por passagem, personagem e assunto, com explicações claras e referências relacionadas.',
  },
  sermoes: {
    eyebrow: 'PREPARAÇÃO DE MENSAGENS',
    title: 'Prepare sua próxima mensagem.',
    description: 'Parta do texto bíblico, compreenda o contexto e organize uma mensagem fundamentada nas Escrituras.',
  },
  biblioteca: {
    eyebrow: 'CONTEÚDO SALVO',
    title: 'Sua biblioteca de estudos.',
    description: 'Guarde passagens, anotações, estudos e mensagens para consultar quando precisar.',
  },
}

function App() {
  const [section, setSection] = useState<Section>('inicio')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [notice, setNotice] = useState('')
  const copy = sectionCopy[section]

  function openSection(next: Section) {
    setSection(next)
    setMobileMenuOpen(false)
    setNotice('')
  }

  function submitQuestion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!question.trim()) return
    setNotice('A biblioteca de conhecimento e o assistente bíblico serão conectados em uma próxima etapa. Por enquanto, você já pode navegar pelos 66 livros cadastrados.')
    setQuestion('')
  }

  return (
    <div className="app-shell">
      {mobileMenuOpen && <button className="mobile-scrim" aria-label="Fechar menu" onClick={() => setMobileMenuOpen(false)} />}
      <aside className={`sidebar ${mobileMenuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark"><BookOpen size={23} strokeWidth={1.7} /></div>
          <div className="brand-copy"><strong>Universo Bíblico</strong><span>EXPLORE AS ESCRITURAS</span></div>
          <button className="icon-button sidebar-close" onClick={() => setMobileMenuOpen(false)} aria-label="Fechar menu"><X size={19} /></button>
        </div>

        <button className="workspace-switcher" onClick={() => setNotice('O perfil e as configurações da conta serão adicionados na etapa de autenticação.')}>
          <div className="workspace-avatar">U</div>
          <div><strong>Meu espaço</strong><span>Estudo pessoal</span></div>
          <ChevronDown size={16} />
        </button>

        <div className="nav-label">MENU PRINCIPAL</div>
        <nav className="main-nav" aria-label="Menu principal">
          {navigation.map((item) => {
            const Icon = item.icon
            return (
              <button key={item.id} className={`nav-item ${section === item.id ? 'active' : ''}`} onClick={() => openSection(item.id)}>
                <Icon size={18} strokeWidth={1.8} /><span>{item.label}</span>
                {item.id === 'inicio' && <span className="nav-dot" />}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-note">
          <div className="note-icon"><Cross size={17} /></div>
          <strong>Conhecer para viver.</strong>
          <p>Estudo cuidadoso, linguagem simples e a Bíblia no centro.</p>
        </div>

        <div className="sidebar-bottom">
          <button className="nav-item muted" onClick={() => setNotice('As configurações serão disponibilizadas em uma próxima etapa.')}><Settings2 size={18} /><span>Configurações</span></button>
          <button className="nav-item muted" onClick={() => setNotice('O canal de ajuda será criado junto com a primeira versão pública.')}><CircleHelp size={18} /><span>Ajuda e suporte</span></button>
          <div className="profile-row"><div className="profile-avatar">U</div><div><strong>Visitante</strong><span>Prévia do projeto</span></div><PanelLeftClose size={17} className="profile-action" /></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu-button" onClick={() => setMobileMenuOpen(true)} aria-label="Abrir menu"><Menu size={21} /></button>
          <div className="breadcrumb"><span>Espaço de estudo</span><ChevronRight size={14} /><strong>{navigation.find(item => item.id === section)?.label}</strong></div>
          <div className="topbar-actions"><span className="preview-pill"><span /> Projeto em construção</span><button className="icon-button search-button" aria-label="Pesquisar" onClick={() => setNotice('A pesquisa bíblica geral será conectada depois da biblioteca de conteúdo.')}><Search size={19} /></button></div>
        </header>

        <div className="content-wrap">
          {section === 'biblia' ? (
            <BibleReader />
          ) : (
            <>
              <section className="welcome-section">
                <div className="welcome-copy">
                  <div className="eyebrow"><span className="eyebrow-line" />{copy.eyebrow}</div>
                  <h1>{copy.title}</h1>
                  <p>{copy.description}</p>
                  <div className="welcome-actions">
                    <button className="primary-button" onClick={() => openSection('biblia')}>Começar a leitura <ArrowRight size={17} /></button>
                    <button className="text-button" onClick={() => openSection('estudos')}>Explorar estudos</button>
                  </div>
                </div>
                <div className="welcome-art" aria-hidden="true">
                  <div className="art-glow" />
                  <div className="art-book"><div className="book-page left-page" /><div className="book-page right-page" /><div className="book-spine" /></div>
                  <div className="art-caption"><span>LEITURA</span><i /> <span>REFLEXÃO</span><i /> <span>CONHECIMENTO</span></div>
                </div>
              </section>

              {notice && <div className="notice-bar"><Sparkles size={17} /><p>{notice}</p><button aria-label="Fechar aviso" onClick={() => setNotice('')}><X size={17} /></button></div>}

              <section className="section-heading"><div><span className="eyebrow small-eyebrow">COMECE POR AQUI</span><h2>O que você deseja fazer?</h2></div></section>
              <section className="action-grid">
                <button className="action-card featured-card" onClick={() => openSection('biblia')}>
                  <div className="card-icon green-icon"><BookOpen size={21} /></div><span className="card-kicker">LEITURA BÍBLICA</span><strong>Explorar as Escrituras</strong><p>Escolha um livro, capítulo e acompanhe o estudo de cada passagem.</p><span className="card-link">Abrir a Bíblia <ArrowRight size={15} /></span>
                </button>
                <button className="action-card" onClick={() => openSection('estudos')}>
                  <div className="card-icon sand-icon"><MessageCircle size={21} /></div><span className="card-kicker">PERGUNTAS E RESPOSTAS</span><strong>Entender uma passagem</strong><p>Investigue o contexto e o significado de um texto bíblico.</p><span className="card-link">Iniciar estudo <ArrowRight size={15} /></span>
                </button>
                <button className="action-card" onClick={() => openSection('sermoes')}>
                  <div className="card-icon blue-icon"><FileText size={21} /></div><span className="card-kicker">ENSINO E PREGAÇÃO</span><strong>Preparar uma mensagem</strong><p>Organize ideias e referências a partir de uma passagem.</p><span className="card-link">Preparar sermão <ArrowRight size={15} /></span>
                </button>
              </section>

              <section className="lower-grid">
                <div className="study-panel">
                  <div className="panel-heading"><div><span className="eyebrow small-eyebrow">CAMINHO DE LEITURA</span><h2>Comece pelo primeiro livro</h2></div><BookOpen size={20} /></div>
                  <div className="reading-row"><div className="reading-book-icon"><BookText size={23} /></div><div className="reading-info"><strong>Gênesis</strong><span>O início da narrativa bíblica</span></div><button className="round-arrow" onClick={() => openSection('biblia')} aria-label="Abrir Gênesis"><ArrowRight size={18} /></button></div>
                  <div className="reading-progress"><span style={{ width: '0%' }} /></div><div className="progress-caption"><span>Seu progresso de leitura</span><span>Comece quando desejar</span></div>
                </div>
                <div className="assistant-panel">
                  <div className="assistant-top"><div className="assistant-icon"><Sparkles size={19} /></div><div><strong>Converse sobre a Bíblia</strong><span>Assistente de estudo bíblico</span></div><span className="soon-label">EM PREPARAÇÃO</span></div>
                  <p className="assistant-description">Faça uma pergunta sobre uma passagem, personagem ou ensinamento das Escrituras.</p>
                  <form className="question-form" onSubmit={submitQuestion}><input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ex.: O que aprendemos em Gênesis 1?" aria-label="Digite sua pergunta" /><button type="submit" aria-label="Enviar pergunta"><Send size={17} /></button></form>
                  <div className="assistant-foot"><Bookmark size={14} /><span>As respostas terão referências bíblicas e fontes identificadas.</span></div>
                </div>
              </section>

              <footer className="footer"><span>© 2026 Universo Bíblico · Conhecimento e estudo das Escrituras</span><span>As Escrituras no centro de cada estudo.</span></footer>
            </>
          )}
        </div>
      </main>
    </div>
  )
}

export default App
