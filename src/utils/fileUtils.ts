import {
  AttachmentFile,
  ContractorCourse,
  ContractorProfile,
  ContractorWorker,
  SpecialFormKey,
  SystemRole,
  UserPermissions,
  WorkPermit,
} from '../types';

export function getLocalTodayYmd(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isDateExpired(dateStr?: string): boolean {
  if (!dateStr || !dateStr.trim()) return false;
  const clean = dateStr.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return false;
  return clean < getLocalTodayYmd();
}

export function isSuaDateExpired(imss?: ContractorProfile['imss']): boolean {
  if (!imss) return false;
  if (imss.fechaVigenciaSua && imss.fechaVigenciaSua.trim()) {
    return isDateExpired(imss.fechaVigenciaSua);
  }
  if (imss.fechaPago && imss.fechaPago.trim()) {
    const paidMs = new Date(`${imss.fechaPago.trim().slice(0, 10)}T00:00:00`).getTime();
    if (!Number.isNaN(paidMs)) {
      const daysSincePayment = (Date.now() - paidMs) / 86400000;
      return daysSincePayment > 31;
    }
  }
  return false;
}

export interface WorkerExpiredCourse {
  workerId: string;
  workerName: string;
  course: ContractorCourse;
}

export interface ContractorExpirationStatus {
  hasExpiredDc3: boolean;
  expiredCourses: ContractorCourse[];
  expiredWorkerCourses: WorkerExpiredCourse[];
  totalCoursesCount: number;
  isSuaExpired: boolean;
  hasAnyExpiredDoc: boolean;
  reasons: string[];
}

export function getWorkerDc3Summary(worker?: Pick<ContractorWorker, 'cursos' | 'cursosDc3'>): string {
  if (!worker) return '—';
  const list = (worker.cursos || []).filter((c) => c.nombreCurso?.trim());
  if (list.length > 0) {
    return list.map((c) => c.nombreCurso.trim()).join(' · ');
  }
  return worker.cursosDc3?.trim() || '—';
}

export function getContractorExpirationStatus(
  contractor?: Pick<ContractorProfile, 'cursos' | 'imss' | 'trabajadores'> | null
): ContractorExpirationStatus {
  if (!contractor) {
    return {
      hasExpiredDc3: false,
      expiredCourses: [],
      expiredWorkerCourses: [],
      totalCoursesCount: 0,
      isSuaExpired: false,
      hasAnyExpiredDoc: false,
      reasons: [],
    };
  }

  const workers = contractor.trabajadores || [];
  const hasWorkerLevelCourses = workers.some((w) => (w.cursos || []).length > 0);
  const expiredWorkerCourses: WorkerExpiredCourse[] = [];
  const expiredCourses: ContractorCourse[] = [];
  let totalCoursesCount = 0;

  if (hasWorkerLevelCourses) {
    workers.forEach((w) => {
      const workerCourses = w.cursos || [];
      totalCoursesCount += workerCourses.length;
      workerCourses.forEach((c) => {
        if (isDateExpired(c.fechaVigencia)) {
          expiredCourses.push(c);
          expiredWorkerCourses.push({
            workerId: w.id,
            workerName: w.nombreCompleto || 'Trabajador',
            course: c,
          });
        }
      });
    });
  } else {
    // Fallback for legacy records saved before per-worker DC-3 migration
    const legacyCourses = contractor.cursos || [];
    totalCoursesCount = legacyCourses.length;
    legacyCourses.forEach((c) => {
      if (isDateExpired(c.fechaVigencia)) {
        expiredCourses.push(c);
      }
    });
  }

  const hasExpiredDc3 = expiredCourses.length > 0;
  const isSuaExpired = isSuaDateExpired(contractor.imss);

  const reasons: string[] = [];
  if (isSuaExpired) {
    const refDate = contractor.imss?.fechaVigenciaSua || contractor.imss?.fechaPago || 'sin fecha';
    reasons.push(`SUA / Pago IMSS vencido (${refDate})`);
  }
  if (hasWorkerLevelCourses) {
    expiredWorkerCourses.forEach(({ workerName, course }) => {
      reasons.push(
        `DC-3 vencido de ${workerName}: ${course.nombreCurso || 'Curso'} (vigencia ${course.fechaVigencia})`
      );
    });
  } else {
    expiredCourses.forEach((c) => {
      reasons.push(`DC-3 vencido: ${c.nombreCurso || 'Curso'} (vigencia ${c.fechaVigencia})`);
    });
  }

  return {
    hasExpiredDc3,
    expiredCourses,
    expiredWorkerCourses,
    totalCoursesCount,
    isSuaExpired,
    hasAnyExpiredDoc: hasExpiredDc3 || isSuaExpired,
    reasons,
  };
}

export const SPECIAL_FORM_LABELS: Record<SpecialFormKey, string> = {
  alturas: 'Trabajos en Alturas',
  confinados: 'Espacios Confinados',
  energia_viva: 'Energía Viva',
  energia_parcial: 'Energía Parcial / LOTO',
};

export function getRequiredSpecialForms(riesgos: string[]): SpecialFormKey[] {
  const keys = new Set<SpecialFormKey>();
  riesgos.forEach((raw) => {
    const r = raw.toLowerCase();
    if (r.includes('altura')) keys.add('alturas');
    if (r.includes('confinado')) keys.add('confinados');
    if (r.includes('energía viva') || r.includes('energia viva') || r.includes('energizado')) {
      keys.add('energia_viva');
    }
    if (
      r.includes('energía parcial') ||
      r.includes('energia parcial') ||
      r.includes('loto') ||
      r.includes('riesgo eléctrico') ||
      r.includes('riesgo electrico')
    ) {
      keys.add('energia_parcial');
    }
  });
  return Array.from(keys);
}

export function requiresMedicalValidation(riesgos: string[]): boolean {
  const forms = getRequiredSpecialForms(riesgos);
  return (
    forms.includes('alturas') ||
    forms.includes('confinados') ||
    forms.includes('energia_viva')
  );
}

export interface ClosureRequirementsStatus {
  hasActivityReviewPhoto: boolean;
  activityReviewStatus: 'pendiente' | 'solicitada' | 'completada';
  hasCleanAreaPhoto: boolean;
  completedCount: number;
  canClose: boolean;
  missingReasons: string[];
}

export function getClosureRequirementsStatus(
  permit?: Pick<WorkPermit, 'revisionActividad' | 'evidenciaAreaLimpia'> | null
): ClosureRequirementsStatus {
  const review = permit?.revisionActividad;
  const hasActivityReviewPhoto = Boolean(review?.estado === 'completada' && review?.foto);
  const activityReviewStatus: 'pendiente' | 'solicitada' | 'completada' = hasActivityReviewPhoto
    ? 'completada'
    : review?.estado === 'solicitada'
      ? 'solicitada'
      : 'pendiente';
  const hasCleanAreaPhoto = Boolean(permit?.evidenciaAreaLimpia?.foto);

  const missingReasons: string[] = [];
  if (!hasActivityReviewPhoto) {
    missingReasons.push(
      activityReviewStatus === 'solicitada'
        ? 'Falta subir la foto de revisión de la actividad solicitada por el Supervisor.'
        : 'Falta realizar la revisión de la actividad durante la vigencia (solicitar y subir foto).'
    );
  }
  if (!hasCleanAreaPhoto) {
    missingReasons.push('Falta la foto del contratista evidenciando que el área se encuentra limpia.');
  }

  return {
    hasActivityReviewPhoto,
    activityReviewStatus,
    hasCleanAreaPhoto,
    completedCount: (hasActivityReviewPhoto ? 1 : 0) + (hasCleanAreaPhoto ? 1 : 0),
    canClose: hasActivityReviewPhoto && hasCleanAreaPhoto,
    missingReasons,
  };
}

export const ROLE_LABELS: Record<SystemRole, string> = {
  [SystemRole.CONTRATISTA]: 'Contratista (Externo)',
  [SystemRole.VALIDADOR_1]: 'Validador 1 (Seguridad Patrimonial)',
  [SystemRole.VALIDADOR_2]: 'Validador 2 (Seguridad)',
  [SystemRole.SUPERVISOR]: 'Supervisor de la Actividad',
  [SystemRole.FACILITIES]: 'Facilities',
  [SystemRole.SEGURIDAD]: 'Seguridad (EHS)',
  [SystemRole.SERVICIO_MEDICO]: 'Servicio Médico',
  [SystemRole.VIGILANCIA]: 'Vigilancia (Caseta)',
  [SystemRole.ADMIN]: 'Administrador',
};

export const ROLE_SHORT_LABELS: Record<SystemRole, string> = {
  [SystemRole.CONTRATISTA]: 'Contratista',
  [SystemRole.VALIDADOR_1]: 'Val. 1 · Seg. Patrimonial',
  [SystemRole.VALIDADOR_2]: 'Val. 2 · Seguridad',
  [SystemRole.SUPERVISOR]: 'Supervisor',
  [SystemRole.FACILITIES]: 'Facilities',
  [SystemRole.SEGURIDAD]: 'Seguridad',
  [SystemRole.SERVICIO_MEDICO]: 'Serv. Médico',
  [SystemRole.VIGILANCIA]: 'Vigilancia',
  [SystemRole.ADMIN]: 'Admin',
};

/** Validador 2 es Seguridad y cualquier cuenta de Seguridad (EHS) comparte los mismos privilegios. */
export function isSecurityEquivalentRole(rol: SystemRole): boolean {
  return rol === SystemRole.SEGURIDAD || rol === SystemRole.VALIDADOR_2;
}

/** Roles con privilegio para revisar/autorizar permisos en la etapa de Seguridad (incluye Validador 1 · Seguridad Patrimonial). */
export function canAuthorizePermitAsSecurity(rol: SystemRole): boolean {
  return (
    rol === SystemRole.SEGURIDAD ||
    rol === SystemRole.VALIDADOR_2 ||
    rol === SystemRole.VALIDADOR_1 ||
    rol === SystemRole.ADMIN
  );
}

export interface PermissionOptionMeta {
  key: keyof UserPermissions;
  label: string;
  description: string;
}

export interface PermissionGroupMeta {
  id: string;
  title: string;
  items: PermissionOptionMeta[];
}

export const PERMISSION_GROUPS: PermissionGroupMeta[] = [
  {
    id: 'modulos',
    title: 'Accesos a módulos',
    items: [
      { key: 'accesoContratistas', label: 'Contratistas', description: 'Ver padrón / expediente' },
      { key: 'accesoPermisos', label: 'Permisos de trabajo', description: 'Ver listado y detalle' },
      { key: 'accesoQuimicos', label: 'Químicos', description: 'Ver solicitudes y hojas de seguridad' },
      { key: 'accesoVigilancia', label: 'Vigilancia', description: 'Consultar monitor de caseta' },
      { key: 'accesoConfiguracion', label: 'Configuración', description: 'Catálogos y gestión de cuentas' },
    ],
  },
  {
    id: 'contratistas',
    title: 'Contratistas y validación',
    items: [
      { key: 'invitarContratistas', label: 'Generar enlaces de alta', description: 'Compartir invitación a contratistas' },
      { key: 'validarContratista1', label: 'Validador 1 (Seg. Patrimonial)', description: 'Aprobar/rechazar etapa 1 de alta' },
      { key: 'validarContratista2', label: 'Validador 2 (Seguridad)', description: 'Aprobar/rechazar etapa 2 de alta' },
    ],
  },
  {
    id: 'permisos',
    title: 'Permisos de trabajo',
    items: [
      { key: 'aprobarPermisoSupervisor', label: 'Firmar como Supervisor', description: 'Aprobar etapa 1 del permiso' },
      { key: 'aprobarPermisoFacilities', label: 'Firmar como Facilities', description: 'Aprobar etapa 2 del permiso' },
      { key: 'aprobarPermisoSeguridad', label: 'Firmar como Seguridad', description: 'Autorizar etapa 3 (EHS / Patrimonial)' },
      { key: 'aprobarPermisoServicioMedico', label: 'Validación médica (Presión)', description: 'Registrar TA y aprobar aptitud' },
      { key: 'verDc3EnPermiso', label: 'Ver DC-3 del personal', description: 'Consultar vigencia dentro del permiso' },
      { key: 'revisarActividadEnEjecucion', label: 'Revisión con foto en vigencia', description: 'Solicitar y subir foto de revisión' },
      { key: 'cerrarPermisoSupervisor', label: 'Firmar cierre (Supervisor)', description: 'Autorizar cierre del permiso' },
    ],
  },
  {
    id: 'quimicos_vigilancia',
    title: 'Químicos y Vigilancia',
    items: [
      { key: 'crearQuimicos', label: 'Dar de alta químicos', description: 'Crear nuevas solicitudes químicas' },
      { key: 'aprobarQuimicoSeguridad', label: 'Aprobar químicos (Seguridad)', description: 'Dictaminar etapa EHS de químicos' },
      { key: 'aprobarQuimicoServicioMedico', label: 'Aprobar químicos (Médico)', description: 'Dictaminar etapa médica de químicos' },
      { key: 'operarVigilancia', label: 'Operar caseta (Vigilancia)', description: 'Registrar ingreso y firma de cierre' },
    ],
  },
];

const EMPTY_PERMISSIONS: UserPermissions = {
  accesoContratistas: false,
  accesoPermisos: false,
  accesoQuimicos: false,
  accesoVigilancia: false,
  accesoConfiguracion: false,
  invitarContratistas: false,
  validarContratista1: false,
  validarContratista2: false,
  aprobarPermisoSupervisor: false,
  aprobarPermisoFacilities: false,
  aprobarPermisoSeguridad: false,
  aprobarPermisoServicioMedico: false,
  verDc3EnPermiso: false,
  revisarActividadEnEjecucion: false,
  cerrarPermisoSupervisor: false,
  crearQuimicos: false,
  aprobarQuimicoSeguridad: false,
  aprobarQuimicoServicioMedico: false,
  operarVigilancia: false,
};

export const TOTAL_PERMISSION_KEYS = Object.keys(EMPTY_PERMISSIONS) as (keyof UserPermissions)[];

export function getDefaultPermissionsForRole(rol: SystemRole): UserPermissions {
  switch (rol) {
    case SystemRole.ADMIN:
      return {
        accesoContratistas: true,
        accesoPermisos: true,
        accesoQuimicos: true,
        accesoVigilancia: true,
        accesoConfiguracion: true,
        invitarContratistas: true,
        validarContratista1: true,
        validarContratista2: true,
        aprobarPermisoSupervisor: true,
        aprobarPermisoFacilities: true,
        aprobarPermisoSeguridad: true,
        aprobarPermisoServicioMedico: true,
        verDc3EnPermiso: true,
        revisarActividadEnEjecucion: true,
        cerrarPermisoSupervisor: true,
        crearQuimicos: true,
        aprobarQuimicoSeguridad: true,
        aprobarQuimicoServicioMedico: true,
        operarVigilancia: true,
      };
    case SystemRole.VALIDADOR_1:
      return {
        ...EMPTY_PERMISSIONS,
        accesoContratistas: true,
        accesoPermisos: true,
        accesoVigilancia: true,
        invitarContratistas: true,
        validarContratista1: true,
        aprobarPermisoSeguridad: true,
        verDc3EnPermiso: true,
      };
    case SystemRole.VALIDADOR_2:
    case SystemRole.SEGURIDAD:
      return {
        ...EMPTY_PERMISSIONS,
        accesoContratistas: true,
        accesoPermisos: true,
        accesoQuimicos: true,
        accesoVigilancia: true,
        invitarContratistas: true,
        validarContratista2: true,
        aprobarPermisoSeguridad: true,
        verDc3EnPermiso: true,
        crearQuimicos: true,
        aprobarQuimicoSeguridad: true,
      };
    case SystemRole.SUPERVISOR:
      return {
        ...EMPTY_PERMISSIONS,
        accesoContratistas: true,
        accesoPermisos: true,
        accesoQuimicos: true,
        invitarContratistas: true,
        aprobarPermisoSupervisor: true,
        revisarActividadEnEjecucion: true,
        cerrarPermisoSupervisor: true,
        crearQuimicos: true,
      };
    case SystemRole.FACILITIES:
      return {
        ...EMPTY_PERMISSIONS,
        accesoPermisos: true,
        accesoQuimicos: true,
        aprobarPermisoFacilities: true,
        crearQuimicos: true,
      };
    case SystemRole.SERVICIO_MEDICO:
      return {
        ...EMPTY_PERMISSIONS,
        accesoPermisos: true,
        accesoQuimicos: true,
        aprobarPermisoServicioMedico: true,
        aprobarQuimicoServicioMedico: true,
      };
    case SystemRole.VIGILANCIA:
      return {
        ...EMPTY_PERMISSIONS,
        accesoVigilancia: true,
        operarVigilancia: true,
      };
    case SystemRole.CONTRATISTA:
    default:
      return {
        ...EMPTY_PERMISSIONS,
        accesoContratistas: true,
        accesoPermisos: true,
        accesoQuimicos: true,
        crearQuimicos: true,
      };
  }
}

export function getEffectivePermissions(
  rol: SystemRole,
  custom?: Partial<UserPermissions>
): UserPermissions {
  const base = getDefaultPermissionsForRole(rol);
  if (!custom) return base;
  return { ...base, ...custom };
}

export function countEnabledPermissions(perms: UserPermissions): number {
  return TOTAL_PERMISSION_KEYS.filter((k) => Boolean(perms[k])).length;
}

export function hasCustomPermissions(rol: SystemRole, perms?: Partial<UserPermissions>): boolean {
  if (!perms) return false;
  const base = getDefaultPermissionsForRole(rol);
  return TOTAL_PERMISSION_KEYS.some(
    (k) => typeof perms[k] === 'boolean' && perms[k] !== base[k]
  );
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function formatDateTimeEs(isoString?: string): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDateEs(isoString?: string): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function toLocalDateTimeInput(isoString?: string): string {
  const date = isoString ? new Date(isoString) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function fromLocalDateTimeInput(localVal: string): string {
  if (!localVal) return new Date().toISOString();
  return new Date(localVal).toISOString();
}

export function calculateDurationText(startIso: string, endIso: string): string {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    return 'Duración inválida';
  }
  const diffMin = Math.round((end - start) / 60000);
  const days = Math.floor(diffMin / 1440);
  const hours = Math.floor((diffMin % 1440) / 60);
  const minutes = diffMin % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0 || days > 0) parts.push(`${String(hours).padStart(2, '0')}h`);
  parts.push(`${String(minutes).padStart(2, '0')}m`);
  return parts.join(' ');
}

export interface TimeRemainingInfo {
  label: string;
  status: 'normal' | 'warning' | 'overdue';
  remainingMinutes: number;
  progressPercent: number;
}

export function getTimeRemainingInfo(
  startIso: string,
  endIso: string,
  nowMs: number,
  warningThresholdMinutes = 30
): TimeRemainingInfo {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  const totalMs = Math.max(end - start, 60000);
  const diffMs = end - nowMs;
  const remainingMinutes = Math.floor(diffMs / 60000);

  const elapsed = Math.min(Math.max(nowMs - start, 0), totalMs);
  const progressPercent = Math.min(100, Math.max(0, Math.round((elapsed / totalMs) * 100)));

  if (diffMs <= 0) {
    const overdueMin = Math.abs(remainingMinutes);
    const hrs = Math.floor(overdueMin / 60);
    const mins = overdueMin % 60;
    const secs = Math.floor((Math.abs(diffMs) % 60000) / 1000);
    return {
      label: hrs > 0 ? `-${hrs}h ${String(mins).padStart(2, '0')}m` : `-${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`,
      status: 'overdue',
      remainingMinutes,
      progressPercent: 100,
    };
  }

  const hrs = Math.floor(diffMs / 3600000);
  const mins = Math.floor((diffMs % 3600000) / 60000);
  const secs = Math.floor((diffMs % 60000) / 1000);

  const label =
    hrs > 0
      ? `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`
      : `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;

  return {
    label,
    status: remainingMinutes <= warningThresholdMinutes ? 'warning' : 'normal',
    remainingMinutes,
    progressPercent,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function readFileAsAttachment(
  file: File,
  uploadedBy: string
): Promise<AttachmentFile> {
  const maxBytes = 1.5 * 1024 * 1024; // 1.5 MB safe limit for localStorage persistence
  if (file.size > maxBytes) {
    throw new Error(`El archivo "${file.name}" supera el límite de 1.5 MB para almacenamiento local.`);
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        id: generateId('att'),
        nombre: file.name,
        tipoMime: file.type || 'application/octet-stream',
        tamanoBytes: file.size,
        dataUrl: String(reader.result || ''),
        subidoPor: uploadedBy,
        fechaSubida: new Date().toISOString(),
      });
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

export function createPlaceholderSvgDataUrl(title: string, subtitle: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="380" viewBox="0 0 600 380">
    <rect width="600" height="380" fill="#f1f5f9"/>
    <rect x="28" y="28" width="544" height="324" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
    <rect x="56" y="64" width="488" height="44" rx="6" fill="#0f172a"/>
    <text x="76" y="92" font-family="sans-serif" font-size="16" font-weight="bold" fill="#ffffff">${title}</text>
    <text x="56" y="146" font-family="sans-serif" font-size="14" fill="#334155">${subtitle}</text>
    <line x1="56" y1="176" x2="544" y2="176" stroke="#e2e8f0" stroke-width="1"/>
    <rect x="56" y="200" width="220" height="16" rx="4" fill="#e2e8f0"/>
    <rect x="56" y="230" width="380" height="16" rx="4" fill="#f1f5f9"/>
    <rect x="56" y="260" width="310" height="16" rx="4" fill="#f1f5f9"/>
    <rect x="404" y="288" width="140" height="36" rx="6" fill="#ecfdf5" stroke="#16a34a" stroke-width="1"/>
    <text x="474" y="311" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="bold" fill="#15803d">VERIFICADO</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
