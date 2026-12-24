import type { EnemyConfig, TowerConfig } from '../config';
import type { GameEvent } from './events';

// Bestiaire : robots déjà rencontrés, nombre neutralisé, et dispositifs qui
// les contrent. Fonctions pures ; les robots sont décrits dans balance.json.

/** Robots rencontrés (identifiant → nombre neutralisé). */
export type RobotRecords = Record<string, number>;

/** Met à jour le bestiaire (modifie `records`) ; renvoie les robots vus pour la première fois. */
export function recordRobots(records: RobotRecords, present: readonly { config: EnemyConfig }[], events: readonly GameEvent[]): string[] {
  const discovered: string[] = [];
  const see = (id: string) => {
    if (Object.hasOwn(records, id)) return;
    records[id] = 0;
    discovered.push(id);
  };
  for (const e of present) see(e.config.id);
  for (const e of events) {
    if (e.type !== 'enemyDefeated') continue;
    see(e.enemyType);
    records[e.enemyType]!++;
  }
  return discovered;
}

/** Particularités d'un robot, chacune expliquée dans le bestiaire (textes `trait.*`). */
export type Trait =
  | 'boss' | 'flying' | 'armor' | 'shield' | 'heal' | 'stealth' | 'sprint' | 'slowImmune' | 'spawn'
  | 'blink' | 'revive' | 'steal' | 'jam' | 'haste' | 'beamResist' | 'splitInto';

const TRAITS: readonly Trait[] = [
  'boss', 'flying', 'armor', 'shield', 'heal', 'stealth', 'sprint', 'slowImmune', 'spawn',
  'blink', 'revive', 'steal', 'jam', 'haste', 'beamResist', 'splitInto',
];

export const traitsOf = (enemy: EnemyConfig): Trait[] => TRAITS.filter((trait) => Boolean(enemy[trait]));

/** Dispositifs conseillés contre ce robot, les plus adaptés d'abord. */
export function countersOf(enemy: EnemyConfig, towers: readonly TowerConfig[], max = 3): string[] {
  const score = (t: TowerConfig): number => {
    if (t.targets && (t.targets === 'air') !== (enemy.flying === true)) return -1;
    let s = 0;
    if (enemy.flying && t.targets === 'air') s += 4;
    if (enemy.armor) s += (t.pierce ?? 0) * 4 + (t.dot ? 3 : 0);
    if (enemy.shield) s += t.shieldBonus ? 4 : t.dot ? 2 : 0;
    if (enemy.stealth) s += t.reveal ? 4 : 0;
    if (enemy.beamResist) s += t.attack === 'projectile' || t.attack === 'chain' ? 2 : t.attack === 'beam' ? -3 : 0;
    if (enemy.spawn || enemy.splitInto || enemy.haste) s += t.splashRadius > 0 || t.attack === 'chain' || t.attack === 'pulse' ? 2 : 0;
    if (enemy.heal || enemy.jam || enemy.steal) s += t.priority === 'strong' || (t.attack === 'beam' && t.range > 80) ? 2 : 0;
    if (enemy.sprint || enemy.blink || enemy.speed >= 45) s += t.stun || (t.slow > 0 && !enemy.slowImmune) ? 2 : 0;
    if (enemy.slowImmune) s += t.knockback || t.stun ? 3 : t.slow > 0 ? -3 : 0;
    if (enemy.boss || enemy.hp >= 100) s += t.ramp || t.priority === 'strong' ? 3 : t.attack === 'beam' ? 1 : 0;
    if (enemy.boss && (t.slow > 0 || t.stun || t.knockback)) s -= 2;
    return s;
  };
  const ranked = towers
    .map((t, i) => ({ id: t.id, s: score(t), i }))
    .filter(({ s }) => s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, max)
    .map(({ id }) => id);
  // Robot sans particularité : les dispositifs de départ suffisent.
  return ranked.length > 0 ? ranked : towers.filter((t) => !t.unlock).map((t) => t.id).slice(0, max);
}
