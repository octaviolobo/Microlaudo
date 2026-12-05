-- Origem do cadastro (utm_* gravadas no user_metadata pelo app; ver src/lib/utm.ts).
-- SOMENTE LEITURA: rodar no SQL Editor do Supabase. Não traz nome, e-mail nem id.
-- Contas criadas antes desta mudança aparecem com utm_* vazias (null).

-- 1) Cadastros por origem (todas as contas).
select
  raw_user_meta_data->>'utm_source'   as utm_source,
  raw_user_meta_data->>'utm_medium'   as utm_medium,
  raw_user_meta_data->>'utm_campaign' as utm_campaign,
  count(*)                            as cadastros
from auth.users
group by 1, 2, 3
order by cadastros desc;

-- 2) O mesmo, só contas com o cadastro completo (CRM preenchido) e por mês.
select
  date_trunc('month', u.created_at)::date  as mes,
  u.raw_user_meta_data->>'utm_source'      as utm_source,
  u.raw_user_meta_data->>'utm_medium'      as utm_medium,
  u.raw_user_meta_data->>'utm_campaign'    as utm_campaign,
  count(*)                                 as cadastros
from auth.users u
join public.doctors d on d.user_id = u.id
where coalesce(d.crm, '') <> ''
group by 1, 2, 3, 4
order by mes desc, cadastros desc;
