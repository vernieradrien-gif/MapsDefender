import type { AchievementConfig } from '../config';
import { formatNumber, t } from '../i18n';
import { el, escapeHtml } from './dom';
import { achievementIcon, icons, mascots, towerIcon } from './icons';

/** Étoiles pleines et vides. */
export const starRow = (won: number, total: number) =>
  `<span class="star-row" role="img" aria-label="${escapeHtml(t('home.starsOf', { won, total }))}">${Array.from({ length: total }, (_, i) => (i < won ? icons.star : icons.starEmpty)).join('')}</span>`;

/** Écran superposé (accueil, pause, fin de partie). */
export class Overlay {
  readonly root: HTMLElement;
  protected readonly panel: HTMLElement;

  constructor(parent: HTMLElement, className: string) {
    this.root = el('div', `overlay hidden ${className}`);
    this.panel = el('div', 'panel');
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-modal', 'true');
    this.panel.tabIndex = -1;
    this.root.append(this.panel);
    parent.append(this.root);
  }

  get visible(): boolean {
    return !this.root.classList.contains('hidden');
  }

  show(): void {
    const wasHidden = !this.visible;
    this.root.classList.remove('hidden');
    // Le lecteur d'écran et le clavier entrent dans l'écran ouvert, en haut.
    if (wasHidden) {
      this.panel.scrollTop = 0;
      this.panel.focus({ preventScroll: true });
    }
  }

  hide(): void {
    this.root.classList.add('hidden');
  }

  protected button(label: string, className: string, onClick: () => void): HTMLButtonElement {
    const button = el('button', `button ${className}`);
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', onClick);
    return button;
  }
}

/** Délai (ms) pour confirmer une action qui efface quelque chose. */
const CONFIRM_MS = 3500;

/** Action irréversible : le premier appui demande confirmation, le second (dans les 3,5 s) agit. */
export function armConfirm(node: HTMLButtonElement, confirmLabel: string, onConfirm: () => void): void {
  const label = node.querySelector('span') ?? node;
  const initial = label.textContent ?? '';
  let timer: ReturnType<typeof setTimeout> | null = null;
  const disarm = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    label.textContent = initial;
    node.classList.remove('armed');
  };
  node.addEventListener('click', () => {
    if (timer) {
      disarm();
      onConfirm();
      return;
    }
    label.textContent = confirmLabel;
    node.classList.add('armed');
    timer = setTimeout(disarm, CONFIRM_MS);
  });
}

export class PauseScreen extends Overlay {
  private readonly moveBase: HTMLButtonElement;

  constructor(
    parent: HTMLElement,
    onResume: () => void,
    onRestart: () => void,
    onMoveBase: () => void,
    onHome: () => void,
  ) {
    super(parent, 'overlay-pause');
    const restart = this.button(t('pause.restart'), 'button-secondary button-wide', () => {});
    armConfirm(restart, t('pause.restartConfirm'), onRestart);
    this.moveBase = this.button(t('pause.moveBase'), 'button-secondary button-wide', onMoveBase);
    this.panel.append(
      el('h2', 'title', escapeHtml(t('pause.title'))),
      this.button(t('pause.resume'), 'button-primary button-large button-wide', onResume),
      this.button(t('pause.home'), 'button-secondary button-wide', onHome),
      el('p', 'tagline small', escapeHtml(t('pause.saved'))),
      restart,
      this.moveBase,
    );
  }

  /** La base d'une carrière ne se déplace pas : les étapes suivantes en dépendent. */
  setCanMoveBase(can: boolean): void {
    this.moveBase.classList.toggle('hidden', !can);
  }
}

/** Succès détaillés sur l'écran de fin ; au-delà, « et n autres ». */
const MAX_END_ACHIEVEMENTS = 2;

/** Suite proposée : rejouer, continuer sans fin, étape suivante d'une carrière. */
export type EndNext = 'replay' | 'endless' | 'nextStage' | 'retryStage' | 'career';

export interface EndResult {
  title: string;
  subtitle: string;
  /** Actions après la partie : la première est la principale. */
  next: EndNext[];
  /** Vague affichée (« 12/30 », « 34 »). */
  waveText: string;
  /** Étoiles de la partie sur cette carte et cette difficulté, ou null (carrière). */
  stars: { won: number; total: number; difficulty: string } | null;
  /** Dispositifs débloqués pendant la partie. */
  towers: { id: string; name: string }[];
  victory: boolean;
  score: number;
  kills: number;
  baseHp: number;
  /** Gemmes gagnées par cette partie (doublées si la pub a été regardée). */
  gems: number;
  /** « Continuer » est proposé (défaite, une fois par partie). */
  canRevive: boolean;
  /** « Doubler les gemmes » est proposé (une fois par partie). */
  canDouble: boolean;
  /** PV rendus par « Continuer », multiplicateur de « Doubler ». */
  reviveHp: number;
  gemsFactor: number;
  /** Record battu sur cette carte. */
  newRecord: boolean;
  /** Succès débloqués pendant la partie. */
  achievements: { name: string; config: AchievementConfig }[];
}

export interface EndHandlers {
  onNext(action: EndNext): void;
  onHome(): void;
  onRevive(): void;
  onDouble(): void;
  onShare(): void;
}

export class EndScreen extends Overlay {
  private readonly content: HTMLElement;
  private readonly actions: HTMLElement;

  constructor(
    parent: HTMLElement,
    private readonly handlers: EndHandlers,
  ) {
    super(parent, 'overlay-end');
    this.content = el('div');
    this.actions = el('div', 'end-actions');
    this.panel.append(this.content, this.actions);
  }

  showResult(r: EndResult): void {
    const row = (label: string, value: string | number) =>
      `<div class="end-row"><span>${escapeHtml(label)}</span><strong>${escapeHtml(String(value))}</strong></div>`;
    // Les plus gros succès seulement : les boutons doivent rester visibles sans défiler.
    const ranked = [...r.achievements].sort((a, b) => b.config.gems - a.config.gems);
    const shown = ranked.length > MAX_END_ACHIEVEMENTS + 1 ? ranked.slice(0, MAX_END_ACHIEVEMENTS) : ranked;
    const others = ranked.length - shown.length;
    this.root.classList.toggle('victory', r.victory);
    this.root.classList.toggle('defeat', !r.victory);
    this.content.innerHTML =
      `<div class="mascots">${r.victory ? icons.base.replace('<svg', '<svg class="end-base"') : mascots().join('')}</div>` +
      `<h2 class="title">${escapeHtml(r.title)}</h2>` +
      `<p class="tagline">${escapeHtml(r.subtitle)}</p>` +
      (r.stars ? `<div class="end-stars">${starRow(r.stars.won, r.stars.total)}<small>${escapeHtml(r.stars.difficulty)}</small></div>` : '') +
      `<div class="end-score"><span>${escapeHtml(t('end.score'))}</span><strong>${formatNumber(r.score)}</strong>` +
      (r.newRecord ? `<em class="end-record">${escapeHtml(t('end.newRecord'))}</em>` : '') +
      '</div>' +
      row(t('end.wave'), r.waveText) +
      row(t('end.kills'), formatNumber(r.kills)) +
      (r.victory ? row(t('end.baseHp'), r.baseHp) : '') +
      (r.towers.length > 0
        ? `<div class="end-tower"><span>${escapeHtml(t(r.towers.length > 1 ? 'towers.unlockedMany' : 'towers.unlocked'))}</span>` +
          r.towers
            .map(({ id, name }) => (r.towers.length > 2 ? `<span role="img" aria-label="${escapeHtml(name)}">${towerIcon(id)}</span>` : `${towerIcon(id)}<strong>${escapeHtml(name)}</strong>`))
            .join('') +
          '</div>'
        : '') +
      `<div class="end-gems">${icons.gem}<strong>${escapeHtml(t('end.gems', { gems: r.gems }))}</strong></div>` +
      (r.achievements.length > 0
        ? `<ul class="end-achievements">${shown
            .map((a) => `<li>${achievementIcon(a.config.stat, true)}<span>${escapeHtml(a.name)}</span><strong>${icons.gem}+${a.config.gems}</strong></li>`)
            .join('')}${others > 0 ? `<li class="end-more">${escapeHtml(t('end.moreAchievements', { count: others }))}</li>` : ''}</ul>`
        : '');
    const h = this.handlers;
    this.actions.replaceChildren();
    if (r.canRevive) this.actions.append(this.adButton(t('end.revive', { hp: r.reviveHp }), 'button-primary button-large', h.onRevive));
    if (r.canDouble && r.gems > 0) this.actions.append(this.adButton(t('end.double', { factor: r.gemsFactor }), 'button-gold', h.onDouble));
    r.next.forEach((action, i) =>
      this.actions.append(
        this.button(t(`end.${action}`), i === 0 && !r.canRevive ? 'button-primary button-large' : 'button-secondary', () => h.onNext(action)),
      ),
    );
    const links = el('div', 'menu-row');
    links.append(this.button(t('end.home'), 'button-secondary', h.onHome), this.button(t('end.share'), 'button-secondary', h.onShare));
    this.actions.append(links);
    this.show();
  }

  /** Bouton qui lance une pub récompensée (mention « pub » visible). */
  private adButton(label: string, className: string, onClick: () => void): HTMLButtonElement {
    const b = this.button('', className, onClick);
    b.append(el('span', '', escapeHtml(label)), el('span', 'ad-tag', `${icons.video}${escapeHtml(t('ad.tag'))}`));
    return b;
  }
}

export class ErrorScreen extends Overlay {
  private readonly message: HTMLElement;

  constructor(parent: HTMLElement) {
    super(parent, 'overlay-error');
    this.message = el('pre', 'error-message');
    this.panel.append(
      el('h2', 'title', escapeHtml(t('error.title'))),
      this.message,
      this.button(t('error.reload'), 'button-primary', () => location.reload()),
    );
  }

  showError(text: string): void {
    this.message.textContent = text;
    this.show();
  }
}

/** Message bref en haut de l'écran. */
export class Toast {
  private readonly root: HTMLElement;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(parent: HTMLElement) {
    this.root = el('div', 'toast');
    this.root.setAttribute('role', 'status');
    this.root.setAttribute('aria-live', 'polite');
    parent.append(this.root);
  }

  show(text: string, durationMs = 1600): void {
    this.root.textContent = text;
    this.root.classList.add('visible');
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.root.classList.remove('visible'), durationMs);
  }

  hide(): void {
    if (this.timer) clearTimeout(this.timer);
    this.root.classList.remove('visible');
  }
}
