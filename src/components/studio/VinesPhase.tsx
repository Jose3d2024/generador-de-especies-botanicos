
import type { StudioState } from '../../hooks/useStudioState';
import { VineIvySection } from './VineIvySection';
import { VineBasicsSection } from './VineBasicsSection';

export function VinesPhase({ studio }: { studio: StudioState }) {
  const {
    activePhase,
  } = studio;
  return (
    <>
{activePhase === 'vines' && (
                <div className="flex flex-col gap-3">
                  <VineBasicsSection studio={studio} />

                  {/* 2. ENREDADERA ADHERENTE 3D (HIEDRA SOBRE MALLA) */}
                  <VineIvySection studio={studio} />
                </div>
              )}
    </>
  );
}
