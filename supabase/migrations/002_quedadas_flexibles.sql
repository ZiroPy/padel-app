-- ============================================================
-- Migración 002 · Quedadas en dos fases
--   1) "Buscando gente": solo día + franja; apuntarse sin límite.
--   2) "Confirmada": hora, club y plazas (4/8) fijados.
-- Se ejecuta UNA vez en proyectos creados con el schema.sql antiguo
-- (SQL Editor → pegar → Run). Los proyectos nuevos ya la llevan en schema.sql.
-- ============================================================

-- Día y franja de la quedada
alter table events add column if not exists day date;
alter table events add column if not exists time_slot text;

-- Rellenar a partir de la hora que ya tuvieran las quedadas existentes
update events
set day = (starts_at at time zone 'Europe/Madrid')::date,
    time_slot = case
      when extract(hour from starts_at at time zone 'Europe/Madrid') < 14 then 'manana'
      when extract(hour from starts_at at time zone 'Europe/Madrid') < 20 then 'tarde'
      else 'noche'
    end
where day is null;

alter table events alter column day set not null;
alter table events alter column time_slot set not null;
alter table events drop constraint if exists events_time_slot_check;
alter table events add constraint events_time_slot_check check (time_slot in ('manana', 'tarde', 'noche'));

-- Hora, club y plazas pasan a ser opcionales hasta confirmar
alter table events alter column starts_at drop not null;
alter table events alter column venue drop not null;
alter table events alter column slots drop not null;

-- Nuevo estado 'confirmed' (las quedadas que ya tenían hora se dan por confirmadas)
alter table events drop constraint if exists events_status_check;
update events set status = 'confirmed' where status = 'open' and starts_at is not null;
alter table events add constraint events_status_check check (status in ('open', 'confirmed', 'cancelled'));

-- Una quedada confirmada tiene que tener hora, club y plazas
alter table events drop constraint if exists events_confirmed_complete;
alter table events add constraint events_confirmed_complete
  check (status <> 'confirmed' or (starts_at is not null and venue is not null and slots is not null));

create index if not exists events_day_idx on events (day);

-- Comentario corto de cada apuntado ("desde las 19", "si acabo pronto"...)
alter table signups add column if not exists note text;
alter table signups drop constraint if exists signups_note_check;
alter table signups add constraint signups_note_check check (note is null or length(note) <= 60);
