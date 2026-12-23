import type { BuyCheck } from '../game/progression';
import { formatNumber, t } from '../i18n';
import type { MapRecord } from '../storage/progress';
import { el, escapeHtml } from './dom';
import { icons, towerIcon, viruses } from './icons';
import { armConfirm, Overlay, starRow } from './screens';

// Écrans de menu (§ 5) : accueil, améliorations permanentes, paramètres, aide.

export interface MapChoice {
  id: string;
  name: string;
  /** Ligne d'information (lieu réel, démo). */
  detail: string;
  record: MapRecord | null;
  /** Étoiles gagnées et à gagner (toutes difficultés). */
  stars: { won: number; total: number };
}

export interface DifficultyChoice {
  id: string;
  name: string;
  /** Étoiles gagnées à cette difficulté, sur `total`. */
  stars: number;
  total: number;
  open: boolean;
}

export interface HomeInfo {
  maps: MapChoice[];
  selectedMapId: string;
  difficulties: DifficultyChoice[];
  difficulty: string;
  /** Explication sous le choix (difficulté fermée, multiplicateur de gemmes). */
  difficultyNote: string;
  /** Carrière la plus récente en cours, ou null. */
  career: { name: string; stage: number; total: number } | null;
  gems: number;
  /** Gemmes offertes contre une pub : nombre de fois restantes aujourd'hui. */
  daily: { gems: number; left: number };
  achievements: { done: number; total: number };
  /** Le joueur a déjà joué : l'accroche laisse la place. */
  returning: boolean;
  /** Partie sauvegardée à reprendre, ou null. */
  saved: { mapName: string; wave: number } | null;
  debugMoney: number | null;
  /** La carte réelle est invalide : la démo la remplace. */
  fallback: boolean;
}

export interface HomeHandlers {
  onPlay(): void;
  onResume(): void;
  onSelectMap(id: string): void;
  /** Écran de choix d'un autre lieu (adresse, position). */
  onOtherPlace(): void;
  onDifficulty(id: string): void;
  onCareer(): void;
  onUpgrades(): void;
  onAchievements(): void;
  onDailyGems(): void;
  onSettings(): void;
  onHelp(): void;
}

const gemsBadge = (gems: number) =>
  `<span class="gems">${icons.gem}<strong>${formatNumber(gems)}</strong><span class="sr-only">${escapeHtml(t('home.gems'))}</span></span>`;

export function button(label: string, className: string, onClick: () => void, html = ''): HTMLButtonElement {
  const b = el('button', `button ${className}`, `${html}<span>${escapeHtml(label)}</span>`);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

/** Liste de cartes à choisir (accueil, cartes enregistrées). */
export function mapList(maps: readonly MapChoice[], selectedId: string, onSelect: (id: string) => void): HTMLElement {
  const list = el('div', 'home-maps');
  list.setAttribute('role', 'radiogroup');
  list.setAttribute('aria-label', t('home.chooseMap'));
  for (const map of maps) {
    const selected = map.id === selectedId;
    const record = map.record
      ? t('home.record', { wave: map.record.bestWave, score: formatNumber(map.record.bestScore) })
      : t('home.noRecord');
    const card = el(
      'button',
      `map-card${selected ? ' selected' : ''}`,
      `<strong>${escapeHtml(map.name)}</strong>${map.detail ? `<span>${escapeHtml(map.detail)}</span>` : ''}<small>${escapeHtml(record)}</small>` +
        (map.stars.won > 0
          ? `<span class="map-stars">${icons.star}${map.stars.won}/${map.stars.total}<span class="sr-only">${escapeHtml(t('home.stars'))}</span></span>`
          : ''),
    );
    card.type = 'button';
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', String(selected));
    card.addEventListener('click', () => onSelect(map.id));
    list.append(card);
  }
  return list;
}

/** Choix de la difficulté sur la carte choisie ; les difficultés fermées restent touchables pour dire comment les ouvrir. */
function difficultyRow(info: HomeInfo, onPick: (id: string) => void): HTMLElement {
  const row = el('div', 'radius-row difficulty-row');
  row.setAttribute('role', 'radiogroup');
  row.setAttribute('aria-label', t('home.difficulty'));
  for (const d of info.difficulties) {
    const selected = d.id === info.difficulty;
    const option = button(d.name, `radius-option${selected ? ' selected' : ''}${d.open ? '' : ' closed'}`, () => onPick(d.id), d.open ? '' : icons.lock);
    if (d.open) option.insertAdjacentHTML('beforeend', starRow(d.stars, d.total));
    option.setAttribute('role', 'radio');
    option.setAttribute('aria-checked', String(selected));
    option.setAttribute('aria-disabled', String(!d.open));
    row.append(option);
  }
  return row;
}

export class HomeScreen extends Overlay {
  private readonly content: HTMLElement;

  constructor(
    parent: HTMLElement,
    private readonly handlers: HomeHandlers,
  ) {
    super(parent, 'overlay-start overlay-home');
    this.content = el('div', 'menu-content');
    this.panel.append(this.content);
  }

  update(info: HomeInfo): void {
    const h = this.handlers;
    this.content.replaceChildren();
    const header = el('div', 'home-header');
    if (info.daily.left > 0) {
      const daily = button(t('home.daily', { gems: info.daily.gems }), 'button-gold button-daily', h.onDailyGems, icons.gem);
      daily.append(el('span', 'ad-tag', `${icons.video}${escapeHtml(t('ad.tag'))}`));
      daily.setAttribute('aria-label', t('home.dailyLabel', { gems: info.daily.gems, left: info.daily.left }));
      header.append(daily);
    }
    header.insertAdjacentHTML('beforeend', gemsBadge(info.gems));
    this.content.append(
      header,
      el('div', 'mascots', viruses.map((m, i) => `<span class="mascot mascot-${i}">${m}</span>`).join('')),
      el('h1', 'title', escapeHtml(t('app.title'))),
    );
    if (!info.returning) this.content.append(el('p', 'tagline', escapeHtml(t('app.tagline'))));
    if (info.fallback) this.content.append(el('p', 'fallback-note', escapeHtml(t('start.fallback'))));

    this.content.append(
      mapList(info.maps, info.selectedMapId, h.onSelectMap),
      button(t('home.otherPlace'), 'button-secondary button-place', h.onOtherPlace, icons.pin),
      difficultyRow(info, h.onDifficulty),
      el('p', 'difficulty-note', escapeHtml(info.difficultyNote)),
    );
    const career = button(t('home.career'), 'button-secondary button-wide button-career', h.onCareer, icons.expand);
    career.append(el('small', '', escapeHtml(info.career ? t('home.careerDetail', info.career) : t('home.careerIntro'))));

    if (info.debugMoney !== null) {
      this.content.append(el('p', 'debug-note', escapeHtml(t('start.debug', { money: info.debugMoney }))));
    }
    if (info.saved) {
      const resume = button(t('home.resume'), 'button-primary button-large button-wide button-resume', h.onResume);
      resume.append(el('small', '', escapeHtml(t('home.resumeDetail', { map: info.saved.mapName, wave: info.saved.wave }))));
      // Nouvelle partie : la partie sauvegardée est perdue, on demande confirmation.
      const fresh = button(t('home.newGame'), 'button-secondary button-wide', () => {});
      armConfirm(fresh, t('home.newGameConfirm'), h.onPlay);
      this.content.append(resume, fresh);
    } else {
      this.content.append(button(t('start.play'), 'button-primary button-large button-wide', h.onPlay, icons.play));
    }
    this.content.append(career);
    const row = el('div', 'menu-row menu-row-icons');
    const { done, total } = info.achievements;
    row.append(
      button(t('home.achievements', { done, total }), 'button-secondary', h.onAchievements, icons.trophy),
      button(t('home.upgrades'), 'button-secondary', h.onUpgrades, icons.gem),
      button(t('home.settings'), 'button-secondary', h.onSettings, icons.gear),
      button(t('home.help'), 'button-secondary', h.onHelp, icons.help),
    );
    this.content.append(row, el('p', 'attribution', escapeHtml(t('start.attribution'))));
  }
}

export interface UpgradeView {
  id: string;
  name: string;
  description: string;
  level: number;
  maxLevel: number;
  cost: number | null;
  state: BuyCheck;
  /** Prérequis non atteint (texte), sinon null. */
  requires: string | null;
}

/** Dispositif à débloquer (ou déjà débloqué). */
export interface TowerUnlockView {
  id: string;
  name: string;
  role: string;
  /** Condition et avancement ; null si le dispositif est disponible. */
  goal: { text: string; value: number; goal: number } | null;
}

/** Carte d'un dispositif : son rôle, puis ce qu'il reste à faire pour l'avoir. */
function towerUnlockCard(tower: TowerUnlockView): HTMLElement {
  const g = tower.goal;
  return el(
    'div',
    `upgrade-card tower-unlock${g ? ' locked' : ''}`,
    `${towerIcon(tower.id)}<div class="upgrade-text"><strong>${escapeHtml(tower.name)}</strong><span>${escapeHtml(tower.role)}</span>` +
      (g
        ? `<small>${escapeHtml(g.text)}</small><span class="achievement-bar" aria-hidden="true"><i style="width:${Math.floor((g.value / g.goal) * 100)}%"></i></span>` +
          `<small>${escapeHtml(t('achievements.progress', { value: g.value, goal: g.goal }))}</small>`
        : `<span class="achievement-done">${escapeHtml(t('towers.available'))}</span>`) +
      `</div>${g ? `<span class="tower-lock">${icons.lock}</span>` : icons.check}`,
  );
}

export class UpgradesScreen extends Overlay {
  private readonly content: HTMLElement;

  constructor(
    parent: HTMLElement,
    private readonly handlers: { onBuy(id: string): void; onBack(): void },
  ) {
    super(parent, 'overlay-menu');
    this.content = el('div', 'menu-content');
    this.panel.append(this.content);
  }

  update(gems: number, upgrades: UpgradeView[], towers: TowerUnlockView[]): void {
    this.content.replaceChildren(
      el('div', 'home-header', gemsBadge(gems)),
      el('h2', 'title', escapeHtml(t('upgrades.title'))),
      el('p', 'tagline small', escapeHtml(t('upgrades.intro'))),
    );
    for (const u of upgrades) {
      const card = el('div', `upgrade-card${u.state === 'locked' ? ' locked' : ''}`);
      const pips = Array.from({ length: u.maxLevel }, (_, i) => `<i class="${i < u.level ? 'on' : ''}"></i>`).join('');
      card.append(
        el(
          'div',
          'upgrade-text',
          `<strong>${escapeHtml(u.name)}</strong><span>${escapeHtml(u.description)}</span>` +
            `<span class="upgrade-pips" aria-label="${escapeHtml(t('tower.level', { level: u.level, max: u.maxLevel }))}">${pips}</span>` +
            (u.requires ? `<small>${escapeHtml(u.requires)}</small>` : ''),
        ),
      );
      const label = u.state === 'max' ? t('upgrades.max') : t('upgrades.buy', { cost: u.cost ?? 0 });
      const buy = button(label, 'button-primary button-buy', () => this.handlers.onBuy(u.id), u.state === 'max' ? '' : icons.gem);
      buy.disabled = u.state !== 'ok';
      card.append(buy);
      this.content.append(card);
    }
    this.content.append(
      el('h3', 'menu-subtitle', escapeHtml(t('towers.title'))),
      el('p', 'tagline small', escapeHtml(t('towers.intro'))),
      ...towers.map(towerUnlockCard),
    );
    this.content.append(button(t('menu.back'), 'button-secondary menu-back', this.handlers.onBack));
  }
}

export interface SettingsHandlers {
  onExport(): string;
  /** Renvoie vrai si le code a été accepté. */
  onImport(code: string): boolean;
  onReset(): void;
  /** Réglages des sons et des vibrations. */
  toggles(): { sound: boolean; vibration: boolean };
  onToggle(id: 'sound' | 'vibration', on: boolean): void;
  /** Adresse de la politique de confidentialité. */
  privacyUrl: string;
  /** Choix publicitaires (RGPD), seulement sur l'appli Android. */
  onPrivacyOptions: (() => void) | null;
  onBack(): void;
}

export class SettingsScreen extends Overlay {
  private readonly content: HTMLElement;

  constructor(
    parent: HTMLElement,
    private readonly handlers: SettingsHandlers,
    private readonly version: string,
  ) {
    super(parent, 'overlay-menu');
    this.content = el('div', 'menu-content');
    this.panel.append(this.content);
  }

  override show(): void {
    this.render();
    super.show();
  }

  private render(): void {
    const h = this.handlers;
    const status = el('p', 'settings-status');
    status.setAttribute('role', 'status');
    const code = el('textarea', 'settings-code');
    code.rows = 3;
    code.setAttribute('aria-label', t('settings.codeLabel'));
    code.placeholder = t('settings.codePlaceholder');

    const exportButton = button(t('settings.export'), 'button-secondary', () => {
      code.value = h.onExport();
      code.select();
      void navigator.clipboard?.writeText(code.value).then(
        () => (status.textContent = t('settings.copied')),
        () => (status.textContent = t('settings.exported')),
      );
      status.textContent = t('settings.exported');
    });
    const importButton = button(t('settings.import'), 'button-secondary', () => {
      status.textContent = h.onImport(code.value) ? t('settings.imported') : t('settings.importFailed');
    });
    const reset = button(t('settings.reset'), 'button-danger button-wide', () => {});
    armConfirm(reset, t('settings.resetConfirm'), () => {
      h.onReset();
      status.textContent = t('settings.resetDone');
    });
    const toggle = (id: 'sound' | 'vibration', label: string) => {
      const row = el('label', 'toggle-row', `<span>${escapeHtml(label)}</span>`);
      const input = el('input', 'toggle');
      input.type = 'checkbox';
      input.setAttribute('role', 'switch');
      input.checked = h.toggles()[id];
      input.addEventListener('change', () => h.onToggle(id, input.checked));
      row.append(input);
      return row;
    };

    this.content.replaceChildren(
      el('h2', 'title', escapeHtml(t('settings.title'))),
      toggle('sound', t('settings.sound')),
      toggle('vibration', t('settings.vibration')),
      el('h3', 'menu-subtitle', escapeHtml(t('settings.progress'))),
      el('p', 'tagline small', escapeHtml(t('settings.progressHelp'))),
      code,
      el('div', 'menu-row'),
      status,
    );
    this.content.querySelector('.menu-row')!.append(exportButton, importButton);
    this.content.append(reset, el('h3', 'menu-subtitle', escapeHtml(t('settings.privacy'))));
    const privacy = el('a', 'button button-secondary button-wide', escapeHtml(t('settings.privacyPolicy')));
    privacy.href = h.privacyUrl;
    privacy.target = '_blank';
    privacy.rel = 'noopener';
    this.content.append(privacy);
    if (h.onPrivacyOptions) this.content.append(button(t('settings.adChoices'), 'button-secondary button-wide', h.onPrivacyOptions));
    this.content.append(
      el('h3', 'menu-subtitle', escapeHtml(t('settings.about'))),
      el('p', 'about', escapeHtml(t('settings.aboutText', { version: this.version }))),
      el('p', 'attribution', escapeHtml(t('start.attribution'))),
      button(t('menu.back'), 'button-secondary menu-back', h.onBack),
    );
  }
}

export interface HelpTower {
  id: string;
  name: string;
  role: string;
  cost: number;
}

export class HelpScreen extends Overlay {
  constructor(parent: HTMLElement, towers: HelpTower[], onBack: () => void) {
    super(parent, 'overlay-menu');
    const step = (icon: string, key: string) =>
      `<li><span class="step-icon">${icon}</span><span>${escapeHtml(t(key))}</span></li>`;
    const content = el('div', 'menu-content');
    content.append(
      el('h2', 'title', escapeHtml(t('help.title'))),
      el(
        'ul',
        'steps',
        step(icons.marker, 'start.step1') +
          step(icons.entry, 'start.step2') +
          step(icons.base, 'start.step3') +
          step(icons.zoomIn, 'help.zoom') +
          step(icons.star, 'help.stars') +
          step(icons.expand, 'help.career') +
          step(icons.gem, 'help.gems'),
      ),
      el(
        'div',
        'start-towers',
        towers
          .map(
            (tower) =>
              `<div class="start-tower">${towerIcon(tower.id)}<span><strong>${escapeHtml(tower.name)}</strong>` +
              `<small>${escapeHtml(tower.role)}</small></span><em>${escapeHtml(t('tower.cost', { cost: tower.cost }))}</em></div>`,
          )
          .join(''),
      ),
      button(t('menu.back'), 'button-secondary menu-back', onBack),
    );
    this.panel.append(content);
  }
}
