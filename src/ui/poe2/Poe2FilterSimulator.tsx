import { describePoe2Selection, defaultPoe2State } from './catalogue.ts';
import type { Poe2CandidateState } from './candidate-state.ts';
import {
  POE2_LOCAL_BUILDS,
  POE2_LOCAL_CATALOGUE,
  compileLocalPoe2Filter,
} from './local-candidate.ts';
import Poe2ClipboardView from '../filter-simulator/poe2/Poe2ClipboardView.tsx';
import { encodePoe2CandidateHash } from './candidate-state.ts';
import { loadPoe2Rules } from './rules.ts';

export default function Poe2FilterSimulator({
  state,
  rules,
}: {
  state?: Poe2CandidateState;
  rules?: readonly Record<string, unknown>[];
}) {
  if (!POE2_LOCAL_CATALOGUE) {
    return <main id="main-content" tabIndex={-1} className="mx-auto flex min-h-dvh max-w-2xl items-center px-6 text-sm text-red-300">The local PoE 2 starter catalogue is unavailable.</main>;
  }
  const activeState = state ?? defaultPoe2State(POE2_LOCAL_CATALOGUE);
  const activeRules = rules ?? loadPoe2Rules(activeState).rules;
  const compiled = compileLocalPoe2Filter({
    state: activeState,
    rules: activeRules,
    customFile: activeRules.length > 0,
  });
  if (!compiled.ok) {
    return <main id="main-content" tabIndex={-1} className="mx-auto flex min-h-dvh max-w-2xl items-center px-6 text-sm text-red-300">The local PoE 2 preview could not compile: {compiled.diagnostics[0]?.message}</main>;
  }
  const summary = describePoe2Selection(POE2_LOCAL_CATALOGUE, activeState, POE2_LOCAL_BUILDS);
  return (
    <Poe2ClipboardView
      evaluator={compiled.evaluate}
      rules={compiled.rules}
      builderHash={encodePoe2CandidateHash(activeState)}
      label={summary.title}
      fileName={compiled.artifact.fileName}
    />
  );
}
