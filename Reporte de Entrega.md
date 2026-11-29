# Reporte de Entrega - Evalix Web

---

## 1. Introducción

### 1.1 Presentación General del Tema

**Evalix Web** es una plataforma web de evaluaciones académicas diseñada para entornos educativos que requieren control de acceso por roles, revisión mixta (automática y manual) y un sistema de observación antifraude basado en telemetría del usuario. La solución está construida sobre **Next.js 16 (App Router)** con **React 19**, **TypeScript 5** y **Tailwind CSS v4**, utilizando **Supabase** como backend (PostgreSQL, Auth, Row Level Security) y **Monaco Editor** como motor de captura de eventos de edición durante el examen.

El sistema contempla tres roles principales —**Administrador, Docente y Alumno**— cada uno con su panel dedicado y permisos diferenciados. El motor de examen es **exclusivo para escritorio (PC/laptop)**, bloqueando el acceso desde dispositivos móviles, y emplea telemetría granular (cambio de pestaña, inactividad, patrones de escritura, copy/paste vía Monaco Editor) para detectar conductas anómalas en tiempo real.

### 1.2 Contexto

Este proyecto nace de la necesidad de digitalizar y asegurar la aplicación de exámenes en instituciones educativas, mitigando el fraude académico mediante:

- **Control de dispositivo**: Validación de user-agent y resolución de pantalla para permitir solo escritorio (PC/laptop), bloqueando acceso desde móviles.
- **Telemetría antifraude multi-capada (núcleo del sistema)**: El observador antifraude monitoriza señales **independientes del tipo de pregunta** y aplicables a **todos los exámenes**:
  - Cambio de pestaña o ventana (con margen de tolerancia de pocos segundos para regresos accidentales).
  - Inactividad prolongada o patrones anómalos de navegación.
  - Eventos de visibilidad de página (`visibilitychange`), foco/blur de ventana.
  - Pérdida de conexión de red durante pregunta cronometrada (cancelación automática + notificación al docente).
- **Telemetría de editor (Monaco Editor) — *capada opcional solo para clases de programación***: **No es el motor principal de telemetría**. Se activa únicamente en preguntas de tipo código/programación. Captura eventos finos de edición: keystrokes, paste, selecciones, cursor, pausas irregulares, inserciones bruscas vs. escritura manual. Para exámenes de otras materias (teoría, opción única, redacción), **Monaco Editor no se utiliza** y la telemetría se limita a las señales del núcleo anterior.
- **Arquitectura de confianza cero en base de datos**: Políticas RLS (Row Level Security) en Supabase que garantizan aislamiento de datos por rol y pertenencia a grupo.
- **Flujo de incidencias automatizado**: Cancelación automática del examen ante pérdida de conexión, notificación inmediata al docente y flujo de reapertura/reasignación bajo supervisión humana.

La base de datos define tablas para usuarios, grupos, evaluaciones, preguntas, intentos, respuestas, calificaciones manuales y telemetría por evento (tabla `examen_telemetria` con campo `evento_type` que discrimina señales de navegación, editor, red, etc.), con migraciones versionadas en `supabase/migrations/`.

### 1.3 Organización del Documento

El presente reporte se estructura en las siguientes secciones:

| Sección                                    | Contenido                                                                                                                                                 |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **2. Arquitectura Técnica**                | Stack tecnológico, estructura de carpetas, patrones de componentes, sistema de diseño (tokens, tipografía, colores) y configuración de Next.js/Turbopack. |
| **3. Modelo de Datos y Seguridad**         | Esquema de base de datos (tablas, relaciones, índices), políticas RLS por rol, migraciones y gestión de autenticación (Supabase Auth + SSR).              |
| **4. Funcionalidades por Rol**             | Detalle de vistas, flujos y permisos para Administrador, Docente y Alumno; motor de examen, telemetría y manejo de incidencias.                           |
| **5. Motor de Examen y Telemetría**        | Lógica de temporizador por pregunta, bloqueo de navegación hacia atrás, captura de eventos Monaco, almacenamiento y consulta de telemetría.               |
| **6. Interfaz de Usuario y Accesibilidad** | Sistema de iconos (SVG inline + Lucide), theming por rol, breakpoints responsivos, estados de foco/error, animaciones.                                    |
| **7. Despliegue y Operación**              | Build estático (`out/`), variables de entorno, scripts de CI/CD, monitoreo y observabilidad.                                                              |
| **8. Conclusiones y Trabajo Futuro**       | Resumen de entregables, deuda técnica conocida (`shortcut:` comments), mejoras planificadas.                                                              |

---

*Documento generado el 28 de noviembre de 2026. Versión 1.0.*