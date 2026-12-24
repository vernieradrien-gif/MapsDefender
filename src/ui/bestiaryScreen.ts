import type { EnemyConfig, GameConfig, TowerConfig } from '../config';
import { countersOf, traitsOf, type RobotRecords, type Trait } from '../game/bestiary';
import { formatNumber, t } from '../i18n';
import { el, escapeHtml } from './dom';
import { icons, robotIcon, towerIcon } from './icons';
import { button } from './menus';
import { Overlay } from './screens';

type Tab = 'robots' | 'towers';

export interface TowerSheet {
  config: TowerConfig;
  role: string;
  /** Condition pour le débloquer et avancement ; null s'il est disponible. */
  goal: { text: string; value: number; goal: number } | null;
}

export interface BestiaryInfo {
  robots: RobotRecords;
  towers: readonly TowerSheet[];
}

const percent = (n: number) => Math.round(n * 100);

/** Explication d'une particularité, avec les vrais chiffres du jeu. */
function traitText(trait: Trait, e: EnemyConfig): string {
  return t(`trait.${trait}`, {
    armor: percent(e.armor ?? 0),
    shield: percent(e.shield ?? 0),
    heal: percent(e.heal?.rate ?? 0),
    stealth: percent(e.stealth ?? 0),
    jam: percent(e.jam?.rate ?? 0),
    haste: percent(e.haste?.factor ?? 0),
    resist: percent(e.beamResist ?? 0),
    revive: percent(e.revive ?? 0),
    steal: e.steal ?? 0,
    every: formatNumber(e.spawn?.every ?? e.blink?.every ?? 0),
    distance: e.blink?.distance ?? 0,
    count: e.splitCount ?? 0,
    child: t(`enemy.${e.spawn?.enemy ?? e.id}.name`),
    into: t(`enemy.${e.splitInto ?? e.id}.name`),
  });
}

const statBar = (label: string, value: string, ratio: number) =>
  `<div class="sheet-stat"><span>${escapeHtml(label)}</span><i><b style="width:${Math.max(4, Math.round(Math.min(1, ratio) * 100))}%"></b></i><strong>${escapeHtml(value)}</strong></div>`;

/** Bestiaire : tous les robots (rencontrés ou à découvrir) et tous les dispositifs, avec leurs fiches. */
export class BestiaryScreen extends Overlay {
  private readonly content: HTMLElement;
  private tab: Tab = 'robots';
  private selected: string | null = null;
  private info: BestiaryInfo = { robots: {}, towers: [] };

  constructor(
    parent: HTMLElement,
    private readonly config: GameConfig,
    private readonly onBack: () => void,
  ) {
    super(parent, 'overlay-menu overlay-bestiary');
    this.content = el('div', 'menu-content');
    this.panel.append(this.content);
  }

  update(info: BestiaryInfo): void {
    this.info = info;
    this.selected = null;
    this.render();
  }

  /** Bouton « Retour » : de la fiche à la liste, puis à l'accueil (renvoie faux). */
  back(): boolean {
    if (this.selected === null) return false;
    this.select(null);
    return true;
  }

  private select(id: string | null, tab = this.tab): void {
    this.tab = tab;
    this.selected = id;
    this.render();
    this.panel.scrollTop = 0;
  }

  private seen(id: string): boolean {
    return Object.hasOwn(this.info.robots, id);
  }

  private render(): void {
    const robot = this.tab === 'robots' ? this.config.enemies.find((e) => e.id === this.selected) : undefined;
    const tower = this.tab === 'towers' ? this.info.towers.find((s) => s.config.id === this.selected) : undefined;
    if (robot) this.renderRobot(robot);
    else if (tower) this.renderTower(tower);
    else this.renderList();
  }

  private renderList(): void {
    const robots = this.tab === 'robots';
    const tabs = el('div', 'radius-row');
    tabs.setAttribute('role', 'tablist');
    for (const id of ['robots', 'towers'] as const) {
      const tab = button(t(`bestiary.${id}`), `radius-option${this.tab === id ? ' selected' : ''}`, () => this.select(null, id));
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(this.tab === id));
      tabs.append(tab);
    }
    const grid = el('div', 'bestiary-grid');
    const card = (id: string, icon: string, name: string, small: string, locked: boolean) => {
      const node = el('button', `bestiary-card${locked ? ' locked' : ''}`, `${icon}<strong>${escapeHtml(name)}</strong><small>${escapeHtml(small)}</small>`);
      node.type = 'button';
      node.addEventListener('click', () => this.select(id));
      grid.append(node);
    };
    let count: string;
    if (robots) {
      const { enemies } = this.config;
      for (const e of enemies) {
        const seen = this.seen(e.id);
        const small = seen ? t('bestiary.kills', { count: formatNumber(this.info.robots[e.id] ?? 0) }) : t('bestiary.unknown');
        card(e.id, robotIcon(e.id), seen ? t(`enemy.${e.id}.name`) : '???', small, !seen);
      }
      count = t('bestiary.robotsCount', { seen: enemies.filter((e) => this.seen(e.id)).length, total: enemies.length });
    } else {
      const { towers } = this.info;
      for (const s of towers) {
        card(s.config.id, towerIcon(s.config.id), t(`tower.${s.config.id}.name`), s.goal ? t('achievements.progress', s.goal) : t('towers.available'), s.goal !== null);
      }
      count = t('bestiary.towersCount', { open: towers.filter((s) => !s.goal).length, total: towers.length });
    }
    this.content.replaceChildren(
      el('h2', 'title', escapeHtml(t('bestiary.title'))),
      tabs,
      el('p', 'tagline small', escapeHtml(count)),
      grid,
      button(t('menu.back'), 'button-secondary menu-back', this.onBack),
    );
  }

  private sheet(icon: string, name: string, text: string, body: string, className = ''): void {
    this.content.replaceChildren(
      el('div', `sheet-picture ${className}`, icon),
      el('h2', 'title sheet-title', escapeHtml(name)),
      el('p', 'tagline small', escapeHtml(text)),
      el('div', 'sheet-body', body),
      button(t('bestiary.back'), 'button-secondary menu-back', () => this.select(null)),
    );
  }

  private renderRobot(e: EnemyConfig): void {
    if (!this.seen(e.id)) {
      const from = this.config.waves.composition.find((c) => c.enemy === e.id)?.fromWave;
      this.sheet(robotIcon(e.id), '???', from ? t('bestiary.unknownWave', { wave: from }) : t('bestiary.unknownText'), '', 'locked');
      return;
    }
    const { enemies, towers } = this.config;
    const top = (pick: (c: EnemyConfig) => number) => Math.max(...enemies.filter((c) => c.boss || !e.boss).map(pick));
    // Échelle en racine : les petits robots restent comparables entre eux.
    const bars =
      statBar(t('bestiary.hp'), formatNumber(e.hp), Math.sqrt(e.hp / top((c) => c.hp))) +
      statBar(t('bestiary.speed'), t('bestiary.speedValue', { speed: e.speed }), e.speed / top((c) => c.speed)) +
      statBar(t('bestiary.damage'), t('bestiary.damageValue', { damage: e.baseDamage }), Math.sqrt(e.baseDamage / top((c) => c.baseDamage)));
    const traits = traitsOf(e).map((trait) => `<li>${escapeHtml(traitText(trait, e))}</li>`).join('');
    const open = new Set(this.info.towers.filter((s) => !s.goal).map((s) => s.config.id));
    const counters = countersOf(e, towers)
      .map((id) => `<div class="sheet-counter${open.has(id) ? '' : ' locked'}">${towerIcon(id)}<span>${escapeHtml(t(`tower.${id}.name`))}</span>${open.has(id) ? '' : icons.lock}</div>`)
      .join('');
    this.sheet(
      robotIcon(e.id),
      t(`enemy.${e.id}.name`),
      t(`enemy.${e.id}.lore`),
      bars +
        (traits ? `<h3>${escapeHtml(t('bestiary.traits'))}</h3><ul>${traits}</ul>` : '') +
        `<h3>${escapeHtml(t('bestiary.counters'))}</h3><div class="sheet-counters">${counters}</div>` +
        `<p class="sheet-kills">${escapeHtml(t('bestiary.kills', { count: formatNumber(this.info.robots[e.id] ?? 0) }))}</p>`,
    );
  }

  private renderTower({ config: c, role, goal }: TowerSheet): void {
    const top = (pick: (x: TowerConfig) => number) => Math.max(...this.config.towers.map(pick));
    const dps = (x: TowerConfig) => (x.fireInterval > 0 ? x.damage / x.fireInterval : 0);
    const bars =
      statBar(t('bestiary.cost'), t('bestiary.costValue', { cost: c.cost }), c.cost / top((x) => x.cost)) +
      statBar(t('bestiary.range'), t('place.radiusOption', { radius: c.range }), Math.sqrt(c.range / top((x) => x.range))) +
      (c.damage > 0 ? statBar(t('bestiary.dps'), t('bestiary.dpsValue', { dps: Math.round(dps(c)) }), dps(c) / top(dps)) : '');
    const targets = c.targets ? `<p class="sheet-note">${escapeHtml(t(`bestiary.targets.${c.targets}`))}</p>` : '';
    const unlock = goal
      ? `<h3>${escapeHtml(t('bestiary.unlock'))}</h3><p>${escapeHtml(goal.text)}</p>` +
        `<span class="achievement-bar" aria-hidden="true"><i style="width:${Math.floor((goal.value / goal.goal) * 100)}%"></i></span>` +
        `<small>${escapeHtml(t('achievements.progress', goal))}</small>`
      : `<p class="sheet-note ok">${escapeHtml(t('towers.available'))}</p>`;
    this.sheet(towerIcon(c.id), t(`tower.${c.id}.name`), role, bars + targets + unlock, goal ? 'locked-soft' : '');
  }
}

/** Histoire du jeu, racontée avant la première partie (et relisible dans l'aide). */
export class StoryScreen extends Overlay {
  constructor(parent: HTMLElement, onDone: () => void) {
    super(parent, 'overlay-start overlay-story');
    const step = (icon: string, key: string) => `<li><span class="step-icon">${icon}</span><span>${escapeHtml(t(key))}</span></li>`;
    this.panel.append(
      el('div', 'mascots', `<span class="mascot mascot-2">${robotIcon('argos')}</span>`),
      el('h2', 'title', escapeHtml(t('story.title'))),
      el('ul', 'steps story-steps', step(robotIcon('rouleur'), 'story.1') + step(icons.base, 'story.2') + step(towerIcon('impulseur'), 'story.3')),
      button(t('story.start'), 'button-primary button-large button-wide', onDone),
    );
  }
}
