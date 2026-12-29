# Danfoss PMC — Permisos de Trabajo a Riesgo (`VigiaPro`)

Respaldo técnico y funcional completo del proyecto para continuar su desarrollo sin pérdida de contexto.

> **Nota de transparencia:** Toda la información de este documento refleja exactamente el estado actual del repositorio. No se incluyen ni inventan conexiones a backend, bases de datos remotas, servidores SMTP ni APIs externas de mensajería.

---

## 1. Resumen del proyecto

Aplicación web SPA (Single Page Application) en español para la gestión integral de:

1. **Padrón y validación de contratistas** con enlace de invitación único, DC-3 **por trabajador**, comprobante IMSS/SUA y doble validación (Validador 1 · Seguridad Patrimonial y Validador 2 · Seguridad).
2. **Permisos de trabajo de alto riesgo** con wizard de solicitud, formularios especializados (Alturas, Espacios Confinados, Energía Viva, Energía Parcial/LOTO), consulta de DC-3 del personal participante dentro del mismo permiso, validación médica de presión arterial por persona, revisión fotográfica durante la vigencia y evidencia fotográfica de área limpia como compuerta obligatoria para el cierre.
3. **Solicitudes de ingreso de sustancias químicas** con dictamen de Seguridad (EHS) y Servicio Médico.
4. **Monitor de caseta (Vigilancia)** con reloj en vivo, alertas preventivas/de vencimiento, registro de inicio/cierre real y firma de cierre.
5. **Administración y control de accesos granulares** con creación de cuentas, edición de datos personales (incluyendo correo y teléfono/WhatsApp), matriz de **19 privilegios** por usuario, gestión segura de contraseñas (hash SHA-256 con sal, generador temporal y copiado) y **Centro de Alertas Automáticas (Correo y Mensajería)**.

### Identidad y metadatos actuales
- **Nombre en interfaz (UI):** `Danfoss PMC permisos de trabajo`
- **Nombre en `metadata.json` y `<title>` de `index.html`:** `VigiaPro — Permisos de Trabajo a Riesgo` *(no se renombró por convención del entorno AI Studio; puede unificarse si se desea)*
- **Estilo visual destacado:** En `src/components/Layout.tsx` (barra lateral de escritorio, línea 78), el `<span>` de marca tiene estilo explícito solicitado por el usuario (`bg-[#ff0000] text-[#ffffff] text-[19px]`).

---

## 2. Arquitectura y estructura del proyecto

### Stack tecnológico (ver `package.json`)
- **Frontend:** React `^19.0.1`, TypeScript `^7.0.2`, Vite `^8.3.0`
- **Estilos:** Tailwind CSS `^4.3.3` vía `@tailwindcss/vite` (`@import "tailwindcss";` en `src/index.css`)
- **Iconos:** `lucide-react` `^0.546.0`
- **Fuentes Google Fonts (en `index.html`):** `Plus Jakarta Sans`, `DM Sans`, `JetBrains Mono`
- **Dependencias presentes en plantilla base pero NO importadas/usadas actualmente en `src/`:** `@google/genai`, `express`, `dotenv`, `motion` (ni `server.ts` existe).
- **Build y verificación:**
  - `npm run dev` → `vite --port=3000 --host=0.0.0.0`
  - `npm run build` → `vite build`
  - `npm run lint` → `tsc --noEmit`
  - `npm run preview` → `vite preview`

### Árbol completo de archivos y conteo de líneas

```text
/
├── .env.example                                   (9 líneas)   Variables de plantilla (no usadas hoy en runtime)
├── .gitignore                                     (9 líneas)   Ignora node_modules, build, dist, coverage, .env*
├── bun.lock                                                  Lockfile de dependencias
├── index.html                                     (20 líneas)  HTML principal, fuentes y metadatos
├── metadata.json                                  (6 líneas)   Metadatos del applet AI Studio
├── package.json                                   (36 líneas)  Scripts y dependencias
├── tsconfig.json                                  (28 líneas)  Configuración TypeScript (noEmit, bundler)
├── vite.config.ts                                 (44 líneas)  Vite + React + Tailwind v4 + copia de src/assets
├── README.md                                                 Este documento
├── HANDOFF_IA.md                                             Guía rápida de traspaso para continuar con otra IA
└── src/
    ├── main.tsx                                   (5 líneas)   Punto de entrada React
    ├── index.css                                  (23 líneas)  Tailwind CSS v4 y variables de fuentes
    ├── App.tsx                                    (149 líneas) Shell principal, routing por estado y ?registro=<token>
    ├── types.ts                                   (473 líneas) Todos los enums e interfaces TypeScript del dominio
    ├── context/
    │   └── AppContext.tsx                         (2729 líneas) Estado global, persistencia localStorage y reglas de negocio
    ├── data/
    │   └── seedData.ts                            (1323 líneas) Datos semilla (config, 3 contratistas, 5 permisos, 2 químicos, 13 usuarios, 2 invitaciones, 6 notificaciones)
    ├── utils/
    │   ├── alertUtils.ts                          (251 líneas) Reglas de alertas correo/mensajería, resolución de destinatarios, mailto/wa.me
    │   ├── authUtils.ts                           (149 líneas) Hash SHA-256 con sal, tokens de invitación, generador de contraseñas temporales
    │   └── fileUtils.ts                           (622 líneas) Vigencias DC-3/SUA, formularios requeridos, compuerta de cierre, roles, matriz de 19 privilegios, lectura de archivos <= 1.5 MB
    └── components/
        ├── AdminModule.tsx                        (1087 líneas) Configuración global, catálogos, CRUD de usuarios, privilegios, contraseñas e integración de alertas
        ├── ChemicalsModule.tsx                    (1540 líneas) Listado, creación y dictamen dual de sustancias químicas
        ├── ContractorDossierPanel.tsx             (215 líneas) Panel compacto dentro del permiso que muestra solo los DC-3 de los trabajadores participantes
        ├── ContractorInviteRegisterView.tsx       (889 líneas) Vista pública de autoregistro de contratistas mediante ?registro=<token>
        ├── ContractorModule.tsx                   (1632 líneas) Padrón/expediente de contratistas, DC-3 por trabajador, SUA/IMSS, revalidación automática
        ├── FileUploader.tsx                       (204 líneas) Selector drag-and-drop con límite de 1.5 MB y vista previa base64
        ├── InviteLinkManager.tsx                  (301 líneas) Generación, copiado y revocación de enlaces de invitación para contratistas
        ├── Layout.tsx                             (313 líneas) Sidebar escritorio, topbar, barra móvil inferior y cajón de notificaciones
        ├── LoginView.tsx                          (310 líneas) Inicio de sesión con usuario/contraseña, cuentas demo desplegables y acceso por enlace de invitación
        ├── NotificationAlertsPanel.tsx            (540 líneas) Centro de alertas automáticas (correo/mensajería), reglas, webhooks opcionales e historial
        ├── OverviewDashboard.tsx                  (337 líneas) Panel de inicio con KPIs y accesos rápidos según privilegios activos
        ├── PermitDetailDrawer.tsx                 (1609 líneas) Detalle lateral del permiso, DC-3 participantes, validación médica (TA por trabajador), aprobaciones, revisión con foto y cierre
        ├── PermitWizardModal.tsx                  (1213 líneas) Asistente de creación/edición de permisos y formularios especializados
        ├── PermitsModule.tsx                      (502 líneas) Listado y filtros de permisos de trabajo
        ├── SpecialPermitFormsSection.tsx          (739 líneas) Editor, validador y vista de solo lectura para Alturas, Confinados, Energía Viva y Energía Parcial/LOTO
        ├── StatusLabel.tsx                        (79 líneas)  Etiquetas de estado para contratistas, permisos y químicos
        └── VigilanciaModule.tsx                   (734 líneas) Monitor de caseta con reloj en tiempo real, alertas de vencimiento e inicio/cierre real
```

Total de código fuente y configuración analizado: **18,111 líneas** (sin incluir `README.md`, `HANDOFF_IA.md` ni `bun.lock`).

### Flujo de navegación (`src/App.tsx`)
No se usa `react-router`. La navegación se gestiona por estado React (`activeNav: 'overview' | 'contractors' | 'permits' | 'chemicals' | 'vigilancia' | 'admin'`) más un query parameter `?registro=<token>` para abrir directamente la vista pública `ContractorInviteRegisterView`.

---

## 3. Configuraciones y conexiones

- **Backend / API servidor:** Ninguno. La aplicación es 100% cliente (SPA).
- **Base de datos remota (Firebase / Cloud SQL / Supabase):** Ninguna. Firebase fue declinado; todo se persiste en `localStorage`.
- **OAuth / Google Workspace / Gmail / Chat:** Ninguno configurado.
- **Servidor SMTP / WhatsApp Business API / Twilio:** Ninguno configurado. Las alertas de correo y mensajería se gestionan mediante cola local + enlaces `mailto:` / `https://wa.me/...` + webhooks POST opcionales configurables por el administrador en la interfaz (`webhookCorreoUrl` y `webhookMensajeriaUrl`).
- **Variables en `.env.example`:** `GEMINI_API_KEY` y `APP_URL` están presentes únicamente por plantilla base del entorno AI Studio; el código fuente actual **no** llama a ninguna de ellas.
- **`vite.config.ts`:** Respeta `DISABLE_HMR` para desactivar HMR/file watching cuando el entorno lo requiere e incluye un plugin `copy-unbundled-src-assets` que copia `src/assets` a `dist/src/assets` si existiera.

---

## 4. Estructura de la base de datos (Persistencia local en `localStorage`)

- **Clave de almacenamiento:** `vigiapro_enterprise_state_v1`
- **Objeto raíz (`PersistedState` en `src/context/AppContext.tsx`):**

| Propiedad | Tipo | Descripción |
| :--- | :--- | :--- |
| `contractors` | `ContractorProfile[]` | Expedientes de contratistas, trabajadores, DC-3 por persona, IMSS/SUA, validaciones 1 y 2, bitácora |
| `permits` | `WorkPermit[]` | Permisos de trabajo, formularios especiales, aprobaciones de apertura, `validacionMedica`, `revisionActividad`, `evidenciaAreaLimpia`, `aprobacionesCierre`, datos de caseta y bitácora |
| `chemicals` | `ChemicalRequest[]` | Solicitudes de ingreso de químicos, HDS, pictogramas GHS, EPP y dictámenes de Seguridad y Servicio Médico |
| `notifications` | `AppNotification[]` | Notificaciones internas por rol/contratista/supervisor con lectura por rol (`leidaPorRoles`) |
| `alertDispatches` | `AlertDispatchRecord[]` | Cola/historial de alertas automáticas generadas por canal (`correo` / `mensajeria`) |
| `config` | `SystemConfig` | `modoAprobacion` (`paralelo` \| `secuencial`), áreas, supervisores, riesgos, EPP, `alertaVencimientoMinutos` (default `15`) y `alertasConfig` (`NotificationAlertsConfig`) |
| `users` | `UserAccount[]` | Cuentas con `passwordSalt`, `passwordHash` (SHA-256 iterado 64 veces), `passwordUpdatedAt`, `telefono`, `email`, `rol`, `permisos` opcionales y `activo` |
| `invites` | `ContractorInvite[]` | Enlaces de invitación con `token`, vigencia y estado (`Activo` \| `Utilizado` \| `Revocado`) |
| `session` | `DemoUserSession \| null` | Sesión activa persistida |

### Migraciones automáticas integradas en `loadInitialState()` (`src/context/AppContext.tsx`)
Al cargar un estado previo desde `localStorage`, el sistema migra automáticamente:
1. Agrega los riesgos `'Energía viva (trabajo energizado)'` y `'Energía parcial / Bloqueo LOTO'` si faltaban.
2. Ajusta `alertaVencimientoMinutos` de `30` (valor legacy) a `15`.
3. Inyecta usuarios semilla faltantes (`SERVICIO_MEDICO` y segunda cuenta de seguridad `usr_seg2` / `seguridad2`).
4. Completa `trabajadores`, `imss.fechaVigenciaSua`, `imss.suaArchivo`, `aprobaciones.servicioMedico`, `chemicals`, `invites`, `alertDispatches` y `config.alertasConfig`.

### Datos semilla incluidos en `src/data/seedData.ts`
- **Contratistas (3):**
  - `ctr_altura_mx` — Instalaciones y Mantenimiento Industrial Altura S.A. de C.V.
  - `ctr_termo_sur` — Soldadura Especializada y Termomecánica del Sur S.R.L.
  - `ctr_confinados_norte` — Saneamiento Industrial y Espacios Confinados Norte S.A.
- **Permisos (5):** `PTR-2026-0142` (`prm_001`), `PTR-2026-0141` (`prm_002`), `PTR-2026-0144` (`prm_003`), `PTR-2026-0145` (`prm_004`), `PTR-2026-0138` (`prm_005`).
- **Químicos (2):** `QMC-2026-0011` (`ElectroClean Pro-2000`), `QMC-2026-0012` (`CoilBright Alkaline Cleaner`).
- **Invitaciones (2):** `danfoss_registro_demo_2026` (`Activo`), `danfoss_altura_used_01` (`Utilizado`).
- **Notificaciones iniciales (6):** `notif_1` a `notif_6`.
- **Usuarios demo (13)** — contraseña demo inicial definida en `seedData.ts` / `LoginView.tsx`: **`Danfoss2026!`**

| Usuario | Rol | Nombre |
| :--- | :--- | :--- |
| `admin` | `ADMIN` | Dir. Alejandra Vázquez |
| `validador1` | `VALIDADOR_1` (Seg. Patrimonial) | Lic. Mariana Ortega |
| `validador2` | `VALIDADOR_2` (Seguridad) | Ing. Diego Navarro |
| `supervisor` | `SUPERVISOR` | Ing. Roberto Mendoza |
| `supervisor2` | `SUPERVISOR` | Ing. Valeria Domínguez |
| `facilities` | `FACILITIES` | Ing. Arturo Solís |
| `seguridad` | `SEGURIDAD` (EHS) | Ing. Patricia León |
| `seguridad2` | `SEGURIDAD` (EHS) | Ing. Héctor Morales |
| `serviciomedico` | `SERVICIO_MEDICO` | Dra. Carmen Salinas |
| `vigilancia` | `VIGILANCIA` (Caseta) | Oficial Marcos Aguilar |
| `c.ramirez` | `CONTRATISTA` (`ctr_altura_mx`) | Carlos Eduardo Ramírez Vega |
| `a.morales` | `CONTRATISTA` (`ctr_termo_sur`) | Andrea Paola Morales Méndez |
| `mfuentes` | `CONTRATISTA` (`ctr_confinados_norte`) | Miguel Ángel Fuentes Salgado |

---

## 5. Funcionalidades implementadas

### Autenticación y registro de contratistas
- Login con usuario/contraseña validando `passwordSalt` + `passwordHash` (`src/utils/authUtils.ts`).
- Botón desplegable de cuentas demo en `LoginView.tsx` que autocompleta credenciales.
- Alta de nuevos contratistas mediante enlace único `?registro=<token>` (`InviteLinkManager.tsx` + `ContractorInviteRegisterView.tsx`), incluyendo creación de cuenta de acceso para el contratista.

### Módulo de Contratistas
- Captura y edición de datos fiscales, IMSS/SUA (fecha de pago, fecha de vigencia SUA, archivos adjuntos) y listado de trabajadores.
- **DC-3 / cursos por trabajador** (`ContractorWorker.cursos`), con archivo adjunto y fecha de vigencia por persona (con fallback de lectura para registros legacy que aún tenían `contractor.cursos`).
- Detección automática de documentos vencidos (`getContractorExpirationStatus` en `src/utils/fileUtils.ts`) y revalidación obligatoria en las dos etapas al actualizar DC-3 o SUA vencidos.
- Doble validación: Validador 1 (`VALIDADOR_1` · Seguridad Patrimonial) y Validador 2 (`VALIDADOR_2` · Seguridad, equivalente a `SEGURIDAD`).

### Módulo de Permisos de Trabajo
- Wizard de creación/edición (`PermitWizardModal.tsx`) con selección de personal participante, riesgos críticos, EPP y adjuntos (límite **1.5 MB** por archivo).
- **Formularios especializados dinámicos** (`SpecialPermitFormsSection.tsx`): Alturas, Espacios Confinados, Energía Viva y Energía Parcial / LOTO.
- **Panel de DC-3 dentro del permiso** (`ContractorDossierPanel.tsx`): muestra únicamente las constancias DC-3 y su vigencia para los trabajadores anotados en `permit.personalParticipante`.
- **Aprobaciones de apertura** en modo `paralelo` o `secuencial`: Supervisor → Facilities → Seguridad (también puede autorizar `VALIDADOR_1` / Seguridad Patrimonial y cualquier cuenta `SEGURIDAD` o `VALIDADOR_2`), más **Servicio Médico** cuando el permiso involucra Alturas, Espacios Confinados o Energía Viva.
- **Validación médica por persona:** registro de presión arterial (`presionArterial`), frecuencia cardíaca opcional, aptitud (`apto`) y observaciones para cada trabajador anotado en el permiso.
- **Compuerta obligatoria de 2 fotos para el cierre** (`getClosureRequirementsStatus`):
  1. Revisión de la actividad durante la vigencia (`revisionActividad` con foto).
  2. Foto del área limpia cargada por el contratista (`evidenciaAreaLimpia`).
- **Aprobaciones de cierre** (Supervisor, Ejecutante y Vigilancia) bloqueadas hasta que ambas evidencias estén completas.
- Bitácora auditable (`bitacora`) y comentarios con adjuntos en cada permiso.

### Módulo de Sustancias Químicas
- Creación, edición y envío de solicitudes con Hoja de Seguridad (HDS), estado físico, pictogramas GHS, vías/efectos de exposición, EPP y medidas de mitigación.
- Dictamen independiente de Seguridad (EHS) y Servicio Médico.

### Módulo de Vigilancia (Caseta)
- Monitor en tiempo real de permisos autorizados y en ejecución con contador regresivo (`getTimeRemainingInfo`).
- Alerta preventiva configurable (`alertaVencimientoMinutos`, default `15` min) y estado vencido (`overdue`).
- Registro de hora real de inicio, observaciones, evidencias y firma de cierre de Vigilancia.

### Administración, Privilegios y Alertas Automáticas
- Reglas de flujo (`paralelo` / `secuencial`), umbral de alerta de Vigilancia y catálogos editables (áreas, supervisores, riesgos).
- **Reinicio de datos demo** con confirmación en línea (sin `window.confirm`).
- **Gestión de usuarios completa** (`AdminModule.tsx`):
  - Alta de cuentas internas con `usuario`, `nombre completo`, `correo`, `teléfono/WhatsApp`, `rol base`, contraseña (con mostrar/ocultar, generador temporal y copiado) y matriz de **19 privilegios**.
  - Edición en línea de datos de usuario (`updateUserDetails`): usuario, nombre, correo, teléfono/WhatsApp y nombre de supervisor.
  - Edición en línea de rol base y **19 privilegios** (`updateUserPermissions`) agrupados en 4 categorías (`PERMISSION_GROUPS`).
  - Activación / desactivación de cuentas (excepto la sesión propia).
  - Gestión segura de contraseñas: aviso claro de que las claves se guardan cifradas (hash) y no pueden verse en texto plano, fecha `passwordUpdatedAt`, mostrar/ocultar, generador criptográfico `generateTemporaryPassword(12)` y botón **Copiar**.
- **Centro de Alertas Automáticas (Correo y Mensajería)** (`NotificationAlertsPanel.tsx` + `src/utils/alertUtils.ts`):
  - Interruptor global y reglas individuales (`activo`, `correo`, `mensajeria`, `inApp`) para los 3 eventos:
    1. `contratista_aprobado`
    2. `permiso_requiere_autorizacion`
    3. `vigilancia_cierre_actividad`
  - Disparo automático desde `AppContext.tsx` en: `validateContractor`, `createOrUpdatePermit`, `reviewPermit`, `approvePermitClosure` y `checkExpiringPermits`.
  - Resolución automática de destinatarios respetando rol, alcance (contratista/supervisor), equivalencia Seguridad/Validador 2 y privilegios personalizados (`UserPermissions`).
  - Cola/historial filtrable por canal con acciones **Abrir correo** (`mailto:`), **WhatsApp** (`https://wa.me/...`), **Copiar**, **Enviar webhook** (POST JSON real solo cuando se configura URL), **Generar alerta de prueba** y **Limpiar historial** con confirmación en línea.
  - En `Layout.tsx`, el cajón de notificaciones muestra el contador de alertas de correo/mensajería vinculadas a cada notificación.

---

## 6. Reglas de negocio y validaciones clave

1. **Roles y equivalencias (`src/utils/fileUtils.ts`):**
   - `VALIDADOR_1` = Seguridad Patrimonial (también puede autorizar permisos en la etapa de Seguridad).
   - `VALIDADOR_2` = Seguridad y comparte exactamente los mismos privilegios por defecto que `SEGURIDAD` (`isSecurityEquivalentRole`). Se pueden crear múltiples cuentas de Seguridad.
   - `UserPermissions` define **19 banderas booleanas** que sobrescriben el rol base mediante `getEffectivePermissions()`.
   - El administrador actual no puede quitarse `accesoConfiguracion` a sí mismo (bloqueado en UI y lógica).
2. **Vigencia DC-3 y SUA:**
   - Un DC-3 se considera vencido si `fechaVigencia < hoy (YYYY-MM-DD)`.
   - El SUA se considera vencido si `fechaVigenciaSua < hoy`, o si no existe `fechaVigenciaSua`, cuando han pasado más de `31` días desde `fechaPago`.
   - Si un contratista actualiza un DC-3 o SUA vencido, debe pasar nuevamente por **ambas validaciones** (1 y 2).
3. **Validación médica obligatoria:**
   - Se activa automáticamente (`requiresMedicalValidation`) si algún riesgo del permiso contiene `altura`, `confinado`, `energía viva`, `energia viva` o `energizado`.
   - Requiere captura de presión arterial y aptitud **por cada trabajador** incluido en `personalParticipante`.
4. **Compuerta de cierre de permiso:**
   - No se puede cerrar el permiso hasta contar con **foto de revisión de actividad** (`revisionActividad.estado === 'completada'` + `foto`) **y** **foto de área limpia** (`evidenciaAreaLimpia.foto`).
5. **Adjuntos:**
   - Límite máximo **1.5 MB** por archivo (`readFileAsAttachment`) debido a la cuota de `localStorage`.
6. **Seguridad y UX de diálogos:**
   - Prohibido el uso de `window.alert`, `window.open` y `window.confirm` (verificado con grep: `NONE`). Todas las confirmaciones son en línea y los enlaces externos usan `<a href="..." target="_blank" rel="noopener noreferrer">`.

---

## 7. Cambios y modificaciones realizados (resumen cronológico)

1. Revalidación automática de contratistas al actualizar DC-3 o SUA vencidos.
2. Acceso de Servicio Médico para validación de presión arterial en permisos de Alturas y Espacios Confinados.
3. Ajuste de estilo solicitado en la marca de la barra lateral (`Layout.tsx`: `bg-[#ff0000] text-[#ffffff] text-[19px]`).
4. Validación médica (presión arterial) **por cada persona** anotada en permisos de Alturas, Espacios Confinados o Energía Viva.
5. Flujo obligatorio de 2 fotos antes de cerrar permisos (revisión de actividad durante vigencia + foto de área limpia por el contratista).
6. Migración de DC-3/cursos a nivel de **trabajador individual** (`ContractorWorker.cursos`) en lugar de por empresa.
7. Panel simplificado `ContractorDossierPanel.tsx` dentro del permiso para consultar únicamente los DC-3 vigentes del personal participante.
8. Alineación de roles: Validador 1 = Seguridad Patrimonial (habilitado para autorizar permisos), Validador 2 = Seguridad con los mismos privilegios que Seguridad, más segunda cuenta demo (`seguridad2`).
9. Sistema de **19 privilegios granulares** por cuenta en creación y edición en línea (`AdminModule.tsx` y enforcement en todos los módulos).
10. Edición completa de datos de usuario (incluyendo teléfono/WhatsApp), gestión mejorada de contraseñas (mostrar/ocultar, generador temporal, copiar, `passwordUpdatedAt`) y **Centro de Alertas Automáticas (Correo y Mensajería)** con reglas, cola local, enlaces `mailto:`/`wa.me`, webhooks opcionales e indicador en el cajón de notificaciones.

---

## 8. Funcionalidades pendientes de desarrollar (no implementadas aún)

- **Backend real y base de datos persistente en servidor** (ej. PostgreSQL/Cloud SQL o Firebase Firestore) para multiusuario real, sincronización entre dispositivos y almacenamiento de archivos fuera de `localStorage`.
- **Almacenamiento real de archivos (Object Storage / Bucket)** para eliminar el límite de 1.5 MB por archivo y no saturar la cuota del navegador.
- **Envío automático real desde servidor para correo (SMTP / Resend / SendGrid / Gmail API) y mensajería (WhatsApp Business Cloud API / Twilio SMS)** — actualmente existen webhooks POST opcionales configurables en UI, pero no hay servidor ni credenciales conectadas.
- **Recuperación de contraseña por correo / autoservicio de cambio de contraseña** por el propio usuario (hoy solo el Administrador puede asignar/restablecer).
- **Forzar cambio de contraseña en el primer ingreso** después de que el administrador asigna una clave temporal.
- **Autenticación con JWT/sesiones del lado servidor** (actualmente el hash SHA-256 se valida en cliente).
- **Exportación a PDF / impresión formal** de permisos autorizados y bitácoras.
- **Unificación de marca en metadatos:** `index.html` y `metadata.json` aún dicen `VigiaPro — Permisos de Trabajo a Riesgo` mientras la UI dice `Danfoss PMC permisos de trabajo`.
- **Eliminación o uso real de dependencias no usadas** (`@google/genai`, `express`, `dotenv`, `motion`).
- **Pruebas automatizadas** (unitarias / E2E).

---

## 9. Errores conocidos, limitaciones y qué NO es recuperable

### Estado de compilación actual
- `npm run lint` (`tsc --noEmit`): **0 errores**.
- `npm run build` (`vite build`): **compilación exitosa**.
- Búsqueda de `TODO`, `FIXME`, `HACK`, `console.log`, `window.alert`, `window.open`, `window.confirm` en `src/`: **ninguno encontrado**.

### Limitaciones técnicas conocidas
- **Cuota de `localStorage` (~5–10 MB según navegador):** subir múltiples fotos o PDFs cercanos a 1.5 MB puede agotar el espacio y fallar al guardar (`console.error` capturado en `AppContext.tsx`).
- **Archivos semilla en formato SVG placeholder:** los adjuntos de ejemplo en `seedData.ts` son SVGs generados en memoria con `createPlaceholderSvgDataUrl()`.
- **Alertas por correo/WhatsApp sin servidor:** si se configura una URL de webhook externo desde el navegador, el servidor destino deberá aceptar CORS para solicitudes `POST` con `Content-Type: application/json`.
- **Seguridad cliente:** al no haber backend, la verificación de contraseñas, permisos y datos vive en el navegador. No usar en producción con datos sensibles reales sin migrar a un backend con autenticación/autorización del lado servidor.
- **Archivo grande `AppContext.tsx` (2,729 líneas):** conviene modularizarlo en hooks/dominios separados (auth, contractors, permits, chemicals, alerts) en futuras iteraciones.
- **Contraseña demo compartida:** todas las cuentas semilla comparten la contraseña `Danfoss2026!` para pruebas.

### Información que NO puede recuperarse en este respaldo
- **Historial conversacional completo anterior a la compactación** (solo se conservan los requisitos y cambios reflejados en el código y el resumen).
- **Datos ingresados en vivo por usuarios en `localStorage`:** viven únicamente en el navegador del usuario final, no en los archivos del repositorio.
- **Contraseñas actuales modificadas por el usuario en texto plano:** solo existen como `passwordSalt` + `passwordHash` en `localStorage`.

---

## 10. Instrucciones para ejecutar, modificar y continuar desarrollando

### Ejecución local
```bash
npm install
npm run dev        # Levanta Vite en http://localhost:3000
```

### Verificación antes de desplegar o entregar cambios
```bash
npm run lint       # Verifica tipos con TypeScript (tsc --noEmit)
npm run build      # Genera la compilación de producción en dist/
```

### Cómo continuar en otra cuenta con la misma IA
1. Sube o descomprime el archivo ZIP del proyecto en el nuevo espacio de trabajo.
2. Comparte `README.md` y `HANDOFF_IA.md` (o pega el contenido de `HANDOFF_IA.md` en el primer mensaje) junto con la nueva tarea que quieras desarrollar.
3. Si deseas seguir evolucionando hacia producción, el siguiente paso técnico recomendado es migrar la capa de persistencia (`AppContext.tsx`) a un backend real (ej. Express + PostgreSQL/Cloud SQL o Firebase Firestore) y conectar ahí el envío automático de correo/WhatsApp.
