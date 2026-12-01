
import type { StudioState } from '../../hooks/useStudioState';
import { AnatomyExtrasCard } from './AnatomyExtrasCard';
import { AnatomyParamsSection } from './AnatomyParamsSection';
import { AnatomyBodyCard } from './AnatomyBodyCard';
import { AnatomyPartsCard } from './AnatomyPartsCard';

export function AnatomyPhase({ studio }: { studio: StudioState }) {
  const {
    activePhase,
  } = studio;
  return (
    <>
{activePhase === 'anatomy' && (
                <div className="flex flex-col gap-2.5">
                  {/* 1. PARTES MODULARES DEL OBJETO (7 CAPAS) Y ELEMENTOS GUARDADOS */}
                  <AnatomyPartsCard studio={studio} />

                  {/* 1B. CREADOR VISUAL DE NUEVAS PARTES (PERFIL REVOLUCIÓN & CURVA SPLINE PARA IA) */}
                  <AnatomyBodyCard studio={studio} />

                  {/* 2, 3 y 4: SLIDERS CONTEXTUALES — SOLO LOS ÚTILES PARA LA ESPECIE EN EL VISOR */}
                  <AnatomyParamsSection studio={studio} />

                  {/* 5. ARQUITECTURA AVANZADA (MOTOR, CONICIDAD, GRAVEDAD, RAÍCES Y CORTEZA) */}
                  <AnatomyExtrasCard studio={studio} />
                </div>
              )}
    </>
  );
}
