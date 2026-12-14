-- UNIVERSO BÍBLICO — Painel editorial
-- Parte 2/2: libera gravação somente para administradores autorizados.
-- A leitura pública de conteúdos publicados permanece válida.

begin;

grant usage on schema public to authenticated;

grant select, insert, update, delete on public.study_entries to authenticated;
grant select, insert, update, delete on public.study_references to authenticated;
grant select, insert, update, delete on public.study_source_links to authenticated;
grant select, insert, update, delete on public.knowledge_sources to authenticated;
grant select, insert, update, delete on public.sermon_ideas to authenticated;
grant select, insert, update, delete on public.sermon_outline_points to authenticated;
grant select, insert, update, delete on public.sermon_idea_references to authenticated;
grant select, insert, update, delete on public.bible_topics to authenticated;
grant select, insert, update, delete on public.bible_topic_references to authenticated;

alter table public.study_entries enable row level security;
alter table public.study_references enable row level security;
alter table public.study_source_links enable row level security;
alter table public.knowledge_sources enable row level security;
alter table public.sermon_ideas enable row level security;
alter table public.sermon_outline_points enable row level security;
alter table public.sermon_idea_references enable row level security;
alter table public.bible_topics enable row level security;
alter table public.bible_topic_references enable row level security;

drop policy if exists content_admin_manage_study_entries on public.study_entries;
create policy content_admin_manage_study_entries on public.study_entries
  for all to authenticated using (public.is_content_admin()) with check (public.is_content_admin());

drop policy if exists content_admin_manage_study_references on public.study_references;
create policy content_admin_manage_study_references on public.study_references
  for all to authenticated using (public.is_content_admin()) with check (public.is_content_admin());

drop policy if exists content_admin_manage_study_source_links on public.study_source_links;
create policy content_admin_manage_study_source_links on public.study_source_links
  for all to authenticated using (public.is_content_admin()) with check (public.is_content_admin());

drop policy if exists content_admin_manage_knowledge_sources on public.knowledge_sources;
create policy content_admin_manage_knowledge_sources on public.knowledge_sources
  for all to authenticated using (public.is_content_admin()) with check (public.is_content_admin());

drop policy if exists content_admin_manage_sermon_ideas on public.sermon_ideas;
create policy content_admin_manage_sermon_ideas on public.sermon_ideas
  for all to authenticated using (public.is_content_admin()) with check (public.is_content_admin());

drop policy if exists content_admin_manage_sermon_outline_points on public.sermon_outline_points;
create policy content_admin_manage_sermon_outline_points on public.sermon_outline_points
  for all to authenticated using (public.is_content_admin()) with check (public.is_content_admin());

drop policy if exists content_admin_manage_sermon_idea_references on public.sermon_idea_references;
create policy content_admin_manage_sermon_idea_references on public.sermon_idea_references
  for all to authenticated using (public.is_content_admin()) with check (public.is_content_admin());

drop policy if exists content_admin_manage_bible_topics on public.bible_topics;
create policy content_admin_manage_bible_topics on public.bible_topics
  for all to authenticated using (public.is_content_admin()) with check (public.is_content_admin());

drop policy if exists content_admin_manage_bible_topic_references on public.bible_topic_references;
create policy content_admin_manage_bible_topic_references on public.bible_topic_references
  for all to authenticated using (public.is_content_admin()) with check (public.is_content_admin());

commit;
