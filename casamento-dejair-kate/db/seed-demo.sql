-- Dados de DEMONSTRAÇÃO (apenas para testes locais). Não rode em produção.
-- Convite: Família Silva — código SILVA234 — link #convite=demo-silva-0000000000000000
insert into invites (label, category, code, link_token)
values ('Família Silva', 'Amigos', 'SILVA234', 'demo-silva-0000000000000000')
on conflict (code) do nothing;

insert into guests (invite_id, name, is_companion, position)
select i.id, g.name, g.comp, g.pos
from invites i,
  (values ('João da Silva', false, 0), ('Maria da Silva', false, 1), ('Pedro da Silva', false, 2)) as g(name, comp, pos)
where i.code = 'SILVA234'
  and not exists (select 1 from guests where invite_id = i.id);

insert into invites (label, category, code, link_token)
values ('Ana Souza', 'Trabalho', 'ANASZ789', 'demo-ana-00000000000000000000')
on conflict (code) do nothing;

insert into guests (invite_id, name, is_companion, position)
select i.id, g.name, g.comp, g.pos
from invites i,
  (values ('Ana Souza', false, 0), (null, true, 1)) as g(name, comp, pos)
where i.code = 'ANASZ789'
  and not exists (select 1 from guests where invite_id = i.id);

-- Volta os convites de demonstração ao estado inicial (para repetir os testes).
update guests set status = 'pending', responded_at = null, pin_hash = null, pin_set_at = null,
       name = case when is_companion then null else name end
where invite_id in (select id from invites where code in ('SILVA234', 'ANASZ789'));
update invites set guest_message = null, first_response_at = null, last_response_at = null, pin_hash = null, pin_set_at = null
where code in ('SILVA234', 'ANASZ789');
delete from invites where label = 'Família Teste E2E';
delete from gift_notices where giver_email like '%@example.com';
