import { useMemo } from 'react';

// L'arbre de la Saison (vision §17 et §30) : chaque Saison a le sien, unique,
// comme une signature. Il NE COMPTE RIEN : sa forme vient seulement de la
// Saison (sa graine), jamais du nombre d'actions ou de remarques. Il ne grandit
// pas, ne maigrit pas, ne se mérite pas. Sur lui se pose une phrase : ta
// remarque d'hier, ce qui te revient, ou la phrase de ta Saison.

const L = 390;
const H = 380;

function graine(n: number) {
  let s = (n * 2654435761) >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Style « savane » (choisi par Peniel) : les feuilles ovales de la première
// version, posées en étages plats comme un acacia — un dessous sombre, un
// dessus éclairé d'en haut à gauche.
type Ton = 'fonce' | 'base' | 'moyen' | 'clair';
interface Feuille { x: number; y: number; r: number; a: number; ton: Ton; reflet: boolean }

export function dessinerArbre(seed: number) {
  const hasard = graine(seed);
  const entre = (a: number, b: number) => a + (b - a) * hasard();
  const branches: { d: string; e: number }[] = [];
  const bouts: { x: number; y: number }[] = [];
  const sol = H - 14;
  const cx = L / 2;
  const haut = sol - 118;
  branches.push({ d: `M${cx},${sol} C${cx - 3},${sol - 45} ${cx + 3},${sol - 90} ${cx},${haut}`, e: 11 });

  const pousser = (x: number, y: number, ang: number, long: number, ep: number, prof: number) => {
    const x2 = x + long * Math.cos(ang);
    const y2 = y - long * Math.sin(ang);
    const qx = (x + x2) / 2 + entre(-6, 6);
    const qy = (y + y2) / 2 + entre(-5, 5);
    branches.push({ d: `M${x.toFixed(1)},${y.toFixed(1)} Q${qx.toFixed(1)},${qy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`, e: ep });
    if (prof === 0) { bouts.push({ x: x2, y: y2 }); return; }
    const n = prof > 2 ? 3 : 2;
    for (let k = 0; k < n; k++) {
      const d = k - (n - 1) / 2;
      pousser(x2, y2, ang + d * entre(0.36, 0.58) + entre(-0.1, 0.1), long * entre(0.68, 0.8), ep * 0.66, prof - 1);
    }
  };
  // Trois charpentières : une forme d'arbre, sans rien représenter d'autre.
  const nb = 3;
  for (let i = 0; i < nb; i++) {
    const ang = Math.PI / 2 + (i - (nb - 1) / 2) * entre(0.55, 0.75);
    pousser(cx, haut + 6, ang, entre(48, 62), 6, 3);
  }
  const dessous: Feuille[] = [];
  const dessus: Feuille[] = [];
  for (const b of bouts) {
    for (let k = 0; k < 9; k++) {
      dessous.push({ x: b.x + entre(-18, 18), y: b.y + 1 + entre(-2.5, 2.5), r: entre(4.5, 7), a: entre(-15, 15), ton: 'fonce', reflet: false });
    }
    for (let k = 0; k < 10; k++) {
      const x = b.x + entre(-17, 17);
      const ton: Ton = x < b.x - 6 && hasard() < 0.6 ? 'clair' : k % 3 === 0 ? 'moyen' : 'base';
      dessus.push({ x, y: b.y - 5 + entre(-3, 3), r: entre(4.5, 7.5), a: entre(-20, 20), ton, reflet: true });
    }
  }
  const feuilles = [...dessous, ...dessus];
  return { branches, feuilles };
}

export default function ArbreSaison({ seed, phrase, source }: { seed: number; phrase: string | null; source?: string }) {
  const { branches, feuilles } = useMemo(() => dessinerArbre(seed), [seed]);
  return (
    <figure className="y-arbre-saison">
      <svg viewBox={`0 74 ${L} ${H - 74}`} role="img" aria-label="L'arbre de ta Saison">
        <ellipse cx={L / 2} cy={H - 12} rx={120} ry={9} className="y-arbre-ombre" />
        {branches.map((b, i) => <path key={i} d={b.d} strokeWidth={b.e} className="y-arbre-bois" />)}
        <g className="y-arbre-feuillage">
          {feuilles.map((f, i) => (
            <g key={i} transform={`translate(${f.x.toFixed(1)} ${f.y.toFixed(1)}) rotate(${f.a.toFixed(0)})`}>
              <ellipse rx={f.r.toFixed(1)} ry={(f.r * 0.58).toFixed(1)} className={`y-sv-${f.ton}`} />
              {f.reflet && <ellipse cx={(-f.r * 0.28).toFixed(1)} cy={(-f.r * 0.16).toFixed(1)} rx={(f.r * 0.42).toFixed(1)} ry={(f.r * 0.17).toFixed(1)} className="y-sv-reflet" />}
            </g>
          ))}
        </g>
      </svg>
      {phrase && (
        <figcaption className="y-arbre-phrase">
          {source && <span className="y-caption y-muted">{source}</span>}
          <span className="y-arbre-phrase-texte">«&nbsp;{phrase}&nbsp;»</span>
        </figcaption>
      )}
    </figure>
  );
}
