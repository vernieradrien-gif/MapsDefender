import { t } from '../i18n';
import { el, escapeHtml } from './dom';
import { icons } from './icons';
import { button } from './menus';
import { armConfirm, Overlay } from './screens';

// Écran « Carrière » : les quartiers commencés, leurs étapes (de plus en plus
// grandes) et « Nouvelle carrière ».

export interface CareerView {
  id: string;
  name: string;
  detail: string;
  radii: readonly number[];
  /** Étape à jouer (à partir de 0) ; égale au nombre d'étapes si la carrière est terminée. */
  stage: number;
  /** Dispositifs gardés, et renfort de crédits après des échecs. */
  towers: number;
  help: number;
}

export interface CareerHandlers {
  onContinue(id: string): void;
  onDelete(id: string): void;
  onNew(): void;
  onBack(): void;
}

/** Frise des étapes : des carrés de plus en plus grands, cochés une fois réussis. */
export function stageTrack(radii: readonly number[], stage: number): HTMLElement {
  const list = el('ol', 'stage-track');
  const label = stage >= radii.length ? t('career.done') : t('career.stage', { stage: stage + 1, total: radii.length, radius: radii[stage]! });
  list.setAttribute('role', 'img');
  list.setAttribute('aria-label', label);
  radii.forEach((radius, i) => {
    const state = i < stage ? 'done' : i === stage ? 'current' : 'todo';
    const size = 14 + (i / Math.max(1, radii.length - 1)) * 18;
    list.append(
      el(
        'li',
        `stage ${state}`,
        `<span class="stage-box" style="width:${size}px;height:${size}px">${i < stage ? icons.check : ''}</span>` +
          `<small>${escapeHtml(t('place.radiusOption', { radius }))}</small>`,
      ),
    );
  });
  return list;
}

export class CareerScreen extends Overlay {
  private readonly content: HTMLElement;

  constructor(
    parent: HTMLElement,
    private readonly handlers: CareerHandlers,
  ) {
    super(parent, 'overlay-menu');
    this.content = el('div', 'menu-content');
    this.panel.append(this.content);
  }

  update(careers: readonly CareerView[], max: number): void {
    const h = this.handlers;
    this.content.replaceChildren(
      el('h2', 'title', escapeHtml(t('career.title'))),
      el('p', 'tagline small', escapeHtml(t('career.intro'))),
    );
    for (const c of careers) {
      const done = c.stage >= c.radii.length;
      const card = el('section', 'career-card', `<strong>${escapeHtml(c.name)}</strong>${c.detail ? `<span>${escapeHtml(c.detail)}</span>` : ''}`);
      card.append(
        stageTrack(c.radii, c.stage),
        el(
          'p',
          'career-state',
          escapeHtml(done ? t('career.done') : t('career.stage', { stage: c.stage + 1, total: c.radii.length, radius: c.radii[c.stage]! })) +
            (c.towers > 0 && !done ? `<small>${escapeHtml(t('career.towers', { count: c.towers }))}</small>` : '') +
            (c.help > 0 && !done ? `<small>${escapeHtml(t('career.help', { money: c.help }))}</small>` : ''),
        ),
      );
      const remove = button(t('career.delete'), 'button-secondary', () => {});
      armConfirm(remove, t('career.deleteConfirm'), () => h.onDelete(c.id));
      const row = el('div', 'menu-row');
      row.append(remove);
      if (!done) row.append(button(t(c.stage === 0 && c.help === 0 ? 'career.start' : 'career.continue'), 'button-primary', () => h.onContinue(c.id), icons.play));
      card.append(row);
      this.content.append(card);
    }
    const full = careers.length >= max;
    const fresh = button(t('career.new'), `${careers.length === 0 ? 'button-primary button-large' : 'button-secondary'} button-wide`, h.onNew, icons.pin);
    fresh.disabled = full;
    this.content.append(fresh);
    if (full) this.content.append(el('p', 'tagline small', escapeHtml(t('career.full', { max }))));
    this.content.append(button(t('menu.back'), 'button-secondary menu-back', h.onBack));
  }
}
