// Le temps de la Saison : le jour où l'on en est, et ce qui reste du temps prévu.
// Il mesure le temps, jamais une réussite.
export default function TempsDeSaison({ debut, fin, aujourdhui }: { debut: string; fin: string | null; aujourdhui: string }) {
  const jourMs = 86_400_000;
  const d = Date.parse(debut.slice(0, 10));
  const f = fin ? Date.parse(fin.slice(0, 10)) : null;
  const n = Math.floor((Date.parse(aujourdhui) - d) / jourMs) + 1;
  const total = f ? Math.floor((f - d) / jourMs) + 1 : null;
  if (n < 1 || (total && n > total)) return null;
  return (
    <div className="y-saison-temps" aria-label={total ? `Jour ${n} sur ${total}` : `Jour ${n}`}>
      <span className="y-saison-chiffre">{n}<span className="y-saison-unite">{total ? ` / ${total} jours` : ' jours'}</span></span>
      {total && <span className="y-saison-ecoule" aria-hidden="true"><span style={{ width: `${Math.round((100 * n) / total)}%` }} /></span>}
    </div>
  );
}
