# Pádel del grupo — contexto del proyecto

PWA mobile-first, en español, para organizar los partidos de pádel de un grupo cerrado de menos de 15 amigos (antes usaban encuestas de WhatsApp). El usuario tiene base de programación (DAM), pero no conoce a fondo el stack web moderno, y tiene poco tiempo: prioriza lo simple y con poco mantenimiento. Explícale los pasos de herramientas nuevas para él (Vercel, Supabase, despliegue), no lo básico.

## Forma de trabajar
- Por fases. Al acabar cada una: commit con un mensaje claro, actualizar este archivo (sección Estado) y explicarle cómo probarlo, también desde el móvil.
- No empezar la fase siguiente sin que el usuario lo valide.
- Fuera del MVP: pagos, reservas con clubes, notificaciones push, chat, varios grupos.

## Stack
- Next.js (App Router, TypeScript) + Tailwind, desplegado en Vercel (plan Hobby).
- Supabase **solo como Postgres** (sin Supabase Auth). Acceso **solo desde el servidor** (Server Components y Server Actions) con `SUPABASE_SECRET_KEY`. RLS activado sin políticas, así que el cliente nunca toca la base de datos.
- Vitest para la lógica pura de `src/lib/`.
- PWA: `app/manifest.ts` e iconos, sin service worker.
- Gráficas: componente SVG propio, sin librería.
- Zona horaria: Europe/Madrid.

## Acceso (sin registro)
- `/entrar?c=CODIGO` se compara con `GROUP_CODE` y genera una cookie firmada (`SESSION_SECRET`) de un año. El middleware bloquea todo lo demás sin esa cookie.
- "¿Quién eres?": el `player_id` se guarda en una cookie y se puede cambiar desde "Yo".
- Admin: `ADMIN_PIN` una vez por dispositivo, que deja una cookie de admin.
- Solo se guarda nombre o mote: nada de teléfonos ni emails.

## Secretos
- Viven en `.env.local` (ignorado por git). `.env.example` documenta las variables sin valores.
- Variables: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `GROUP_CODE`, `ADMIN_PIN`, `SESSION_SECRET`.

## Modelo de datos (`supabase/schema.sql`)
- **players**: id, name (único), level 1-5, initial_rating, rating (caché), active, created_at.
- **events** (quedadas): id, starts_at, duration_min (90), venue, slots (4 u 8), created_by, status (`open` | `cancelled`), notes.
- **signups**: (event_id, player_id) únicos, más created_at.
  - Titulares = los N primeros por created_at; el resto es la lista de espera.
  - Si alguien se borra, sube el siguiente sin lógica extra.
- **matches**: id, event_id, court, a1, a2, b1, b2, sets jsonb `[[6,4],[3,6],[4,2]]`, result (`A` | `B` | `draw`), status (`scheduled` | `pending` | `confirmed`), reported_by/at, confirmed_by/at.
- **rating_history**: match_id, player_id, before, after, delta, played_at.

## Reglas de negocio (decididas con el usuario)
- **Quedadas:** cualquiera las crea. Solo quien la creó o el admin pueden editarla o cancelarla.
- **Partido sin terminar:**
  - Gana quien tenga más **sets terminados**.
  - Si empatan a sets, gana quien vaya por delante en el **set en curso**.
  - Si ese set está igualado, o no hay set en curso, es **empate**.
  - Un set está terminado con 6 y 2 de diferencia, o con 7-5 o 7-6.
  - Máximo 3 sets; solo el último puede quedar sin terminar.
  - Ejemplo: 6-4, 3-6, 4-2 → gana A.
- **Resultados:**
  - Un jugador del partido lo apunta y queda en `pending`.
  - Lo confirma alguien del equipo rival → `confirmed`.
  - Si el rival lo corrige, pasa a quedar pendiente de confirmar por el otro equipo.
  - Se autoconfirma a las 48 h; se evalúa en diferido, al cargar las páginas o al recalcular.
  - El admin puede confirmar o corregir cualquier resultado.
- **Elo inicial:** el admin asigna un nivel de 1 a 5 → 850 / 925 / 1000 / 1075 / 1150.
- **Elo de dobles:**
  - Rating de la pareja = media de sus dos jugadores.
  - `E = 1/(1+10^((Rrival−Rpropia)/400))`, con S = 1 / 0,5 / 0.
  - Delta por jugador = `K·M·(S−E)`, con K = 32. Los dos compañeros reciben el mismo delta.
  - Margen: `M = 1 + min(|dif. juegos|, 8)/40` (entre 1 y 1,2). En empate, M = 1.
- **Recalcular siempre desde cero:** al confirmar o corregir cualquier resultado, se recalcula todo el Elo en orden cronológico y se reescriben `rating_history` y `players.rating`.
- **Emparejamiento:**
  - Fuerza bruta: 3 combinaciones con 4 jugadores, 315 con 8.
  - Coste = Σ |media A − media B| + 60 por cada pareja repetida de la última quedada del jugador + 20 por cada enfrentamiento repetido.
  - "Regenerar" elige al azar entre el top 5, sin repetir la combinación actual.
  - Ajuste manual: intercambiar dos jugadores.
- **Estadísticas:**
  - Mejor compañero: mayor % de victorias juntos, con al menos 3 partidos.
  - Bestia negra: el rival contra el que más derrotas tienes, con al menos 3 partidos; en caso de empate, decide el % de derrotas.
- **WhatsApp:** enlace `https://wa.me/?text=…` con el resumen (fecha, club, quién va, plazas libres, lista de espera y enlace).

## Estructura prevista
```
src/app/        rutas: /entrar, /, /quedadas/nueva, /quedadas/[id], /partidos/[id],
                /ranking, /jugadores/[id], /cara-a-cara, /admin; más manifest.ts
src/lib/        score, elo, pairing, stats, whatsapp (+ *.test.ts): lógica pura, sin base de datos
src/server/     db.ts, auth.ts, actions/*.ts
src/middleware.ts
supabase/schema.sql
scripts/seed.ts (npm run seed: datos ficticios)
```

## Entornos
- Supabase *padel-dev* (datos de ejemplo) y *padel-prod* (datos reales). El plan gratis permite 2 proyectos.
- Los proyectos gratis se pausan tras 7 días sin uso. Si molesta, añadir un cron de Vercel que haga un ping.

## Estado
- [x] **Fase 1** — Plan y modelo de datos: repositorio Git, .gitignore, .env.example y este archivo.
- [ ] **Fase 2** — Proyecto Next, schema, seed, acceso por código, jugadores, quedadas, WhatsApp, PWA. Requiere la cuenta de Supabase. Antes, actualizar Node a LTS (el PC tiene 20.10, que está fuera de soporte).
- [ ] **Fase 3** — Parejas (`pairing`) y resultados (`score`) con confirmación.
- [ ] **Fase 4** — Ranking (`elo`), estadísticas (`stats`) y admin.
- [ ] **Fase 5** — Despliegue: GitHub, Vercel y Supabase prod; enlace para el grupo.
