-- ============================================================
-- Pádel del grupo · esquema de base de datos
-- Cómo usarlo: Supabase → SQL Editor → New query → pega TODO este
-- archivo → Run. Se puede ejecutar varias veces sin romper nada.
-- ============================================================

-- Jugadores del grupo (solo nombre o mote: nada de teléfonos ni emails)
create table if not exists players (
  id             uuid primary key default gen_random_uuid(),
  name           text not null unique check (length(btrim(name)) between 1 and 30),
  level          smallint not null default 3 check (level between 1 and 5),
  initial_rating integer not null default 1000,
  rating         numeric(7,2) not null default 1000,  -- caché: se recalcula desde los partidos
  active         boolean not null default true,
  created_at     timestamptz not null default now()
);

-- Quedadas
create table if not exists events (
  id           uuid primary key default gen_random_uuid(),
  starts_at    timestamptz not null,
  duration_min smallint not null default 90 check (duration_min between 30 and 300),
  venue        text not null check (length(btrim(venue)) between 1 and 80),
  slots        smallint not null check (slots in (4, 8)),
  created_by   uuid references players(id) on delete set null,
  status       text not null default 'open' check (status in ('open', 'cancelled')),
  notes        text check (notes is null or length(notes) <= 300),
  created_at   timestamptz not null default now()
);
create index if not exists events_starts_at_idx on events (starts_at);

-- Apuntados. Orden por created_at: los N primeros son titulares, el resto lista de espera.
create table if not exists signups (
  event_id   uuid not null references events(id) on delete cascade,
  player_id  uuid not null references players(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  primary key (event_id, player_id)
);

-- Partidos (1 por pista). sets = [[6,4],[3,6],[4,2]] con juegos del equipo A primero.
create table if not exists matches (
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null references events(id) on delete cascade,
  court        smallint not null check (court in (1, 2)),
  a1           uuid not null references players(id),
  a2           uuid not null references players(id),
  b1           uuid not null references players(id),
  b2           uuid not null references players(id),
  sets         jsonb,
  result       text check (result in ('A', 'B', 'draw')),
  status       text not null default 'scheduled' check (status in ('scheduled', 'pending', 'confirmed')),
  reported_by  uuid references players(id),
  reported_at  timestamptz,
  confirmed_by uuid references players(id),
  confirmed_at timestamptz,
  created_at   timestamptz not null default now(),
  unique (event_id, court)
);

-- Historial del Elo: se reescribe entero cada vez que se recalcula
create table if not exists rating_history (
  match_id      uuid not null references matches(id) on delete cascade,
  player_id     uuid not null references players(id) on delete cascade,
  rating_before numeric(7,2) not null,
  rating_after  numeric(7,2) not null,
  delta         numeric(6,2) not null,
  played_at     timestamptz not null,
  primary key (match_id, player_id)
);

-- ------------------------------------------------------------
-- Seguridad: RLS activado y SIN políticas → la clave pública no ve nada.
-- Solo el servidor de la app (clave secreta = rol service_role) tiene acceso.
-- ------------------------------------------------------------
alter table players        enable row level security;
alter table events         enable row level security;
alter table signups        enable row level security;
alter table matches        enable row level security;
alter table rating_history enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
