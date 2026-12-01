/* OEB · Pointage de chantier · données de démonstration et stockage local */
(function () {
  const CHANTIERS = [
    { id: 'SAL', nom: 'Résidences Salomon', lieu: 'Bingerville', detail: '2 immeubles R+3', lat: 5.35560, lng: -3.88370, rayon: 250 },
    { id: 'ELI', nom: 'Élibou', lieu: 'Route de Sikensi', detail: 'Lotissement, lots de 500 m²', lat: 5.67920, lng: -4.53210, rayon: 450 },
    { id: 'TOU', nom: 'Toumodi Gogahi', lieu: 'Toumodi', detail: 'Lotissement, lots de 600 m²', lat: 6.55430, lng: -5.01350, rayon: 450 }
  ];
  // Taux journaliers : EXEMPLE, à remplacer par la grille d'OEB
  const TAUX = { "Chef d'équipe": 12000, 'Maçon': 8000, 'Ferrailleur': 8000, 'Coffreur': 8000, 'Électricien': 10000, "Conducteur d'engin": 15000, 'Manœuvre': 4500 };
  const W = [
    ['W01', 'Arsène K.', "Chef d'équipe", 'SAL'], ['W02', 'Brice Y.', 'Maçon', 'SAL'], ['W03', 'Hervé T.', 'Maçon', 'SAL'],
    ['W04', 'Lassina D.', 'Maçon', 'SAL'], ['W05', 'Désiré A.', 'Ferrailleur', 'SAL'], ['W06', 'Ibrahim S.', 'Ferrailleur', 'SAL'],
    ['W07', 'Jules N.', 'Coffreur', 'SAL'], ['W08', 'Rodrigue E.', 'Électricien', 'SAL'], ['W09', 'Moussa B.', 'Manœuvre', 'SAL'],
    ['W10', 'Yannick G.', 'Manœuvre', 'SAL'],
    ['W11', 'Serge O.', "Chef d'équipe", 'ELI'], ['W12', 'Adama C.', 'Maçon', 'ELI'], ['W13', 'Fabrice L.', 'Maçon', 'ELI'],
    ['W14', 'Siaka F.', "Conducteur d'engin", 'ELI'], ['W15', 'Didier M.', 'Manœuvre', 'ELI'], ['W16', 'Karim Z.', 'Manœuvre', 'ELI'],
    ['W17', 'Paulin W.', 'Manœuvre', 'ELI'],
    ['W18', 'Ange-Marie V.', "Chef d'équipe", 'TOU'], ['W19', 'Bakary H.', 'Maçon', 'TOU'], ['W20', 'Christian P.', 'Maçon', 'TOU'],
    ['W21', 'Oumar J.', "Conducteur d'engin", 'TOU'], ['W22', 'Évariste R.', 'Manœuvre', 'TOU'], ['W23', 'Gildas Q.', 'Manœuvre', 'TOU'],
    ['W24', 'Mamadou I.', 'Manœuvre', 'TOU']
  ].map(([id, nom, poste, ch]) => ({ id, nom, poste, ch, taux: TAUX[poste] }));

  const HORAIRE = { debut: 7 * 60 + 30, tolerance: 15, fin: 16 * 60 + 30, pause: 60 };
  const KEY = 'oeb_pointages_v1';

  const pad = n => String(n).padStart(2, '0');
  const dkey = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const hm = min => min == null ? '—' : Math.floor(min / 60) + ' h ' + pad(Math.round(min % 60));
  const hmShort = min => min == null ? '—' : Math.floor(min / 60) + 'h' + pad(Math.round(min % 60));
  const fcfa = n => Math.round(n).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ') + ' FCFA';
  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const dLong = d => JOURS[d.getDay()] + ' ' + (d.getDate() === 1 ? '1er' : d.getDate()) + ' ' + MOIS[d.getMonth()];
  const dShort = d => JOURS[d.getDay()].slice(0, 3) + '. ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1);

  function distance(a, b, c, d) {
    const R = 6371000, r = x => x * Math.PI / 180;
    const dl = r(c - a), dg = r(d - b);
    const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(dg / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  // Jour de référence : aujourd'hui, ou le dernier jour ouvré si week-end
  function refDay() {
    const d = new Date(); d.setHours(0, 0, 0, 0);
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() - 1);
    return d;
  }
  function weekDays() {
    const ref = refDay(), out = [];
    const m = new Date(ref); m.setDate(m.getDate() - (m.getDay() + 6) % 7);
    for (let d = new Date(m); d <= ref; d.setDate(d.getDate() + 1)) out.push(new Date(d));
    return out;
  }
  function isToday(d) { const t = new Date(); return dkey(d) === dkey(t); }
  function nowMin() { const t = new Date(); return t.getHours() * 60 + t.getMinutes(); }

  // Générateur pseudo-aléatoire stable (mêmes données à chaque ouverture)
  function rnd(seed) { let h = 2166136261; for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; }; }

  // Évènements forcés du jour de référence, pour une démo parlante
  const FORCE = { absent: ['W09', 'W16'], retard: { W03: 8 * 60 + 12, W13: 7 * 60 + 58, W22: 8 * 60 + 31 }, alerte: { W15: 1840 } };

  function seed() {
    const days = weekDays(), ref = days[days.length - 1], out = [];
    days.forEach(d => {
      const k = dkey(d), last = k === dkey(ref);
      W.forEach(w => {
        const r = rnd(k + w.id), c = CHANTIERS.find(x => x.id === w.ch);
        let absent = r() < 0.05, arr, dep, dist = Math.round(r() * c.rayon * 0.6);
        if (last) absent = FORCE.absent.includes(w.id);
        if (absent) return;
        arr = HORAIRE.debut - 25 + Math.round(r() * 38);
        if (r() < 0.12) arr = HORAIRE.debut + HORAIRE.tolerance + 1 + Math.round(r() * 50);
        if (last && FORCE.retard[w.id]) arr = FORCE.retard[w.id];
        if (last && !FORCE.retard[w.id] && arr > HORAIRE.debut + HORAIRE.tolerance) arr = HORAIRE.debut - 10;
        dep = HORAIRE.fin - 5 + Math.round(r() * 50);
        if (r() < 0.04) dep = 12 * 60 + 30 + Math.round(r() * 60);
        let alerte = false;
        if (last && FORCE.alerte[w.id]) { dist = FORCE.alerte[w.id]; alerte = true; }
        else if (!last && r() < 0.012) { dist = 900 + Math.round(r() * 2500); alerte = true; }
        out.push({ wid: w.id, ch: w.ch, jour: k, type: 'arrivee', min: arr, dist, dans: !alerte, demo: true });
        const depOk = !(last && isToday(d) && nowMin() < dep);
        if (depOk) out.push({ wid: w.id, ch: w.ch, jour: k, type: 'depart', min: dep, dist: Math.round(r() * c.rayon * 0.6), dans: true, demo: true });
      });
    });
    return out;
  }

  function loadReal() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function saveReal(list) { localStorage.setItem(KEY, JSON.stringify(list)); }
  function addReal(p) {
    const list = loadReal(); list.push(p);
    try { saveReal(list); } catch (e) { delete p.photo; list[list.length - 1] = p; saveReal(list); }
    return p;
  }
  function resetReal() { localStorage.removeItem(KEY); }

  // Fusion : un vrai pointage remplace celui de la démo pour la même personne, le même jour et le même sens
  function all() {
    const real = loadReal().map(p => ({ ...p, demo: false }));
    const keys = new Set(real.map(p => p.wid + p.jour + p.type));
    return seed().filter(p => !keys.has(p.wid + p.jour + p.type)).concat(real);
  }

  // Une ligne par personne et par jour
  function feuille(jour, list) {
    list = list || all();
    return W.map(w => {
      const ps = list.filter(p => p.wid === w.id && p.jour === jour);
      const a = ps.filter(p => p.type === 'arrivee').sort((x, y) => x.min - y.min)[0];
      const dps = ps.filter(p => p.type === 'depart').sort((x, y) => y.min - x.min)[0];
      const ch = (a || dps || {}).ch || w.ch;
      let heures = null;
      if (a && dps && dps.min > a.min) { const brut = dps.min - a.min; heures = brut > 6 * 60 ? brut - HORAIRE.pause : brut; }
      const present = !!a;
      const retard = a ? Math.max(0, a.min - HORAIRE.debut - HORAIRE.tolerance) : 0;
      const alertes = ps.filter(p => !p.dans);
      let cout = 0;
      if (present) cout = heures == null ? w.taux : (heures < 4 * 60 ? w.taux / 2 : w.taux);
      return { w, ch, a, d: dps, heures, present, retard, alertes, cout, photo: (ps.find(p => p.photo) || {}).photo };
    });
  }

  window.OEB = { CHANTIERS, W, TAUX, HORAIRE, KEY, pad, dkey, hm, hmShort, fcfa, dLong, dShort, distance, refDay, weekDays, isToday, nowMin, loadReal, addReal, resetReal, all, feuille, JOURS, MOIS };
})();
