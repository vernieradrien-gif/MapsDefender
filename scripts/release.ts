// Construit le fichier à envoyer sur le Play Store (AAB signé) : release/streetdefense-<version>.aab
//
//   npm run release              # vraie version : exige les identifiants AdMob et la clé d'envoi
//   npm run release -- --test    # annonces de test (tests internes et fermés), clé d'envoi exigée
//
// Identifiants : fichier .env.release (ignoré par git, modèle .env.release.example) ou variables
// d'environnement. Clé : android/keystore.properties (modèle à côté). Voir docs/publication.md.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { adUnitIds, releaseIdProblems } from '../src/ads/ids';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const testAds = process.argv.includes('--test');
const windows = process.platform === 'win32';
const AD_VARIABLES = ['VITE_ADMOB_BANNER', 'VITE_ADMOB_INTERSTITIAL', 'VITE_ADMOB_REWARDED', 'ADMOB_APP_ID'];

function readPairs(path: string): Record<string, string | undefined> {
  return existsSync(path) ? parseEnv(readFileSync(path, 'utf8')) : {};
}

function run(command: string, args: string[], cwd: string, env: NodeJS.ProcessEnv): void {
  console.log(`\n> ${command} ${args.join(' ')}`);
  const { status } = spawnSync(command, args, { cwd, env, stdio: 'inherit', shell: windows });
  if (status !== 0) throw new Error(`échec : ${command} ${args.join(' ')}`);
}

async function main(): Promise<void> {
  const env: NodeJS.ProcessEnv = { ...readPairs(join(root, '.env.release')), ...process.env };
  const problems: string[] = [];
  // Avec --test, aucune vraie valeur ne doit passer, même si le fichier existe.
  if (testAds) for (const name of AD_VARIABLES) env[name] = '';
  else problems.push(...releaseIdProblems(env));

  const key = readPairs(join(root, 'android', 'keystore.properties'));
  const store = env.UPLOAD_KEYSTORE ?? key.storeFile;
  if (!store) problems.push("clé d'envoi absente : crée android/keystore.properties");
  else if (!existsSync(resolve(root, 'android', store))) problems.push(`clé d'envoi introuvable : ${store}`);

  if (problems.length > 0) {
    console.error(`Construction refusée :\n${problems.map((p) => `  - ${p}`).join('\n')}\nMode d'emploi : docs/publication.md`);
    process.exitCode = 1;
    return;
  }

  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };
  console.log(`StreetDefense ${version}, annonces ${adUnitIds(env).testing ? 'de TEST' : 'RÉELLES'}`);
  run('npm', ['run', 'build'], root, env);
  run('npx', ['cap', 'sync', 'android'], root, env);
  run(windows ? '.\\gradlew.bat' : './gradlew', ['bundleRelease'], join(root, 'android'), env);

  await mkdir(join(root, 'release'), { recursive: true });
  const target = join(root, 'release', `streetdefense-${version}${testAds ? '-pub-test' : ''}.aab`);
  await copyFile(join(root, 'android/app/build/outputs/bundle/release/app-release.aab'), target);
  console.log(`\nFichier prêt : ${target}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
