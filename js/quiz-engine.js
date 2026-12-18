import { TYPES, getEffectiveness } from '../data/type-chart.js';
import { MOVES_BY_TYPE, fetchRandomPokemon, prefetchPokemon } from '../data/pokemon.js';

export const QUESTION_MODES = [
  { id: 'all', label: 'Mixed' },
  { id: 'single-type', label: 'Single Type' },
  { id: 'dual-type', label: 'Dual Type' },
  { id: 'pokemon-moves', label: 'Pokemon + Moves' },
  { id: 'immunity-resist', label: 'Immunities' },
];

const SUB_MODES = ['single-type', 'dual-type', 'pokemon-moves', 'immunity-resist'];
const isDualType = (p) => p.types.length === 2;
const hasImmunity = (p) => TYPES.some((atk) => getEffectiveness(atk, p.types).multiplier === 0);
const hasQuadResist = (p) => TYPES.some((atk) => getEffectiveness(atk, p.types).multiplier === 0.25);

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function scoreAttackTypes(defTypes) {
  return TYPES.map((type) => {
    const { multiplier, label } = getEffectiveness(type, defTypes);
    return { type, multiplier, label };
  });
}

function formatEffectivenessPhrase(multiplier) {
  if (multiplier === 4) return '4x super effective';
  if (multiplier === 2) return '2x super effective';
  if (multiplier === 1) return '1x neutral';
  if (multiplier === 0.5) return '0.5x not very effective';
  if (multiplier === 0.25) return '0.25x doubly resisted';
  return '0x (no effect)';
}

function generateSingleTypeQuestion() {
  const defType = pickRandom(TYPES);
  const scored = scoreAttackTypes([defType]);
  const winners = scored.filter((entry) => entry.multiplier === 2);
  const distractors = shuffle(scored.filter((entry) => entry.multiplier < 2)).slice(0, 3);
  const winner = pickRandom(winners);

  const options = shuffle([winner, ...distractors]).map((entry) => ({
    id: entry.type,
    label: entry.type,
    sublabel: entry.type,
    multiplier: entry.multiplier,
    isCorrect: entry.type === winner.type,
  }));

  return {
    prompt: `Which type is super effective against ${defType}?`,
    modeLabel: 'Single-type',
    pokemon: null,
    targetTypes: [defType],
    options,
    explanation: `${winner.type} is ${formatEffectivenessPhrase(winner.multiplier)} against ${defType}.`,
  };
}

async function generateDualTypeQuestion() {
  const pokemon = await fetchRandomPokemon(isDualType);
  const scored = scoreAttackTypes(pokemon.types);
  const maxMult = Math.max(...scored.map((entry) => entry.multiplier));
  const winners = scored.filter((entry) => entry.multiplier === maxMult);
  const distractors = shuffle(scored.filter((entry) => entry.multiplier < maxMult)).slice(0, 3);
  const winner = pickRandom(winners);

  const options = shuffle([winner, ...distractors]).map((entry) => ({
    id: entry.type,
    label: entry.type,
    sublabel: entry.type,
    multiplier: entry.multiplier,
    isCorrect: entry.type === winner.type,
  }));

  return {
    prompt: `Which type deals the most damage to ${pokemon.name}?`,
    modeLabel: 'Dual-type matchup',
    pokemon,
    targetTypes: pokemon.types,
    options,
    explanation: `${winner.type} is ${formatEffectivenessPhrase(winner.multiplier)} against ${pokemon.types.join('/')}.`,
  };
}

async function generatePokemonMovesQuestion() {
  const pokemon = await fetchRandomPokemon();
  const scored = scoreAttackTypes(pokemon.types);
  const maxMult = Math.max(...scored.map((entry) => entry.multiplier));
  const winners = scored.filter((entry) => entry.multiplier === maxMult);
  const distractors = shuffle(scored.filter((entry) => entry.multiplier < maxMult)).slice(0, 3);
  const winner = pickRandom(winners);

  const toMoveOption = (entry, isCorrect) => {
    const moveName = pickRandom(MOVES_BY_TYPE[entry.type]);
    return {
      id: moveName,
      label: moveName,
      sublabel: entry.type,
      multiplier: entry.multiplier,
      isCorrect,
    };
  };

  const winnerOpt = toMoveOption(winner, true);
  const options = shuffle([
    winnerOpt,
    ...distractors.map((entry) => toMoveOption(entry, false)),
  ]);

  return {
    prompt: `Which move deals the most damage to ${pokemon.name}?`,
    modeLabel: 'Pokemon move choice',
    pokemon,
    targetTypes: pokemon.types,
    options,
    explanation: `${winnerOpt.label} (${winnerOpt.sublabel}) is ${formatEffectivenessPhrase(winner.multiplier)} against ${pokemon.name} (${pokemon.types.join('/')}).`,
  };
}

async function generateImmunityResistQuestion() {
  const useImmunity = Math.random() < 0.7;

  if (useImmunity) {
    const pokemon = await fetchRandomPokemon(hasImmunity);
    const scored = scoreAttackTypes(pokemon.types);
    const winners = scored.filter((entry) => entry.multiplier === 0);
    const distractors = shuffle(scored.filter((entry) => entry.multiplier > 0)).slice(0, 3);
    const winner = pickRandom(winners);

    const options = shuffle([winner, ...distractors]).map((entry) => ({
      id: entry.type,
      label: entry.type,
      sublabel: entry.type,
      multiplier: entry.multiplier,
      isCorrect: entry.type === winner.type,
    }));

    return {
      prompt: `Which type has 0x effect on ${pokemon.name}?`,
      modeLabel: 'Immunity check',
      pokemon,
      targetTypes: pokemon.types,
      options,
      explanation: `${pokemon.name} (${pokemon.types.join('/')}) is completely immune (0x) to ${winner.type}.`,
    };
  }

  const pokemon = await fetchRandomPokemon(hasQuadResist);
  const scored = scoreAttackTypes(pokemon.types);
  const winners = scored.filter((entry) => entry.multiplier === 0.25);
  const distractors = shuffle(scored.filter((entry) => entry.multiplier > 0.25)).slice(0, 3);
  const winner = pickRandom(winners);

  const options = shuffle([winner, ...distractors]).map((entry) => ({
    id: entry.type,
    label: entry.type,
    sublabel: entry.type,
    multiplier: entry.multiplier,
    isCorrect: entry.type === winner.type,
  }));

  return {
    prompt: `Which type is 0.25x doubly resisted by ${pokemon.name}?`,
    modeLabel: 'Resistance check',
    pokemon,
    targetTypes: pokemon.types,
    options,
    explanation: `${pokemon.name} (${pokemon.types.join('/')}) doubly resists ${winner.type} (0.25x).`,
  };
}

/**
 * Generates a randomized quiz question with 4 distinct options and a unique winner.
 * Fetches live Pokemon (1..1025) from PokeAPI with prefetching and offline fallback.
 * @param {'all'|'single-type'|'dual-type'|'pokemon-moves'|'immunity-resist'} [mode='all']
 */
export async function generateQuestion(mode = 'all') {
  prefetchPokemon();
  const activeMode = SUB_MODES.includes(mode) ? mode : pickRandom(SUB_MODES);

  switch (activeMode) {
    case 'single-type':
      return generateSingleTypeQuestion();
    case 'dual-type':
      return generateDualTypeQuestion();
    case 'pokemon-moves':
      return generatePokemonMovesQuestion();
    case 'immunity-resist':
      return generateImmunityResistQuestion();
    default:
      return generateSingleTypeQuestion();
  }
}
