/**
 * Lightweight SVG + CSS attack VFX overlay for all 18 Pokemon types.
 */

const VFX_CONFIG = {
  Fire: {
    color: '#f97316',
    glow: 'rgba(249, 115, 22, 0.38)',
    svg: `<svg viewBox="0 0 80 80" fill="none">
      <path class="vfx-flame vfx-flame-1" d="M40 14C46 26 54 32 54 44C54 53 48 60 40 60C32 60 26 53 26 44C26 32 34 26 40 14Z" fill="#f97316"/>
      <path class="vfx-flame vfx-flame-2" d="M40 26C44 33 48 38 48 45C48 51 44.5 55 40 55C35.5 55 32 51 32 45C32 38 36 33 40 26Z" fill="#fde047"/>
      <circle class="vfx-spark" cx="24" cy="28" r="3" fill="#fb923c"/>
      <circle class="vfx-spark" cx="56" cy="26" r="2.5" fill="#fde047"/>
      <circle class="vfx-spark" cx="52" cy="54" r="2.5" fill="#ef4444"/>
    </svg>`,
  },
  Water: {
    color: '#0ea5e9',
    glow: 'rgba(14, 165, 233, 0.34)',
    svg: `<svg viewBox="0 0 80 80" fill="none">
      <circle class="vfx-ring" cx="40" cy="40" r="18" stroke="#38bdf8" stroke-width="3.5"/>
      <circle class="vfx-ring vfx-ring-2" cx="40" cy="40" r="28" stroke="#0284c7" stroke-width="2.5"/>
      <path class="vfx-drop" d="M22 22C26 25 27 29 24 31C21 33 18 30 22 22Z" fill="#38bdf8"/>
      <path class="vfx-drop" d="M58 22C62 25 63 29 60 31C57 33 54 30 58 22Z" fill="#7dd3fc"/>
      <path class="vfx-drop" d="M40 12C43 17 44 21 40 23C36 21 37 17 40 12Z" fill="#38bdf8"/>
    </svg>`,
  },
  Electric: {
    color: '#eab308',
    glow: 'rgba(250, 204, 21, 0.45)',
    svg: `<svg viewBox="0 0 80 80" fill="none">
      <polygon class="vfx-bolt" points="46,8 26,40 39,40 32,72 56,36 42,36" fill="#fde047" stroke="#eab308" stroke-width="2" stroke-linejoin="round"/>
      <line class="vfx-zap" x1="16" y1="26" x2="26" y2="30" stroke="#fef08a" stroke-width="2.5" stroke-linecap="round"/>
      <line class="vfx-zap" x1="64" y1="50" x2="54" y2="46" stroke="#fef08a" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,
  },
  Grass: {
    color: '#22c55e',
    glow: 'rgba(34, 197, 94, 0.34)',
    svg: `<svg viewBox="0 0 80 80" fill="none">
      <path class="vfx-slash" d="M16 56C28 34 46 22 64 16" stroke="#22c55e" stroke-width="4" stroke-linecap="round"/>
      <path class="vfx-slash vfx-slash-2" d="M22 64C34 42 52 30 68 24" stroke="#86efac" stroke-width="3" stroke-linecap="round"/>
      <ellipse class="vfx-leaf" cx="24" cy="24" rx="6" ry="3" transform="rotate(-35 24 24)" fill="#22c55e"/>
      <ellipse class="vfx-leaf" cx="56" cy="56" rx="6" ry="3" transform="rotate(25 56 56)" fill="#4ade80"/>
    </svg>`,
  },
  Ice: {
    color: '#06b6d4',
    glow: 'rgba(103, 232, 249, 0.42)',
    svg: `<svg viewBox="0 0 80 80" fill="none">
      <polygon class="vfx-shard" points="40,10 47,30 40,36 33,30" fill="#a5f3fc" stroke="#06b6d4" stroke-width="1.5"/>
      <polygon class="vfx-shard" points="66,40 48,47 42,40 48,33" fill="#67e8f9" stroke="#06b6d4" stroke-width="1.5"/>
      <polygon class="vfx-shard" points="40,70 33,50 40,44 47,50" fill="#a5f3fc" stroke="#06b6d4" stroke-width="1.5"/>
      <polygon class="vfx-shard" points="14,40 32,33 38,40 32,47" fill="#67e8f9" stroke="#06b6d4" stroke-width="1.5"/>
    </svg>`,
  },
  Fighting: {
    color: '#dc2626',
    glow: 'rgba(220, 38, 38, 0.36)',
    svg: `<svg viewBox="0 0 80 80" fill="none">
      <circle class="vfx-ring" cx="40" cy="40" r="20" stroke="#ef4444" stroke-width="4"/>
      <polygon class="vfx-burst" points="40,14 45,31 62,26 49,39 64,52 46,48 40,66 34,48 16,52 31,39 18,26 35,31" fill="#fca5a5" stroke="#dc2626" stroke-width="1.5"/>
    </svg>`,
  },
  Poison: {
    color: '#a855f7',
    glow: 'rgba(168, 85, 247, 0.36)',
    svg: `<svg viewBox="0 0 80 80" fill="none">
      <circle class="vfx-bubble" cx="28" cy="52" r="7" fill="#c084fc" stroke="#9333ea" stroke-width="1.5"/>
      <circle class="vfx-bubble vfx-bubble-2" cx="48" cy="44" r="9" fill="#a855f7" stroke="#7e22ce" stroke-width="1.5"/>
      <circle class="vfx-bubble vfx-bubble-3" cx="36" cy="26" r="5" fill="#d8b4fe" stroke="#9333ea" stroke-width="1.5"/>
      <circle class="vfx-bubble" cx="56" cy="24" r="4" fill="#c084fc"/>
    </svg>`,
  },
  Ground: {
    color: '#d97706',
    glow: 'rgba(217, 119, 6, 0.36)',
    svg: `<svg viewBox="0 0 80 80" fill="none">
      <polygon class="vfx-spike" points="16,66 26,28 36,66" fill="#d97706" stroke="#92400e" stroke-width="1.5"/>
      <polygon class="vfx-spike vfx-spike-2" points="32,66 42,18 52,66" fill="#f59e0b" stroke="#92400e" stroke-width="1.5"/>
      <polygon class="vfx-spike" points="48,66 58,32 68,66" fill="#b45309" stroke="#78350f" stroke-width="1.5"/>
    </svg>`,
  },
  Flying: {
    color: '#60a5fa',
    glow: 'rgba(96, 165, 250, 0.34)',
    svg: `<svg viewBox="0 0 80 80" fill="none">
      <path class="vfx-slash" d="M12 32C28 20 50 20 68 28" stroke="#60a5fa" stroke-width="3.5" stroke-linecap="round"/>
      <path class="vfx-slash vfx-slash-2" d="M14 48C32 36 52 36 68 44" stroke="#93c5fd" stroke-width="3.5" stroke-linecap="round"/>
      <path class="vfx-slash" d="M18 62C34 52 50 52 64 58" stroke="#bfdbfe" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,
  },
  Psychic: {
    color: '#ec4899',
    glow: 'rgba(236, 72, 153, 0.36)',
    svg: `<svg viewBox="0 0 80 80" fill="none">
      <circle class="vfx-ring" cx="40" cy="40" r="14" stroke="#f472b6" stroke-width="3"/>
      <circle class="vfx-ring vfx-ring-2" cx="40" cy="40" r="26" stroke="#ec4899" stroke-width="2.5"/>
      <circle class="vfx-ring" cx="40" cy="40" r="34" stroke="#fbcfe8" stroke-width="2"/>
    </svg>`,
  },
  Bug: {
    color: '#84cc16',
    glow: 'rgba(132, 204, 22, 0.34)',
    svg: `<svg viewBox="0 0 80 80" fill="none">
      <path class="vfx-slash" d="M18 18L62 62" stroke="#84cc16" stroke-width="4.5" stroke-linecap="round"/>
      <path class="vfx-slash vfx-slash-2" d="M62 18L18 62" stroke="#bef264" stroke-width="4.5" stroke-linecap="round"/>
    </svg>`,
  },
  Rock: {
    color: '#78716c',
    glow: 'rgba(120, 113, 108, 0.36)',
    svg: `<svg viewBox="0 0 80 80" fill="none">
      <polygon class="vfx-rock" points="20,24 32,18 36,30 22,34" fill="#a8a29e" stroke="#57534e" stroke-width="1.5"/>
      <polygon class="vfx-rock vfx-rock-2" points="46,16 60,22 56,36 42,30" fill="#78716c" stroke="#44403c" stroke-width="1.5"/>
      <polygon class="vfx-rock" points="30,44 46,40 50,56 32,58" fill="#d6d3d1" stroke="#57534e" stroke-width="1.5"/>
    </svg>`,
  },
  Ghost: {
    color: '#7c3aed',
    glow: 'rgba(124, 58, 237, 0.38)',
    svg: `<svg viewBox="0 0 80 80" fill="none">
      <path class="vfx-wisp" d="M24 56C16 42 24 22 40 20C56 22 64 42 56 56C48 48 32 48 24 56Z" fill="rgba(139, 92, 246, 0.65)" stroke="#7c3aed" stroke-width="2"/>
      <circle class="vfx-spark" cx="33" cy="36" r="3" fill="#ddd6fe"/>
      <circle class="vfx-spark" cx="47" cy="36" r="3" fill="#ddd6fe"/>
    </svg>`,
  },
  Dragon: {
    color: '#6366f1',
    glow: 'rgba(99, 102, 241, 0.4)',
    svg: `<svg viewBox="0 0 80 80" fill="none">
      <path class="vfx-slash" d="M14 58C26 30 44 18 66 16" stroke="#6366f1" stroke-width="5" stroke-linecap="round"/>
      <path class="vfx-slash vfx-slash-2" d="M22 64C34 38 50 26 68 24" stroke="#a5b4fc" stroke-width="3" stroke-linecap="round"/>
      <circle class="vfx-ring" cx="44" cy="38" r="16" stroke="#818cf8" stroke-width="2.5"/>
    </svg>`,
  },
  Dark: {
    color: '#334155',
    glow: 'rgba(30, 41, 59, 0.38)',
    svg: `<svg viewBox="0 0 80 80" fill="none">
      <polygon class="vfx-fang" points="22,16 30,36 38,16" fill="#1e293b" stroke="#64748b" stroke-width="1.5"/>
      <polygon class="vfx-fang" points="42,16 50,36 58,16" fill="#1e293b" stroke="#64748b" stroke-width="1.5"/>
      <polygon class="vfx-fang vfx-fang-bottom" points="22,64 30,44 38,64" fill="#1e293b" stroke="#64748b" stroke-width="1.5"/>
      <polygon class="vfx-fang vfx-fang-bottom" points="42,64 50,44 58,64" fill="#1e293b" stroke="#64748b" stroke-width="1.5"/>
    </svg>`,
  },
  Steel: {
    color: '#64748b',
    glow: 'rgba(148, 163, 184, 0.44)',
    svg: `<svg viewBox="0 0 80 80" fill="none">
      <line class="vfx-beam" x1="10" y1="40" x2="70" y2="40" stroke="#e2e8f0" stroke-width="8" stroke-linecap="round"/>
      <line class="vfx-beam" x1="10" y1="40" x2="70" y2="40" stroke="#64748b" stroke-width="3" stroke-linecap="round"/>
      <polygon class="vfx-burst" points="40,18 44,34 60,40 44,46 40,62 36,46 20,40 36,34" fill="#f8fafc"/>
    </svg>`,
  },
  Fairy: {
    color: '#f472b6',
    glow: 'rgba(244, 114, 182, 0.4)',
    svg: `<svg viewBox="0 0 80 80" fill="none">
      <polygon class="vfx-star" points="40,14 45,31 62,32 48,43 53,60 40,50 27,60 32,43 18,32 35,31" fill="#f9a8d4" stroke="#ec4899" stroke-width="1.5"/>
      <circle class="vfx-spark" cx="20" cy="20" r="3" fill="#fbcfe8"/>
      <circle class="vfx-spark" cx="62" cy="22" r="2.5" fill="#fde047"/>
      <circle class="vfx-spark" cx="58" cy="58" r="3" fill="#f472b6"/>
    </svg>`,
  },
  Normal: {
    color: '#64748b',
    glow: 'rgba(148, 163, 184, 0.34)',
    svg: `<svg viewBox="0 0 80 80" fill="none">
      <circle class="vfx-ring" cx="40" cy="40" r="20" stroke="#94a3b8" stroke-width="3.5"/>
      <polygon class="vfx-burst" points="40,18 45,33 60,34 48,43 52,58 40,49 28,58 32,43 20,34 35,33" fill="#e2e8f0" stroke="#64748b" stroke-width="1.5"/>
    </svg>`,
  },
};

/**
 * Plays a crisp SVG/CSS type-specific attack animation on the target artwork container.
 * @param {HTMLElement} targetEl
 * @param {string} typeName
 */
export function playTypeAttackEffect(targetEl, typeName) {
  if (!targetEl) return;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  const cfg = VFX_CONFIG[typeName] || VFX_CONFIG.Normal;
  const existing = targetEl.querySelector('.type-vfx');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.className = 'type-vfx';
  overlay.style.setProperty('--vfx-glow', cfg.glow);
  overlay.innerHTML = cfg.svg;
  targetEl.appendChild(overlay);

  setTimeout(() => {
    overlay.remove();
  }, 880);
}
