import type { GameConfig } from '../config';
import type { GameMap } from '../game/types';
import { buildCareerFrom, moveCareerBase, type CareerMaps, type CareerRequest, type CareerResult } from './career';
import { moveBase, type MovedBase } from './mapBuilder';
import { buildPlaceMap, type BuildRequest, type BuildResult, type MapBuildFn } from './placeMap';

// Construction des cartes : dans un worker quand le navigateur le permet,
// sinon sur le fil principal (après avoir laissé l'écran se redessiner).

export type WorkerRequest =
  | { id: number; kind: 'build'; request: BuildRequest }
  | { id: number; kind: 'moveBase'; map: GameMap; buildingId: number }
  | { id: number; kind: 'moveCareer'; maps: CareerMaps; buildingId: number }
  | { id: number; kind: 'career'; request: CareerRequest };

export type WorkerResponse =
  | { id: number; kind: 'build'; result: BuildResult }
  | { id: number; kind: 'moveBase'; result: MovedBase | null }
  | { id: number; kind: 'career'; result: CareerResult }
  /** Avancement d'une carrière (étapes construites). */
  | { id: number; kind: 'careerStage'; done: number; total: number };

export interface MapWorker {
  build: MapBuildFn;
  /** Base déplacée sur un autre bâtiment (null si impossible). */
  moveBase(map: GameMap, buildingId: number): Promise<MovedBase | null>;
  /** Toutes les cartes d'une carrière ; `onStage` suit l'avancement. */
  buildCareer(request: CareerRequest, onStage: (done: number, total: number) => void): Promise<CareerResult>;
  /** Carrière refaite autour d'une autre base. */
  moveCareerBase(maps: CareerMaps, buildingId: number): Promise<CareerResult>;
}

type Job = { request: WorkerRequest; resolve: (response: WorkerResponse) => void; onStage?: (done: number, total: number) => void };

export function createMapWorker(config: GameConfig): MapWorker {
  const onMainThread = (request: WorkerRequest) =>
    new Promise<WorkerResponse>((resolve) =>
      setTimeout(() => {
        const { id } = request;
        if (request.kind === 'build') resolve({ id, kind: 'build', result: buildPlaceMap(request.request, config) });
        else if (request.kind === 'moveBase') resolve({ id, kind: 'moveBase', result: moveBase(request.map, request.buildingId, config) });
        else if (request.kind === 'moveCareer') resolve({ id, kind: 'career', result: moveCareerBase(request.maps, request.buildingId, config) });
        else resolve({ id, kind: 'career', result: buildCareerFrom(request.request, config) });
      }, 50),
    );

  let worker: Worker | null = null;
  try {
    worker = new Worker(new URL('./mapWorker.ts', import.meta.url), { type: 'module' });
  } catch {
    worker = null;
  }

  const pending = new Map<number, Job>();
  let nextId = 1;
  if (worker) {
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const message = event.data;
      if (message.kind === 'careerStage') {
        pending.get(message.id)?.onStage?.(message.done, message.total);
        return;
      }
      pending.get(message.id)?.resolve(message);
      pending.delete(event.data.id);
    };
    // Worker hors service (navigateur trop ancien…) : on construit sur le fil principal.
    worker.onerror = (event) => {
      event.preventDefault();
      worker?.terminate();
      worker = null;
      for (const { request, resolve } of pending.values()) void onMainThread(request).then(resolve);
      pending.clear();
    };
  }

  const send = (request: WorkerRequest, onStage?: Job['onStage']): Promise<WorkerResponse> => {
    if (!worker) return onMainThread(request);
    const w = worker;
    return new Promise((resolve) => {
      pending.set(request.id, { request, resolve, ...(onStage ? { onStage } : {}) });
      w.postMessage(request);
    });
  };

  return {
    build: async (request) => {
      const response = await send({ id: nextId++, kind: 'build', request });
      return response.kind === 'build' ? response.result : { ok: false, error: 'réponse inattendue' };
    },
    moveBase: async (map, buildingId) => {
      const response = await send({ id: nextId++, kind: 'moveBase', map, buildingId });
      return response.kind === 'moveBase' ? response.result : null;
    },
    moveCareerBase: async (maps, buildingId) => {
      const response = await send({ id: nextId++, kind: 'moveCareer', maps, buildingId });
      return response.kind === 'career' ? response.result : { ok: false, error: 'réponse inattendue' };
    },
    buildCareer: async (request, onStage) => {
      const response = await send({ id: nextId++, kind: 'career', request }, onStage);
      return response.kind === 'career' ? response.result : { ok: false, error: 'réponse inattendue' };
    },
  };
}
