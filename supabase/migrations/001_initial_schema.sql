-- Universo Bíblico: estrutura inicial de dados.
-- Esta migration é uma base técnica. Aplicar somente depois de criar o projeto Supabase
-- e revisar as políticas com o fluxo de autenticação/admin definido.

create extension if not exists pgcrypto;

create table if not exists public.bible_books (
  id uuid primary key default gen_random_uuid(),
  testament text not null check (testament in ('AT', 'NT')),
  name text not null,
  slug text not null unique,
  sort_order integer not null unique,
  chapters_count integer not null check (chapters_count > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.bible_verses (
  id uuid primary key default gen_random_uuid(),
  version_code text not null,
  book_id uuid not null references public.bible_books(id) on delete restrict,
  chapter integer not null check (chapter > 0),
  verse_number integer not null check (verse_number > 0),
  verse_text text not null,
  content_status text not null default 'pending' check (content_status in ('pending', 'licensed', 'public_domain')),
  created_at timestamptz not null default now(),
  unique (version_code, book_id, chapter, verse_number)
);

create table if not exists public.study_entries (
  id uuid primary key default gen_random_uuid(),
  book_id uuid references public.bible_books(id) on delete restrict,
  chapter integer check (chapter is null or chapter > 0),
  verse_number integer check (verse_number is null or verse_number > 0),
  title text not null,
  explanation text not null,
  context_note text,
  practical_teaching text,
  status text not null default 'draft' check (status in ('draft', 'review', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.knowledge_sources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  author text,
  publisher text,
  source_type text not null default 'reference',
  source_url text,
  rights_status text not null check (rights_status in ('original', 'public_domain', 'licensed', 'permission_pending', 'restricted')),
  permitted_uses text,
  rights_notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.study_source_links (
  study_entry_id uuid not null references public.study_entries(id) on delete cascade,
  source_id uuid not null references public.knowledge_sources(id) on delete restrict,
  contribution_note text,
  primary key (study_entry_id, source_id)
);

create table if not exists public.study_references (
  id uuid primary key default gen_random_uuid(),
  study_entry_id uuid not null references public.study_entries(id) on delete cascade,
  target_book_id uuid not null references public.bible_books(id) on delete restrict,
  target_chapter integer not null check (target_chapter > 0),
  target_verse_start integer check (target_verse_start is null or target_verse_start > 0),
  target_verse_end integer check (target_verse_end is null or target_verse_end >= target_verse_start),
  relationship_note text
);

create table if not exists public.user_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Nova conversa',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.conversation_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.user_conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  citations jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_bible_verses_reference
  on public.bible_verses (book_id, chapter, verse_number);
create index if not exists idx_study_entries_reference
  on public.study_entries (book_id, chapter, verse_number, status);
create index if not exists idx_user_conversations_user
  on public.user_conversations (user_id, updated_at desc);
create index if not exists idx_conversation_messages_conversation
  on public.conversation_messages (conversation_id, created_at);

-- RLS é habilitado desde o início. Políticas de leitura pública e administração
-- serão adicionadas após definirmos autenticação e permissões de curadoria.
alter table public.bible_books enable row level security;
alter table public.bible_verses enable row level security;
alter table public.study_entries enable row level security;
alter table public.knowledge_sources enable row level security;
alter table public.study_source_links enable row level security;
alter table public.study_references enable row level security;
alter table public.user_conversations enable row level security;
alter table public.conversation_messages enable row level security;

-- Conversas: somente o proprietário pode ler, criar, alterar e excluir.
create policy "users_manage_own_conversations"
  on public.user_conversations for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Mensagens: acesso somente quando a conversa pertence ao usuário autenticado.
create policy "users_manage_messages_in_own_conversations"
  on public.conversation_messages for all
  using (
    exists (
      select 1 from public.user_conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.user_conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  );

-- Não há política pública para inserir ou alterar textos, estudos ou fontes.
-- O conteúdo será publicado por um fluxo administrativo controlado.
