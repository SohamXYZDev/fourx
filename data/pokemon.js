/**
 * Live PokéAPI fetcher (IDs 1..1025) with in-memory prefetch queue,
 * plus curated 54-Pokemon offline fallback roster and 527 real moves.
 */

import { REAL_MOVES_BY_TYPE } from './moves.js?v=39';

export { REAL_MOVES_BY_TYPE };

const MOVE_BY_SLUG = new Map();
for (const [moveType, list] of Object.entries(REAL_MOVES_BY_TYPE)) {
  for (const [name, power, category] of list) {
    const slug = name.toLowerCase().replace(/\s+/g, '-');
    MOVE_BY_SLUG.set(slug, { name, moveType, power, category });
  }
}

export const MOVES_BY_TYPE = Object.fromEntries(
  Object.entries(REAL_MOVES_BY_TYPE).map(([type, list]) => [
    type,
    list.map(([name]) => name),
  ])
);

const DEFAULT_STATS = { hp: 80, atk: 85, def: 80, spa: 85, spd: 80, spe: 80 };

function extractStats(rawStats) {
  if (!Array.isArray(rawStats)) return { ...DEFAULT_STATS };
  const map = {};
  for (const s of rawStats) {
    map[s.stat?.name] = s.base_stat;
  }
  return {
    hp: map.hp ?? DEFAULT_STATS.hp,
    atk: map.attack ?? DEFAULT_STATS.atk,
    def: map.defense ?? DEFAULT_STATS.def,
    spa: map['special-attack'] ?? DEFAULT_STATS.spa,
    spd: map['special-defense'] ?? DEFAULT_STATS.spd,
    spe: map.speed ?? DEFAULT_STATS.spe,
  };
}

const spriteUrl = (id) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;

export const MAX_POKEMON_ID = 1025;
const POKEAPI_BASE = 'https://pokeapi.co/api/v2/pokemon';
const PREFETCH_SIZE = 3;
const FETCH_TIMEOUT_MS = 5000;

const SPECIAL_NAMES = {
  'nidoran-f': 'Nidoran F',
  'nidoran-m': 'Nidoran M',
  'mr-mime': 'Mr. Mime',
  'mr-rime': 'Mr. Rime',
  'mime-jr': 'Mime Jr.',
  'type-null': 'Type: Null',
  'ho-oh': 'Ho-Oh',
  'porygon-z': 'Porygon-Z',
  'jangmo-o': 'Jangmo-o',
  'hakamo-o': 'Hakamo-o',
  'kommo-o': 'Kommo-o',
  'wo-chien': 'Wo-Chien',
  'chien-pao': 'Chien-Pao',
  'ting-lu': 'Ting-Lu',
  'chi-yu': 'Chi-Yu',
};

function formatPokemonName(slug) {
  if (SPECIAL_NAMES[slug]) return SPECIAL_NAMES[slug];
  return slug
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatTypeName(slug) {
  return slug.charAt(0).toUpperCase() + slug.slice(1);
}

const prefetchQueue = [];
let prefetchInFlight = false;

async function fetchPokemonById(id) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(`${POKEAPI_BASE}/${id}`, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const types = [...data.types]
      .sort((a, b) => a.slot - b.slot)
      .map((entry) => formatTypeName(entry.type.name));
    const sprite =
      data.sprites?.other?.['official-artwork']?.front_default ||
      data.sprites?.front_default ||
      spriteUrl(data.id);

    const learnset = Array.isArray(data.moves)
      ? data.moves
          .map((entry) => MOVE_BY_SLUG.get(entry.move?.name))
          .filter(Boolean)
      : [];

    return {
      id: data.id,
      name: formatPokemonName(data.name),
      types,
      stats: extractStats(data.stats),
      learnset,
      sprite,
    };
  } finally {
    clearTimeout(timer);
  }
}

function randomPokemonId(rng = Math.random) {
  return Math.floor(rng() * MAX_POKEMON_ID) + 1;
}

function preloadSprite(url) {
  if (!url || typeof Image === 'undefined') return;
  const img = new Image();
  img.src = url;
}

/**
 * Refills the in-memory prefetch queue up to PREFETCH_SIZE in the background.
 */
export function prefetchPokemon(targetCount = PREFETCH_SIZE) {
  if (prefetchInFlight || prefetchQueue.length >= targetCount) return;
  prefetchInFlight = true;
  const needed = targetCount - prefetchQueue.length;
  Promise.allSettled(
    Array.from({ length: needed }, () => fetchPokemonById(randomPokemonId()))
  )
    .then((results) => {
      for (const r of results) {
        if (r.status === 'fulfilled' && r.value) {
          preloadSprite(r.value.sprite);
          prefetchQueue.push(r.value);
        }
      }
    })
    .finally(() => {
      prefetchInFlight = false;
    });
}

/**
 * Returns a live-fetched random Pokemon (1..1025) matching an optional predicate,
 * using the prefetch queue first and falling back to the local roster if offline.
 * @param {(pokemon: {id: number, name: string, types: string[], sprite: string}) => boolean} [predicate]
 * @returns {Promise<{id: number, name: string, types: string[], sprite: string}>}
 */
export async function fetchRandomPokemon(predicate = null, rng = Math.random) {
  const isSeeded = rng !== Math.random;
  if (!isSeeded) {
    if (predicate) {
      const idx = prefetchQueue.findIndex(predicate);
      if (idx !== -1) {
        const [match] = prefetchQueue.splice(idx, 1);
        prefetchPokemon();
        return match;
      }
    } else if (prefetchQueue.length > 0) {
      const next = prefetchQueue.shift();
      prefetchPokemon();
      return next;
    }
  }

  const maxAttempts = predicate ? (isSeeded ? 8 : 4) : 1;
  for (let i = 0; i < maxAttempts; i += 1) {
    try {
      const candidate = await fetchPokemonById(randomPokemonId(rng));
      if (!predicate || predicate(candidate)) {
        if (!isSeeded) prefetchPokemon();
        return candidate;
      }
      if (!isSeeded && prefetchQueue.length < PREFETCH_SIZE) {
        prefetchQueue.push(candidate);
      }
    } catch {
      break;
    }
  }

  if (!isSeeded) prefetchPokemon();
  const pool = predicate ? POKEMON.filter(predicate) : POKEMON;
  const fallbackPool = pool.length > 0 ? pool : POKEMON;
  const chosen = fallbackPool[Math.floor(rng() * fallbackPool.length)];
  return { ...chosen, stats: chosen.stats || { ...DEFAULT_STATS } };
}

export const POKEMON = [
  // Single-type (22)
  { id: 25, name: 'Pikachu', types: ['Electric'], sprite: spriteUrl(25) },
  { id: 133, name: 'Eevee', types: ['Normal'], sprite: spriteUrl(133) },
  { id: 143, name: 'Snorlax', types: ['Normal'], sprite: spriteUrl(143) },
  { id: 59, name: 'Arcanine', types: ['Fire'], sprite: spriteUrl(59) },
  { id: 9, name: 'Blastoise', types: ['Water'], sprite: spriteUrl(9) },
  { id: 134, name: 'Vaporeon', types: ['Water'], sprite: spriteUrl(134) },
  { id: 135, name: 'Jolteon', types: ['Electric'], sprite: spriteUrl(135) },
  { id: 254, name: 'Sceptile', types: ['Grass'], sprite: spriteUrl(254) },
  { id: 471, name: 'Glaceon', types: ['Ice'], sprite: spriteUrl(471) },
  { id: 68, name: 'Machamp', types: ['Fighting'], sprite: spriteUrl(68) },
  { id: 110, name: 'Weezing', types: ['Poison'], sprite: spriteUrl(110) },
  { id: 450, name: 'Hippowdon', types: ['Ground'], sprite: spriteUrl(450) },
  { id: 641, name: 'Tornadus', types: ['Flying'], sprite: spriteUrl(641) },
  { id: 65, name: 'Alakazam', types: ['Psychic'], sprite: spriteUrl(65) },
  { id: 150, name: 'Mewtwo', types: ['Psychic'], sprite: spriteUrl(150) },
  { id: 127, name: 'Pinsir', types: ['Bug'], sprite: spriteUrl(127) },
  { id: 526, name: 'Gigalith', types: ['Rock'], sprite: spriteUrl(526) },
  { id: 429, name: 'Mismagius', types: ['Ghost'], sprite: spriteUrl(429) },
  { id: 612, name: 'Haxorus', types: ['Dragon'], sprite: spriteUrl(612) },
  { id: 197, name: 'Umbreon', types: ['Dark'], sprite: spriteUrl(197) },
  { id: 379, name: 'Registeel', types: ['Steel'], sprite: spriteUrl(379) },
  { id: 700, name: 'Sylveon', types: ['Fairy'], sprite: spriteUrl(700) },

  // Dual-type (32)
  { id: 3, name: 'Venusaur', types: ['Grass', 'Poison'], sprite: spriteUrl(3) },
  { id: 6, name: 'Charizard', types: ['Fire', 'Flying'], sprite: spriteUrl(6) },
  { id: 94, name: 'Gengar', types: ['Ghost', 'Poison'], sprite: spriteUrl(94) },
  { id: 130, name: 'Gyarados', types: ['Water', 'Flying'], sprite: spriteUrl(130) },
  { id: 131, name: 'Lapras', types: ['Water', 'Ice'], sprite: spriteUrl(131) },
  { id: 142, name: 'Aerodactyl', types: ['Rock', 'Flying'], sprite: spriteUrl(142) },
  { id: 149, name: 'Dragonite', types: ['Dragon', 'Flying'], sprite: spriteUrl(149) },
  { id: 212, name: 'Scizor', types: ['Bug', 'Steel'], sprite: spriteUrl(212) },
  { id: 214, name: 'Heracross', types: ['Bug', 'Fighting'], sprite: spriteUrl(214) },
  { id: 248, name: 'Tyranitar', types: ['Rock', 'Dark'], sprite: spriteUrl(248) },
  { id: 260, name: 'Swampert', types: ['Water', 'Ground'], sprite: spriteUrl(260) },
  { id: 282, name: 'Gardevoir', types: ['Psychic', 'Fairy'], sprite: spriteUrl(282) },
  { id: 286, name: 'Breloom', types: ['Grass', 'Fighting'], sprite: spriteUrl(286) },
  { id: 306, name: 'Aggron', types: ['Steel', 'Rock'], sprite: spriteUrl(306) },
  { id: 373, name: 'Salamence', types: ['Dragon', 'Flying'], sprite: spriteUrl(373) },
  { id: 376, name: 'Metagross', types: ['Steel', 'Psychic'], sprite: spriteUrl(376) },
  { id: 398, name: 'Staraptor', types: ['Normal', 'Flying'], sprite: spriteUrl(398) },
  { id: 445, name: 'Garchomp', types: ['Dragon', 'Ground'], sprite: spriteUrl(445) },
  { id: 448, name: 'Lucario', types: ['Fighting', 'Steel'], sprite: spriteUrl(448) },
  { id: 460, name: 'Abomasnow', types: ['Grass', 'Ice'], sprite: spriteUrl(460) },
  { id: 461, name: 'Weavile', types: ['Dark', 'Ice'], sprite: spriteUrl(461) },
  { id: 462, name: 'Magnezone', types: ['Electric', 'Steel'], sprite: spriteUrl(462) },
  { id: 468, name: 'Togekiss', types: ['Fairy', 'Flying'], sprite: spriteUrl(468) },
  { id: 472, name: 'Gliscor', types: ['Ground', 'Flying'], sprite: spriteUrl(472) },
  { id: 598, name: 'Ferrothorn', types: ['Grass', 'Steel'], sprite: spriteUrl(598) },
  { id: 609, name: 'Chandelure', types: ['Ghost', 'Fire'], sprite: spriteUrl(609) },
  { id: 635, name: 'Hydreigon', types: ['Dark', 'Dragon'], sprite: spriteUrl(635) },
  { id: 637, name: 'Volcarona', types: ['Bug', 'Fire'], sprite: spriteUrl(637) },
  { id: 658, name: 'Greninja', types: ['Water', 'Dark'], sprite: spriteUrl(658) },
  { id: 663, name: 'Talonflame', types: ['Fire', 'Flying'], sprite: spriteUrl(663) },
  { id: 681, name: 'Aegislash', types: ['Steel', 'Ghost'], sprite: spriteUrl(681) },
  { id: 778, name: 'Mimikyu', types: ['Ghost', 'Fairy'], sprite: spriteUrl(778) },
];
