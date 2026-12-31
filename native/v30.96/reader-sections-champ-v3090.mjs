// Gabarits camion/train 2949. Seuls les quatre tracés, libellés et widgets
// de la rangée sous Imprimante sont redistribués. Le nombre reste un champ
// texte en lecture seule, piloté par le sélecteur du lecteur.
const arrondi=x=>Number(x.toFixed(6));
const ligne=[
  ['identification_balance',24,'Identification de la Balance'],
  ['type_balance',22,'Type de Balance'],
  ['section',10,'Section'],
  ['legal_pour_commerce',23,'L\\351gal pour le Commerce'],
  ['etalon_utilise',21,'\\311talon Utilis\\351']
];
const y=561.1858,h=14.5;
const total=584.57626-10.504864,ecart=total*.0062;
const colonnes=ligne.map(([nom,part,titre],index)=>{
  const unite=(total-ecart*4)/100;
  const x=10.504864+index*ecart+ligne.slice(0,index).reduce((a,c)=>a+c[1],0)*unite;
  return {nom,titre,x:arrondi(x),largeur:arrondi(part*unite)};
});
function largeurTexte(font,N,texte){
  const depart=font.lookup(N('FirstChar')).asNumber(),largeurs=font.lookup(N('Widths'));
  return [...texte].reduce((s,c)=>s+largeurs.lookup(c.charCodeAt(0)-depart).asNumber(),0)*.0095;
}
function nombre(n){
  if(!Number.isInteger(n)||n<1||n>6)throw Error('Choisissez de 1 à 6 sections.');
  return String(n);
}
function flux(L,s){
  // Flux Flate du modèle. Préserver aussi les octets WinAnsi de « à ».
  const v=L.decodePDFRawStream(s).decode();
  let texte='';
  for(let i=0;i<v.length;i+=8192)texte+=String.fromCharCode(...v.subarray(i,i+8192));
  return texte;
}
function modifierFlux(ctx,L,source,texte){
  const copie=ctx.flateStream(Uint8Array.from(texte,c=>c.charCodeAt(0)));
  for(const [cle,valeur] of source.dict.entries()){
    if(!['/Filter','/DecodeParms','/Length'].includes(cle.toString()))copie.dict.set(cle,valeur);
  }
  return copie;
}
function dessinerNombre(pdf,L,champ,valeur){
  const N=L.PDFName.of,ctx=pdf.context;
  const fontRef=pdf.catalog.lookup(N('AcroForm')).lookup(N('DR')).lookup(N('Font')).get(N('FUniform'));
  const largeur=colonnes[2].largeur;
  const tx=arrondi((largeur-largeurTexte(ctx.lookup(fontRef),N,valeur))/2);
  const texte='q /Tx BMC 1 1 '+arrondi(largeur-2)+' 12.5 re W n 0 g BT /FUniform 9.5 Tf\n'+
    '1 0 0 1 '+tx+' 3.873047 Tm ('+valeur+') Tj\nET EMC Q\n';
  const appearance=ctx.flateStream(texte,{Type:'XObject',Subtype:'Form',FormType:1,
    BBox:[0,0,largeur,h],Resources:{Font:{FUniform:fontRef}}});
  const ref=champ.lookup(N('AP'))?.get(N('N'));
  if(ref instanceof L.PDFRef)ctx.assign(ref,appearance);
  else champ.set(N('AP'),ctx.obj({N:ctx.register(appearance)}));
  champ.set(N('V'),L.PDFString.of(valeur));
}

export function actualiserChampSection3090(pdf,L,n){
  const valeur=nombre(n),form=pdf.getForm(),champ=form.getFieldMaybe('section');
  if(!(champ instanceof L.PDFTextField)||!champ.isReadOnly()||
    champ.acroField.dict.lookup(L.PDFName.of('TU'))?.decodeText()!=='Section')return false;
  dessinerNombre(pdf,L,champ.acroField.dict,valeur);
  form.markFieldAsClean(champ.ref);
  return true;
}

export function placerChampSection3090(pdf,L,n){
  const valeur=nombre(n),N=L.PDFName.of,ctx=pdf.context,form=pdf.getForm();
  const type=form.getFieldMaybe('type_balance');
  if(pdf.getPageCount()!==1||form.getFieldMaybe('section')||!(type instanceof L.PDFTextField)||
     !['Balance à camion','Balance à train'].includes(type.getText()))return false;
  const page=pdf.getPage(0),objets=page.node.Resources().lookup(N('XObject'));
  const ref=objets.get(N('CDQBodyArtwork')),original=ctx.lookup(ref);
  if(!(original instanceof L.PDFRawStream))return false;
  const font=original.dict.lookup(N('Resources')).lookup(N('Font')).lookup(N('FUniform'));
  let contenu=flux(L,original);
  const modifications=[];
  const trace='q\n0.34902 0.552941 0.768628 RG\n0.6 w\n';
  const legende='\nq\n0.34902 0.552941 0.768628 RG\n0.6 w\n/CDQUniformInk gs\nS\nQ\nQ\n'+
    'q\n0 0 0 rg\nq\n0.0 g\n/CDQUniformInk gs\nBT\n/FUniform 9.5 Tf\n100 Tz\n0.0 Tc\n1 0.0 0.0 1 ';
  function dessin({x,largeur,titre}){
    const libelle=titre.replace(/\\([0-7]{3})/g,(_,o)=>String.fromCharCode(parseInt(o,8)));
    const gauche=arrondi(x+(largeur-largeurTexte(font,N,libelle))/2);
    return trace+arrondi(x+.3)+' 561.4858 '+arrondi(largeur-.6)+' 13.9 re'+legende+
      gauche+' 578.68579 Tm\n0 0 0 rg\n('+titre+') Tj\n0.0 g\nET\nQ\nQ\n';
  }
  for(const c of colonnes){
    if(c.nom==='section')continue;
    const field=form.getFieldMaybe(c.nom);
    if(!field||field.acroField.getWidgets().length!==1)return false;
    const dict=field.acroField.dict,rect=field.acroField.getWidgets()[0].getRectangle();
    if(Math.abs(rect.y-y)>.001||Math.abs(rect.height-h)>.001||!dict.has(N('Rect')))return false;
    // Identifier chaque tracé par son libellé et sa géométrie. Les autres
    // rangées, dont Étendue vérifiée intercalée dans le flux, restent intactes.
    const fin=' 578.68579 Tm\n0 0 0 rg\n('+c.titre+') Tj\n0.0 g\nET\nQ\nQ\n';
    const end=contenu.indexOf(fin),start=contenu.lastIndexOf(trace,contenu.lastIndexOf(legende,end));
    if(start<0||end<0||contenu.indexOf(fin,end+1)!==-1)return false;
    const parties=contenu.slice(start+trace.length,end).split(legende);
    const cadre=parties[0].split(' ');
    if(parties.length!==2||cadre.length!==5||cadre[1]!=='561.4858'||cadre[3]!=='13.9'||cadre[4]!=='re'||
       Math.abs(Number(cadre[0])-rect.x-.3)>.001||Math.abs(Number(cadre[2])-rect.width+.6)>.001)return false;
    contenu=contenu.slice(0,start)+dessin(c)+(c.nom==='type_balance'?dessin(colonnes[2]):'')+contenu.slice(end+fin.length);
    const apRef=dict.lookup(N('AP'))?.get(N('N')),ap=ctx.lookup(apRef);
    if(!(apRef instanceof L.PDFRef)||!(ap instanceof L.PDFRawStream))return false;
    const old=flux(L,ap);
    const updated=old.replace(/1 1 [\d.]+ 12\.500000 re W n/,'1 1 '+arrondi(c.largeur-2)+' 12.5 re W n')
      .replace(/1 0 0 1 ([\d.]+) 3\.873047 Tm/,(_,a)=>'1 0 0 1 '+arrondi(Number(a)+(c.largeur-rect.width)/2)+' 3.873047 Tm');
    if(updated===old)return false;
    const next=modifierFlux(ctx,L,ap,updated);
    next.dict.set(N('BBox'),ctx.obj([0,0,c.largeur,h]));
    modifications.push({c,dict,apRef,next});
  }
  const mettreRect=(dict,c)=>dict.set(N('Rect'),ctx.obj([c.x,y,arrondi(c.x+c.largeur),arrondi(y+h)]));
  const section=type.acroField.dict.clone(ctx);
  section.delete(N('AP'));
  section.set(N('T'),L.PDFString.of('section'));
  section.set(N('TU'),L.PDFString.of('Section'));
  section.set(N('DV'),L.PDFString.of(valeur));
  section.set(N('MaxLen'),L.PDFNumber.of(1));
  mettreRect(section,colonnes[2]);
  dessinerNombre(pdf,L,section,valeur);
  const champRef=ctx.register(section);
  form.acroForm.addField(champRef);
  page.node.addAnnot(champRef);
  for(const {c,dict,apRef,next} of modifications){
    mettreRect(dict,c);
    ctx.assign(apRef,next);
  }
  ctx.assign(ref,modifierFlux(ctx,L,original,contenu));
  return true;
}
