import { t } from '../i18n';
import { el, escapeHtml } from './dom';
import { icons } from './icons';

// Mode « Choisir la base » : la carte reste visible et zoomable ; une consigne
// en haut, et en bas (à portée de pouce) « Annuler » et « Commencer ici ».

export interface PickHandlers {
  onCancel(): void;
  onConfirm(): void;
}

export class PickBanner {
  private readonly root: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly text: HTMLElement;
  private readonly cancel: HTMLButtonElement;
  private readonly confirm: HTMLButtonElement;

  constructor(parent: HTMLElement, handlers: PickHandlers) {
    this.root = el('div', 'pick-banner hidden', `<span class="pick-icon">${icons.base}</span>`);
    this.root.setAttribute('role', 'status');
    this.text = el('p', 'pick-text');
    this.root.append(this.text);
    this.bar = el('div', 'pick-bar hidden');
    this.bar.setAttribute('role', 'group');
    this.bar.setAttribute('aria-label', t('pick.title'));
    this.cancel = el('button', 'button button-secondary', escapeHtml(t('pick.cancel')));
    this.confirm = el('button', 'button button-primary pick-confirm', `${icons.play}<span>${escapeHtml(t('pick.confirm'))}</span>`);
    this.cancel.type = this.confirm.type = 'button';
    this.cancel.addEventListener('click', () => handlers.onCancel());
    this.confirm.addEventListener('click', () => handlers.onConfirm());
    this.bar.append(this.cancel, this.confirm);
    parent.append(this.root, this.bar);
  }

  show(): void {
    this.setMoved(false);
    this.setBusy(false);
    this.root.classList.remove('hidden');
    this.bar.classList.remove('hidden');
  }

  hide(): void {
    this.root.classList.add('hidden');
    this.bar.classList.add('hidden');
  }

  /** La consigne change une fois que le joueur a posé la base lui-même. */
  setMoved(moved: boolean): void {
    this.text.innerHTML = `<strong>${escapeHtml(t(moved ? 'pick.movedTitle' : 'pick.title'))}</strong>${escapeHtml(t(moved ? 'pick.movedHint' : 'pick.hint'))}`;
  }

  /** Itinéraires en cours de calcul : on ne peut pas encore commencer. */
  setBusy(busy: boolean): void {
    this.confirm.disabled = busy;
  }
}
