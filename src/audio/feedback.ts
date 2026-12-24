import type { GameEvent } from '../game/events';

// Retours sonores et vibrations. Les sons sont synthétisés (Web Audio) : aucun
// fichier à télécharger, aucune licence. Doux et courts, limités en fréquence.
// Rien d'important ne passe seulement par le son : tout a aussi un retour visuel.

type SoundName = 'place' | 'upgrade' | 'sell' | 'spray' | 'laser' | 'cloud' | 'spark' | 'pop' | 'wave' | 'boss' | 'clear' | 'hit' | 'win' | 'lose' | 'achievement' | 'reward';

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

const SOUNDS: Record<SoundName, { notes: Note[]; minGapMs: number }> = {
  place: { notes: [{ from: 330, to: 520, duration: 0.12, gain: 0.16, wave: 'triangle' }], minGapMs: 60 },
  upgrade: { notes: melody([523, 784], 0.08, 0.14), minGapMs: 60 },
  sell: { notes: [{ from: 520, to: 300, duration: 0.14, gain: 0.13, wave: 'triangle' }], minGapMs: 60 },
  spray: { notes: [{ from: 1500, to: 900, duration: 0.04, gain: 0.018 }], minGapMs: 120 },
  laser: { notes: [{ from: 1250, to: 420, duration: 0.14, gain: 0.035, wave: 'sawtooth' }], minGapMs: 160 },
  cloud: { notes: [{ from: 190, to: 80, duration: 0.2, gain: 0.09 }], minGapMs: 160 },
  spark: { notes: [{ from: 900, to: 1700, duration: 0.07, gain: 0.03, wave: 'square' }], minGapMs: 180 },
  pop: { notes: [{ from: 620, to: 980, duration: 0.07, gain: 0.05 }], minGapMs: 80 },
  wave: { notes: melody([392, 523], 0.12, 0.13), minGapMs: 200 },
  boss: { notes: melody([196, 185, 147], 0.2, 0.2), minGapMs: 200 },
  clear: { notes: melody([523, 659, 784], 0.09, 0.12), minGapMs: 200 },
  hit: { notes: [{ from: 210, to: 95, duration: 0.24, gain: 0.24, wave: 'triangle' }], minGapMs: 120 },
  win: { notes: melody([523, 659, 784, 1047], 0.15, 0.18), minGapMs: 500 },
  lose: { notes: melody([392, 330, 262], 0.2, 0.17), minGapMs: 500 },
  achievement: { notes: melody([659, 880, 1175], 0.1, 0.16), minGapMs: 300 },
  reward: { notes: melody([784, 1047], 0.09, 0.15), minGapMs: 200 },
};

const SHOTS: Record<string, SoundName> = {
  impulseur: 'spray', intercepteur: 'spray', recycleur: 'spray', filet: 'cloud', mortier: 'cloud', satellite: 'cloud',
  laser: 'laser', perceur: 'laser', arc: 'spark', pirate: 'spark',
};

export class Feedback {
  sound = true;
  vibration = true;
  private context: AudioContext | null = null;
  private readonly lastPlayed = new Map<SoundName, number>();

  constructor() {
    // Les navigateurs n'autorisent le son qu'après un premier toucher.
    window.addEventListener('pointerdown', () => this.resume(), { capture: true });
  }

  private resume(): void {
    if (!this.sound || typeof AudioContext === 'undefined') return;
    this.context ??= new AudioContext({ latencyHint: 'interactive' });
    if (this.context.state === 'suspended') void this.context.resume().catch(() => {});
  }

  /** Silence pendant une publicité ou en arrière-plan ; le son revient au toucher suivant. */
  suspend(): void {
    if (this.context?.state === 'running') void this.context.suspend().catch(() => {});
  }

  play(name: SoundName): void {
    const ctx = this.context;
    if (!this.sound || !ctx || ctx.state !== 'running') return;
    const now = performance.now();
    const { notes, minGapMs } = SOUNDS[name];
    if (now - (this.lastPlayed.get(name) ?? -Infinity) < minGapMs) return;
    this.lastPlayed.set(name, now);
    for (const note of notes) {
      const start = ctx.currentTime + (note.at ?? 0);
      const end = start + note.duration;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = note.wave ?? 'sine';
      oscillator.frequency.setValueAtTime(note.from, start);
      if (note.to) oscillator.frequency.exponentialRampToValueAtTime(note.to, end);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(note.gain, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(end + 0.02);
    }
  }

  vibrate(pattern: number | number[]): void {
    if (this.vibration) navigator.vibrate?.(pattern);
  }

  consume(events: readonly GameEvent[]): void {
    for (const e of events) {
      switch (e.type) {
        case 'shot':
        case 'beam': {
          if (e.type === 'beam' && e.jump) break;
          const name = SHOTS[e.towerType];
          if (name) this.play(name);
          break;
        }
        case 'enemyDefeated':
          this.play('pop');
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
