import {
  POE2_LOCAL_CATALOGUE,
  POE2_LOCAL_BUILDS,
  POE2_PRESET_VERSION,
  compileLocalPoe2Filter,
} from './localCandidate.ts';
import { Poe2Builder } from './Poe2Builder.tsx';

export default function Poe2FilterCandidate() {
  if (!POE2_LOCAL_CATALOGUE) {
    return <main className="p-8 text-sm text-red-300">The local PoE 2 starter catalogue is unavailable.</main>;
  }
  return (
    <Poe2Builder
      catalogue={POE2_LOCAL_CATALOGUE}
      buildProfiles={POE2_LOCAL_BUILDS}
      presetVersion={POE2_PRESET_VERSION}
      compile={{ compile: compileLocalPoe2Filter }}
    />
  );
}
