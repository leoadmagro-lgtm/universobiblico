-- UNIVERSO BÍBLICO — Painel editorial
-- Parte 1/2: cria a lista de administradores e a função de verificação.
-- Não apaga estudos, sermões, temas, livros ou versículos.

begin;

create table if not exists public.content_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Administrador',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.content_admins enable row level security;
grant select on public.content_admins to authenticated;

drop policy if exists content_admin_read_own_record on public.content_admins;
create policy content_admin_read_own_record
  on public.content_admins
  for select to authenticated
  using (user_id = auth.uid());

create or replace function public.is_content_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.content_admins a
    where a.user_id = auth.uid()
      and a.active = true
  );
$$;

revoke all on function public.is_content_admin() from public;
grant execute on function public.is_content_admin() to authenticated;

commit;
