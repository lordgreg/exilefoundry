import type { Poe2CandidateState } from './candidateState.ts';
import { Poe2Builder } from './Poe2Builder.tsx';
import {
  POE2_LOCAL_BUILDS,
  POE2_LOCAL_CATALOGUE,
  POE2_PRESET_VERSION,
  compileLocalPoe2Filter,
} from './localCandidate.ts';

export default function Poe2WizardCandidate({
  hash,
  state,
  rules,
}: {
  hash: string;
  state: Poe2CandidateState;
  rules?: readonly Record<string, unknown>[];
}) {
  if (!POE2_LOCAL_CATALOGUE) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-2xl items-center px-6">
        <p className="text-sm text-red-300">The local PoE 2 starter catalogue is unavailable.</p>
      </main>
    );
  }
  return (
    <Poe2Builder
      key={hash}
      catalogue={POE2_LOCAL_CATALOGUE}
      buildProfiles={POE2_LOCAL_BUILDS}
      initialState={state}
      presetVersion={POE2_PRESET_VERSION}
      compile={{ compile: compileLocalPoe2Filter }}
      initialRules={rules}
    />
  );
}
