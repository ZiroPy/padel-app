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
- Tests: Vitest 5, con la config en `vitest.config.mts`. A veces, la primera ejecución justo después de cambiar archivos falla con "Cannot read properties of undefined (reading 'config')"; al repetir pasa. Es un problema de caché de Vitest, no de los tests.
- **Probar Server Actions desde un script:** codificar los argumentos con `encodeReply` de `next/dist/compiled/react-server-dom-turbopack/client.edge` y hacer POST a la página con la cabecera `Next-Action: <id>`. El id sale de `.next/dev/server/app/**/server-reference-manifest.json`, pero solo después de haber visitado esa página en dev. Así se probaron las fases 2 y 3; los scripts eran temporales y no están en el repo.
- `error.tsx` recibe `retry` (no `reset`). Hay uno en `(app)/` con un mensaje amable, pensado para cuando Supabase está pausado.
- Tras crear una ruta nueva, `npx next typegen` regenera los tipos `PageProps<"/ruta">`.
- `scripts/seed.mts` se ejecuta con Node sin compilar, así que en `src/lib` los imports relativos llevan extensión `.ts` (`allowImportingTsExtensions`).

## Acceso (sin registro)
- `/entrar?c=CODIGO` se compara con `GROUP_CODE` y genera una cookie firmada (`SESSION_SECRET`) de un año. El middleware bloquea todo lo demás sin esa cookie.
- "¿Quién eres?": el `player_id` se guarda en una cookie y se puede cambiar desde "Yo".
- Admin: `ADMIN_PIN` una vez por dispositivo, que deja una cookie de admin. Se puede entrar con el PIN desde `/entrar` sin haber elegido jugador; hace falta para dar de alta a los primeros jugadores en prod. El proxy deja pasar si hay cookie de grupo **y** (jugador **o** admin).
- El enlace para compartir es `/entrar?c=GROUP_CODE&next=/quedadas/<id>`. El proxy valida el código, pone la cookie y quita `c` de la URL.
- Solo se guarda nombre o mote: nada de teléfonos ni emails.

## Secretos
- Viven en `.env.local` (ignorado por git). `.env.example` documenta las variables sin valores.
- Variables: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `GROUP_CODE`, `ADMIN_PIN`, `SESSION_SECRET` y `CRON_SECRET` (la del cron).
- Los de producción están en `.env.prod.local` (ignorado; Next no lo carga) para pegarlos en Vercel. Son distintos de los de desarrollo.

## Modelo de datos (`supabase/schema.sql`)
- **players**: id, name (único), level 1-5, initial_rating, rating (caché), active, created_at.
- **events** (quedadas): id, day (date), time_slot (`manana` | `tarde` | `noche`), starts_at?, duration_min (90), venue?, slots? (4 u 8), created_by, status (`open` | `confirmed` | `cancelled`), notes.
  - `open` = "buscando gente": starts_at, venue y slots pueden ser null.
  - `confirmed` exige starts_at, venue y slots (constraint `events_confirmed_complete`).
- **signups**: (event_id, player_id) únicos, más note (≤ 60, "desde las 19") y created_at.
  - Si la quedada está confirmada: juegan los N primeros por created_at; el resto es la reserva.
  - Si alguien se borra, sube el siguiente sin lógica extra.
- **Migraciones:** `schema.sql` es siempre el esquema completo, para proyectos nuevos. Los cambios para proyectos ya creados van en `supabase/migrations/NNN_*.sql`, que el usuario ejecuta en el SQL Editor. La 002 (quedadas en dos fases) está aplicada en *padel-dev*.
- **matches**: id, event_id, court, a1, a2, b1, b2, sets jsonb `[[6,4],[3,6],[4,2]]`, result (`A` | `B` | `draw`), status (`scheduled` | `pending` | `confirmed`), reported_by/at, confirmed_by/at.
- **rating_history**: match_id, player_id, rating_before, rating_after, delta, played_at.

## Reglas de negocio (decididas con el usuario)
- **Quedadas en dos fases** (cambio pedido por el usuario tras la fase 2: al crear aún no se sabe cuántos irán, ni la hora, ni el club):
  1. **Crear** (cualquiera): día + franja obligatorios, más notas → `open` ("Buscando gente"). Apuntarse sin límite ("Puedo ir" / "Ya no puedo"), con un comentario corto opcional.
  2. **Confirmar** (quien la creó o el admin): hora (propuesta según la franja), club y plazas (se sugieren 8 si hay 8 o más disponibles; si no, 4) → `confirmed`. Juegan los primeros en apuntarse y el resto queda de reserva. Se puede seguir apuntando gente después de confirmar: entra como reserva.
  3. **Desconfirmar** (`reopenEvent`): vuelve a `open`, borra la hora y conserva club y plazas para proponerlos al confirmar de nuevo.
  - Sin horarios tipo Doodle: decisión del usuario, basta el comentario.
  - Solo quien la creó o el admin pueden editarla, confirmarla, cancelarla o reactivarla. Al reactivar vuelve a `confirmed` si tiene hora, club y plazas; si no, a `open`.
  - Sin confirmar, apuntarse se cierra al acabar el día de la quedada (hora de Madrid).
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
- **Partidos (fase 3):**
  - Se generan en una quedada `confirmed` con al menos `slots` apuntados. Juegan los `slots` primeros por orden de apuntado.
  - Pueden generar, regenerar o ajustar: los que juegan, quien creó la quedada o el admin. Solo mientras todos los partidos estén en `scheduled` (`canRearrange`).
  - Si la lista de jugadores cambia después de generarlos (`sameRoster`), se avisa para que se regeneren.
  - Penalización por repetir: se compara con los partidos de la última quedada de cada jugador (`lastMatchesByPlayer` + `recentPastMatches`).
  - Regenerar borra los partidos `scheduled` y los vuelve a insertar. `unique(event_id, court)` evita duplicados si dos personas generan a la vez.
- **Resultados:**
  - Solo se puede apuntar el resultado cuando el partido ha empezado (el admin, siempre).
  - Un jugador del partido lo apunta y queda en `pending`.
  - Lo confirma alguien del equipo rival → `confirmed`.
  - Si el rival lo corrige, pasa a quedar pendiente de confirmar por el otro equipo.
  - Se autoconfirma a las 48 h; se evalúa en diferido, al cargar las páginas o al recalcular.
  - El admin puede confirmar o corregir cualquier resultado. Si lo apunta o corrige el admin, queda `confirmed` directamente.
  - Una vez confirmado, solo el admin lo cambia.
  - Autoconfirmación: `applyAutoConfirm(now)` en `src/server/results.ts` se llama al cargar la portada, la quedada y el partido. No hace falta cron. Lo autoconfirmado queda con `confirmed_by` = null.
  - **Gancho para la fase 4:** `afterResultsChanged()` en `src/server/results.ts` se llama siempre que cambia un resultado confirmado. Ahí irá el recálculo del Elo.
  - La portada muestra avisos al jugador: "Confirma el resultado" y "Apunta el resultado" (partido empezado y sin resultado).
- **Elo inicial:** el admin asigna un nivel de 1 a 5 → 850 / 925 / 1000 / 1075 / 1150.
- **Elo de dobles:**
  - Rating de la pareja = media de sus dos jugadores.
  - `E = 1/(1+10^((Rrival−Rpropia)/400))`, con S = 1 / 0,5 / 0.
  - Delta por jugador = `K·M·(S−E)`, con K = 32. Los dos compañeros reciben el mismo delta.
  - Margen: `M = 1 + min(|dif. juegos|, 8)/40` (entre 1 y 1,2). En empate, M = 1.
- **Recalcular siempre desde cero:** al confirmar o corregir cualquier resultado, se recalcula todo el Elo en orden cronológico y se reescriben `rating_history` y `players.rating`.
  - Orden: `starts_at` de la quedada (o el día a las 12:00 UTC si no tiene hora) y, a igualdad, id del partido. Solo cuentan partidos `confirmed` de quedadas no canceladas.
  - `recompute.ts` no lleva `server-only` y usa imports relativos con `.ts` para que también lo use el seed.
- **Ranking:** solo jugadores activos; quien aún no ha jugado sale al final sin posición; empates a puntos comparten posición. Racha: V / E / D.
- **Emparejamiento:**
  - Fuerza bruta: 3 combinaciones con 4 jugadores, 315 con 8.
  - Coste = Σ |media A − media B| + 60 por cada pareja repetida de la última quedada del jugador + 20 por cada enfrentamiento repetido.
  - "Regenerar" elige al azar entre el top 5, sin repetir la combinación actual.
  - Ajuste manual: intercambiar dos jugadores.
- **Estadísticas:**
  - Mejor compañero: mayor % de victorias juntos, con al menos 3 partidos.
  - Bestia negra: el rival contra el que más derrotas tienes, con al menos 3 partidos; en caso de empate, decide el % de derrotas.
- **WhatsApp:** enlace `https://wa.me/?text=…`. El texto depende de la fase:
  - `open`: "¿Pádel el sáb 09/01 por la tarde?" + disponibles (con comentarios).
  - `confirmed`: hora, club, quién juega, cuántos faltan y reserva.
  - `cancelled`: aviso de cancelación.

## Estructura prevista
```
src/app/        rutas: /entrar, /, /quedadas/nueva, /quedadas/[id], /partidos/[id],
                /ranking, /jugadores/[id], /cara-a-cara, /admin; más manifest.ts
src/lib/        score, elo, pairing, stats, whatsapp (+ *.test.ts): lógica pura, sin base de datos
src/server/     db.ts, auth.ts, actions/*.ts
src/proxy.ts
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
- Los proyectos gratis se pausan tras 7 días sin uso. Lo evita un cron diario de Vercel (`vercel.json`) que llama a `/api/ping`, protegido con `CRON_SECRET` y excluido del proxy.
- Vercel usa la región `fra1` (`vercel.json`), la misma que Supabase prod (Frankfurt), para que las consultas sean rápidas.
- Los pasos del despliegue están en `DESPLIEGUE.md`.

## Estado
- [x] **Fase 1** — Plan y modelo de datos: repositorio Git, .gitignore, .env.example y este archivo.
- [x] **Fase 2** — Proyecto Next, schema, seed, acceso por código, jugadores (admin), quedadas (crear/editar/cancelar, apuntarse con respuesta optimista, lista de espera), WhatsApp, PWA (manifest e iconos). Probado contra *padel-dev*: smoke test de rutas y Server Actions.
  - Ajustes tras revisarla el usuario:
    - Arreglado el formulario de jugadores en admin.
    - Quedadas en dos fases (migración 002), con página `/quedadas/[id]/confirmar`.
    - Página de error amable.
    - Probado contra *padel-dev* con un script del flujo completo vía Server Actions (crear, apuntar 10, comentario, confirmar, reserva, desconfirmar, cancelar/reactivar, editar).
- [x] **Fase 3** — `score`, `pairing` y `matches` (lógica pura con tests). Generar, regenerar y ajustar partidos en la quedada. Página `/partidos/[id]` con marcador set a set, confirmación del rival, corrección, admin y autoconfirmación a las 48 h. Avisos en la portada. Seed con 14 quedadas pasadas y partidos simulados, un resultado pendiente para Javi y un partido de hoy sin resultado. Probado con un script de 29 comprobaciones contra *padel-dev*.
- [x] **Fase 4** — `elo` y `stats` (lógica pura con tests; 97 tests en total). `src/server/recompute.ts` recalcula todo el Elo desde cero y lo llaman `afterResultsChanged()`, el cambio de nivel de un jugador, cancelar o reactivar una quedada con partidos confirmados, el seed y el botón «Recalcular ranking» del admin. Páginas `/ranking`, `/jugadores/[id]` (gráfica SVG propia en `RatingChart`, mejor compañero, bestia negra e historial con ± puntos) y `/cara-a-cara?a=&b=` (formulario GET). En admin, lista de resultados por confirmar. Probado contra *padel-dev*: confirmar un resultado vía Server Action reescribe el historial (+4 filas) y conserva la suma de puntos; cambiar el nivel recalcula y deshacerlo deja los puntos igual.
- [ ] **Fase 5** — Despliegue: GitHub, Vercel y Supabase prod; enlace para el grupo. *En curso:* código preparado (cron, región, `.env.prod.local`, `DESPLIEGUE.md`). Falta que el usuario cree las cuentas y los proyectos.
