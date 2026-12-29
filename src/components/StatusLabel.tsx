import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileEdit,
  PlayCircle,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { ChemicalStatus, ContractorStatus, PermitStatus } from '../types';

interface StatusLabelProps {
  status: string;
}

export function StatusLabel({ status }: StatusLabelProps) {
  let classes = 'text-slate-700 bg-slate-100 border-slate-200';
  let Icon = Clock;

  switch (status) {
    case ContractorStatus.AUTORIZADO:
    case PermitStatus.AUTORIZADO:
    case ChemicalStatus.AUTORIZADO:
    case 'Aprobado':
      classes = 'text-emerald-800 bg-emerald-50 border-emerald-200';
      Icon =
        status === PermitStatus.AUTORIZADO ||
        status === ContractorStatus.AUTORIZADO ||
        status === ChemicalStatus.AUTORIZADO
          ? ShieldCheck
          : CheckCircle2;
      break;
    case PermitStatus.EN_EJECUCION:
      classes = 'text-sky-800 bg-sky-50 border-sky-200';
      Icon = PlayCircle;
      break;
    case ContractorStatus.EN_VALIDACION:
    case PermitStatus.EN_REVISION:
    case ChemicalStatus.EN_REVISION:
    case 'Pendiente':
      classes = 'text-amber-800 bg-amber-50 border-amber-200';
      Icon = Clock;
      break;
    case PermitStatus.REQUIERE_CORRECCION:
    case ChemicalStatus.REQUIERE_CORRECCION:
    case 'Corrección solicitada':
      classes = 'text-orange-800 bg-orange-50 border-orange-200';
      Icon = AlertTriangle;
      break;
    case ContractorStatus.RECHAZADO:
    case PermitStatus.RECHAZADO:
    case ChemicalStatus.RECHAZADO:
    case 'Rechazado':
      classes = 'text-red-800 bg-red-50 border-red-200';
      Icon = XCircle;
      break;
    case PermitStatus.CERRADO:
      classes = 'text-slate-700 bg-slate-100 border-slate-300';
      Icon = CheckCircle2;
      break;
    case ContractorStatus.BORRADOR:
    case PermitStatus.BORRADOR:
    case ChemicalStatus.BORRADOR:
    default:
      classes = 'text-slate-600 bg-slate-50 border-slate-200';
      Icon = FileEdit;
      break;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
