import { t } from '../i18n';
import { el, escapeHtml, setText } from './dom';
import { icons, towerIcon } from './icons';

export interface BuildOption {
  id: string;
  name: string;
  /** Ce que fait le dispositif, en deux ou trois mots. */
  short: string;
  cost: number;
}

/** Le toucher qui ouvre le panneau ne doit pas valider la fiche apparue sous le doigt (ms). */
const OPEN_GRACE_MS = 350;
/** Espace gardé visible autour de l'emplacement touché (px). */
const SLOT_CLEARANCE = 24;

/** Vrai si le panneau doit s'ouvrir en haut : en bas il cacherait l'emplacement, et en haut il le cache moins. */
export function opensAtTop(slotY: number, panelTop: number, panelHeight: number): boolean {
  const hiddenBelow = slotY + SLOT_CLEARANCE - panelTop;
  const hiddenAbove = panelHeight + SLOT_CLEARANCE - slotY;
  return hiddenBelow > 0 && hiddenAbove < hiddenBelow;
}

/**
 * Panneau de construction : une fiche par dispositif débloqué (image, nom,
 * rôle, prix). Il s'ouvre en bas, près du pouce, ou en haut si l'emplacement
 * touché serait caché dessous.
 */
export class BuildPanel {
  readonly root: HTMLElement;
  private readonly items: { option: BuildOption; button: HTMLButtonElement; price: HTMLElement; cost: number }[] = [];
  private readonly place: HTMLElement;
  private readonly list: HTMLElement;
  private _slotId: number | null = null;
  private lastMoney = -1;
  private openedAt = 0;

  constructor(parent: HTMLElement, options: readonly BuildOption[], onPick: (id: string) => void, onClose: () => void) {
    this.root = el('section', 'build-panel hidden');
    this.root.setAttribute('aria-label', t('build.title'));
    const header = el('div', 'build-header');
    const titles = el('span', 'build-titles', `<strong>${escapeHtml(t('build.title'))}</strong>`);
    this.place = el('small');
    titles.append(this.place);
    const close = el('button', 'icon-button build-close', icons.close);
    close.type = 'button';
    close.setAttribute('aria-label', t('tower.close'));
    close.addEventListener('click', onClose);
    header.append(titles, close);
    this.list = el('div', 'build-list');
    for (const option of options) {
      const button = el(
        'button',
        'build-card',
        `${towerIcon(option.id)}<strong>${escapeHtml(option.name)}</strong><small>${escapeHtml(option.short)}</small><span class="build-price"></span>`,
      );
      button.type = 'button';
      button.addEventListener('click', () => {
        if (performance.now() - this.openedAt > OPEN_GRACE_MS) onPick(option.id);
      });
      this.items.push({ option, button, price: button.querySelector('.build-price') as HTMLElement, cost: -1 });
      this.list.append(button);
    }
    this.root.append(header, this.list);
    parent.append(this.root);
  }

  get slotId(): number | null {
    return this._slotId;
  }

  get isOpen(): boolean {
    return this._slotId !== null;
  }

  /** `y` : hauteur de l'emplacement à l'écran (px) ; `place` : précision sur l'emplacement (hauteur du toit). */
  open(slotId: number, y: number, place: string, available: (id: string) => boolean): void {
    this._slotId = slotId;
    this.openedAt = performance.now();
    setText(this.place, place);
    for (const { button, option } of this.items) button.classList.toggle('hidden', !available(option.id));
    this.root.classList.remove('hidden', 'at-top');
    this.list.scrollTop = 0;
    const { top, height } = this.root.getBoundingClientRect();
    this.root.classList.toggle('at-top', opensAtTop(y, top, height));
  }

  close(): void {
    this._slotId = null;
    this.root.classList.add('hidden');
  }

  /** Prix du moment (un dispositif offert coûte 0) ; les trop chers sont grisés mais restent touchables, pour dire pourquoi. */
  updatePrices(costOf: (id: string) => number, money: number): void {
    const changed = this.items.filter((item) => item.cost !== costOf(item.option.id));
    for (const item of changed) {
      item.cost = costOf(item.option.id);
      const price = item.cost === 0 ? t('tower.free') : t('tower.cost', { cost: item.cost });
      setText(item.price, price);
      item.price.classList.toggle('free', item.cost === 0);
      item.button.setAttribute('aria-label', `${item.option.name}, ${item.option.short} (${price})`);
    }
    if (changed.length === 0 && money === this.lastMoney) return;
    this.lastMoney = money;
    for (const { button, cost } of this.items) {
      button.classList.toggle('unaffordable', money < cost);
      button.setAttribute('aria-disabled', String(money < cost));
    }
  }
}
