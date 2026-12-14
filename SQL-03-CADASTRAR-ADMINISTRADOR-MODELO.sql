-- EXECUTE SOMENTE DEPOIS de criar o usuário em Authentication > Users.
-- Troque o e-mail de exemplo pelo e-mail exato da conta que poderá administrar o painel.
-- Não coloque senha neste arquivo.

insert into public.content_admins (user_id, display_name, active)
select id, 'Administrador do Universo Bíblico', true
from auth.users
where lower(email) = lower('admin@exemplo.com')
on conflict (user_id) do update
set display_name = excluded.display_name,
    active = true;

-- Conferência: deve retornar a conta cadastrada.
select
  a.user_id,
  u.email,
  a.display_name,
  a.active
from public.content_admins a
join auth.users u on u.id = a.user_id;
