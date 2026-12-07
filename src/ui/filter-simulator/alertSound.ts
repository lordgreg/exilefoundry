import type { AlertSound, NamedAlertSound } from '../../core/filter/types.ts';

export type CueWave = 'sine' | 'triangle' | 'square' | 'sawtooth';

export interface CueNote {
  frequency: number;
  /** Seconds from the start of the cue. */
  start: number;
  duration: number;
  wave?: CueWave;
  /** Peak gain of this note relative to the cue. */
  gain?: number;
}

/**
 * ExileFoundry's own alert motif. Nothing here is sampled from the game: every
 * cue is a few oscillator notes, so the simulator can preview a filter without
 * shipping or redistributing GGG's audio.
 */
export interface Cue {
  notes: readonly CueNote[];
}

function note(
  frequency: number,
  start: number,
  duration: number,
  wave: CueWave = 'sine',
  gain = 0.16,
): CueNote {
  return { frequency, start, duration, wave, gain };
}

const ROOTS = [293.66, 349.23, 392, 440];

/** A rising arpeggio, used for the higher custom ids. */
function arpeggio(root: number, count: number): Cue {
  const notes: CueNote[] = [];
  for (let index = 0; index < count; index += 1) {
    notes.push(
      note(
        root * 2 ** (index / 12),
        index * 0.045,
        0.1 + (8 - count) * 0.015,
        'sine',
        0.14,
      ),
    );
  }
  return { notes };
}

const NUMERIC_CUES: readonly Cue[] = Array.from({ length: 16 }, (_, index) => {
  const id = index + 1;

  if (id <= 4) {
    const root = ROOTS[index]!;
    return {
      notes: [
        note(root, 0, 0.14, 'triangle', 0.18),
        note(root * 1.5, 0.07, 0.2, 'triangle', 0.11),
      ],
    };
  }

  if (id === 5) {
    return {
      notes: [
        note(523.25, 0, 0.14, 'sine', 0.16),
        note(659.25, 0.06, 0.14, 'sine', 0.15),
        note(783.99, 0.12, 0.2, 'sine', 0.14),
      ],
    };
  }

  if (id === 6) {
    return {
      notes: [
        note(523.25, 0, 0.18, 'sine', 0.16),
        note(659.25, 0.06, 0.18, 'sine', 0.15),
        note(783.99, 0.12, 0.18, 'sine', 0.14),
        note(1046.5, 0.18, 0.26, 'sine', 0.13),
      ],
    };
  }

  if (id === 7) {
    return {
      notes: [
        note(587.33, 0, 0.2, 'triangle', 0.18),
        note(880, 0.05, 0.22, 'triangle', 0.14),
        note(1174.66, 0.11, 0.3, 'triangle', 0.1),
      ],
    };
  }

  if (id === 8) {
    return {
      notes: [
        note(220, 0, 0.28, 'sine', 0.08),
        note(440, 0, 0.22, 'sawtooth', 0.1),
        note(415.3, 0.05, 0.22, 'sawtooth', 0.09),
        note(466.16, 0.1, 0.26, 'sawtooth', 0.08),
      ],
    };
  }

  return arpeggio(523.25 * 2 ** ((id - 9) / 12), id - 8);
});

const NAMED_CUES: Record<NamedAlertSound, Cue> = {
  ShMirror: {
    notes: [
      note(783.99, 0, 0.5, 'sine', 0.12),
      note(987.77, 0.07, 0.5, 'sine', 0.11),
      note(1174.66, 0.14, 0.5, 'sine', 0.1),
      note(1567.98, 0.21, 0.9, 'sine', 0.09),
    ],
  },
  ShDivine: {
    notes: [
      note(523.25, 0, 0.9, 'sine', 0.1),
      note(659.25, 0.01, 0.9, 'sine', 0.09),
      note(783.99, 0.02, 0.9, 'sine', 0.08),
      note(1046.5, 0.03, 0.7, 'sine', 0.06),
    ],
  },
  ShExalted: {
    notes: [
      note(587.33, 0, 0.24, 'triangle', 0.16),
      note(880, 0.06, 0.26, 'triangle', 0.13),
      note(1174.66, 0.13, 0.34, 'triangle', 0.1),
    ],
  },
  ShChaos: {
    notes: [
      note(220, 0, 0.34, 'sine', 0.07),
      note(440, 0, 0.3, 'sawtooth', 0.09),
      note(415.3, 0.06, 0.3, 'sawtooth', 0.08),
      note(466.16, 0.12, 0.34, 'sawtooth', 0.07),
    ],
  },
  ShAlchemy: {
    notes: [note(392, 0, 0.16, 'triangle', 0.15), note(587.33, 0.08, 0.2, 'triangle', 0.11)],
  },
  ShBlessed: {
    notes: [note(466.16, 0, 0.16, 'sine', 0.15), note(698.46, 0.08, 0.2, 'sine', 0.11)],
  },
  ShFusing: {
    notes: [note(349.23, 0, 0.16, 'triangle', 0.16), note(523.25, 0.07, 0.2, 'triangle', 0.12)],
  },
  ShGeneral: {
    notes: [note(329.63, 0, 0.18, 'sine', 0.16), note(493.88, 0.08, 0.22, 'sine', 0.12)],
  },
  ShRegal: {
    notes: [note(622.25, 0, 0.16, 'sine', 0.15), note(932.33, 0.08, 0.2, 'sine', 0.11)],
  },
  ShVaal: {
    notes: [note(415.3, 0, 0.18, 'sawtooth', 0.12), note(622.25, 0.09, 0.24, 'sawtooth', 0.1)],
  },
};

/** The original cue for a filter alert, or null when the rule is silent. */
export function alertCue(sound: AlertSound | undefined): Cue | null {
  if (sound === undefined || sound === 'None') return null;
  if (typeof sound === 'number') {
    if (!Number.isInteger(sound) || sound < 1 || sound > 16) return null;
    return NUMERIC_CUES[sound - 1] ?? null;
  }
  return NAMED_CUES[sound] ?? null;
}

/** Filter-facing label, e.g. `Alert 6` or `ShMirror`. */
export function alertSoundName(sound: AlertSound): string {
  return typeof sound === 'number' ? `Alert ${sound}` : sound;
}

const VOICE_DIR = `${import.meta.env.BASE_URL}sounds/voice/`;

const NAMED_VOICE_FILES: Record<NamedAlertSound, string> = {
  ShAlchemy: 'ShAlchemy.mp3',
  ShBlessed: 'ShBlessed.mp3',
  ShChaos: 'ShChaos.mp3',
  ShDivine: 'ShDivine.mp3',
  ShExalted: 'ShExalted.mp3',
  ShFusing: 'ShFusing.mp3',
  ShGeneral: 'ShGeneral.mp3',
  ShMirror: 'ShMirror.mp3',
  ShRegal: 'ShRegal.mp3',
  ShVaal: 'ShVaal.mp3',
};

/** URL of ExileFoundry's spoken label for an alert, or null when it is silent. */
export function alertVoiceFile(sound: AlertSound | undefined): string | null {
  if (sound === undefined || sound === 'None') return null;
  if (typeof sound === 'number') {
    if (!Number.isInteger(sound) || sound < 1 || sound > 16) return null;
    return `${VOICE_DIR}Alert_${String(sound).padStart(2, '0')}.mp3`;
  }
  return `${VOICE_DIR}${NAMED_VOICE_FILES[sound]}`;
}

const SPOKEN_NAMES: Record<NamedAlertSound, string> = {
  ShAlchemy: 'Alchemy',
  ShBlessed: 'Blessed',
  ShChaos: 'Chaos Orb',
  ShDivine: 'Divine Orb',
  ShExalted: 'Exalted Orb',
  ShFusing: 'Fusing',
  ShGeneral: 'General',
  ShMirror: 'Mirror of Kalandra',
  ShRegal: 'Regal',
  ShVaal: 'Vaal',
};

/** Short label for the browser voice, e.g. `Alert 8` or `Mirror`. */
export function spokenAlertLabel(sound: AlertSound): string {
  if (typeof sound === 'number') return `Alert ${sound}`;
  if (sound === 'None') return 'No alert';
  return SPOKEN_NAMES[sound];
}

let context: AudioContext | null = null;
let current: GainNode | null = null;

function audioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  try {
    context ??= new Ctor();
    return context;
  } catch {
    return null;
  }
}

function stopCurrent(ctx: AudioContext): void {
  if (!current) return;
  const now = ctx.currentTime;
  current.gain.cancelScheduledValues(now);
  current.gain.setValueAtTime(current.gain.value, now);
  current.gain.linearRampToValueAtTime(0, now + 0.03);
  current = null;
}

/**
 * Plays the ExileFoundry cue for an alert. Called from a click, so the browser
 * allows audio. The game's own sounds are never loaded or copied.
 */
export function playAlertCue(
  sound: AlertSound | undefined,
  volume = 100,
): void {
  const cue = alertCue(sound);
  if (!cue) return;
  const ctx = audioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') void ctx.resume();

  stopCurrent(ctx);

  const out = ctx.createGain();
  out.gain.setValueAtTime(
    Math.min(0.34, Math.max(0.02, (volume / 300) * 0.3)),
    ctx.currentTime,
  );
  out.connect(ctx.destination);
  current = out;

  const start = ctx.currentTime + 0.01;
  for (const entry of cue.notes) {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = entry.wave ?? 'sine';
    const at = start + entry.start;
    oscillator.frequency.setValueAtTime(entry.frequency, at);

    const peak = entry.gain ?? 0.16;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + entry.duration);
    oscillator.onended = () => gain.disconnect();

    oscillator.connect(gain).connect(out);
    oscillator.start(at);
    oscillator.stop(at + entry.duration + 0.03);
  }

  const end = Math.max(...cue.notes.map((entry) => entry.start + entry.duration));
  window.setTimeout(
    () => {
      if (current === out) current = null;
      out.disconnect();
    },
    (end + 0.2) * 1000,
  );
}

const voicePlayers = new Map<string, HTMLAudioElement>();
let playingVoice: HTMLAudioElement | null = null;
let voiceTimer: number | null = null;

function clearVoiceTimer(): void {
  if (voiceTimer === null || typeof window === 'undefined') return;
  window.clearTimeout(voiceTimer);
  voiceTimer = null;
}

/** Stops a spoken label, e.g. when the voice toggle is turned off. */
export function stopAlertVoice(): void {
  clearVoiceTimer();
  if (!playingVoice) return;
  playingVoice.pause();
  try {
    playingVoice.currentTime = 0;
  } catch {
    // A clip that never loaded has no seekable position.
  }
  playingVoice = null;
}

/** Plays ExileFoundry's spoken label for an alert. */
export function playAlertVoice(
  sound: AlertSound | undefined,
  volume = 100,
): void {
  const url = alertVoiceFile(sound);
  if (!url || sound === undefined || sound === 'None') return;
  if (typeof Audio === 'undefined') {
    speakAlert(sound);
    return;
  }

  let audio = voicePlayers.get(url);
  if (!audio) {
    audio = new Audio(url);
    audio.preload = 'auto';
    voicePlayers.set(url, audio);
  }

  stopAlertVoice();
  audio.volume = Math.min(1, Math.max(0.35, volume / 250));
  try {
    audio.currentTime = 0;
  } catch {
    // Ignore a clip that is still loading; play() will start it anyway.
  }
  playingVoice = audio;
  void audio.play().catch(() => {
    if (playingVoice === audio) playingVoice = null;
    speakAlert(sound);
  });
}

/**
 * Plays the cue and, when voice is on, the spoken label a moment later so the
 * two do not mask each other.
 */
export function playAlertFeedback(
  sound: AlertSound | undefined,
  volume = 100,
  voice = false,
): void {
  playAlertCue(sound, volume);
  if (!voice || sound === undefined || sound === 'None') return;

  clearVoiceTimer();
  if (typeof window === 'undefined') {
    playAlertVoice(sound, volume);
    return;
  }
  voiceTimer = window.setTimeout(() => {
    voiceTimer = null;
    playAlertVoice(sound, volume);
  }, 180);
}

const SPOKEN_TEXT = new Map<AlertSound, string>();

/** Speaks the alert name with the browser's voice; no audio files involved. */
export function speakAlert(sound: AlertSound): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  if (typeof SpeechSynthesisUtterance === 'undefined') return;

  let text = SPOKEN_TEXT.get(sound);
  if (text === undefined) {
    text = spokenAlertLabel(sound);
    SPOKEN_TEXT.set(sound, text);
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US';
  utterance.rate = 0.95;
  utterance.pitch = 0.85;
  utterance.volume = 0.9;

  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}
