// Four branches. effect keys are read by modifierValue() in survivor/research.js.
// points come from research stations and kills; cores are consumed as well.

const node = (branch, name, points, cores, needs, effect, desc) => ({ branch, name, points, cores, needs, effect, desc });

export const RESEARCH = {
  fieldcraft: node('Survival', 'Fieldcraft', 20, 0, null, { gather: 0.5 }, '+50% gathering yield. Unlocks Silent Boots.'),
  metabolism: node('Survival', 'Lean Metabolism', 45, 0, 'fieldcraft', { hunger: -0.35, thirst: -0.35 }, 'Hunger and thirst drain 35% slower.'),
  carrier: node('Survival', 'Pack Frame', 70, 1, 'metabolism', { capacity: 40, filter: 0.15 }, '+40 carry weight, -15% contamination.'),

  masonry: node('Engineering', 'Masonry', 20, 0, null, { buildCost: -0.2 }, 'Buildings cost 20% less.'),
  tooling: node('Engineering', 'Field Repairs', 45, 0, 'masonry', { repairCost: -0.6, structureHp: 0.3 }, '+30% structure health, repairs 60% cheaper.'),
  automation: node('Engineering', 'Automation', 80, 1, 'tooling', { production: 0.5, power: 2 }, '+50% production, generators +2 power.'),

  drills: node('Combat', 'Combat Drills', 20, 0, null, { damage: 0.2 }, '+20% weapon damage.'),
  armory: node('Combat', 'Armory', 45, 0, 'drills', { defenderDamage: 0.35 }, 'Towers, turrets and settlers +35%. Unlocks Ironbreaker and Ranger Rifle.'),
  hunter: node('Combat', 'Apex Hunter', 80, 1, 'armory', { bossDamage: 0.35, protect: 0.1 }, '+35% vs B/A/S ranks, -10% damage taken.'),

  tolerance: node('Evolution', 'Adapted Cells', 25, 1, null, { filter: 0.4, hunger: 0.2 }, '-40% contamination taken. Cost: +20% hunger.'),
  regrowth: node('Evolution', 'Regrowth', 60, 2, 'tolerance', { regen: 1.2, maxContamDamage: -0.5 }, 'Heal 1.2/s, half contamination damage.'),
  apex: node('Evolution', 'Apex Strain', 100, 3, 'regrowth', { damage: 0.3, speed: 0.15, thirst: 0.25 }, '+30% damage, +15% speed. Cost: +25% thirst.'),
};
