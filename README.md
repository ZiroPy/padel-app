# 🎾 Pádel del grupo

**Se acabaron las encuestas de WhatsApp.** Te apuntas con un toque, las parejas salen equilibradas solas y hay un ranking para picarnos.

<p>
  <img src="docs/capturas/1-quedadas.png" width="200" alt="Lista de quedadas">
  <img src="docs/capturas/2-partidos.png" width="200" alt="Partidos generados">
  <img src="docs/capturas/3-ranking.png" width="200" alt="Ranking">
  <img src="docs/capturas/4-perfil.png" width="200" alt="Perfil de un jugador">
</p>

<sub>Capturas con datos de prueba.</sub>

## El problema

Ya lo conocéis:
- La encuesta se pierde entre 40 mensajes.
- Nadie sabe si al final somos 3, 4 o 7.
- Alguien se baja el día antes y nadie se entera.
- En la pista perdemos 15 minutos decidiendo parejas, y siempre juegan juntos los mismos.

## Lo que hace la app

- **📅 Quedadas:**
  - Cualquiera propone un día y una franja: mañana, tarde o noche.
  - Los demás tocan **«Puedo ir»**, con un comentario si quieren (*«desde las 19»*).
  - Cuando se sabe cuántos somos, se fijan la hora, el club y las plazas.
- **⏳ Reserva automática:** si sobra gente, queda en reserva. Si alguien se borra, sube el siguiente sin decir nada.
- **⚖️ Parejas equilibradas:**
  - La app reparte las parejas según el nivel de cada uno.
  - No repite las parejas ni los enfrentamientos de la última vez.
  - ¿No os gusta el reparto? Botón **«Regenerar»**, o se cambia a mano.
- **📝 Resultado en 10 segundos:**
  - Uno de la pista lo apunta set a set y el rival lo confirma.
  - ¿Se acabó la hora a mitad de set? Se apunta cómo iba y cuenta igual.
- **🏆 Ranking:**
  - Puntos, % de victorias y racha.
  - Gráfica de tu evolución.
  - Tu **mejor compañero** y tu **bestia negra** 😈.
  - **Cara a cara** contra cualquiera: se acabaron las discusiones sobre quién gana más.
- **💬 WhatsApp sigue siendo el chat:** la app solo sustituye la encuesta. El botón «Compartir en WhatsApp» manda el resumen al grupo.

## Lo que NO es

- **No hay que instalar nada.** Es un enlace. Si quieres, «Añadir a pantalla de inicio» y queda como una app.
- **No hay registro.** Ni contraseña, ni email, ni teléfono: abres el enlace y tocas tu nombre. Ya está.
- **No cuesta nada** y no tiene anuncios. Está hecha solo para nosotros.
- **No es complicada:** apuntarte es abrir el enlace y tocar un botón.

## ¿Cómo funcionan los puntos?

- Todos empiezan con unos puntos según su nivel.
- Cada partido mueve puntos entre las dos parejas:
  - **Ganar a una pareja mejor da muchos puntos.** Perder contra ella quita pocos.
  - **Ganar a una pareja peor da pocos puntos.** Perder contra ella quita muchos.
  - Ganar por paliza da un poco más que ganar en el tie-break, pero solo un poco.
- Los dos de la pareja ganan o pierden lo mismo.
- Es el sistema del ajedrez (Elo), adaptado a parejas. Al cabo de unas semanas, el ranking pone a cada uno en su sitio.

## Preguntas rápidas

- **¿Y si al final no puedo ir?** Tocas «Ya no puedo» y entra el primero de la reserva.
- **¿Quién apunta el resultado?** Cualquiera de los cuatro. Lo confirma alguien del equipo rival y, si nadie dice nada, se confirma solo a las 48 h.
- **¿Y si alguien se equivoca?** El rival lo corrige antes de confirmar, o el admin después.
- **¿Puedo hacerme pasar por otro?** Técnicamente sí. Pero somos amigos, y el ranking lo verá todo el mundo 😉.

## La propuesta

**Probémosla un mes.** Si no os convence, volvemos a las encuestas y aquí no ha pasado nada.

---

<details>
<summary>Para quien programe</summary>

- Next.js (App Router, TypeScript) y Tailwind en Vercel, con Supabase como base de datos Postgres. Todo en planes gratuitos.
- La lógica (marcador, Elo, parejas, estadísticas) está en `src/lib/`, con tests: `npm test`.
- Desarrollo:
  1. `npm install`
  2. `.env.local` a partir de `.env.example`
  3. `npm run seed -- --force` (**borra** los datos y mete datos de prueba)
  4. `npm run dev`
- Decisiones y reglas del proyecto: [CLAUDE.md](CLAUDE.md). Despliegue: [DESPLIEGUE.md](DESPLIEGUE.md).

</details>
