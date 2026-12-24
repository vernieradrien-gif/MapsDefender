import type { GameEvent } from '../game/events';

// Retours sonores et vibrations. Les sons sont synthétisés (Web Audio) : aucun
// fichier à télécharger, aucune licence. Doux et courts, limités en fréquence.
// Rien d'important ne passe seulement par le son : tout a aussi un retour visuel.

export type SoundName = 'place' | 'upgrade' | 'sell' | 'spray' | 'laser' | 'cloud' | 'spark' | 'prism' | 'pulse' | 'stolen' | 'pop' | 'wave' | 'boss' | 'clear' | 'hit' | 'win' | 'lose' | 'achievement' | 'reward';

interface Note {
  /** Fréquence de départ et de fin (Hz). */
  from: number;
  to?: number;
  /** Départ et durée (s). */
  at?: number;
  duration: number;
  gain: number;
  wave?: OscillatorType;
}

const melody = (notes: number[], step: number, gain: number): Note[] =>
  notes.map((from, i) => ({ from, at: i * step, duration: step * 1.8, gain, wave: 'triangle' }));

/** Les haut-parleurs de téléphone rendent mal les graves : un son important a toujours une part au-dessus de 380 Hz. */
export const SOUNDS: Record<SoundName, { notes: Note[]; minGapMs: number }> = {
  place: { notes: [{ from: 330, to: 520, duration: 0.12, gain: 0.16, wave: 'triangle' }], minGapMs: 60 },
  upgrade: { notes: melody([523, 784], 0.08, 0.14), minGapMs: 60 },
  sell: { notes: [{ from: 520, to: 300, duration: 0.14, gain: 0.13, wave: 'triangle' }], minGapMs: 60 },
  spray: { notes: [{ from: 1700, to: 850, duration: 0.05, gain: 0.05, wave: 'triangle' }], minGapMs: 120 },
  laser: { notes: [{ from: 1250, to: 420, duration: 0.14, gain: 0.07, wave: 'sawtooth' }], minGapMs: 160 },
  cloud: { notes: [{ from: 190, to: 80, duration: 0.2, gain: 0.1 }, { from: 560, to: 240, duration: 0.14, gain: 0.07, wave: 'triangle' }], minGapMs: 160 },
  spark: { notes: [{ from: 900, to: 1700, duration: 0.07, gain: 0.05, wave: 'square' }], minGapMs: 180 },
  prism: { notes: [{ from: 880, to: 1180, duration: 0.16, gain: 0.07, wave: 'triangle' }], minGapMs: 200 },
  pulse: { notes: [{ from: 420, to: 110, duration: 0.3, gain: 0.1, wave: 'triangle' }, { from: 1100, to: 420, duration: 0.22, gain: 0.05 }], minGapMs: 250 },
  stolen: { notes: [{ from: 700, to: 350, duration: 0.18, gain: 0.12, wave: 'triangle' }], minGapMs: 300 },
  pop: { notes: [{ from: 620, to: 980, duration: 0.07, gain: 0.09 }], minGapMs: 80 },
  wave: { notes: melody([392, 523], 0.12, 0.13), minGapMs: 200 },
  boss: { notes: [...melody([196, 185, 147], 0.2, 0.18), ...melody([588, 555, 441], 0.2, 0.09)], minGapMs: 200 },
  clear: { notes: melody([523, 659, 784], 0.09, 0.12), minGapMs: 200 },
  hit: { notes: [{ from: 210, to: 95, duration: 0.24, gain: 0.2, wave: 'triangle' }, { from: 640, to: 300, duration: 0.18, gain: 0.13, wave: 'triangle' }], minGapMs: 120 },
  win: { notes: melody([523, 659, 784, 1047], 0.15, 0.18), minGapMs: 500 },
  lose: { notes: melody([392, 330, 262], 0.2, 0.17), minGapMs: 500 },
  achievement: { notes: melody([659, 880, 1175], 0.1, 0.16), minGapMs: 300 },
  reward: { notes: melody([784, 1047], 0.09, 0.15), minGapMs: 200 },
};

/** Son de tir par dispositif. Champs et soutiens (Cryo-champ, Radar, Relais) agissent en continu, sans bruit. */
export const SHOTS: Partial<Record<string, SoundName>> = {
  impulseur: 'spray', intercepteur: 'spray', recycleur: 'spray', filet: 'cloud', mortier: 'cloud', satellite: 'cloud',
  laser: 'laser', perceur: 'laser', arc: 'spark', pirate: 'spark', prisme: 'prism', onde: 'pulse', repousseur: 'pulse',
};

/** Volume général, réglé pour rester sous la saturation quand tous les sons jouent ensemble. */
const VOLUME = 1.3;

/** Sortie commune : un compresseur évite la saturation quand beaucoup de sons se superposent. */
export function createOutput(ctx: BaseAudioContext): AudioNode {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 8;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.15;
  const volume = ctx.createGain();
  volume.gain.value = VOLUME;
  volume.connect(limiter).connect(ctx.destination);
  return volume;
}

export function scheduleSound(ctx: BaseAudioContext, output: AudioNode, name: SoundName, at: number): void {
  for (const note of SOUNDS[name].notes) {
    const start = at + (note.at ?? 0);
    const end = start + note.duration;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = note.wave ?? 'sine';
    oscillator.frequency.setValueAtTime(note.from, start);
    if (note.to) oscillator.frequency.exponentialRampToValueAtTime(note.to, end);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(note.gain, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(gain).connect(output);
    oscillator.start(start);
    oscillator.stop(end + 0.02);
  }
}

export class Feedback {
  sound = true;
  vibration = true;
  private context: AudioContext | null = null;
  private output: AudioNode | null = null;
  private readonly lastPlayed = new Map<SoundName, number>();

  constructor() {
    // Les navigateurs n'autorisent le son qu'après un premier toucher.
    window.addEventListener('pointerdown', () => this.resume(), { capture: true });
  }

  private resume(): void {
    if (!this.sound || typeof AudioContext === 'undefined') return;
    if (!this.context) {
      this.context = new AudioContext({ latencyHint: 'interactive' });
      this.output = createOutput(this.context);
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => {});
  }

  /** Silence pendant une publicité ou en arrière-plan ; le son revient au toucher suivant. */
  suspend(): void {
    if (this.context?.state === 'running') void this.context.suspend().catch(() => {});
  }

  play(name: SoundName): void {
    const ctx = this.context;
    if (!this.sound || !ctx || !this.output || ctx.state !== 'running') return;
    const now = performance.now();
    if (now - (this.lastPlayed.get(name) ?? -Infinity) < SOUNDS[name].minGapMs) return;
    this.lastPlayed.set(name, now);
    scheduleSound(ctx, this.output, name, ctx.currentTime);
  }

  vibrate(pattern: number | number[]): void {
    if (this.vibration) navigator.vibrate?.(pattern);
  }

  consume(events: readonly GameEvent[]): void {
    for (const e of events) {
      switch (e.type) {
        case 'shot':
        case 'pulse':
        case 'beam': {
          if (e.type === 'beam' && e.jump) break;
          const name = SHOTS[e.towerType];
          if (name) this.play(name);
          break;
        }
        case 'enemyDefeated':
          this.play('pop');
          break;
        case 'stolen':
          this.play('stolen');
          break;
        case 'towerPlaced':
          this.play('place');
          this.vibrate(12);
          break;
        case 'towerUpgraded':
          this.play('upgrade');
          this.vibrate(12);
          break;
        case 'towerSold':
          this.play('sell');
          break;
        case 'waveStarted':
          this.play(e.boss ? 'boss' : 'wave');
          if (e.boss) this.vibrate([40, 60, 40]);
          break;
        case 'waveCleared':
          this.play('clear');
          break;
        case 'baseHit':
          this.play('hit');
          this.vibrate(35);
          break;
        case 'gameOver':
          this.play(e.victory ? 'win' : 'lose');
          break;
        default:
          break;
      }
    }
  }
}
