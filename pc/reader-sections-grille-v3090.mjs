// Rapports camion et train. Les indices des témoins sont propres au modèle,
// même lorsque les champs de mesure ont exactement le même nom.
const TEMOINS_CAMION = [
  [14, 15, 16, 17, 18, 19], [25, 24, 23, 22, 21, 20],
  [26, 27, 28, 29, 30, 31], [37, 36, 35, 34, 33, 32],
];
const TEMOINS_TRAIN = [
  [14, 15, 22, 23, 24, 25], [17, 16, 26, 27, 28, 29],
  [18, 19, 30, 31, 32, 33], [21, 20, 34, 35, 36, 37],
];
const GAUCHES = [150.44019, 222.69713, 295.45408, 368.21104, 440.96797, 513.7249];
const DROITE = 584.57626;
const BAS = [213.50794, 196.56592, 179.62397, 162.68195];
const BLEU = '0.34902 0.552941 0.768628 RG\n0.6 w\n';
const arrondi = v => Number(v.toFixed(5));

function colonnes(n) {
  const pas = (DROITE - GAUCHES[0] + 4) / n;
  return Array.from({ length: n }, (_, i) => {
    const x = n === 6 ? GAUCHES[i] : arrondi(GAUCHES[0] + i * pas);
    const fin = n === 6 ? (GAUCHES[i + 1] ?? DROITE + 4) - 4 : x + pas - 4;
    return { x, largeur: arrondi(fin - x) };
  });
}

// La lecture et la réécriture conservent les octets des autres opérateurs
// (y compris les accents en encodage PDF) et le dictionnaire de ressources.
function contenu(L, flux) {
  const octets = L.decodePDFRawStream(flux).decode();
  let s = '';
  for (let i = 0; i < octets.length; i += 8192) {
    s += String.fromCharCode(...octets.subarray(i, i + 8192));
  }
  return s;
}

function remplacer(pdf, L, flux, texte) {
  const ctx = pdf.context;
  const ref = ctx.getObjectRef(flux);
  if (!ref) throw new Error('Flux de grille sans référence.');
  const compresse = ctx.flateStream(Uint8Array.from(texte, c => c.charCodeAt(0)));
  const dict = flux.dict.clone();
  dict.set(L.PDFName.of('Filter'), L.PDFName.of('FlateDecode'));
  dict.delete(L.PDFName.of('DecodeParms'));
  ctx.assign(ref, L.PDFRawStream.of(dict, compresse.contents));
}

// Les trois zones sont remplacées à la source, jamais recouvertes.
// Repères persistants pour les réouvertures et les changements successifs.
function zone(s, nom, debut, fin, dessin, inclureFin = false) {
  const a = '%CDQ3090-' + nom + '\n', b = '%FinCDQ3090-' + nom + '\n';
  const deja = s.includes(a);
  const i = s.indexOf(deja ? a : debut);
  const j = deja ? s.indexOf(b, i + a.length)
    : typeof fin === 'number' ? fin : s.indexOf(fin, i + debut.length);
  if (i < 0 || j < 0) throw new Error('Tracé de grille introuvable (' + nom + ').');
  return s.slice(0, i) + a + dessin + b + s.slice(j + (deja ? b.length : inclureFin ? fin.length : 0));
}

function titres(s, train, cols) {
  const matrice = 'q\n1 0 0 -1 0 892.52249 cm\n';
  const debut = train ? 'q\n1 0 0 1 0 -50.632654 cm\n0.290196 0.662745 1 rg\n' + BLEU + '150.44019 256.17805 m\n'
    : matrice + '150 643.890991 69 17.109009 re\n';
  const fin = train ? 'q\n1 0 0 1 0 -50.632654 cm\n1 1 1 rg\n' + BLEU + '10.504865 239.70603 m\n'
    : matrice + '94 730 114 2.2700196 re\n';
  if (!train && s.includes(matrice + '182 652 4 7 re\n')) {
    // Le camion a aussi six chiffres blancs hérités sous les titres.
    s = zone(s, 'anciens', matrice + '182 652 4 7 re\n', matrice + '10 661 94 0.5819702 re\n', '');
  }
  const cadre = train ? '1 0 0 1 0 -50.632654 cm\n' : '/CDQUniformInk gs\n';
  const y = train ? 256.17805 : 231.604499;
  // Dans le camion à six sections, les tracés imprimés d'origine sont arrondis
  // au millième de point. Les conserver au retour à la grille initiale.
  const sixCamion = !train && cols.length === 6;
  const cases = cols.map(({ x, largeur }, i) => {
    if (sixCamion) {
      x = [150.441, 222.695, 295.453, 368.211, 440.969, 513.727][i];
      largeur = i === 0 ? 68.254 : i === 5 ? 70.85199 : 68.757999;
    }
    return x + ' ' + y + ' ' + largeur + ' 16.5 re B\n';
  }).join('');
  s = zone(s, 'titres', debut, fin, 'q\n' + cadre + '0.290196 0.662745 1 rg\n' + BLEU + cases + 'Q\n');
  // Garder le corps, la police et le centrage optique de chaque chiffre.
  const police = train ? '/CDQ2918B 9.5 Tf\n' : '/FUniform 9.5 Tf\n100 Tz\n0.0 Tc\n';
  const base = train ? [261.044139, 261.002391, 261.048778, 261.051097, 261.097484, 261.060374]
    : [236.470588, 236.42884, 236.475226, 236.477546, 236.523933, 236.486823];
  const origine = train ? [182.54156, 254.698286, 327.506266, 400.205228, 472.925048, 546.685126]
    : [182.5409, 254.69668, 327.505706, 400.205722, 472.926613, 546.687541];
  const initiales = colonnes(6);
  const chiffres = cols.map(({ x, largeur }, i) => {
    const dx = x - initiales[i].x + (largeur - initiales[i].largeur) / 2;
    return '1 0 0 1 ' + arrondi(origine[i] + dx) + ' ' + base[i] + ' Tm\n(' + (i + 1) + ') Tj\n';
  }).join('');
  const debutTexte = train ? 'q\n0.0 g\nBT\n' + police + '1 0.0 0.0 1 182.54156 '
    : 'q\n0.0 g\nq\n0.0 g\n/CDQUniformInk gs\nBT\n' + police + '1 0.0 0.0 1 182.5409 ';
  const finTexte = '(6) Tj\n0.0 g\nET\nQ\n' + (train ? '' : 'Q\n');
  return zone(s, 'numeros', debutTexte, finTexte,
    'q\n0 g\n' + (train ? '' : '/CDQUniformInk gs\n') + 'BT\n' + police + chiffres + 'ET\nQ\n', true);
}

function cadres(s, cols) {
  const debut = 'q\n' + BLEU + '150.7402 213.8079 67.6569 13.9 re\n';
  const rects = BAS.map(y => cols.map(({ x, largeur }) =>
    arrondi(x + .3) + ' ' + arrondi(y + .3) + ' ' + arrondi(largeur - .6) + ' 13.9 re S\n'
  ).join('')).join('');
  let fin;
  if (!s.includes('%CDQ3090-cadres\n')) {
    const i = s.indexOf(debut);
    const modele = /q\n0\.34902 0\.552941 0\.768628 RG\n0\.6 w\n[\d.]+ [\d.]+ [\d.]+ 13\.9 re\nq\n0\.34902 0\.552941 0\.768628 RG\n0\.6 w\n\/CDQUniformInk gs\nS\nQ\nQ\n/y;
    modele.lastIndex = i;
    for (let k = 0; k < 24; k++) {
      if (i < 0 || !modele.test(s)) throw new Error('Grille de mesures incompatible.');
    }
    fin = modele.lastIndex;
  }
  return zone(s, 'cadres', debut, fin, 'q\n' + BLEU + '/CDQUniformInk gs\n' + rects + 'Q\n');
}

// Les apparences de couleur sont partagées par les cellules de même largeur.
// Agrandir uniquement le cadre, sans étirer les pastilles ni les chiffres.
function ajusterApparence(pdf, L, widget, largeur, type, vues) {
  const N = L.PDFName.of;
  const normal = widget.dict.lookup(N('AP'))?.lookup(N('N'));
  const flux = type === 'texte' ? normal : normal?.lookup(N('Yes'));
  if (!flux?.dict || vues.has(flux)) return;
  vues.add(flux);
  const boite = flux.dict.lookup(N('BBox'))?.asRectangle();
  if (!boite || Math.abs(boite.width - largeur) < .0001) return;
  const { x, y, width, height } = boite;
  if (type === 'texte') {
    const milieu = x + width / 2;
    flux.dict.set(N('BBox'), pdf.context.obj([arrondi(milieu - largeur / 2), y, arrondi(milieu + largeur / 2), y + height]));
    return;
  }
  const s = contenu(L, flux);
  const nouveau = s.replace(/0\.3 0\.3 [\d.]+ ([\d.]+) re\nS/, '0.3 0.3 ' + arrondi(largeur - .6) + ' $1 re\nS');
  if (nouveau !== s) {
    flux.dict.set(N('BBox'), pdf.context.obj([x, y, x + largeur, y + height]));
    remplacer(pdf, L, flux, nouveau);
  }
}

export function placerGrilleSections3090(pdf, L, n) {
  if (!Number.isInteger(n) || n < 1 || n > 6) throw new RangeError('Choisir de 1 à 6 sections.');
  const N = L.PDFName.of;
  const xobj = flux => flux.dict.lookup(N('Resources')).lookup(N('XObject'));
  const corps = pdf.getPage(0).node.Resources().lookup(N('XObject')).lookup(N('CDQBodyArtwork'));
  const bas = xobj(xobj(corps).lookup(N('CDQUniformLower')));
  const camion = bas.lookup(N('CDQcut1'));
  const entete = camion || xobj(bas.lookup(N('Fm18'))).lookup(N('Fm1'));
  const temoins = camion ? TEMOINS_CAMION : TEMOINS_TRAIN;
  const cols = colonnes(n);
  const avant = contenu(L, corps);
  if (n === 6 && !avant.includes('%CDQ3090-cadres\n')) return;
  const apres = cadres(avant, cols);
  const initial = contenu(L, entete);
  const nouveau = titres(initial, !camion, cols);
  const champs = new Map(pdf.getForm().getFields().map(f => [f.getName(), f]));
  const cellules = [];
  BAS.forEach((y, ligne) => {
    temoins[ligne].forEach((index, col) => {
      const nom = 'B4_' + (ligne % 2 ? 'Retour' : 'Aller') + '_P' + (col + 1)
        + (ligne < 2 ? '_AvantCorrection' : '_ApresCorrection');
      for (const type of ['texte', 'green', 'red', 'neutral']) {
        const cle = type === 'texte' ? nom : '_cdq_visual_p' + index + '_' + type;
        const widget = champs.get(cle)?.acroField.getWidgets()[0];
        if (!widget) throw new Error('Champ de grille introuvable : ' + cle);
        cellules.push({ widget, type, y, colonne: cols[col] });
      }
    });
  });
  if (nouveau !== initial) remplacer(pdf, L, entete, nouveau);
  if (apres !== avant) remplacer(pdf, L, corps, apres);
  const vues = new Set();
  for (const { widget, type, y, colonne } of cellules) {
    const flags = widget.getFlags();
    if (!colonne) {
      // Hidden + NoView, sans Print ni zone de saisie. Garder la valeur et les actions.
      widget.setFlags((flags & ~4) | 34);
      widget.dict.set(N('Rect'), pdf.context.obj([0, 0, 0, 0]));
      continue;
    }
    const { x, largeur } = colonne;
    widget.setFlags((flags & ~34) | 4);
    widget.dict.set(N('Rect'), pdf.context.obj([x, y, arrondi(x + largeur), arrondi(y + 14.5)]));
    if (type !== 'neutral') ajusterApparence(pdf, L, widget, largeur, type, vues);
  }
}
