import { Before, setWorldConstructor } from '@cucumber/cucumber';
import { AllCrewWorld } from './world.ts';

setWorldConstructor(AllCrewWorld);

Before(function (this: AllCrewWorld) {
  this.reset();
});
