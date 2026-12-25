import { TYPES, getEffectiveness } from '../data/type-chart.js?v=24';
import { REAL_MOVES_BY_TYPE, fetchRandomPokemon, prefetchPokemon } from '../data/pokemon.js?v=24';

export const QUESTION_MODES = [
  { id: 'all', label: 'Mixed' },
  { id: 'single-type', label: 'Single Type' },
  { id: 'dual-type', label: 'Dual Type' },
  { id: 'pokemon-moves', label: 'Pokemon + Moves' },
  { id: 'immunity-resist', label: 'Immunities' },
];

const SUB_MODES = ['single-type', 'dual-type', 'pokemon-moves', 'immunity-resist', 'battle-calc'];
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
  const superTypes = scored.filter((entry) => entry.multiplier >= 2);
  const nonSuperTypes = scored.filter((entry) => entry.multiplier < 2);

  // 50% pure type-effectiveness ("super effective"), 50% Base Power x Effectiveness ("most damage")
  if (Math.random() < 0.5 && superTypes.length > 0 && nonSuperTypes.length >= 3) {
    const winner = pickRandom(superTypes);
    const distractors = shuffle(nonSuperTypes).slice(0, 3);
    const toTypeMoveOption = (entry, isCorrect) => {
      const [moveName] = pickRandom(REAL_MOVES_BY_TYPE[entry.type]);
      return {
        id: moveName,
        label: moveName,
        sublabel: entry.type,
        multiplier: entry.multiplier,
        isCorrect,
      };
    };

    const winnerOpt = toTypeMoveOption(winner, true);
    const options = shuffle([
      winnerOpt,
      ...distractors.map((entry) => toTypeMoveOption(entry, false)),
    ]);

    return {
      prompt: `Which move is super effective against ${pokemon.name}?`,
      modeLabel: 'Pokemon move choice',
      pokemon,
      targetTypes: pokemon.types,
      options,
      explanation: `${winnerOpt.label} (${winnerOpt.sublabel}) is ${formatEffectivenessPhrase(winner.multiplier)} against ${pokemon.name} (${pokemon.types.join('/')}).`,
    };
  }

  const otherTypes = scored.filter((entry) => entry.multiplier > 0 && entry.multiplier < 2);

  let bestPack = null;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const picked = [];
    if (superTypes.length > 0) {
      picked.push(pickRandom(superTypes));
    }
    const remainingPool = shuffle([...superTypes, ...otherTypes]).filter(
      (entry) => !picked.some((p) => p.type === entry.type)
    );
    while (picked.length < 4 && remainingPool.length > 0) {
      picked.push(remainingPool.shift());
    }

    const candidates = picked.map((entry) => {
      const [moveName, power] = pickRandom(REAL_MOVES_BY_TYPE[entry.type]);
      const effectivePower = Math.round(power * entry.multiplier);
      return {
        type: entry.type,
        moveName,
        power,
        multiplier: entry.multiplier,
        effectivePower,
      };
    });

    const maxEff = Math.max(...candidates.map((c) => c.effectivePower));
    const winners = candidates.filter((c) => c.effectivePower === maxEff);
    if (maxEff > 0 && winners.length === 1) {
      bestPack = { candidates, winner: winners[0] };
      break;
    }
  }

  if (!bestPack) {
    return generateDualTypeQuestion();
  }

  const { candidates, winner } = bestPack;
  const options = shuffle(candidates).map((c) => ({
    id: c.moveName,
    label: c.moveName,
    sublabel: c.type,
    metaLabel: `${c.type} · ${c.power} BP`,
    multiplier: c.multiplier,
    resultBadge: `${c.effectivePower} eff · ${c.multiplier}x`,
    isCorrect: c.moveName === winner.moveName,
  }));

  return {
    prompt: `Which move deals the most damage to ${pokemon.name}?`,
    modeLabel: 'Pokemon move choice',
    pokemon,
    targetTypes: pokemon.types,
    options,
    explanation: `${winner.moveName} (${winner.power} BP × ${winner.multiplier}x = ${winner.effectivePower}) deals the most effective damage to ${pokemon.name} (${pokemon.types.join('/')}).`,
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

function calcLevel50Stat(base) {
  return Math.floor(((2 * base + 31) * 50) / 100) + 5;
}

function calcRealDamage(attacker, defender, moveType, power, category) {
  const atkBase = category === 'Physical' ? attacker.stats.atk : attacker.stats.spa;
  const defBase = category === 'Physical' ? defender.stats.def : defender.stats.spd;
  const atkStat = calcLevel50Stat(atkBase);
  const defStat = calcLevel50Stat(defBase);

  const baseDmg = Math.floor(Math.floor((22 * power * atkStat) / defStat) / 50) + 2;
  const isStab = attacker.types.includes(moveType);
  const stab = isStab ? 1.5 : 1;
  const { multiplier: eff } = getEffectiveness(moveType, defender.types);

  const afterStab = Math.floor(baseDmg * stab);
  const damage = Math.floor(afterStab * eff);
  return { damage, isStab, eff };
}

async function generateBattleCalcQuestion() {
  const [attacker, defender] = await Promise.all([
    fetchRandomPokemon(),
    fetchRandomPokemon(),
  ]);

  const scoredTypes = scoreAttackTypes(defender.types);
  const superEffectiveTypes = scoredTypes.filter((e) => e.multiplier >= 2).map((e) => e.type);
  const neutralOrResistTypes = scoredTypes.filter((e) => e.multiplier > 0 && e.multiplier <= 1).map((e) => e.type);

  let bestPack = null;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const pickedTypes = new Set();
    // Include at least 1 STAB type and 1 super-effective type when available so STAB vs SE tradeoffs happen
    if (attacker.types.length > 0) {
      pickedTypes.add(pickRandom(attacker.types));
    }
    if (superEffectiveTypes.length > 0) {
      pickedTypes.add(pickRandom(superEffectiveTypes));
    }
    while (pickedTypes.size < 4) {
      const pool = neutralOrResistTypes.length > 0 && Math.random() < 0.7 ? neutralOrResistTypes : TYPES;
      pickedTypes.add(pickRandom(pool));
    }

    const candidates = Array.from(pickedTypes).map((moveType) => {
      const pool = REAL_MOVES_BY_TYPE[moveType];
      const [name, power, category] = pickRandom(pool);
      const { damage, isStab, eff } = calcRealDamage(attacker, defender, moveType, power, category);
      return { name, moveType, power, category, damage, isStab, eff };
    });

    const maxDmg = Math.max(...candidates.map((c) => c.damage));
    const winners = candidates.filter((c) => c.damage === maxDmg);
    if (maxDmg > 0 && winners.length === 1) {
      bestPack = { candidates, winner: winners[0] };
      break;
    }
  }

  if (!bestPack) {
    return generatePokemonMovesQuestion();
  }

  const { candidates, winner } = bestPack;
  const options = shuffle(candidates).map((c) => ({
    id: c.name,
    label: c.name,
    sublabel: c.moveType,
    metaLabel: `${c.moveType} · ${c.category} · ${c.power} BP`,
    multiplier: c.eff,
    resultBadge: `${c.damage} dmg · ${c.eff}x`,
    isCorrect: c.name === winner.name,
  }));

  const parts = [`${winner.power} BP`, winner.category];
  if (winner.isStab) parts.push('STAB 1.5x');
  parts.push(`${winner.eff}x`);

  return {
    prompt: `Which move deals the most damage to ${defender.name}?`,
    modeLabel: 'Battle calc (Lv. 50)',
    pokemon: null,
    attacker: {
      ...attacker,
      lv50Atk: calcLevel50Stat(attacker.stats.atk),
      lv50Spa: calcLevel50Stat(attacker.stats.spa),
    },
    defender: {
      ...defender,
      lv50Def: calcLevel50Stat(defender.stats.def),
      lv50Spd: calcLevel50Stat(defender.stats.spd),
    },
    targetTypes: attacker.types,
    options,
    explanation: `${winner.name} (${parts.join(' · ')}) deals ${winner.damage} dmg to ${defender.name}.`,
  };
}

/**
 * Generates a randomized quiz question with 4 distinct options and a unique winner.
 * Fetches live Pokemon (1..1025) from PokeAPI with prefetching and offline fallback.
 * @param {'all'|'single-type'|'dual-type'|'pokemon-moves'|'immunity-resist'|'battle-calc'} [mode='all']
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
    case 'battle-calc':
      return generateBattleCalcQuestion();
    default:
      return generateSingleTypeQuestion();
  }
}
