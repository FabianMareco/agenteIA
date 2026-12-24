# Publicación automática (Fase 4): qué configurar en cada portal

Copiloto publica **solo** posts aprobados que vos programaste. Instagram y LinkedIn son automáticos;
TikTok sigue siendo manual (Copiar texto / Descargar guion) hasta pasar la auditoría de TikTok.

> Los requisitos de las redes cambian seguido. Antes de activar esto, verificá cada paso en la
> documentación oficial (Meta for Developers y LinkedIn Developers). Las versiones de las APIs se
> cambian con variables de entorno, sin tocar código: `META_GRAPH_VERSION` y `LINKEDIN_API_VERSION`.

## 0. Variables comunes

1. Generá la clave de cifrado de tokens: `openssl rand -base64 32` y guardala como `TOKEN_ENCRYPTION_KEY`.
   Si la cambiás, los tokens guardados dejan de servir y hay que reconectar las redes.
2. `APP_URL` tiene que ser la URL pública del dashboard (por ejemplo `https://copiloto.tudominio.com`):
   con ella se arman las direcciones de vuelta de OAuth.
3. `CRON_SECRET` protege `/api/cron/publish`.

## 1. Instagram (cuenta profesional, inicio de sesión con Instagram)

1. En la app de Instagram, pasá la cuenta a **profesional** (empresa o creador).
2. Entrá a **developers.facebook.com → Mis apps → Crear app**, tipo "Empresa".
3. Agregá el producto **Instagram** y elegí **"API con inicio de sesión de Instagram"**.
4. En la configuración del inicio de sesión de empresa, cargá como URI de redirección:
   `APP_URL/api/social/instagram/callback`.
5. Permisos: `instagram_business_basic` e `instagram_business_content_publish`.
   Mientras la app esté en modo desarrollo, agregá tu cuenta de Instagram como **evaluadora** (Roles)
   y aceptá la invitación desde Instagram. Para una app que solo maneja tus propias cuentas alcanza con
   el acceso estándar.
6. Copiá el **ID de la app de Instagram** y el **secreto** a `INSTAGRAM_APP_ID` e `INSTAGRAM_APP_SECRET`.
7. En Copiloto: **Redes conectadas → Conectar** en Instagram.

Notas:
- Instagram no publica solo texto: cada post necesita una imagen o video en una **URL pública https**
  (por ejemplo, subida a tu hosting o a un bucket público). 2 a 10 URLs = carrusel; un `.mp4` = reel.
- El token dura ~60 días y Copiloto lo renueva solo cuando faltan menos de 10.
- Hay un límite de publicaciones por día por cuenta: revisalo en la documentación de Meta.

## 2. LinkedIn (perfil personal)

1. Entrá a **linkedin.com/developers → Create app**. Te pide una página de empresa asociada
   (podés usar la de Soluciones Digitales a Medida).
2. En **Products**, agregá **Share on LinkedIn** (da `w_member_social`) y
   **Sign In with LinkedIn using OpenID Connect** (da `openid` y `profile`).
3. En **Auth → Authorized redirect URLs** agregá `APP_URL/api/social/linkedin/callback`.
4. Copiá **Client ID** y **Client Secret** a `LINKEDIN_CLIENT_ID` y `LINKEDIN_CLIENT_SECRET`.
5. En Copiloto: **Redes conectadas → Conectar** en LinkedIn.

Notas:
- El token dura ~60 días y las apps comunes no reciben refresh token: Copiloto te manda un email
  7 días antes para que reconectes (un clic).
- `LINKEDIN_API_VERSION` tiene formato `AAAAMM`. Cada versión tiene soporte limitado: si LinkedIn
  responde que la versión no existe o está vencida, poné una más reciente.

## 3. El cron de publicación

El cron de publicación tiene dos partes, para que funcione en cualquier plan de Vercel:
- `vercel.json` llama a `/api/cron/publish` una vez por día. El plan Hobby solo permite crons diarios;
  una frecuencia mayor hace fallar el deploy.
- `.github/workflows/publish-cron.yml` (GitHub Actions) lo llama cada 15 minutos. Para activarlo, cargá
  dos secretos en GitHub → el repositorio → Settings → Secrets and variables → Actions:
  `APP_URL` (por ejemplo `https://tu-proyecto.vercel.app`) y `CRON_SECRET` (el mismo valor que en Vercel).
  Sin esos secretos el workflow no hace nada. GitHub puede demorar algunos minutos los crons.

Si tenés Vercel Pro, podés poner `*/15 * * * *` en `vercel.json` y borrar el workflow.

## 4. Cómo se usa

1. En la **Bandeja**, aprobá el post.
2. En la tarjeta aprobada, cargá la URL de la imagen o video (obligatorio en Instagram).
3. Elegí fecha y hora (hora de Buenos Aires) y tocá **Programar**, o **Publicar ahora**.
4. Si una publicación falla por algo temporal (límite de la API, error del servidor), se reintenta a
   los 15 y 30 minutos. Si falla del todo, el post vuelve a "Aprobado" con el error a la vista y te
   llega un email.
