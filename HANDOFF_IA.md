# Prompt / Contexto de Traspaso (Handoff) para continuar con la IA

Copia y pega este bloque en el primer mensaje al continuar este proyecto en otra cuenta:

---

```text
Estoy continuando el desarrollo del proyecto "Danfoss PMC permisos de trabajo" (metadata.json: "VigiaPro — Permisos de Trabajo a Riesgo").
Adjunto el respaldo completo del repositorio en ZIP y el archivo README.md.

Estado exacto actual:
- Stack: React 19 + TypeScript 7 + Vite 8 + Tailwind CSS v4 (SPA 100% cliente). No hay backend, Firebase, OAuth ni SMTP/WhatsApp API conectados.
- Persistencia: localStorage bajo la clave "vigiapro_enterprise_state_v1" gestionado en src/context/AppContext.tsx (con migraciones automáticas en loadInitialState).
- Compilación actual: npm run lint (tsc --noEmit) y npm run build pasan sin errores.
- Idioma: Toda la interfaz y respuestas al usuario deben estar en español.
- Restricciones de entorno:
  * Nunca usar window.alert, window.open ni window.confirm (usar confirmaciones en línea y <a href="..." target="_blank" rel="noopener noreferrer">).
  * Conservar el estilo rojo explícito del span de marca en src/components/Layout.tsx (línea 78: bg-[#ff0000] text-[#ffffff] text-[19px]).
  * No almacenar contraseñas en texto plano; se usa hash SHA-256 con sal en src/utils/authUtils.ts.

Funcionalidades ya implementadas y verificadas:
1. Login con usuario/contraseña + cuentas demo (Danfoss2026!) + autoregistro de contratistas vía ?registro=<token>.
2. Contratistas con DC-3/cursos por trabajador individual (ContractorWorker.cursos), SUA/IMSS, detección de vencimientos y revalidación obligatoria (Validador 1 y Validador 2) al actualizar documentos vencidos.
3. Roles: VALIDADOR_1 = Seguridad Patrimonial (también autoriza permisos en etapa seguridad). VALIDADOR_2 = Seguridad (equivalente a SEGURIDAD; múltiples cuentas posibles, incluye seguridad2).
4. Permisos con wizard, formularios especializados (Alturas, Espacios Confinados, Energía Viva, Energía Parcial/LOTO), ContractorDossierPanel.tsx (solo DC-3 de trabajadores participantes), validación médica de presión arterial por persona (Alturas, Confinados, Energía Viva) y compuerta obligatoria de 2 fotos antes del cierre (revisionActividad + evidenciaAreaLimpia).
5. Módulo de Químicos (aprobación Seguridad + Servicio Médico) y Monitor de Vigilancia (reloj en tiempo real, alerta preventiva default 15 min, inicio/cierre real).
6. Matriz de 19 privilegios granulares (UserPermissions) asignables al crear o editar usuarios en AdminModule.tsx.
7. Edición de datos de usuario (usuario, nombre, correo, teléfono/WhatsApp, supervisorNombre) y gestión de contraseñas (mostrar/ocultar, generador temporal, copiar, passwordUpdatedAt).
8. Centro de Alertas Automáticas (src/components/NotificationAlertsPanel.tsx + src/utils/alertUtils.ts) para contratista_aprobado, permiso_requiere_autorizacion y vigilancia_cierre_actividad: reglas globales/por evento/canal, cola local con mailto:/wa.me/copiar, webhooks POST opcionales e indicador en el cajón de notificaciones de Layout.tsx.

Pendientes principales (no implementados):
- Backend + base de datos real + almacenamiento de archivos (quitar límite de 1.5 MB de localStorage).
- Envío automático real de correo/WhatsApp desde servidor (sin depender de mailto/wa.me ni CORS de webhook en navegador).
- Cambio/recuperación de contraseña por autoservicio y cambio obligatorio en primer ingreso.
- Exportación PDF de permisos y refactorización modular de src/context/AppContext.tsx (2,729 líneas).

Antes de modificar código, lee los archivos afectados y confirma qué quieres que implemente a continuación: [ESCRIBE AQUÍ TU NUEVA TAREA].
```
