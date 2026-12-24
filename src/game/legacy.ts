// Avant la version 1.2, les ennemis étaient des virus et les dispositifs, sanitaires.
// Les identifiants enregistrés chez les joueurs sont traduits à la lecture.

const RENAMED: Readonly<Record<string, string>> = {
  pulverisateur: 'impulseur',
  diffuseur: 'mortier',
  purificateur: 'cryo',
  ioniseur: 'arc',
  virus: 'rouleur',
  variant: 'fourmi',
  amas: 'trio',
  megavirus: 'colosse',
};

/** Identifiant actuel d'un dispositif ou d'un robot. */
export const currentId = (id: string): string => (Object.hasOwn(RENAMED, id) ? RENAMED[id]! : id);
