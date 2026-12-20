# Despliegue (Supabase + GitHub + Vercel)

Todo cabe en los planes gratuitos. Orden: base de datos → código en GitHub → web en Vercel.

Los secretos de producción están en `.env.prod.local`, en tu PC. Git lo ignora, así que nunca se sube a GitHub. Son distintos de los de desarrollo (`.env.local`).

## 1. Supabase: proyecto *padel-prod*

1. En [supabase.com/dashboard](https://supabase.com/dashboard), pulsa **New project**.
   - Nombre: `padel-prod`.
   - Contraseña de la base de datos: genera una y guárdala en tu gestor de contraseñas. La app no la usa.
   - Región: **Central EU (Frankfurt)**. Tiene que coincidir con `"regions": ["fra1"]` de `vercel.json`, para que cada consulta no cruce medio mundo.
   - Opciones de seguridad (las mismas que en *padel-dev*):
     - Enable Data API = **sí**.
     - Grant API access to new tables automatically = **no**.
     - Enable RLS on new tables automatically = **sí**.
2. Cuando termine de crearse, ve a **SQL Editor → New query**, pega el contenido completo de `supabase/schema.sql` y pulsa **Run**.
   - Solo ese archivo: ya incluye las migraciones.
   - **No** ejecutes el seed en producción: borraría todo.
3. Copia los dos datos de Supabase en `.env.prod.local`:
   - `SUPABASE_URL`: **Project Settings → Data API → Project URL** (`https://xxxx.supabase.co`, sin `/rest/v1`).
   - `SUPABASE_SECRET_KEY`: **Project Settings → API Keys → Secret keys** (empieza por `sb_secret_`).

## 2. GitHub: repositorio privado

1. Crea una cuenta en [github.com](https://github.com) si no tienes.
2. Pulsa **New repository**:
   - Nombre: `padel-app`.
   - Visibilidad: **Private**.
   - **Sin** README, sin .gitignore y sin licencia: el repositorio tiene que estar vacío.
3. Sube el código desde la carpeta del proyecto:
   ```
   git remote add origin https://github.com/TU_USUARIO/padel-app.git
   git push -u origin main
   ```
   La primera vez se abre el navegador para iniciar sesión en GitHub (Git Credential Manager).

## 3. Vercel: la web

1. En [vercel.com/signup](https://vercel.com/signup), elige el plan **Hobby** y entra **con GitHub**.
2. Ve a **Add New… → Project** e importa `padel-app`. Si no aparece, pulsa **Adjust GitHub App Permissions** y dale acceso a ese repositorio.
3. Vercel detecta Next.js solo, así que no hay que tocar los comandos de build.
4. Despliega **Environment Variables** y pega el contenido entero de `.env.prod.local`. Vercel separa las variables solo. Deben quedar 6:
   - `SUPABASE_URL`
   - `SUPABASE_SECRET_KEY`
   - `GROUP_CODE`
   - `ADMIN_PIN`
   - `SESSION_SECRET`
   - `CRON_SECRET`
5. Pulsa **Deploy**. Tarda 1-2 minutos y te da una dirección tipo `padel-app-xxxx.vercel.app`.
   - En **Settings → Domains** puedes cambiarla por otra libre que acabe en `.vercel.app`, por ejemplo `padel-del-grupo.vercel.app`.

## 4. Primer uso en producción

1. En el móvil, abre `https://TU-DIRECCION/entrar?c=GROUP_CODE`, con el `GROUP_CODE` de `.env.prod.local`.
2. Pulsa **Soy el admin** y mete el `ADMIN_PIN`.
3. En **Admin**, da de alta a todos con su nivel del 1 al 5. Ese nivel es el punto de partida del ranking.
4. En **Yo**, elige tu jugador.
5. Abre el menú del navegador y pulsa **Añadir a pantalla de inicio**.
6. Manda al grupo el enlace del paso 1.

## Mantenimiento

- **Actualizar la app:** cada `git push` a `main` vuelve a desplegar automáticamente.
- **Si el enlace del grupo se filtra:**
  1. Cambia `GROUP_CODE` en Vercel (**Settings → Environment Variables**).
  2. Pulsa **Deployments → … → Redeploy**.
  3. Manda el enlace nuevo. Los móviles que ya entraron tendrán que volver a usar el enlace.
- **Supabase en pausa:** un cron de Vercel (`/api/ping`, una vez al día) evita que el proyecto gratis se pause tras 7 días sin uso. Se puede comprobar en **Vercel → Settings → Cron Jobs**.
  - Si aun así se pausa, la app muestra un aviso amable. Se reactiva con **Restore project** en Supabase.
- **Copia de seguridad:** el plan gratis no permite descargar copias. De vez en cuando, exporta las tablas a CSV desde **Table Editor → Export**, sobre todo `players` y `matches`. El ranking se recalcula a partir de ellas.
