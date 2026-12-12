import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  alertCue,
  alertSoundName,
  alertVoiceFile,
  playAlertCue,
  playAlertFeedback,
  playAlertVoice,
  speakAlert,
  spokenAlertLabel,
  stopAlertVoice,
} from './alert-sound.ts';
import type { NamedAlertSound } from '../../core/filter/types.ts';

const NAMED: readonly NamedAlertSound[] = [
  'ShAlchemy',
  'ShBlessed',
  'ShChaos',
  'ShDivine',
  'ShExalted',
  'ShFusing',
  'ShGeneral',
  'ShMirror',
  'ShRegal',
  'ShVaal',
];

const VOICE_DIR = fileURLToPath(
  new URL('../../../public/sounds/voice/', import.meta.url),
);

function isMp3File(path: string): boolean {
  const bytes = readFileSync(path);
  return (
    bytes.subarray(0, 3).toString('latin1') === 'ID3' ||
    (bytes[0] === 0xff && (bytes[1]! & 0xe0) === 0xe0)
  );
}

describe('demo alert cues', () => {
  it('has no cue for silence or an unknown id', () => {
    expect(alertCue(undefined)).toBeNull();
    expect(alertCue('None')).toBeNull();
    expect(alertCue(0)).toBeNull();
    expect(alertCue(17)).toBeNull();
    expect(alertCue(2.5)).toBeNull();
  });

  it('has an original motif for every filter id', () => {
    for (let id = 1; id <= 16; id += 1) {
      const cue = alertCue(id);
      expect(cue?.notes.length, `alert ${id}`).toBeGreaterThan(0);
      for (const entry of cue!.notes) {
        expect(entry.frequency).toBeGreaterThan(0);
        expect(entry.duration).toBeGreaterThan(0);
        expect(entry.start).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('has a motif for every named alert', () => {
    for (const sound of NAMED) {
      expect(alertCue(sound)?.notes.length, sound).toBeGreaterThan(0);
    }
  });

  it('gives the signature orbs distinct motifs', () => {
    const motifs = new Set(
      [7, 8, 'ShMirror', 'ShDivine', 'ShExalted', 'ShChaos'].map((sound) =>
        JSON.stringify(alertCue(sound as number | NamedAlertSound)!.notes),
      ),
    );
    expect(motifs.size).toBe(6);
  });

  it('labels alerts for the filter and for the voice', () => {
    expect(alertSoundName(8)).toBe('Alert 8');
    expect(alertSoundName('ShMirror')).toBe('ShMirror');
    expect(spokenAlertLabel(8)).toBe('Alert 8');
    expect(spokenAlertLabel('ShMirror')).toBe('Mirror of Kalandra');
    expect(spokenAlertLabel('ShDivine')).toBe('Divine Orb');
    expect(spokenAlertLabel('ShExalted')).toBe('Exalted Orb');
    expect(spokenAlertLabel('ShChaos')).toBe('Chaos Orb');
  });

  it('does not throw without an audio context or speech engine', () => {
    expect(() => playAlertCue(6)).not.toThrow();
    expect(() => playAlertCue('ShMirror')).not.toThrow();
    expect(() => playAlertFeedback(6, 200, true)).not.toThrow();
    expect(() => playAlertVoice(6)).not.toThrow();
    expect(() => speakAlert(6)).not.toThrow();
    expect(() => stopAlertVoice()).not.toThrow();
  });
});

describe('demo voice clips', () => {
  it('maps every numeric and named alert to its clip', () => {
    for (let id = 1; id <= 16; id += 1) {
      expect(alertVoiceFile(id)).toBe(
        `/sounds/voice/Alert_${String(id).padStart(2, '0')}.mp3`,
      );
    }
    for (const sound of NAMED) {
      expect(alertVoiceFile(sound)).toBe(`/sounds/voice/${sound}.mp3`);
    }
  });

  it('has no clip for silence or an unknown id', () => {
    expect(alertVoiceFile(undefined)).toBeNull();
    expect(alertVoiceFile('None')).toBeNull();
    expect(alertVoiceFile(0)).toBeNull();
    expect(alertVoiceFile(17)).toBeNull();
    expect(alertVoiceFile(2.5)).toBeNull();
  });

  it('ships every clip as a playable MP3', () => {
    const files = [
      ...Array.from(
        { length: 16 },
        (_, index) => alertVoiceFile(index + 1),
      ),
      ...NAMED.map((sound) => alertVoiceFile(sound)),
    ].map((url) => url!.replace('/sounds/voice/', ''));

    for (const file of files) {
      const path = `${VOICE_DIR}${file}`;
      expect(existsSync(path), `${file} is missing`).toBe(true);
      expect(isMp3File(path), `${file} is not an MP3`).toBe(true);
    }
  });
});
