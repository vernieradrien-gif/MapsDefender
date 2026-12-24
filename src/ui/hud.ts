import type { Game } from '../game/game';
import { formatNumber, t } from '../i18n';
import { el, escapeHtml, setText } from './dom';
import { icons, robotIcon } from './icons';

export interface HudHandlers {
  onNextWave(): void;
  onSpeed(): void;
  onPause(): void;
  onZoomIn(): void;
  onZoomOut(): void;
  /** Bonus contre une pub, entre deux vagues seulement. */
  onBonus(): void;
  /** Déplacer la base sur un autre bâtiment (avant la première vague). */
  onMoveBase(): void;
}

/** Barre haute (crédits, PV de la base, vague, pause) et barre basse (vague suivante, vitesse). */
export class Hud {
  readonly top: HTMLElement;
  readonly bottom: HTMLElement;
  /** Boutons de zoom (une main). */
  readonly zoom: HTMLElement;
  private readonly zoomOut: HTMLButtonElement;
  private readonly bonus: HTMLButtonElement;
  /** Rappel de la vague aux crédits doublés. */
  private readonly boosted: HTMLElement;
  private readonly moveBase: HTMLButtonElement;
  private readonly money: HTMLElement;
  private readonly hp: HTMLElement;
  private readonly hpStat: HTMLElement;
  private readonly wave: HTMLElement;
  private readonly waveButton: HTMLButtonElement;
  private readonly waveLabel: HTMLElement;
  private readonly speedLabel: HTMLElement;
  /** Robots de la vague suivante ; refait seulement quand la vague change. */
  private readonly preview: HTMLElement;
  private previewKey = '';

  constructor(parent: HTMLElement, handlers: HudHandlers) {
    this.top = el('header', 'hud hud-top');
    const stat = (cls: string, icon: string, label: string) => {
      const node = el('div', `stat ${cls}`, icon);
      node.setAttribute('aria-label', label);
      node.title = label;
      const value = el('span', 'stat-value');
      node.append(value);
      this.top.append(node);
      return { node, value };
    };
    this.money = stat('stat-money', icons.coin, t('hud.money')).value;
    const hp = stat('stat-hp', icons.base, t('hud.base'));
    this.hp = hp.value;
    this.hpStat = hp.node;
    this.wave = stat('stat-wave', icons.flag, t('hud.wave')).value;

    const pause = el('button', 'icon-button', icons.pause);
    pause.type = 'button';
    pause.setAttribute('aria-label', t('hud.pause'));
    pause.addEventListener('click', handlers.onPause);
    this.top.append(pause);

    this.bottom = el('footer', 'hud hud-bottom');
    this.waveButton = el('button', 'button button-primary button-wave', icons.next);
    this.waveButton.type = 'button';
    this.waveLabel = el('span');
    this.waveButton.append(this.waveLabel);
    this.waveButton.addEventListener('click', handlers.onNextWave);

    const speed = el('button', 'button button-speed', icons.speed);
    speed.type = 'button';
    speed.setAttribute('aria-label', t('hud.speed'));
    this.speedLabel = el('span');
    speed.append(this.speedLabel);
    speed.addEventListener('click', handlers.onSpeed);

    this.preview = el('div', 'wave-preview');
    this.bottom.append(this.preview, this.waveButton, speed);

    this.bonus = el('button', 'boost-button hidden', icons.gift);
    this.bonus.type = 'button';
    this.bonus.append(el('span', '', t('hud.bonus')), el('span', 'ad-tag', t('ad.tag')));
    this.bonus.addEventListener('click', handlers.onBonus);
    this.boosted = el('div', 'boost-chip hidden', icons.coin);
    this.boosted.append(el('span'));
    const left = el('div', 'hud-left');

    // Avant la première vague : déplacer la base sur un autre bâtiment.
    this.moveBase = el('button', 'move-base-button hidden', icons.base);
    this.moveBase.type = 'button';
    this.moveBase.append(el('span', '', t('hud.moveBase')));
    this.moveBase.addEventListener('click', handlers.onMoveBase);

    this.zoom = el('div', 'zoom-controls');
    const zoomButton = (icon: string, label: string, onClick: () => void) => {
      const b = el('button', 'icon-button zoom-button', icon);
      b.type = 'button';
      b.setAttribute('aria-label', label);
      b.addEventListener('click', onClick);
      this.zoom.append(b);
      return b;
    };
    zoomButton(icons.zoomIn, t('hud.zoomIn'), handlers.onZoomIn);
    this.zoomOut = zoomButton(icons.zoomOut, t('hud.zoomOut'), handlers.onZoomOut);
    left.append(this.moveBase, this.bonus, this.boosted);
    parent.append(this.top, this.bottom, this.zoom, left);
  }

  /** Le bouton « − » est inactif quand toute la carte est déjà visible. */
  setZoom(zoom: number): void {
    const atMin = zoom <= 1.001;
    if (this.zoomOut.disabled !== atMin) this.zoomOut.disabled = atMin;
  }

  /** Étape du tutoriel : le bouton de vague attire l'œil. */
  setWaveHint(on: boolean): void {
    this.waveButton.classList.toggle('hint', on);
  }

  /** Ce qui arrive ensuite : chaque robot et son nombre, le boss mis en avant. */
  private updatePreview(game: Game): void {
    const key = `${game.map.id}|${game.mode}|${game.wavesLaunched}|${game.endless}|${game.canCallNextWave()}`;
    if (key === this.previewKey) return;
    this.previewKey = key;
    const boss = new Set(game.config.enemies.filter((e) => e.boss).map((e) => e.id));
    const next = [...game.nextWave()];
    this.preview.innerHTML =
      next.length === 0
        ? `<span>${escapeHtml(t('hud.noNext'))}</span>`
        : `<span>${escapeHtml(t('hud.next', { wave: game.wavesLaunched + 1 }))}</span>` +
          next
            .sort(([a], [b]) => Number(boss.has(b)) - Number(boss.has(a)))
            .map(([id, n]) => {
              const name = escapeHtml(t(`enemy.${id}.name`));
              return `<span class="wave-robot${boss.has(id) ? ' boss' : ''}" title="${name}" role="img" aria-label="${name} ×${n}">${robotIcon(id)}${boss.has(id) ? name : `×${n}`}</span>`;
            })
            .join('');
  }

  update(game: Game, speed: number): void {
    this.updatePreview(game);
    setText(this.money, formatNumber(game.money));
    setText(this.hp, String(game.baseHp));
    this.hpStat.classList.toggle('stat-danger', game.baseHp <= game.baseMaxHp * 0.25);
    setText(this.wave, game.endless ? t('hud.waveEndless', { current: game.wavesLaunched }) : t('hud.waveValue', { current: game.wavesLaunched, total: game.totalWaves }));

    const canCall = game.canCallNextWave();
    let label: string;
    if (canCall) {
      label = t('hud.nextWaveIn', { seconds: Math.max(0, Math.ceil(game.nextWaveCountdown ?? 0)) });
    } else if (!game.endless && game.wavesLaunched >= game.totalWaves) {
      label = t('hud.lastWave');
    } else {
      label = t('hud.waveInProgress', { current: game.wavesLaunched });
    }
    setText(this.waveLabel, label);
    if (this.waveButton.disabled === canCall) this.waveButton.disabled = !canCall;
    setText(this.speedLabel, t('hud.speedValue', { speed }));

    // Bonus : proposés entre deux vagues ; rappel de la vague aux crédits doublés.
    const boosted = game.boostedWave !== null && game.boostedWave >= game.wavesLaunched ? game.boostedWave : null;
    this.bonus.classList.toggle('hidden', !(game.canBoost() || game.canSupply() || game.canRepair()));
    this.boosted.classList.toggle('hidden', boosted === null);
    if (boosted !== null) setText(this.boosted.lastElementChild as HTMLElement, t('hud.boostActive', { wave: boosted }));
    this.moveBase.classList.toggle('hidden', !(game.phase === 'running' && game.mode === 'classic' && game.wavesLaunched === 0));
  }
}
