import React from 'react';
import {
  AlertTriangle,
  ArrowUpFromLine,
  CheckCircle2,
  CircleDot,
  Flame,
  Lock,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import {
  AlturasFormData,
  ConfinadosFormData,
  EnergiaParcialFormData,
  EnergiaVivaFormData,
  SpecialFormKey,
  SpecializedPermitForms,
} from '../types';

export function createEmptyAlturasForm(): AlturasFormData {
  return {
    alturaMaximaMetros: '',
    equipoAcceso: 'Andamio certificado',
    puntoAnclajeVerificado: false,
    arnesInspeccionado: false,
    delimitacionInferior: false,
    planRescateAlturas: '',
  };
}

export function createEmptyConfinadosForm(): ConfinadosFormData {
  return {
    clasificacionEspacio: 'Tipo II (Atmósfera potencialmente peligrosa)',
    o2Porcentaje: '',
    lelPorcentaje: '',
    h2sPpm: '',
    coPpm: '',
    equipoDetectorGases: '',
    ventilacionForzada: false,
    vigiaExteriorNombre: '',
    medioComunicacion: '',
    equipoRescate: '',
  };
}

export function createEmptyEnergiaVivaForm(): EnergiaVivaFormData {
  return {
    justificacionTrabajoEnergizado: '',
    nivelTension: '',
    fronteraAproximacion: '',
    herramientaAislada1000V: false,
    eppArcFlashGuantes: false,
    tapeteYAcompanamiento: false,
  };
}

export function createEmptyEnergiaParcialForm(): EnergiaParcialFormData {
  return {
    fuentesEnergiaIdentificadas: '',
    equiposAislados: '',
    equiposPermanecenActivos: '',
    candadosYEtiquetasAplicados: false,
    verificacionEnergiaCero: false,
    barrerasAislamiento: '',
  };
}

export function validateSpecialForms(
  requiredKeys: SpecialFormKey[],
  forms: SpecializedPermitForms
): string | null {
  for (const key of requiredKeys) {
    if (key === 'alturas') {
      const f = forms.alturas;
      if (!f || !f.alturaMaximaMetros.trim() || !f.planRescateAlturas.trim()) {
        return 'Completa la altura máxima estimada y el plan de rescate en el formulario de Trabajos en Alturas.';
      }
      if (!f.puntoAnclajeVerificado || !f.arnesInspeccionado || !f.delimitacionInferior) {
        return 'Debes confirmar todas las verificaciones de seguridad del formulario de Trabajos en Alturas.';
      }
    }
    if (key === 'confinados') {
      const f = forms.confinados;
      if (
        !f ||
        !f.o2Porcentaje.trim() ||
        !f.lelPorcentaje.trim() ||
        !f.equipoDetectorGases.trim() ||
        !f.vigiaExteriorNombre.trim() ||
        !f.equipoRescate.trim()
      ) {
        return 'Completa las mediciones de gases (O₂, LEL), detector calibrado, vigía exterior y equipo de rescate en Espacios Confinados.';
      }
      if (!f.ventilacionForzada) {
        return 'Confirma la ventilación forzada continua en el formulario de Espacios Confinados.';
      }
    }
    if (key === 'energia_viva') {
      const f = forms.energia_viva;
      if (
        !f ||
        !f.justificacionTrabajoEnergizado.trim() ||
        !f.nivelTension.trim() ||
        !f.fronteraAproximacion.trim()
      ) {
        return 'Completa la justificación técnica, nivel de tensión y frontera de aproximación en el formulario de Energía Viva.';
      }
      if (!f.herramientaAislada1000V || !f.eppArcFlashGuantes || !f.tapeteYAcompanamiento) {
        return 'Confirma todas las medidas obligatorias de seguridad eléctrica (1000V, Arc-Flash, tapete/observador) en Energía Viva.';
      }
    }
    if (key === 'energia_parcial') {
      const f = forms.energia_parcial;
      if (
        !f ||
        !f.fuentesEnergiaIdentificadas.trim() ||
        !f.equiposAislados.trim() ||
        !f.equiposPermanecenActivos.trim() ||
        !f.barrerasAislamiento.trim()
      ) {
        return 'Completa las fuentes de energía, equipos aislados, equipos que permanecen activos y barreras en Energía Parcial.';
      }
      if (!f.candadosYEtiquetasAplicados || !f.verificacionEnergiaCero) {
        return 'Confirma la aplicación de candados/tarjetas LOTO y verificación de energía cero en Energía Parcial.';
      }
    }
  }
  return null;
}

interface EditableProps {
  requiredKeys: SpecialFormKey[];
  value: SpecializedPermitForms;
  onChange: (next: SpecializedPermitForms) => void;
}

export function SpecialPermitFormsEditor({ requiredKeys, value, onChange }: EditableProps) {
  const alturas = value.alturas || createEmptyAlturasForm();
  const confinados = value.confinados || createEmptyConfinadosForm();
  const energiaViva = value.energia_viva || createEmptyEnergiaVivaForm();
  const energiaParcial = value.energia_parcial || createEmptyEnergiaParcialForm();

  const updateAlturas = (patch: Partial<AlturasFormData>) =>
    onChange({ ...value, alturas: { ...alturas, ...patch } });

  const updateConfinados = (patch: Partial<ConfinadosFormData>) =>
    onChange({ ...value, confinados: { ...confinados, ...patch } });

  const updateEnergiaViva = (patch: Partial<EnergiaVivaFormData>) =>
    onChange({ ...value, energia_viva: { ...energiaViva, ...patch } });

  const updateEnergiaParcial = (patch: Partial<EnergiaParcialFormData>) =>
    onChange({ ...value, energia_parcial: { ...energiaParcial, ...patch } });

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          Debido a los riesgos críticos seleccionados, debes completar cada formulario adicional especializado antes de enviar el permiso a aprobación.
        </span>
      </div>

      {requiredKeys.includes('alturas') && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <ArrowUpFromLine className="h-4 w-4 text-slate-700" />
            <h4 className="text-sm font-semibold text-slate-900">
              Formulario Adicional: Trabajos en Alturas (&gt; 1.80 m)
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Altura máxima de trabajo (m) *
              </label>
              <input
                type="text"
                value={alturas.alturaMaximaMetros}
                onChange={(e) => updateAlturas({ alturaMaximaMetros: e.target.value })}
                placeholder="Ej. 4.5 metros"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Sistema o equipo de acceso *
              </label>
              <select
                value={alturas.equipoAcceso}
                onChange={(e) => updateAlturas({ equipoAcceso: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Andamio certificado">Andamio certificado</option>
                <option value="Plataforma elevadora (tijera / articulada)">
                  Plataforma elevadora (tijera / articulada)
                </option>
                <option value="Escalera dieléctrica / extensión">
                  Escalera dieléctrica / extensión
                </option>
                <option value="Línea de vida / Azotea con anclaje">
                  Línea de vida / Azotea con anclaje
                </option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Plan de rescate en alturas *
            </label>
            <input
              type="text"
              value={alturas.planRescateAlturas}
              onChange={(e) => updateAlturas({ planRescateAlturas: e.target.value })}
              placeholder="Ej. Descenso asistido con plataforma elevadora y brigada de planta"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-2 pt-1">
            {[
              {
                key: 'puntoAnclajeVerificado' as const,
                label: 'Punto de anclaje certificado (5,000 lb / 22.2 kN) verificado antes del ascenso',
                checked: alturas.puntoAnclajeVerificado,
              },
              {
                key: 'arnesInspeccionado' as const,
                label: 'Inspección pre-uso de arnés, absorbedor de impacto y doble línea de vida aprobada',
                checked: alturas.arnesInspeccionado,
              },
              {
                key: 'delimitacionInferior' as const,
                label: 'Perímetro inferior delimitado y señalizado contra caída de objetos',
                checked: alturas.delimitacionInferior,
              },
            ].map((chk) => (
              <label key={chk.key} className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={chk.checked}
                  onChange={(e) => updateAlturas({ [chk.key]: e.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300"
                />
                <span>{chk.label}</span>
              </label>
            ))}
          </div>
        </section>
      )}

      {requiredKeys.includes('confinados') && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <CircleDot className="h-4 w-4 text-slate-700" />
            <h4 className="text-sm font-semibold text-slate-900">
              Formulario Adicional: Espacios Confinados
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Clasificación del espacio confinado *
              </label>
              <select
                value={confinados.clasificacionEspacio}
                onChange={(e) => updateConfinados({ clasificacionEspacio: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Tipo I (Sin atmósfera peligrosa inmediata)">
                  Tipo I (Sin atmósfera peligrosa inmediata)
                </option>
                <option value="Tipo II (Atmósfera potencialmente peligrosa)">
                  Tipo II (Atmósfera potencialmente peligrosa)
                </option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Equipo detector multigas y serie *
              </label>
              <input
                type="text"
                value={confinados.equipoDetectorGases}
                onChange={(e) => updateConfinados({ equipoDetectorGases: e.target.value })}
                placeholder="Ej. MSA Altair 4XR · Serie 88412 (Calibración vigente)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                % O₂ (19.5–23.5) *
              </label>
              <input
                type="text"
                value={confinados.o2Porcentaje}
                onChange={(e) => updateConfinados({ o2Porcentaje: e.target.value })}
                placeholder="20.9%"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                % LEL (&lt; 10%) *
              </label>
              <input
                type="text"
                value={confinados.lelPorcentaje}
                onChange={(e) => updateConfinados({ lelPorcentaje: e.target.value })}
                placeholder="0%"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                H₂S (ppm)
              </label>
              <input
                type="text"
                value={confinados.h2sPpm}
                onChange={(e) => updateConfinados({ h2sPpm: e.target.value })}
                placeholder="0 ppm"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                CO (ppm)
              </label>
              <input
                type="text"
                value={confinados.coPpm}
                onChange={(e) => updateConfinados({ coPpm: e.target.value })}
                placeholder="0 ppm"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nombre del vigía exterior *
              </label>
              <input
                type="text"
                value={confinados.vigiaExteriorNombre}
                onChange={(e) => updateConfinados({ vigiaExteriorNombre: e.target.value })}
                placeholder="Nombre completo"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Medio de comunicación
              </label>
              <input
                type="text"
                value={confinados.medioComunicacion}
                onChange={(e) => updateConfinados({ medioComunicacion: e.target.value })}
                placeholder="Radio canal 3 / Visual"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Equipo de rescate en sitio *
              </label>
              <input
                type="text"
                value={confinados.equipoRescate}
                onChange={(e) => updateConfinados({ equipoRescate: e.target.value })}
                placeholder="Trípode + malacate"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={confinados.ventilacionForzada}
              onChange={(e) => updateConfinados({ ventilacionForzada: e.target.checked })}
              className="mt-0.5 h-4 w-4 rounded border-slate-300"
            />
            <span>Ventilación forzada continua verificada antes y durante toda la permanencia</span>
          </label>
        </section>
      )}

      {requiredKeys.includes('energia_viva') && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <Zap className="h-4 w-4 text-amber-700" />
            <h4 className="text-sm font-semibold text-slate-900">
              Formulario Adicional: Energía Viva (Trabajo Energizado)
            </h4>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Justificación técnica de trabajo con energía viva *
            </label>
            <textarea
              rows={2}
              value={energiaViva.justificacionTrabajoEnergizado}
              onChange={(e) =>
                updateEnergiaViva({ justificacionTrabajoEnergizado: e.target.value })
              }
              placeholder="Explica por qué la actividad (ej. termografía, medición de carga) no puede ejecutarse desenergizada..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nivel de tensión / energía nominal *
              </label>
              <input
                type="text"
                value={energiaViva.nivelTension}
                onChange={(e) => updateEnergiaViva({ nivelTension: e.target.value })}
                placeholder="Ej. 480 V CA trifásico"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Frontera de aproximación y categoría Arc-Flash *
              </label>
              <input
                type="text"
                value={energiaViva.fronteraAproximacion}
                onChange={(e) => updateEnergiaViva({ fronteraAproximacion: e.target.value })}
                placeholder="Ej. Frontera limitada 1.07 m · Cat 2 (12 cal/cm²)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            {[
              {
                key: 'herramientaAislada1000V' as const,
                label: 'Herramienta aislada certificada 1000V (IEC 60900) e instrumentos CAT III/IV',
                checked: energiaViva.herramientaAislada1000V,
              },
              {
                key: 'eppArcFlashGuantes' as const,
                label: 'Uso obligatorio de traje Arc-Flash, careta dieléctrica y guantes dieléctricos con prueba vigente',
                checked: energiaViva.eppArcFlashGuantes,
              },
              {
                key: 'tapeteYAcompanamiento' as const,
                label: 'Tapete dieléctrico instalado y segundo técnico observador capacitado en rescate eléctrico/RCP',
                checked: energiaViva.tapeteYAcompanamiento,
              },
            ].map((chk) => (
              <label key={chk.key} className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={chk.checked}
                  onChange={(e) => updateEnergiaViva({ [chk.key]: e.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300"
                />
                <span>{chk.label}</span>
              </label>
            ))}
          </div>
        </section>
      )}

      {requiredKeys.includes('energia_parcial') && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <Lock className="h-4 w-4 text-slate-700" />
            <h4 className="text-sm font-semibold text-slate-900">
              Formulario Adicional: Energía Parcial / Bloqueo LOTO
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Fuentes de energía identificadas *
              </label>
              <input
                type="text"
                value={energiaParcial.fuentesEnergiaIdentificadas}
                onChange={(e) =>
                  updateEnergiaParcial({ fuentesEnergiaIdentificadas: e.target.value })
                }
                placeholder="Ej. Eléctrica 480V, Neumática 90 PSI, Térmica"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Equipos / puntos aislados y bloqueados (Tags) *
              </label>
              <input
                type="text"
                value={energiaParcial.equiposAislados}
                onChange={(e) => updateEnergiaParcial({ equiposAislados: e.target.value })}
                placeholder="Ej. Interruptor Q2 tablero CCM-AZ-02, Válvula V-14"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Equipos o circuitos que permanecen activos *
              </label>
              <input
                type="text"
                value={energiaParcial.equiposPermanecenActivos}
                onChange={(e) =>
                  updateEnergiaParcial({ equiposPermanecenActivos: e.target.value })
                }
                placeholder="Ej. Bus principal Chiller #1 y alumbrado de emergencia"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Barreras físicas de aislamiento colocadas *
              </label>
              <input
                type="text"
                value={energiaParcial.barrerasAislamiento}
                onChange={(e) => updateEnergiaParcial({ barrerasAislamiento: e.target.value })}
                placeholder="Ej. Mantas dieléctricas y mampara separadora"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            {[
              {
                key: 'candadosYEtiquetasAplicados' as const,
                label: 'Candado personal y tarjeta LOTO instalados por cada integrante del equipo',
                checked: energiaParcial.candadosYEtiquetasAplicados,
              },
              {
                key: 'verificacionEnergiaCero' as const,
                label: 'Verificación de energía cero (tensión / presión residual purgada) realizada en el punto bloqueado',
                checked: energiaParcial.verificacionEnergiaCero,
              },
            ].map((chk) => (
              <label key={chk.key} className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={chk.checked}
                  onChange={(e) => updateEnergiaParcial({ [chk.key]: e.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300"
                />
                <span>{chk.label}</span>
              </label>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function SpecialPermitFormsReadOnly({
  forms,
}: {
  forms?: SpecializedPermitForms;
}) {
  if (!forms || (!forms.alturas && !forms.confinados && !forms.energia_viva && !forms.energia_parcial)) {
    return null;
  }

  return (
    <div className="space-y-3">
      {forms.alturas && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-slate-900">
            <ArrowUpFromLine className="h-3.5 w-3.5 text-slate-600" />
            <span>Formulario Adicional: Trabajos en Alturas</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700">
            <p>
              <strong>Altura máxima:</strong> {forms.alturas.alturaMaximaMetros}
            </p>
            <p>
              <strong>Equipo de acceso:</strong> {forms.alturas.equipoAcceso}
            </p>
            <p className="sm:col-span-2">
              <strong>Plan de rescate:</strong> {forms.alturas.planRescateAlturas}
            </p>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-emerald-800 pt-1">
            {forms.alturas.puntoAnclajeVerificado && (
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> Anclaje 5,000 lb verificado
              </span>
            )}
            {forms.alturas.arnesInspeccionado && (
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> Arnés y doble línea inspeccionados
              </span>
            )}
            {forms.alturas.delimitacionInferior && (
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> Perímetro inferior delimitado
              </span>
            )}
          </div>
        </div>
      )}

      {forms.confinados && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-slate-900">
            <CircleDot className="h-3.5 w-3.5 text-slate-600" />
            <span>Formulario Adicional: Espacios Confinados</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700">
            <p>
              <strong>Clasificación:</strong> {forms.confinados.clasificacionEspacio}
            </p>
            <p>
              <strong>Detector multigas:</strong> {forms.confinados.equipoDetectorGases}
            </p>
            <p className="sm:col-span-2 font-mono tabular-nums">
              <strong>Lectura inicial:</strong> O₂ {forms.confinados.o2Porcentaje} · LEL{' '}
              {forms.confinados.lelPorcentaje} · H₂S {forms.confinados.h2sPpm || '0 ppm'} · CO{' '}
              {forms.confinados.coPpm || '0 ppm'}
            </p>
            <p>
              <strong>Vigía exterior:</strong> {forms.confinados.vigiaExteriorNombre}
            </p>
            <p>
              <strong>Equipo de rescate:</strong> {forms.confinados.equipoRescate}
            </p>
          </div>
          {forms.confinados.ventilacionForzada && (
            <p className="inline-flex items-center gap-1 text-emerald-800 pt-1">
              <CheckCircle2 className="h-3.5 w-3.5" /> Ventilación forzada continua activa
            </p>
          )}
        </div>
      )}

      {forms.energia_viva && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-slate-900">
            <Zap className="h-3.5 w-3.5 text-amber-700" />
            <span>Formulario Adicional: Energía Viva</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700">
            <p className="sm:col-span-2">
              <strong>Justificación técnica:</strong>{' '}
              {forms.energia_viva.justificacionTrabajoEnergizado}
            </p>
            <p className="font-mono">
              <strong>Tensión nominal:</strong> {forms.energia_viva.nivelTension}
            </p>
            <p>
              <strong>Frontera / Arc-Flash:</strong> {forms.energia_viva.fronteraAproximacion}
            </p>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-emerald-800 pt-1">
            {forms.energia_viva.herramientaAislada1000V && (
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> Herramienta aislada 1000V
              </span>
            )}
            {forms.energia_viva.eppArcFlashGuantes && (
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> EPP Arc-Flash y guantes dieléctricos
              </span>
            )}
            {forms.energia_viva.tapeteYAcompanamiento && (
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> Tapete dieléctrico y observador
              </span>
            )}
          </div>
        </div>
      )}

      {forms.energia_parcial && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-slate-900">
            <ShieldAlert className="h-3.5 w-3.5 text-slate-600" />
            <span>Formulario Adicional: Energía Parcial / Bloqueo LOTO</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700">
            <p>
              <strong>Fuentes de energía:</strong>{' '}
              {forms.energia_parcial.fuentesEnergiaIdentificadas}
            </p>
            <p>
              <strong>Puntos bloqueados (LOTO):</strong> {forms.energia_parcial.equiposAislados}
            </p>
            <p>
              <strong>Circuitos que permanecen activos:</strong>{' '}
              {forms.energia_parcial.equiposPermanecenActivos}
            </p>
            <p>
              <strong>Barreras de aislamiento:</strong>{' '}
              {forms.energia_parcial.barrerasAislamiento}
            </p>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-emerald-800 pt-1">
            {forms.energia_parcial.candadosYEtiquetasAplicados && (
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> Candado y tarjeta LOTO aplicados
              </span>
            )}
            {forms.energia_parcial.verificacionEnergiaCero && (
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> Energía cero verificada
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Unused icon reference safeguard removed if Flame not needed
void Flame;
