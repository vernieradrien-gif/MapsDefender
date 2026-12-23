import { t } from '../i18n';
import { el, escapeHtml, setText } from './dom';

/** Étapes du tutoriel : on apprend en jouant, une consigne à la fois. */
export type CoachStep = 'pickRoof' | 'pickTower' | 'launchWave';
export const COACH_STEPS: readonly CoachStep[] = ['pickRoof', 'pickTower', 'launchWave'];

/** Consigne à montrer d'après l'état de la partie ; null quand tout est fait. */
export function coachStep(state: { towers: number; menuOpen: boolean; wavesLaunched: number }): CoachStep | null {
  if (state.wavesLaunched > 0) return null;
  if (state.towers > 0) return 'launchWave';
  return state.menuOpen ? 'pickTower' : 'pickRoof';
}

export class Coach {
  private readonly root: HTMLElement;
  private readonly count: HTMLElement;
  private readonly text: HTMLElement;
  private step: CoachStep | null = null;

  constructor(parent: HTMLElement, onSkip: () => void) {
    this.root = el('div', 'coach hidden');
    this.root.setAttribute('role', 'status');
    this.count = el('small');
    this.text = el('strong');
    const texts = el('span', 'coach-text');
    texts.append(this.count, this.text);
    const skip = el('button', 'coach-skip', escapeHtml(t('coach.skip')));
    skip.type = 'button';
    skip.addEventListener('click', onSkip);
    this.root.append(texts, skip);
    parent.append(this.root);
  }

  show(step: CoachStep | null): void {
    if (step === this.step) return;
    this.step = step;
    this.root.classList.toggle('hidden', step === null);
    if (step === null) return;
    setText(this.count, t('coach.count', { n: COACH_STEPS.indexOf(step) + 1, total: COACH_STEPS.length }));
    setText(this.text, t(`coach.${step}`));
  }
}
