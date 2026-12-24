/**
 * Événements émis par la simulation, consommés par le rendu (effets) et
 * l'interface. La simulation ne sait pas qui les écoute.
 */
export type GameEvent =
  /** `called` : lancée en avance par le joueur. */
  | { type: 'waveStarted'; wave: number; boss: string | null; called: boolean }
  | { type: 'waveCleared'; wave: number; bonus: number }
  /** Quartier dégagé après une série de vagues : pause avant la suivante. */
  | { type: 'breakStarted'; wave: number; seconds: number }
  | { type: 'towerPlaced'; towerId: number; slotId: number; towerType: string }
  | { type: 'towerUpgraded'; towerId: number; level: number; cost: number }
  | { type: 'towerSold'; towerId: number; slotId: number; refund: number; x: number; y: number }
  | {
      type: 'shot';
      towerId: number;
      towerType: string;
      fromX: number;
      fromY: number;
      toX: number;
      toY: number;
    }
  /** Rayon ou décharge ; `jump` : saut d'un robot au suivant (il ne part pas du dispositif). */
  | { type: 'beam'; towerId: number; towerType: string; fromX: number; fromY: number; toX: number; toY: number; jump?: boolean }
  | { type: 'impact'; towerType: string; x: number; y: number; radius: number }
  | { type: 'enemyDefeated'; enemyId: number; enemyType: string; x: number; y: number; reward: number }
  /** Onde autour d'un dispositif. */
  | { type: 'pulse'; towerId: number; towerType: string; x: number; y: number; radius: number }
  | { type: 'enemyRevived'; x: number; y: number }
  | { type: 'enemyBlinked'; fromX: number; fromY: number; toX: number; toY: number }
  /** Crédits emportés par un robot arrivé à la base. */
  | { type: 'stolen'; amount: number }
  | { type: 'enemySplit'; enemyType: string; x: number; y: number; count: number }
  | { type: 'bossSpawned'; enemyId: number; wave: number }
  | { type: 'baseHit'; damage: number; baseHp: number }
  | { type: 'revived'; baseHp: number }
  | { type: 'gameOver'; victory: boolean; score: number };
