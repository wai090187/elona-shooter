import { runEnemiesAndStagesTests } from './enemies_and_stages.test.mjs';
import { runHeroesAndCombatTests } from './heroes_combat.test.mjs';
import { runRepoMapTests } from './repo_map.test.mjs';
import { runSpritesAndAssetsTests } from './sprites_and_assets.test.mjs';
import { runUiAndSettingsTests } from './ui_and_settings.test.mjs';

const frameCount = runSpritesAndAssetsTests();
runHeroesAndCombatTests();
runEnemiesAndStagesTests();
runUiAndSettingsTests();
runRepoMapTests();

console.log(`All checks passed (${frameCount} sprite frame references verified).`);
