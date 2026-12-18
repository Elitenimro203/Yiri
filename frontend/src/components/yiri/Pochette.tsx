import type { CSSProperties } from 'react';
import type { Teinte } from '../../api/ambiances';
import { Forme, hauteursOnde, motifTissage } from '../../lib/formeAmbiance';

// Le visage d'une ambiance. Quatre formes possibles :
//   disque  : un vinyle aux couleurs de l'humeur ;
//   lumiere : une lumière qui se couche sur l'eau, propre à chaque teinte ;
//   tissage : un motif tissé, inspiré des pagnes baoulé et du kita ;
//   onde    : les barres d'un son, qui bougent quand la musique joue.

type Props = {
  forme: Forme;
  nom?: string;
  teinte?: Teinte;
  taille?: number;
  hauteur?: number;
  vivant?: boolean;
  silence?: boolean;
};

export default function Pochette({ forme, nom = '', teinte, taille = 72, hauteur, vivant = false, silence = false }: Props) {
  const h = forme === 'disque' ? taille : hauteur ?? taille;
  const style = { width: taille, height: h, '--s': `${taille}px` } as CSSProperties;
  const classes = (forme === 'disque'
    ? ['y-poch', 'y-flow-disque', vivant ? 'y-flow-disque-tourne' : '', silence ? 'y-flow-disque-silence' : '']
    : ['y-poch', `y-poch-${forme}`, vivant ? 'y-poch-vivant' : '', silence ? 'y-poch-silence' : '']
  ).filter(Boolean).join(' ');
  return (
    <span className={classes} data-teinte={silence ? undefined : teinte} data-motif={forme === 'tissage' ? motifTissage(nom) : undefined} style={style} aria-hidden="true">
      {forme === 'disque' && <span className="y-flow-disque-trou" />}
      {forme === 'lumiere' && (
        <>
          <span className="y-poch-soleil" />
          <span className="y-poch-eau" />
        </>
      )}
      {forme === 'tissage' && <span className="y-poch-trame" />}
      {forme === 'onde' && (
        <span className="y-poch-barres">
          {(silence ? [8, 8, 8, 8, 8, 8, 8] : hauteursOnde(nom)).map((v, i) => (
            <span key={i} className="y-poch-barre" style={{ height: `${v}%`, animationDelay: `${(i * 137) % 900}ms` } as CSSProperties} />
          ))}
        </span>
      )}
    </span>
  );
}
