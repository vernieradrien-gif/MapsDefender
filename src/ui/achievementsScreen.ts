import type { AchievementProgress } from '../game/achievements';
import type { AchievementConfig } from '../config';
import { formatNumber, t } from '../i18n';
import { el, escapeHtml } from './dom';
import { achievementIcon, icons, robotIcon, towerIcon } from './icons';
import { button } from './menus';
import { Overlay } from './screens';

export const achievementName = (a: AchievementConfig) => t(`achievement.${a.id}.name`);
export const achievementDescription = (a: AchievementConfig) =>
  t(`achievement.stat.${a.stat}${a.goal === 1 ? '.one' : ''}`, { goal: formatNumber(a.goal) });

/** Liste des succès : ce qu'il reste à faire, l'avancement et la récompense, toujours visibles. */
export class AchievementsScreen extends Overlay {
  private readonly content: HTMLElement;

  constructor(
    parent: HTMLElement,
    private readonly onBack: () => void,
  ) {
    super(parent, 'overlay-menu');
    this.content = el('div', 'menu-content');
    this.panel.append(this.content);
  }

  update(list: readonly AchievementProgress[]): void {
    const done = list.filter((a) => a.done).length;
    this.content.replaceChildren(
      el('h2', 'title', escapeHtml(t('achievements.title'))),
      el('p', 'tagline small', escapeHtml(t('achievements.count', { done, total: list.length }))),
    );
    const items = el('ul', 'achievement-list');
    for (const { config, done: unlocked, value } of list) {
      const percent = Math.floor((value / config.goal) * 100);
      const state = unlocked
        ? `<span class="achievement-done">${escapeHtml(t('achievements.done'))}</span>`
        : `<span class="achievement-bar" aria-hidden="true"><i style="width:${percent}%"></i></span>` +
          `<small>${escapeHtml(t('achievements.progress', { value: formatNumber(value), goal: formatNumber(config.goal) }))}</small>`;
      items.append(
        el(
          'li',
          `achievement${unlocked ? ' done' : ''}`,
          `<span class="achievement-icon">${achievementIcon(config.stat, unlocked)}</span>` +
            `<span class="achievement-text"><strong>${escapeHtml(achievementName(config))}</strong>` +
            `<span>${escapeHtml(achievementDescription(config))}</span>${state}</span>` +
            `<span class="achievement-gems">${unlocked ? icons.check : `${icons.gem}+${config.gems}`}</span>`,
        ),
      );
    }
    this.content.append(items);
    const back = button(t('menu.back'), 'button-secondary menu-back', this.onBack);
    this.content.append(back);
  }
}

/** Annonce d'un succès pendant la partie : une à la fois, sans rien bloquer. */
export class AchievementBanner {
  private readonly root: HTMLElement;
  private readonly queue: { icon: string; kicker: string; name: string; gems: number; detail?: string }[] = [];
  private showing = false;

  constructor(parent: HTMLElement) {
    this.root = el('div', 'achievement-banner');
    this.root.setAttribute('role', 'status');
    this.root.setAttribute('aria-live', 'polite');
    parent.append(this.root);
  }

  push(achievements: readonly AchievementConfig[]): void {
    this.queue.push(
      ...achievements.map((a) => ({ icon: achievementIcon(a.stat, true), kicker: t('achievements.unlocked'), name: achievementName(a), gems: a.gems })),
    );
    if (!this.showing) this.next();
  }

  /** Nouveau dispositif : annoncé avant les succès en attente. */
  pushTower(id: string): void {
    this.queue.unshift({ icon: towerIcon(id), kicker: t('towers.unlocked'), name: t(`tower.${id}.name`), gems: 0 });
    if (!this.showing) this.next();
  }

  /** Robot vu pour la première fois : son nom et ce qu'il faut savoir de lui. */
  pushRobot(id: string): void {
    this.queue.unshift({ icon: robotIcon(id), kicker: t('bestiary.new'), name: t(`enemy.${id}.name`), gems: 0, detail: t(`enemy.${id}.tip`) });
    if (!this.showing) this.next();
  }

  /** Écran de fin : il liste déjà les succès de la partie. */
  clear(): void {
    this.queue.length = 0;
    this.root.classList.remove('visible');
  }

  private next(): void {
    const a = this.queue.shift();
    this.showing = a !== undefined;
    if (!a) return;
    this.root.innerHTML =
      `<span class="achievement-icon">${a.icon}</span>` +
      `<span class="achievement-text"><small>${escapeHtml(a.kicker)}</small>` +
      `<strong>${escapeHtml(a.name)}</strong>${a.detail ? `<small class="banner-detail">${escapeHtml(a.detail)}</small>` : ''}</span>` +
      (a.gems > 0 ? `<span class="achievement-gems">${icons.gem}+${a.gems}</span>` : '');
    this.root.classList.add('visible');
    setTimeout(() => {
      this.root.classList.remove('visible');
      setTimeout(() => this.next(), 300);
    }, a.detail ? 4200 : 2800);
  }
}
