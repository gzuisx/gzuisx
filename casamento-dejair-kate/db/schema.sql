-- ============================================================================
--  Banco de dados — site Dejair & Kate
--  Idempotente: pode ser executado mais de uma vez com segurança.
--  Supabase: cole este arquivo no SQL Editor e clique em "Run".
--  Local:    npm run db:setup
-- ============================================================================

-- Convites: cada convite é uma família/grupo com uma lista fechada de pessoas.
create table if not exists invites (
  id               uuid primary key default gen_random_uuid(),
  label            text not null check (char_length(label) between 1 and 120),
  category         text check (category is null or char_length(category) <= 80),
  -- Código curto digitado pelo convidado junto com o nome (ex.: K7MP-Q2XA).
  code             text not null unique check (code ~ '^[A-Z2-9]{8}$'),
  -- Token longo usado no link individual (#convite=...).
  link_token       text not null unique check (char_length(link_token) >= 22),
  phone            text check (phone is null or char_length(phone) <= 30),
  notes            text check (notes is null or char_length(notes) <= 1000),
  guest_message    text check (guest_message is null or char_length(guest_message) <= 600),
  first_response_at timestamptz,
  last_response_at  timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- Pessoas de cada convite. Acompanhantes são vagas criadas pelos noivos;
-- o convidado só pode preencher o nome — nunca criar novas vagas.
create table if not exists guests (
  id            uuid primary key default gen_random_uuid(),
  invite_id     uuid not null references invites(id) on delete cascade,
  name          text check (name is null or char_length(name) between 1 and 120),
  is_companion  boolean not null default false,
  position      smallint not null default 0,
  status        text not null default 'pending'
                  check (status in ('pending', 'attending', 'declined')),
  responded_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- Convidado nomeado sempre precisa de nome.
  constraint guests_named_has_name check (is_companion or name is not null)
);
create index if not exists guests_invite_idx on guests(invite_id, position);
-- (colunas antigas, sem uso: o código agora é do convite)
alter table guests add column if not exists pin_hash text;
alter table guests add column if not exists pin_set_at timestamptz;
-- Código do convite, criado na primeira vez por quem responde pela família (hash scrypt).
alter table invites add column if not exists pin_hash text;
alter table invites add column if not exists pin_set_at timestamptz;

-- Histórico de respostas (auditoria: quem respondeu o quê e quando).
create table if not exists rsvp_events (
  id          bigserial primary key,
  invite_id   uuid not null references invites(id) on delete cascade,
  created_at  timestamptz not null default now(),
  source      text not null check (source in ('guest', 'admin')),
  summary     jsonb not null
);
create index if not exists rsvp_events_invite_idx on rsvp_events(invite_id, created_at desc);

-- Presentes avisados pelos convidados ("Já fiz o Pix").
-- O Pix com chave não confirma o pagamento sozinho: isto é o aviso de quem
-- presenteou; a conferência real é no extrato da noiva.
create table if not exists gift_notices (
  id              uuid primary key default gen_random_uuid(),
  gift_id         text not null,
  gift_name       text not null,
  amount          numeric(10, 2) not null check (amount > 0),
  method          text not null default 'pix' check (method in ('pix', 'card')),
  giver_name      text not null,
  giver_email     text not null,
  message         text,
  created_at      timestamptz not null default now(),
  giver_mailed_at timestamptz,
  couple_mailed_at timestamptz
);
-- Cartão (Mercado Pago): nasce 'pending' e vira 'approved' só quando o
-- Mercado Pago confirma. Pix é sempre 'declared' (aviso do convidado).
alter table gift_notices add column if not exists status text not null default 'declared'
  check (status in ('declared', 'pending', 'approved', 'rejected'));
alter table gift_notices add column if not exists mp_payment_id text unique;
create index if not exists gift_notices_created_idx on gift_notices(created_at desc);

-- Administradores (noivos). Senhas guardadas com scrypt.
create table if not exists admin_users (
  id             uuid primary key default gen_random_uuid(),
  email          text not null unique,
  password_hash  text not null,
  created_at     timestamptz not null default now(),
  last_login_at  timestamptz
);

-- Limitação de tentativas (anti-robô / força bruta). Guarda apenas hashes.
create table if not exists rate_limits (
  key           text primary key,
  window_start  timestamptz not null,
  hits          integer not null
);

-- ----------------------------------------------------------------------------
--  Segurança: nenhuma tabela é acessível pela API pública do Supabase.
--  O site acessa o banco apenas pelo servidor (DATABASE_URL), nunca pelo
--  navegador. RLS ligado e sem políticas = acesso negado para anon/authenticated.
-- ----------------------------------------------------------------------------
alter table invites      enable row level security;
alter table guests       enable row level security;
alter table rsvp_events  enable row level security;
alter table admin_users  enable row level security;
alter table rate_limits  enable row level security;
alter table gift_notices enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on invites, guests, rsvp_events, admin_users, rate_limits, gift_notices from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on invites, guests, rsvp_events, admin_users, rate_limits, gift_notices from authenticated';
  end if;
end $$;
