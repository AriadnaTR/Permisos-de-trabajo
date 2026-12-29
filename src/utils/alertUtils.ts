import {
  AlertDispatchRecord,
  AlertEventKey,
  NotificationAlertsConfig,
  SystemRole,
  UserAccount,
} from '../types';
import {
  generateId,
  getEffectivePermissions,
  isSecurityEquivalentRole,
} from './fileUtils';

export const DEFAULT_ALERTS_CONFIG: NotificationAlertsConfig = {
  habilitado: true,
  webhookCorreoUrl: '',
  webhookMensajeriaUrl: '',
  reglas: {
    contratista_aprobado: {
      activo: true,
      correo: true,
      mensajeria: true,
      inApp: true,
    },
    permiso_requiere_autorizacion: {
      activo: true,
      correo: true,
      mensajeria: true,
      inApp: true,
    },
    vigilancia_cierre_actividad: {
      activo: true,
      correo: true,
      mensajeria: true,
      inApp: true,
    },
  },
};

export const ALERT_EVENT_META: Record<
  AlertEventKey,
  { title: string; description: string; shortLabel: string }
> = {
  contratista_aprobado: {
    title: 'Contratista aprobado',
    description:
      'Se dispara cuando Validador 1 (Seguridad Patrimonial) y Validador 2 (Seguridad) aprueban el alta del contratista.',
    shortLabel: 'Contratista aprobado',
  },
  permiso_requiere_autorizacion: {
    title: 'Permiso requiere autorización',
    description:
      'Se dispara al enviar un permiso a revisión o cuando falta una firma de Supervisor, Facilities, Seguridad o Servicio Médico.',
    shortLabel: 'Permiso por autorizar',
  },
  vigilancia_cierre_actividad: {
    title: 'Vigilancia debe registrar cierre',
    description:
      'Se dispara cuando un permiso en ejecución está próximo a vencer/vencido o listo para que Vigilancia registre el cierre en caseta.',
    shortLabel: 'Cierre en Vigilancia',
  },
};

export function normalizeAlertsConfig(
  config?: Partial<NotificationAlertsConfig>
): NotificationAlertsConfig {
  return {
    habilitado: config?.habilitado ?? DEFAULT_ALERTS_CONFIG.habilitado,
    webhookCorreoUrl: config?.webhookCorreoUrl ?? '',
    webhookMensajeriaUrl: config?.webhookMensajeriaUrl ?? '',
    reglas: {
      contratista_aprobado: {
        ...DEFAULT_ALERTS_CONFIG.reglas.contratista_aprobado,
        ...(config?.reglas?.contratista_aprobado || {}),
      },
      permiso_requiere_autorizacion: {
        ...DEFAULT_ALERTS_CONFIG.reglas.permiso_requiere_autorizacion,
        ...(config?.reglas?.permiso_requiere_autorizacion || {}),
      },
      vigilancia_cierre_actividad: {
        ...DEFAULT_ALERTS_CONFIG.reglas.vigilancia_cierre_actividad,
        ...(config?.reglas?.vigilancia_cierre_actividad || {}),
      },
    },
  };
}

export function buildMailtoHref(toEmail: string, subject: string, body: string): string {
  const cleanEmail = toEmail.includes('@') ? toEmail.trim() : '';
  const params = new URLSearchParams({
    subject,
    body,
  });
  return `mailto:${encodeURIComponent(cleanEmail)}?${params.toString()}`;
}

export function buildWhatsAppHref(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, '');
  const encoded = encodeURIComponent(message);
  if (digits.length >= 8) {
    return `https://wa.me/${digits}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

function userMatchesTarget(
  user: UserAccount,
  event: AlertEventKey,
  rolesDestino: SystemRole[],
  contratistaIdDestino?: string,
  supervisorNombreDestino?: string
): boolean {
  if (!user.activo) return false;
  const perms = getEffectivePermissions(user.rol, user.permisos);

  // Contractor scope filter
  if (user.rol === SystemRole.CONTRATISTA) {
    if (!rolesDestino.includes(SystemRole.CONTRATISTA)) return false;
    if (contratistaIdDestino && user.contratistaId !== contratistaIdDestino) return false;
    return true;
  }

  // Direct role match
  if (rolesDestino.includes(user.rol)) {
    if (user.rol === SystemRole.SUPERVISOR && supervisorNombreDestino) {
      const targetName = supervisorNombreDestino.toLowerCase().trim();
      const userSup = (user.supervisorNombre || user.nombreCompleto).toLowerCase().trim();
      if (userSup === targetName) return true;
    } else {
      return true;
    }
  }

  // Security equivalent roles
  if (
    isSecurityEquivalentRole(user.rol) &&
    (rolesDestino.includes(SystemRole.SEGURIDAD) ||
      rolesDestino.includes(SystemRole.VALIDADOR_2))
  ) {
    return true;
  }

  // Custom privilege matching
  if (event === 'permiso_requiere_autorizacion') {
    if (
      perms.aprobarPermisoSeguridad &&
      (rolesDestino.includes(SystemRole.SEGURIDAD) ||
        rolesDestino.includes(SystemRole.VALIDADOR_2) ||
        rolesDestino.includes(SystemRole.VALIDADOR_1))
    ) {
      return true;
    }
    if (perms.aprobarPermisoFacilities && rolesDestino.includes(SystemRole.FACILITIES)) {
      return true;
    }
    if (perms.aprobarPermisoServicioMedico && rolesDestino.includes(SystemRole.SERVICIO_MEDICO)) {
      return true;
    }
  }

  if (event === 'vigilancia_cierre_actividad') {
    if (perms.operarVigilancia && rolesDestino.includes(SystemRole.VIGILANCIA)) {
      return true;
    }
  }

  if (event === 'contratista_aprobado') {
    if (
      (perms.validarContratista1 && rolesDestino.includes(SystemRole.VALIDADOR_1)) ||
      (perms.validarContratista2 &&
        (rolesDestino.includes(SystemRole.VALIDADOR_2) ||
          rolesDestino.includes(SystemRole.SEGURIDAD)))
    ) {
      return true;
    }
  }

  return false;
}

export function createAlertDispatches(params: {
  alertsConfig?: NotificationAlertsConfig;
  users: UserAccount[];
  evento: AlertEventKey;
  rolesDestino: SystemRole[];
  contratistaIdDestino?: string;
  supervisorNombreDestino?: string;
  asunto: string;
  mensaje: string;
  referenciaTipo: 'contractor' | 'permit' | 'chemical';
  referenciaId: string;
  fecha?: string;
}): AlertDispatchRecord[] {
  const cfg = normalizeAlertsConfig(params.alertsConfig);
  if (!cfg.habilitado) return [];
  const rule = cfg.reglas[params.evento];
  if (!rule?.activo) return [];
  if (!rule.correo && !rule.mensajeria) return [];

  const matchedUsers = params.users.filter((u) =>
    userMatchesTarget(
      u,
      params.evento,
      params.rolesDestino,
      params.contratistaIdDestino,
      params.supervisorNombreDestino
    )
  );

  // Deduplicate by user id
  const uniqueUsers = Array.from(new Map(matchedUsers.map((u) => [u.id, u])).values());
  const nowIso = params.fecha || new Date().toISOString();
  const records: AlertDispatchRecord[] = [];

  uniqueUsers.forEach((u) => {
    if (rule.correo) {
      records.push({
        id: generateId('adp'),
        fecha: nowIso,
        evento: params.evento,
        canal: 'correo',
        destinatarioNombre: u.nombreCompleto,
        destinatarioRol: u.rol,
        contactoDestino: u.email?.trim() || 'Sin correo registrado',
        asunto: params.asunto,
        mensaje: params.mensaje,
        referenciaTipo: params.referenciaTipo,
        referenciaId: params.referenciaId,
        estado: 'en_cola',
      });
    }
    if (rule.mensajeria) {
      records.push({
        id: generateId('adp'),
        fecha: nowIso,
        evento: params.evento,
        canal: 'mensajeria',
        destinatarioNombre: u.nombreCompleto,
        destinatarioRol: u.rol,
        contactoDestino: u.telefono?.trim() || 'Sin teléfono / WhatsApp',
        asunto: params.asunto,
        mensaje: params.mensaje,
        referenciaTipo: params.referenciaTipo,
        referenciaId: params.referenciaId,
        estado: 'en_cola',
      });
    }
  });

  return records;
}
