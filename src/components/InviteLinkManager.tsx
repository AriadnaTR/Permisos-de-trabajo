import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ContractorInvite } from '../types';
import { buildInviteUrl } from '../utils/authUtils';
import { ROLE_SHORT_LABELS, formatDateTimeEs } from '../utils/fileUtils';

interface InviteLinkManagerProps {
  onOpenInviteToken: (token: string) => void;
}

export function InviteLinkManager({ onOpenInviteToken }: InviteLinkManagerProps) {
  const { session, invites, contractors, createContractorInvite, revokeContractorInvite } = useApp();

  const [empresaSugerida, setEmpresaSugerida] = useState('');
  const [emailDestino, setEmailDestino] = useState('');
  const [notaContacto, setNotaContacto] = useState('');
  const [diasVigencia, setDiasVigencia] = useState(7);
  const [lastCreated, setLastCreated] = useState<ContractorInvite | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createContractorInvite({
      empresaSugerida,
      emailDestino,
      notaContacto,
      diasVigencia,
    });
    setLastCreated(created);
    setEmpresaSugerida('');
    setEmailDestino('');
    setNotaContacto('');
  };

  const handleCopy = async (invite: ContractorInvite) => {
    const url = buildInviteUrl(invite.token);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(invite.id);
      window.setTimeout(() => setCopiedId((curr) => (curr === invite.id ? null : curr)), 2200);
    } catch {
      // Fallback handled visually by showing the selectable URL
      setCopiedId(invite.id);
    }
  };

  const resolveStatusLabel = (invite: ContractorInvite) => {
    if (invite.estado === 'Utilizado') return 'Utilizado';
    if (invite.estado === 'Revocado') return 'Revocado';
    if (new Date(invite.fechaExpiracion).getTime() <= Date.now()) return 'Expirado';
    return 'Activo';
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Generator Form */}
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <div className="flex items-start gap-2.5 border-b border-slate-100 pb-3">
            <Link2 className="h-5 w-5 text-slate-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Generar Enlace de Invitación
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Comparte este enlace único con el contratista para que cree su usuario, contraseña y registre su expediente.
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            <span className="text-slate-500 block">Contacto de la empresa que invita</span>
            <span className="font-semibold text-slate-900">
              {session.nombreUsuario} · {ROLE_SHORT_LABELS[session.rol]}
            </span>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Razón social o empresa invitada (opcional)
            </label>
            <input
              type="text"
              value={empresaSugerida}
              onChange={(e) => setEmpresaSugerida(e.target.value)}
              placeholder="Ej. Mantenimiento Eléctrico del Centro S.A."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Correo del contratista (opcional)
              </label>
              <input
                type="email"
                value={emailDestino}
                onChange={(e) => setEmailDestino(e.target.value)}
                placeholder="contacto@empresa.mx"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Vigencia del enlace
              </label>
              <select
                value={diasVigencia}
                onChange={(e) => setDiasVigencia(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              >
                <option value={3}>3 días</option>
                <option value={7}>7 días</option>
                <option value={15}>15 días</option>
                <option value={30}>30 días</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Nota o proyecto relacionado (opcional)
            </label>
            <input
              type="text"
              value={notaContacto}
              onChange={(e) => setNotaContacto(e.target.value)}
              placeholder="Ej. Alta para trabajos en Nave Industrial B"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 min-h-[44px]"
          >
            <Plus className="h-4 w-4" />
            <span>Generar enlace de registro</span>
          </button>

          {lastCreated && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-2.5">
              <p className="text-xs font-semibold text-emerald-900">
                Enlace listo para compartir con tu contratista
              </p>
              <input
                type="text"
                readOnly
                value={buildInviteUrl(lastCreated.token)}
                onClick={(e) => e.currentTarget.select()}
                className="w-full rounded-md border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-800"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(lastCreated)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
                >
                  {copiedId === lastCreated.id ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar enlace</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenInviteToken(lastCreated.token)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Abrir formulario de registro</span>
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Generated Invites List */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Enlaces Compartidos ({invites.length})
            </h3>
            <span className="text-xs text-slate-500">Un solo uso por contratista</span>
          </div>

          {invites.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Aún no se han generado enlaces de registro de contratistas.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {invites.map((inv) => {
                const statusLabel = resolveStatusLabel(inv);
                const isActive = statusLabel === 'Activo';
                const linkedContractor = inv.usadoPorContratistaId
                  ? contractors.find((c) => c.id === inv.usadoPorContratistaId)
                  : undefined;

                return (
                  <li key={inv.id} className="p-4 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {linkedContractor?.razonSocial ||
                            inv.empresaSugerida ||
                            'Invitación abierta a contratista'}
                        </p>
                        <p className="text-xs text-slate-600">
                          Contacto empresa: <span className="font-medium text-slate-800">{inv.creadoPorNombre}</span>
                          {inv.emailDestino ? ` · Para: ${inv.emailDestino}` : ''}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          statusLabel === 'Activo'
                            ? 'text-emerald-700'
                            : statusLabel === 'Utilizado'
                              ? 'text-sky-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    {inv.notaContacto && (
                      <p className="text-xs text-slate-600">{inv.notaContacto}</p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="font-mono tabular-nums">
                        Código: {inv.token} · Vigencia: {formatDateTimeEs(inv.fechaExpiracion)}
                      </span>

                      {isActive && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopy(inv)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
                          >
                            {copiedId === inv.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-700" />
                                <span>Copiado</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>Copiar enlace</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenInviteToken(inv.token)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Abrir</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => revokeContractorInvite(inv.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Revocar</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
