import { Before, BeforeStep, setWorldConstructor } from '@cucumber/cucumber';
import { AllCrewWorld } from './world.ts';

setWorldConstructor(AllCrewWorld);

Before(function (this: AllCrewWorld) {
  this.reset();
});

BeforeStep(function (this: AllCrewWorld, step: { pickleStep: { type?: string } }) {
  const type = step.pickleStep.type;
  this.stepKind = type === 'Context' || type === 'Action' || type === 'Outcome' ? type : 'Unknown';
});
