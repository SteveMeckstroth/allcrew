import { createProductionDeps } from './domain/deps.ts';
import { D1Store } from './domain/d1-store.ts';
import { AllCrewService } from './domain/service.ts';

export function createWorkerService(env: Env): AllCrewService {
  return new AllCrewService(new D1Store(env.DB), createProductionDeps());
}
