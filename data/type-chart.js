/**
 * Gen 6+ 18-type effectiveness chart, accessible badge colors, and lookup helper.
 */

export const TYPES = [
  'Normal',
  'Fire',
  'Water',
  'Electric',
  'Grass',
  'Ice',
  'Fighting',
  'Poison',
  'Ground',
  'Flying',
  'Psychic',
  'Bug',
  'Rock',
  'Ghost',
  'Dragon',
  'Dark',
  'Steel',
  'Fairy',
];

const RAW_EFFECTIVENESS = {
  Normal: { Rock: 0.5, Ghost: 0, Steel: 0.5 },
  Fire: { Fire: 0.5, Water: 0.5, Grass: 2, Ice: 2, Bug: 2, Rock: 0.5, Dragon: 0.5, Steel: 2 },
  Water: { Fire: 2, Water: 0.5, Grass: 0.5, Ground: 2, Rock: 2, Dragon: 0.5 },
  Electric: { Water: 2, Electric: 0.5, Grass: 0.5, Ground: 0, Flying: 2, Dragon: 0.5 },
  Grass: {
    Fire: 0.5,
    Water: 2,
    Grass: 0.5,
    Poison: 0.5,
    Ground: 2,
    Flying: 0.5,
    Bug: 0.5,
    Rock: 2,
    Dragon: 0.5,
    Steel: 0.5,
  },
  Ice: { Fire: 0.5, Water: 0.5, Grass: 2, Ice: 0.5, Ground: 2, Flying: 2, Dragon: 2, Steel: 0.5 },
  Fighting: {
    Normal: 2,
    Ice: 2,
    Poison: 0.5,
    Flying: 0.5,
    Psychic: 0.5,
    Bug: 0.5,
    Rock: 2,
    Ghost: 0,
    Dark: 2,
    Steel: 2,
    Fairy: 0.5,
  },
  Poison: { Grass: 2, Poison: 0.5, Ground: 0.5, Rock: 0.5, Ghost: 0.5, Steel: 0, Fairy: 2 },
  Ground: { Fire: 2, Electric: 2, Grass: 0.5, Poison: 2, Flying: 0, Bug: 0.5, Rock: 2, Steel: 2 },
  Flying: { Electric: 0.5, Grass: 2, Fighting: 2, Bug: 2, Rock: 0.5, Steel: 0.5 },
  Psychic: { Fighting: 2, Poison: 2, Psychic: 0.5, Dark: 0, Steel: 0.5 },
  Bug: {
    Fire: 0.5,
    Grass: 2,
    Fighting: 0.5,
    Poison: 0.5,
    Flying: 0.5,
    Psychic: 2,
    Ghost: 0.5,
    Dark: 2,
    Steel: 0.5,
    Fairy: 0.5,
  },
  Rock: { Fire: 2, Ice: 2, Fighting: 0.5, Ground: 0.5, Flying: 2, Bug: 2, Steel: 0.5 },
  Ghost: { Normal: 0, Psychic: 2, Ghost: 2, Dark: 0.5 },
  Dragon: { Dragon: 2, Steel: 0.5, Fairy: 0 },
  Dark: { Fighting: 0.5, Psychic: 2, Ghost: 2, Dark: 0.5, Fairy: 0.5 },
  Steel: { Fire: 0.5, Water: 0.5, Electric: 0.5, Ice: 2, Rock: 2, Steel: 0.5, Fairy: 2 },
  Fairy: { Fire: 0.5, Fighting: 2, Poison: 0.5, Dragon: 2, Dark: 2, Steel: 0.5 },
};

/**
 * Full 18x18 effectiveness matrix: CHART[atk][def] -> 0 | 0.5 | 1 | 2
 */
export const CHART = Object.fromEntries(
  TYPES.map((atk) => [
    atk,
    Object.fromEntries(
      TYPES.map((def) => [def, RAW_EFFECTIVENESS[atk]?.[def] ?? 1])
    ),
  ])
);

/**
 * Muted, accessible type badge colors for light surfaces (#ffffff / #f8f8f8).
 */
export const TYPE_COLORS = {
  Normal: { bg: '#f1f1ef', text: '#4a4a45', border: '#d6d6d0' },
  Fire: { bg: '#fdf0ed', text: '#9e2a1b', border: '#f3cfc7' },
  Water: { bg: '#edf4fc', text: '#1a4f8b', border: '#c5dbf4' },
  Electric: { bg: '#fcf7e6', text: '#7d5a00', border: '#ebd999' },
  Grass: { bg: '#eef7ee', text: '#1e5e26', border: '#c3e2c6' },
  Ice: { bg: '#edf8fa', text: '#135e6b', border: '#bce2e8' },
  Fighting: { bg: '#faeeee', text: '#8f2222', border: '#ecc6c6' },
  Poison: { bg: '#f6effa', text: '#682487', border: '#dec6eb' },
  Ground: { bg: '#f9f3ea', text: '#734b19', border: '#e6d3b8' },
  Flying: { bg: '#f1f3fc', text: '#35488f', border: '#ccd4f2' },
  Psychic: { bg: '#fdedf4', text: '#961e52', border: '#f3c6da' },
  Bug: { bg: '#f4f7e8', text: '#4c5e12', border: '#d6e0b4' },
  Rock: { bg: '#f5f2ea', text: '#5e5028', border: '#ded6bf' },
  Ghost: { bg: '#f2effa', text: '#47307d', border: '#d1c7eb' },
  Dragon: { bg: '#eff0fc', text: '#2f3594', border: '#c7caf2' },
  Dark: { bg: '#f0efee', text: '#3d3734', border: '#d1cecc' },
  Steel: { bg: '#f0f3f5', text: '#3b4b59', border: '#cbd4dc' },
  Fairy: { bg: '#fcf0f7', text: '#8c2b64', border: '#f0cae0' },
};

/**
 * Computes combined effectiveness multiplier against 1 or 2 defending types.
 * @param {string} moveType
 * @param {string|string[]} defTypes
 * @returns {{ multiplier: number, label: string }}
 */
export function getEffectiveness(moveType, defTypes) {
  const targets = Array.isArray(defTypes) ? defTypes : [defTypes];
  let multiplier = 1;
  for (const def of targets) {
    const factor = CHART[moveType]?.[def];
    if (factor === undefined) {
      throw new Error(`Unknown type in matchup: ${moveType} vs ${def}`);
    }
    multiplier *= factor;
  }
  return {
    multiplier,
    label: `${multiplier}x`,
  };
}
