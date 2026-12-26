import { TYPES, getEffectiveness } from '../data/type-chart.js?v=40';
import { REAL_MOVES_BY_TYPE, fetchRandomPokemon, prefetchPokemon } from '../data/pokemon.js?v=40';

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

function fnv1a32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickRandom(list, rng = Math.random) {
  return list[Math.floor(rng() * list.length)];
}

function shuffle(list, rng = Math.random) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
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

function generateSingleTypeQuestion(rng = Math.random) {
  const defType = pickRandom(TYPES, rng);
  const scored = scoreAttackTypes([defType]);
  const winners = scored.filter((entry) => entry.multiplier === 2);
  const distractors = shuffle(scored.filter((entry) => entry.multiplier < 2), rng).slice(0, 3);
  const winner = pickRandom(winners, rng);

  const options = shuffle([winner, ...distractors], rng).map((entry) => ({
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

async function generateDualTypeQuestion(rng = Math.random) {
  const pokemon = await fetchRandomPokemon(isDualType, rng);
  const scored = scoreAttackTypes(pokemon.types);
  const maxMult = Math.max(...scored.map((entry) => entry.multiplier));
  const winners = scored.filter((entry) => entry.multiplier === maxMult);
  const distractors = shuffle(scored.filter((entry) => entry.multiplier < maxMult), rng).slice(0, 3);
  const winner = pickRandom(winners, rng);

  const options = shuffle([winner, ...distractors], rng).map((entry) => ({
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

async function generatePokemonMovesQuestion(rng = Math.random) {
  const pokemon = await fetchRandomPokemon(null, rng);
  const scored = scoreAttackTypes(pokemon.types);
  const superTypes = scored.filter((entry) => entry.multiplier >= 2);
  const nonSuperTypes = scored.filter((entry) => entry.multiplier < 2);

  // 50% pure type-effectiveness ("super effective"), 50% Base Power x Effectiveness ("most damage")
  if (rng() < 0.5 && superTypes.length > 0 && nonSuperTypes.length >= 3) {
    const winner = pickRandom(superTypes, rng);
    const distractors = shuffle(nonSuperTypes, rng).slice(0, 3);
    const toTypeMoveOption = (entry, isCorrect) => {
      const [moveName] = pickRandom(REAL_MOVES_BY_TYPE[entry.type], rng);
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
    ], rng);

    return {
      prompt: `Which move is super effective against ${pokemon.name}?`,
      modeLabel: 'Pokemon move choice',
      pokemon,
      targetTypes: pokemon.types,
      options,
      explanation: `${winnerOpt.label} (${winnerOpt.sublabel}) is ${formatEffectivenessPhrase(winner.multiplier)} against ${pokemon.name} (${pokemon.types.join('/')}).`,
    };
  }

  let bestPack = null;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const picked = shuffle(scored, rng).slice(0, 4);

    const candidates = picked.map((entry) => {
      const pool = REAL_MOVES_BY_TYPE[entry.type].filter(
        ([name]) => !VARIABLE_MULTI_HIT_MOVES.has(name)
      );
      const [moveName, power] = pickRandom(pool.length ? pool : REAL_MOVES_BY_TYPE[entry.type], rng);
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
    return generateDualTypeQuestion(rng);
  }

  const { candidates, winner } = bestPack;
  const options = shuffle(candidates, rng).map((c) => ({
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

async function generateImmunityResistQuestion(rng = Math.random) {
  const useImmunity = rng() < 0.7;

  if (useImmunity) {
    const pokemon = await fetchRandomPokemon(hasImmunity, rng);
    const scored = scoreAttackTypes(pokemon.types);
    const winners = scored.filter((entry) => entry.multiplier === 0);
    const distractors = shuffle(scored.filter((entry) => entry.multiplier > 0), rng).slice(0, 3);
    const winner = pickRandom(winners, rng);

    const options = shuffle([winner, ...distractors], rng).map((entry) => ({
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

  const pokemon = await fetchRandomPokemon(hasQuadResist, rng);
  const scored = scoreAttackTypes(pokemon.types);
  const winners = scored.filter((entry) => entry.multiplier === 0.25);
  const distractors = shuffle(scored.filter((entry) => entry.multiplier > 0.25), rng).slice(0, 3);
  const winner = pickRandom(winners, rng);

  const options = shuffle([winner, ...distractors], rng).map((entry) => ({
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

const VARIABLE_MULTI_HIT_MOVES = new Set([
  'Arm Thrust',
  'Barrage',
  'Bone Rush',
  'Bullet Seed',
  'Comet Punch',
  'Double Slap',
  'Fury Attack',
  'Fury Swipes',
  'Icicle Spear',
  'Pin Missile',
  'Population Bomb',
  'Rock Blast',
  'Scale Shot',
  'Spike Cannon',
  'Tail Slap',
  'Triple Axel',
  'Triple Kick',
  'Water Shuriken',
]);

const hasUsableLearnset = (p) =>
  Array.isArray(p.learnset) &&
  p.learnset.filter((m) => !VARIABLE_MULTI_HIT_MOVES.has(m.name)).length >= 4;

async function generateBattleCalcQuestion(rng = Math.random) {
  const [attacker, defender] = await Promise.all([
    fetchRandomPokemon(hasUsableLearnset, rng),
    fetchRandomPokemon(null, rng),
  ]);

  const learnset = (attacker.learnset || []).filter(
    (m) => !VARIABLE_MULTI_HIT_MOVES.has(m.name)
  );
  if (learnset.length < 4) {
    return generatePokemonMovesQuestion(rng);
  }

  let bestPack = null;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const shuffled = shuffle(learnset, rng);
    const chosen = [];
    const seenTypes = new Set();
    for (const move of shuffled) {
      if (!seenTypes.has(move.moveType)) {
        seenTypes.add(move.moveType);
        chosen.push(move);
        if (chosen.length === 4) break;
      }
    }
    if (chosen.length < 4) {
      for (const move of shuffled) {
        if (!chosen.some((c) => c.name === move.name)) {
          chosen.push(move);
          if (chosen.length === 4) break;
        }
      }
    }
    if (chosen.length < 4) break;

    const candidates = chosen.map((m) => {
      const { damage, isStab, eff } = calcRealDamage(
        attacker,
        defender,
        m.moveType,
        m.power,
        m.category
      );
      return {
        name: m.name,
        moveType: m.moveType,
        power: m.power,
        category: m.category,
        damage,
        isStab,
        eff,
      };
    });

    const maxDmg = Math.max(...candidates.map((c) => c.damage));
    const winners = candidates.filter((c) => c.damage === maxDmg);
    if (maxDmg > 0 && winners.length === 1) {
      bestPack = { candidates, winner: winners[0] };
      break;
    }
  }

  if (!bestPack) {
    return generatePokemonMovesQuestion(rng);
  }

  const { candidates, winner } = bestPack;
  const options = shuffle(candidates, rng).map((c) => ({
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
export async function generateQuestion(mode = 'all', { seed = null } = {}) {
  if (!seed) prefetchPokemon();
  const rng = seed ? mulberry32(fnv1a32(String(seed))) : Math.random;
  const activeMode = SUB_MODES.includes(mode) ? mode : pickRandom(SUB_MODES, rng);

  switch (activeMode) {
    case 'single-type':
      return generateSingleTypeQuestion(rng);
    case 'dual-type':
      return generateDualTypeQuestion(rng);
    case 'pokemon-moves':
      return generatePokemonMovesQuestion(rng);
    case 'immunity-resist':
      return generateImmunityResistQuestion(rng);
    case 'battle-calc':
      return generateBattleCalcQuestion(rng);
    default:
      return generateSingleTypeQuestion(rng);
  }
}
