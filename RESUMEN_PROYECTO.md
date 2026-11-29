# RESUMEN PROYECTO - Evalix

Documento de contexto técnico para el equipo de desarrollo.

---

## 1. Visión General

**Evalix** es una plataforma web de evaluaciones académicas con control de acceso por rol, revisión mixta (automática y manual) y observador de telemetría antifraude.

**Propósito:** Permitir a docentes crear y gestionar exámenes, y a alumnos responderlos, con detección de conductas sospechosas durante la contestación.

**Roles:**
- **Administrador:** Acceso total (cuentas, grupos, exámenes asignados).
- **Docente:** Gestión de grupos, creación/asignación de exámenes, revisión de respuestas abiertas, control de incidencias.
- **Alumno:** Consulta de exámenes próximos y realizados, respuesta de evaluaciones, solicitud de revisiones, edición de perfil.

**Regla clave de dispositivo:** El motor del examen es **exclusivamente para PC** (desktop/laptop). El acceso desde móvil debe bloquearse.

---

## 2. Arquitectura y Stack

### Stack tecnológico

| Capa | Tecnología | Versión |
|------|-----------|---------|
| Framework | Next.js (App Router) | 16.4.5 |
| React | React | 19.3.0 |
| Lenguaje | TypeScript | ^5 |
| Estilos | Tailwind CSS v4 | ^4 |
| Iconos | Lucide React | ^1.74.0 |
| Auth / Tokens | jose (JWT), bcryptjs | ^6.2.18, ^3.0.3 |
| Base de datos | Supabase (cliente JS + SSR) | ^2.119.2 |
| Build | Turbopack | Integrado en Next.js |
| Lint | ESLint 9 + eslint-config-next | ^9 |

### Variables de entorno necesentes (`.env.local`)

```
NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
JWT_SECRET=
```

### Organización de carpetas

```
app/
├── layout.tsx              # Root layout + fuentes (Inter, Geist Mono)
├── globals.css             # Tokens CSS vars + @theme inline (Tailwind v4)
├── page.tsx                # Redirect a /login
├── login/                  # Auth público (LoginForm, Carousel, RoleSelector...)
├── administrador/          # Redirect legacy → /admin/panel
├── admin/                  # Admin login (/admin) + panel (/admin/panel)
├── api/
│   ├── auth/               # login, logout, me, profile, password/change
│   ├── admin/              # admin login, logout, me
│   ├── docente/            # grupos, evaluaciones, estudiantes, alumnos
│   ├── instituciones/      # listado de instituciones activas
│   └── admin/dominios/     # dominios permitidos por rol
├── docente/                # Módulo docente (más completo)
│   ├── page.tsx            # Redirect a /docente/grupos
│   ├── inicio/             # Dashboard grupos (Client Component)
│   ├── grupos/             # Listado + [id] detalle (grupo)
│   ├── evaluaciones/       # Listado + [id] detalle (evaluación)
│   ├── estudiantes/        # Listado global de estudiantes
│   └── components/         # Componentes por dominio (grupos, evaluaciones, estudiantes, modals)
├── alumno/                 # Módulo alumno (parcial, mock data)
│   ├── page.tsx            # Redirect a /alumno/inicio
│   ├── inicio/             # Dashboard alumno (Client Component, mock data)
│   ├── examenes/           # Listado de exámenes (mock data)
│   └── components/         # exams/, modals/
└── lib/
    └── admin-auth.ts       # Helpers de sesión de administrador

components/
└── ui/                     # Librería de componentes compartidos (creada recientemente)
    ├── Button.tsx
    ├── Input.tsx
    ├── Modal.tsx
    ├── Card.tsx
    ├── BaseHeader.tsx
    ├── GroupCard.tsx
    ├── Badge.tsx
    ├── Dropdown.tsx
    ├── Tabs.tsx
    ├── Table.tsx
    ├── Skeleton.tsx
    └── index.ts

lib/
└── hooks/
    └── useGrupos.ts        # Hook CRUD para grupos (referencia para nuevos hooks)

middleware.ts               # Protección de rutas por rol (JWT en cookie auth_token)
next.config.ts
tsconfig.json
```

---

## 3. Convenciones Clave (basadas en AGENTS.md y CLAUDE.md)

### Arquitectura de componentes

1. **`page.tsx` nunca contiene interfaces complejas.** Es solo un ensamblador de layout y obtención de datos (Server Component).
2. **Todo bloque UI reutilizable va a `components/ui/`** o `app/<feature>/components/`.
3. **Componente > 120 líneas o > 1 responsabilidad → dividir en subcomponentes atómicos.**
4. **Lógica interactiva (`"use client"`) solo en componentes hoja.** Las páginas principales deben ser Server Components cuando sea posible.

### Autenticación y sesiones

- El token JWT se guarda en cookie `auth_token` (httpOnly, 24h).
- El middleware (`middleware.ts`) verifica el token y inyecciona headers `x-user-id`, `x-user-email`, `x-user-role`.
- Las rutas de API leen el token desde `req.headers.get('cookie')` buscando `auth_token=`.
- Helper recurrente en API routes: `getDocenteIdFromToken(req)` que verifica rol `DOCENTE` y devuelve `payload.sub`.
- Endpoint `/api/auth/me` devuelve datos del usuario autenticado (id, email, rol, nombre_completo, institución).

### Estilo y diseño

- **Tailwind CSS v4** con CSS custom properties en `app/globals.css` (`@theme inline`).
- Colores vía arbitrary values: `bg-[#6543AB]`, `text-[#232334]`, `border-[#dedee8]`.
- Tipografía: Inter (sans) y Geist Mono (mono) vía `next/font/google`.
- Iconos: inline SVG (primario) o Lucide React (secundario/complejo).
- Role-based theming: Admin = orange, Docente = purple, Alumno = blue.
- Breakpoints: mobile-first, `lg:` (≥1024px), `xl:` (≥1280px).
- Animación personalizada: `.animate-fade-in`.

### Patrones de código

- Path alias: `@/*` → `./*`.
- Interfaces tipadas explícitas (`<ComponentName>Props`).
- Export default para componentes; named exports para tipos (`export type Role`).
- Form inputs: `h-11`/`h-12`, `rounded-lg`, focus rings consistentes.
- Botones primarios: `bg-[#6543AB]`, `hover:bg-zinc-800`, `h-11`/`h-12`, `rounded-lg`.
- Conditional classes con template literales y ternarios.

---

## 4. Estado de los Módulos

### ✅ Docente (MÓDULO COMPLETO — referencia para el resto)

**Rutas de API (`app/api/docente/`):**
- `GET/POST /api/docente/grupos` + `GET/PUT/DELETE /api/docente/grupos/[id]` — CRUD de grupos con verificación de propiedad (`docente_id`).
- `GET/POST /api/docente/evaluaciones` + `GET/PUT/DELETE /api/docente/evaluaciones/[id]` — CRUD de evaluaciones con preguntas y opciones anidadas.
- `GET /api/docente/estudiantes` — Listado paginado de estudiantes con búsqueda y filtros.
- `GET/PUT/DELETE /api/docente/alumnos/[id]` — Gestión individual de alumnos.

**Páginas (`app/docente/`):**
- `page.tsx` → redirect a `/docente/grupos`.
- `inicio/page.tsx` — Dashboard de grupos (Client Component, usa hook `useGrupos`).
- `grupos/page.tsx` — Mis grupos (mismo contenido que inicio).
- `grupos/[id]/page.tsx` — Detalle de grupo (Server Component, data vía Supabase SSR).
- `evaluaciones/page.tsx` — Listado de evaluaciones por grupo (Client Component).
- `evaluaciones/[id]/page.tsx` — Detalle de evaluación (Server Component).
- `estudiantes/page.tsx` — Estudiantes globales (Server Component).

**Hooks:**
- `lib/hooks/useGrupos.ts` — Hook CRUD completo (fetch, create, update, delete) con estados loading/error.

**Componentes UI compartidos en `components/ui/`:**
- Button, Input, Modal, Card, BaseHeader, GroupCard, Badge, Dropdown, Tabs, Table, Skeleton.

### ⚠️ Alumno (MÓDULO PARCIAL — mock data, sin API propias)

**Páginas (`app/alumno/`):**
- `page.tsx` → redirect a `/alumno/inicio`.
- `inicio/page.tsx` — Dashboard con grupos y exámenes (datos mock en `groupsData`).
- `examenes/page.tsx` — Listado de exámenes por materia/año (datos mock en `components/exams/types.ts`).

**Componentes:**
- `components/exams/` — SubjectSelector, SubjectHeader, ExamSection, UpcomingExamCard, ExamsSidebar.
- `components/modals/` — PerfilModal, CambiarPasswordModal.

**Falta:** API routes propias del alumno, integración real con Supabase, motor de examen, telemetría antifraude.

### ⚠️ Administrador / Admin (MÓDULO PARCIAL)

**Páginas:**
- `app/admin/page.tsx` — Login de administrador (Client Component).
- `app/admin/panel/page.tsx` — Panel de administración.
- `app/administrador/page.tsx` — Redirect legacy a `/admin/panel`.

**API (`app/api/admin/`):**
- `login`, `logout`, `me`, `dominios`, `instituciones`.

**Falta:** CRUD completo de instituciones, dominios, cuentas de usuario, asignación de exámenes.

---

## 5. Puntos de Partida para el Módulo Alumno

El módulo Alumno debe construirse siguiendo el patrón establecido por el módulo Docente. A continuación, los pasos recomendados:

### 5.1. Rutas de API recomendadas (`app/api/alumno/`)

Crear siguiendo el patrón de `app/api/docente/grupos/route.ts`:

1. **`GET /api/alumno/grupos`** — Listar grupos del alumno autenticado (filtrar por `grupo_estudiante` donde `alumno_id = payload.sub`).
2. **`GET /api/alumno/grupos/[id]`** — Detalle de un grupo al que pertenece el alumno.
3. **`GET /api/alumno/evaluaciones`** — Listar evaluaciones de los grupos del alumno (filtrar por estado y fechas activas).
4. **`GET /api/alumno/evaluaciones/[id]`** — Detalle de una evaluación (preguntas sin respuestas correctas expuestas).
5. **`POST /api/alumno/evaluaciones/[id]/responder`** — Enviar respuestas del examen.
6. **`GET /api/alumno/evaluaciones/[id]/resultado`** — Consultar calificación (solo si está revisada).
7. **`POST /api/alumno/solicitar-revision`** — Solicitar revisión de respuestas abiertas.
8. **`PUT /api/auth/profile/update`** (ya existe) — Actualizar nombre completo.
9. **`PUT /api/auth/password/change`** (ya existe) — Cambiar contraseña.

**Patrón de autenticación en cada API route:**
```typescript
async function getAlumnoIdFromToken(req: Request): Promise<string | null> {
  const cookieHeader = req.headers.get('cookie') || '';
  const authCookie = cookieHeader.split('; ').find((c) => c.startsWith('auth_token='));
  const token = authCookie ? authCookie.slice('auth_token='.length) : null;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    if (payload.rol !== 'ALUMNO') return null;
    return payload.sub as string;
  } catch { return null; }
}
```

### 5.2. Páginas recomendadas (`app/alumno/`)

Seguir la estructura de `app/docente/`:

| Página | Tipo | Descripción |
|--------|------|-------------|
| `inicio/page.tsx` | Server Component | Dashboard: grupos del alumno, exámenes próximos, datos vía API. |
| `examenes/page.tsx` | Server Component | Listado de exámenes por grupo con estados (pendiente, realizado, cancelado). |
| `examenes/[id]/page.tsx` | Server Component | Motor del examen (solo PC, bloquear móvil). |
| `resultados/page.tsx` | Server Component | Historial de calificaciones tras revisión. |
| `perfil/page.tsx` | Server Component | Edición de nombre y contraseña (usa APIs existentes de auth). |

### 5.3. Patrón de página (Server Component + Client Component)

Siguiendo el ejemplo de `app/docente/grupos/[id]/page.tsx`:

1. **Server Component (`page.tsx`):**
   - Verificar sesión con `jwtVerify` y cookies.
   - Obtener datos con Supabase SSR (`createServerClient`).
   - Renderizar `DocenteHeaderWrapper` (o crear `AlumnoHeaderWrapper`) + componente de datos.

2. **Client Component (datos):**
   - Usar `"use client"` solo para interactividad.
   - Consumir APIs con `fetch` en `useEffect`.
   - Reutilizar `BaseHeader` de `components/ui/`.
   - Reutilizar hook `useGrupos` o crear `useEvaluaciones`, `useExamenes` en `lib/hooks/`.

### 5.4. Componentes UI a reutilizar (no crear duplicados)

De `components/ui/`:
- `BaseHeader` — para la cabecera con navegación y menú de usuario.
- `Button`, `Input`, `Modal`, `Card`, `Badge`, `Dropdown`, `Table`, `Skeleton`, `Tabs`.
- `GroupCard` — variante `alumno` ya existe para mostrar grupos con exámenes.

### 5.5. Consideraciones específicas del motor de examen (Alumno)

- **Validación de dispositivo PC:** Detectar user agent o ancho de pantalla; bloquear acceso si es móvil (AGENTS.md §1).
- **Tiempo por pregunta:** Cronómetro del lado del cliente con sincronización de servidor.
- **Bloqueo de navegación:** Una vez se avanza de pregunta, no se puede editar la anterior (AGENTS.md §4).
- **Telemetría antifraude:** Detectar cambio de pestaña (`visibilitychange`), inactividad, eventos de Monaco Editor (copy/paste, inserciones bruscas) (AGENTS.md §5).
- **Caída de conexión:** Cancelar examen automáticamente y notificar al docente (AGENTS.md §5).

### 5.6. Checklist antes de dar una tarea por cerrada

- [ ] Build de Next.js pasa sin errores de tipos: `npm run build`
- [ ] Lint pasa: `npm run lint`
- [ ] No se agregan dependencias innecesarias (AGENTS.md §7)
- [ ] Lógica del examen desacoplada y verificable (AGENTS.md §7)
- [ ] Componentes > 120 líneas divididos (AGENTS.md)
