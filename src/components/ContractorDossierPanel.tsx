import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, FileCheck2 } from 'lucide-react';
import { ContractorProfile, PermitWorker } from '../types';
import { isDateExpired } from '../utils/fileUtils';
import { FileUploader } from './FileUploader';

interface ContractorDossierPanelProps {
  contractor?: ContractorProfile;
  participatingWorkers: PermitWorker[];
  highlightForSecurity?: boolean;
}

export function ContractorDossierPanel({
  contractor,
  participatingWorkers,
  highlightForSecurity = false,
}: ContractorDossierPanelProps) {
  const matchedWorkers = useMemo(() => {
    const roster = contractor?.trabajadores || [];
    return (participatingWorkers || []).map((pw) => {
      const normalized = pw.nombre.trim().toLowerCase();
      const profileWorker =
        roster.find((rw) => rw.id === pw.id) ||
        roster.find((rw) => rw.nombreCompleto.trim().toLowerCase() === normalized);
      return { permitWorker: pw, profileWorker };
    });
  }, [contractor, participatingWorkers]);

  const stats = useMemo(() => {
    let totalDc3 = 0;
    let expiredDc3 = 0;
    let unmatched = 0;
    matchedWorkers.forEach(({ profileWorker }) => {
      if (!profileWorker) {
        unmatched += 1;
        return;
      }
      const list = profileWorker.cursos || [];
      totalDc3 += list.length;
      expiredDc3 += list.filter((c) => isDateExpired(c.fechaVigencia)).length;
    });
    return { totalDc3, expiredDc3, unmatched };
  }, [matchedWorkers]);

  const hasWarning = stats.expiredDc3 > 0 || stats.unmatched > 0;
  const hasLegacyCompanyCourses =
    !(contractor?.trabajadores || []).some((w) => (w.cursos || []).length > 0) &&
    (contractor?.cursos || []).length > 0;

  return (
    <section
      className={`rounded-xl border p-4 space-y-3 text-xs ${
        highlightForSecurity && hasWarning
          ? 'border-red-300 bg-red-50/40'
          : 'border-slate-200 bg-slate-50/70'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
          <FileCheck2 className="h-4 w-4 text-slate-700 shrink-0" />
          <span>DC-3 del Personal en el Permiso (Validación de Vigencia)</span>
        </h3>
        {stats.expiredDc3 > 0 ? (
          <span className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
            <AlertTriangle className="h-3 w-3" />
            <span>{stats.expiredDc3} DC-3 vencido(s)</span>
          </span>
        ) : stats.totalDc3 > 0 && stats.unmatched === 0 ? (
          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
            <CheckCircle2 className="h-3 w-3" />
            <span>{stats.totalDc3} DC-3 vigente(s)</span>
          </span>
        ) : null}
      </div>

      {!contractor ? (
        <p className="text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          No se encontró el registro de la empresa contratista para consultar sus constancias DC-3.
        </p>
      ) : matchedWorkers.length === 0 ? (
        <p className="text-slate-500 bg-white border border-slate-200 rounded-lg px-3 py-2">
          No hay personal anotado en este permiso.
        </p>
      ) : (
        <div className="space-y-2.5">
          {matchedWorkers.map(({ permitWorker, profileWorker }) => {
            const wCourses = profileWorker?.cursos || [];
            const hasExpired = wCourses.some((c) => isDateExpired(c.fechaVigencia));
            return (
              <div
                key={permitWorker.id}
                className={`rounded-lg border p-3 space-y-2 ${
                  !profileWorker
                    ? 'border-amber-200 bg-amber-50/60'
                    : hasExpired
                      ? 'border-red-200 bg-white'
                      : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      {permitWorker.nombre}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {profileWorker?.puesto || permitWorker.puesto || 'Personal participante'}
                    </p>
                  </div>
                  {!profileWorker && (
                    <span className="text-[11px] font-semibold text-amber-800">
                      No localizado en padrón
                    </span>
                  )}
                </div>

                {profileWorker && (
                  <>
                    {wCourses.length === 0 ? (
                      <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
                        {profileWorker.cursosDc3
                          ? `Sin archivo individual cargado (${profileWorker.cursosDc3})`
                          : 'Sin constancias DC-3 cargadas para esta persona.'}
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {wCourses.map((curso) => {
                          const expired = isDateExpired(curso.fechaVigencia);
                          return (
                            <div
                              key={curso.id}
                              className={`rounded-md border p-2.5 space-y-1.5 ${
                                expired
                                  ? 'border-red-200 bg-red-50/50'
                                  : 'border-slate-200 bg-slate-50/60'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-medium text-slate-900">
                                  {curso.nombreCurso || 'Curso sin nombre'}
                                </span>
                                <span
                                  className={`font-semibold tabular-nums ${
                                    expired ? 'text-red-700' : 'text-emerald-700'
                                  }`}
                                >
                                  {expired
                                    ? `Vencido (${curso.fechaVigencia})`
                                    : curso.fechaVigencia
                                      ? `Vigente hasta ${curso.fechaVigencia}`
                                      : 'Sin fecha de vigencia'}
                                </span>
                              </div>
                              <FileUploader
                                files={curso.archivo ? [curso.archivo] : []}
                                onChange={() => {}}
                                uploadedBy=""
                                readOnly
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}

          {hasLegacyCompanyCourses && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 space-y-2">
              <p className="font-semibold text-amber-900">
                DC-3 registrados previamente (pendientes de asignar por persona)
              </p>
              <div className="space-y-1.5">
                {contractor.cursos.map((curso) => {
                  const expired = isDateExpired(curso.fechaVigencia);
                  return (
                    <div
                      key={curso.id}
                      className="rounded-md border border-slate-200 bg-white p-2.5 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-slate-900">
                          {curso.nombreCurso || 'Curso sin nombre'}
                        </span>
                        <span
                          className={`font-semibold tabular-nums ${
                            expired ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {expired
                            ? `Vencido (${curso.fechaVigencia})`
                            : curso.fechaVigencia
                              ? `Vigente hasta ${curso.fechaVigencia}`
                              : 'Sin fecha de vigencia'}
                        </span>
                      </div>
                      <FileUploader
                        files={curso.archivo ? [curso.archivo] : []}
                        onChange={() => {}}
                        uploadedBy=""
                        readOnly
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
