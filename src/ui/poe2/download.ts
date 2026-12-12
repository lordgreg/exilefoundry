import { downloadFilter } from '../download.ts';
import {
  validatePoe2ArtifactOwnership,
  type ValidatedPoe2Artifact,
} from '../../sync/poe2-file.ts';

export function downloadValidatedPoe2Artifact(
  artifact: ValidatedPoe2Artifact,
  fileName = artifact.fileName,
): { ok: boolean; message: string } {
  const checked = validatePoe2ArtifactOwnership({
    compiled: artifact.compiled,
    game: artifact.game,
    fileName,
    text: artifact.text,
    appVersion: artifact.appVersion,
    presetVersion: artifact.presetVersion,
    formatVersion: artifact.formatVersion,
  });
  if (!checked.ok) {
    return {
      ok: false,
      message: `Refused to download ${fileName}: file validation failed (${checked.reason}).`,
    };
  }
  downloadFilter(checked.artifact.fileName, checked.artifact.text);
  return { ok: true, message: `Downloaded ${checked.artifact.fileName}.` };
}
