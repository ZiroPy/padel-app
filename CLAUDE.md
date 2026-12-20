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

## Next.js 16.5: convenciones de este proyecto (¡distintas de versiones antiguas!)
- Lee `AGENTS.md`. La documentación de la versión instalada está en `node_modules/next/dist/docs/`; consúltala antes de usar APIs de Next.
- `cacheComponents` + `partialPrefetching` activados (por defecto en create-next-app).
  - Todo acceso a cookies, params o la base de datos debe ir dentro de `<Suspense>` o `loading.tsx`. **Cada carpeta de ruta que carga datos lleva su propio `loading.tsx`** (reexporta `@/components/PageSkeleton`). Si solo está en el padre, Next avisa de "uncached data" y la navegación deja de ser instantánea.
  - Los hooks de cliente que leen la URL (`usePathname`) también van dentro de `<Suspense>` (ver BottomNav).
- No usar `Date.now()` en componentes (lo prohíbe el lint `react-hooks/purity`): usar `await requestNow()` de `src/server/view.ts`, que además llama a `connection()` para que los datos estén siempre frescos.
- Lo que antes era middleware ahora es `src/proxy.ts` (función `proxy`).
- Tras cada mutación: `revalidatePath("/", "layout")`.
- Para la interfaz instantánea, `useOptimistic` + Server Action dentro de `startTransition` (ver `SignupPanel`).
- Tests: Vitest 5, con la config en `vitest.config.mts`.
- `scripts/seed.mts` se ejecuta con Node sin compilar, así que en `src/lib` los imports relativos llevan extensión `.ts` (`allowImportingTsExtensions`).

## Acceso (sin registro)
- `/entrar?c=CODIGO` se compara con `GROUP_CODE` y genera una cookie firmada (`SESSION_SECRET`) de un año. El middleware bloquea todo lo demás sin esa cookie.
- "¿Quién eres?": el `player_id` se guarda en una cookie y se puede cambiar desde "Yo".
- Admin: `ADMIN_PIN` una vez por dispositivo, que deja una cookie de admin. Se puede entrar con el PIN desde `/entrar` sin haber elegido jugador; hace falta para dar de alta a los primeros jugadores en prod. El proxy deja pasar si hay cookie de grupo **y** (jugador **o** admin).
- El enlace para compartir es `/entrar?c=GROUP_CODE&next=/quedadas/<id>`. El proxy valida el código, pone la cookie y quita `c` de la URL.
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
- **rating_history**: match_id, player_id, rating_before, rating_after, delta, played_at.

## Reglas de negocio (decididas con el usuario)
- **Quedadas:**
  - Cualquiera las crea. Solo quien la creó o el admin pueden editarla, cancelarla o reactivarla.
  - Apuntarse se cierra cuando la quedada termina o se cancela.
  - En la portada se ven hasta 12 h después de terminar.
  - El admin puede apuntar o borrar a otros jugadores.
  - `setMySignup(eventId, join)` es idempotente: recibe el estado deseado, no alterna.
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
scripts/seed.mts (npm run seed -- --force: BORRA todo y mete datos ficticios; solo en padel-dev)
```

## Entornos
- Supabase *padel-dev* (datos de ejemplo) y *padel-prod* (datos reales). El plan gratis permite 2 proyectos.
- Configuración al crear cada proyecto:
  - Enable Data API = **sí**.
  - Grant API access to new tables automatically = **no**.
  - Enable RLS on new tables automatically = **sí**.
  - Por tanto, `schema.sql` debe hacer `grant` explícito de las tablas **solo a `service_role`**, nunca a `anon` ni a `authenticated`.
- Los proyectos gratis se pausan tras 7 días sin uso. Si molesta, añadir un cron de Vercel que haga un ping.

## Estado
- [x] **Fase 1** — Plan y modelo de datos: repositorio Git, .gitignore, .env.example y este archivo.
- [x] **Fase 2** — Proyecto Next, schema, seed, acceso por código, jugadores (admin), quedadas (crear/editar/cancelar, apuntarse con respuesta optimista, lista de espera), WhatsApp, PWA (manifest e iconos). Probado contra *padel-dev*: smoke test de rutas y Server Actions.
- [ ] **Fase 3** — Parejas (`pairing`) y resultados (`score`) con confirmación.
- [ ] **Fase 4** — Ranking (`elo`), estadísticas (`stats`) y admin.
- [ ] **Fase 5** — Despliegue: GitHub, Vercel y Supabase prod; enlace para el grupo.
