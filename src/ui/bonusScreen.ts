import { t } from '../i18n';
import { el, escapeHtml } from './dom';
import { icons } from './icons';
import { button } from './menus';
import { Overlay } from './screens';

export type BonusId = 'boost' | 'supply' | 'repair';

export interface BonusView {
  id: BonusId;
  name: string;
  /** Ce que le joueur reçoit, chiffré. */
  description: string;
  available: boolean;
}

const BONUS_ICONS: Record<BonusId, string> = { boost: icons.coin, supply: icons.crate, repair: icons.base };

/**
 * Bonus contre une publicité, entre deux vagues ; le jeu est figé. La récompense
 * et l'action demandée sont écrites avant l'appui, et refuser est aussi facile
 * qu'accepter (règles AdMob des annonces avec récompense).
 */
export class BonusScreen extends Overlay {
  private readonly content: HTMLElement;

  constructor(
    parent: HTMLElement,
    private readonly onWatch: (id: BonusId) => void,
    private readonly onClose: () => void,
  ) {
    super(parent, 'overlay-bonus');
    this.content = el('div', 'menu-content');
    this.panel.append(this.content);
  }

  update(views: readonly BonusView[]): void {
    this.content.replaceChildren(
      el('h2', 'title', escapeHtml(t('bonus.title'))),
      el('p', 'tagline small', escapeHtml(t('bonus.intro'))),
    );
    for (const view of views) {
      const { name } = view;
      const card = el(
        'div',
        `bonus-card${view.available ? '' : ' locked'}`,
        `<span class="bonus-icon">${BONUS_ICONS[view.id]}</span>` +
          `<span class="upgrade-text"><strong>${escapeHtml(name)}</strong><span>${escapeHtml(view.description)}</span></span>`,
      );
      const watch = button(t('bonus.watch'), 'button-gold button-watch', () => this.onWatch(view.id), icons.video);
      watch.setAttribute('aria-label', t('bonus.watchLabel', { name }));
      watch.disabled = !view.available;
      card.append(watch);
      this.content.append(card);
    }
    this.content.append(button(t('bonus.close'), 'button-secondary button-wide', this.onClose));
  }
}
