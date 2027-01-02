import {authoredUniformTrialTextSpecV2935} from './reader-authored-text-v2935.mjs';
// One reader-owned choice interface. PDF fields only store values and calculate.
// No PDF field is moved, hidden or made read-only while this dialog is open.
const TITLES={frequence:'Fréquence d’étalonnage',points_test:'Points de test',client_technicien:'Technicien',frequence_etalonnage:"Fréquence d’étalonnage",legal_pour_commerce:'Légal pour le commerce',unite_mesure:'Unité de mesure',etalon_utilise:'Étalon utilisé'};
Object.assign(TITLES,{essai_cdq_client_technicien:'Technicien',essai_cdq_frequence_etalonnage:'Fréquence d’étalonnage',essai_cdq_legal_commerce:'Légal pour le commerce',essai_cdq_unite:'Unité de mesure',essai_cdq_etalon_utilise:'Étalon utilisé'});
const CDQ_STANDARD_KITS=Object.freeze(['Kit X','X1-X10','Kit Y','Y1-Y10','Kit Z','Z1-Z10','C1-C50','CDQ1882020','CDQ1882022','B1-B20','Kit CDQ2-1']);

// Metrics of the shared WinAnsi /FRC font, in thousandths of an em. Keeping
// caption fitting independent of the DOM also lets the PDF save worker use
// the same whole-label rule as the live choice button.
const CDQ_PROBLEM_RC_WIDTHS=Object.freeze([229,246,320,548,494,633,544,175,314,319,431,497,197,248,264,371,494,494,494,494,494,494,494,494,494,494,233,203,446,479,460,422,769,577,546,567,571,497,481,591,620,250,483,545,476,755,620,601,554,601,531,519,521,562,561,762,551,525,523,250,370,250,371,405,309,479,493,462,496,469,316,493,483,229,224,451,229,753,484,502,493,500,305,456,296,483,428,650,439,417,439,307,244,307,589,392,494,1026,195,310,327,590,483,500,428,819,519,272,827,1026,523,1026,1026,195,195,334,337,337,572,678,428,548,456,272,777,1026,439,525,229,232,480,511,713,464,240,538,418,786,396,418,487,248,786,415,374,470,330,330,313,499,435,244,229,330,403,418,638,678,673,422,577,577,577,577,577,577,812,567,497,497,497,497,250,250,250,250,585,620,601,601,601,601,601,471,601,562,562,562,562,525,515,522,479,479,479,479,479,479,729,462,469,469,469,469,235,235,235,235,514,484,502,502,502,502,502,500,499,483,483,483,483,417,508,417]);
export const cdqPlainProblemLabelV3=label=>String(label??'').replace(/\u200b/g,'').replace(/[\u00a0\u202f]/g,' ').replace(/\s+/g,' ').trim();
const CDQ_CP1252_CODES=Object.freeze({8364:128,8218:130,402:131,8222:132,8230:133,8224:134,8225:135,710:136,8240:137,352:138,8249:139,338:140,381:142,8216:145,8217:146,8220:147,8221:148,8226:149,8211:150,8212:151,732:152,8482:153,353:154,8250:155,339:156,382:158,376:159});
export function cdqWinAnsiCodeV4(char){const code=char.codePointAt(0);return code>=32&&code<=255&&!(code>=127&&code<160)?code:CDQ_CP1252_CODES[code]??null;}
export function cdqTrialTextWidthV4(text,size){return Array.from(text).reduce((sum,char)=>sum+(CDQ_PROBLEM_RC_WIDTHS[(cdqWinAnsiCodeV4(char)??32)-32]??500),0)*size/1000;}
const CDQ_TRIAL_TEXT_SPECS=Object.freeze({
  essai_cdq_probleme_constate:{base:10.008,width:181.269394,height:16.392157,multiline:false},
  essai_cdq_commentaire:{base:10.094,width:336.6431595,height:14.6666666,multiline:false},
  essai_cdq_precisions:{base:10.094,width:229.607898,height:16.392157,multiline:false},
  essai_cdq_problemes_detail:{base:9.490,width:581.788434,height:40.5490199,multiline:true},
  essai_cdq_resume_texte_central:{base:10.353,width:359.4316485,height:12.9411764,multiline:false},
  essai_cdq_resume_texte_ecc:{base:10.353,width:345.1334182,height:12.9411765,multiline:false},
  essai_cdq_resume_texte_state:{base:10.353,width:339.8227914,height:12.9411765,multiline:false}
});
export function cdqTrialTextSpecV4(name){return CDQ_TRIAL_TEXT_SPECS[name]||null;}
export function cdqFitTrialTextV4(value,width,height,base,multiline=false,measure=cdqTrialTextWidthV4){
  const text=String(value??'').replace(/\r\n?/g,'\n').replace(/\t/g,' '),available=Math.max(.001,width-6),top=Math.round(base*1000)/1000;
  const linesAt=size=>{
    if(!multiline)return [text.replace(/\n/g,' ')];
    const lines=[];
    for(const paragraph of text.split('\n')){
      let line='';
      for(const word of paragraph.split(' ')){
        const joined=(line+' '+word).trim();
        if(line&&measure(joined,size)>available){lines.push(line);line=word;}else line=joined;
      }
      lines.push(line);
    }
    return lines;
  };
  const fits=(size,lines)=>lines.every(line=>measure(line,size)<=available+.000001)&&(!multiline||lines.length*size*1.19<=Math.max(.001,height-6)+.000001);
  let size=top,lines=linesAt(size);
  if(!fits(size,lines)){
    if(!multiline)size=top*available/Math.max(measure(lines[0],top),.001);
    else{let low=0,high=top;for(let i=0;i<40;i++){const middle=(low+high)/2;if(fits(middle,linesAt(middle)))low=middle;else high=middle;}size=low;}
    size=Math.max(.001,Math.floor(size*1000)/1000);lines=linesAt(size);
  }
  return {text:lines.join('\n'),lines,size};
}
export function cdqProblemCaptionV3(labels,available,size,measure=cdqTrialTextWidthV4){
  const names=labels.map(cdqPlainProblemLabelV3).filter(Boolean);
  if(!names.length)names.push('Aucun problème constaté');
  const text=names.length>1?'Plusieurs problèmes constatés':names[0].replace(/ \(corrigé\)$/,'');
  return {text,size,shown:names.length,total:names.length};
}
export function cdqFitDetailTextV2864(value,width,height,base,measure=cdqTrialTextWidthV4){
  const full=cdqFitTrialTextV4(value,width,Infinity,base,true,measure);
  // The twelve approved causes fit at most four lines. Preserve their font;
  // only remove excess leading/margins. Legacy longer content keeps its fit.
  if(full.size===base&&full.lines.length<=4&&(full.lines.length-1)*1.03*base+.958*base+1<=height+.02)return {...full,lineHeight:1.03,padding:.5,ascent:.75};
  return {...cdqFitTrialTextV4(value,width,height,base,true,measure),lineHeight:1.19,padding:3,ascent:.83};
}
let cdqDomFitCanvasV4=null;
export function cdqTrialDomTextWidthV2935(element,text,size,spec){
  cdqDomFitCanvasV4??=element.ownerDocument.createElement('canvas').getContext('2d');
  cdqDomFitCanvasV4.font=(spec?.cssFontWeight||'400')+' '+size+'px '+(spec?.cssFontFamily||'CDQSummary, Arial, sans-serif');
  return cdqDomFitCanvasV4.measureText(text).width;
}
export function cdqFitTrialDomTextV4(value,element,spec,scale){
  const css=getComputedStyle(element),width=parseFloat(css.width)||element.getBoundingClientRect().width,height=parseFloat(css.height)||element.getBoundingClientRect().height;
  const padding=3*scale,availableWidth=Math.max(.001,width-2*padding),availableHeight=Math.max(.001,height-(spec.multiline?2*padding:0));
  const base=spec.base*scale;
  if(!(width>0&&height>0))return {text:String(value??''),lines:[String(value??'')],size:base,width,height,padding};
  cdqDomFitCanvasV4??=element.ownerDocument.createElement('canvas').getContext('2d');
  const measure=(text,size)=>cdqTrialDomTextWidthV2935(element,text,size,spec);
  // Chromium rounds advances at tiny sizes. Use its actual shaping rather
  // than assuming that PDF font units scale perfectly into subpixel glyphs.
  const nativeFit=cdqFitTrialTextV4(value,availableWidth+6,availableHeight+6,base,spec.multiline,measure);
  let size=nativeFit.size;
  if(!spec.multiline&&measure(nativeFit.lines[0],base)>availableWidth+.000001){
    let low=0,high=base;for(let i=0;i<40;i++){const middle=(low+high)/2;if(measure(nativeFit.lines[0],middle)<=availableWidth)low=middle;else high=middle;}
    size=Math.max(.001,Math.floor(low*1000)/1000);
  }
  if(size>=Math.round(base*1000)/1000-.000001&&measure(nativeFit.lines.join(' '),base)<=availableWidth+.000001&&!spec.multiline)size=base;
  return {...nativeFit,size,width,height,padding};
}

export function installReaderChoices({surface,onConfirm,siloPoints=null,sections=null,commitProblem,problemWarning=()=>false,onOpen=()=>{},onClose=()=>{},isReadOnly=()=>false}){
  const entries=new Map();let current=null,draft=new Set(),problemMode=false,problemMultiple=false;
  const dialog=document.createElement('dialog');dialog.id='choiceDialog';dialog.setAttribute('aria-labelledby','choiceTitle');
  const title=document.createElement('h2');title.id='choiceTitle';
  const help=document.createElement('p');help.id='choiceHelp';help.className='choice-help';help.hidden=true;
  help.textContent='Plusieurs problèmes possibles. Un seul état par ligne.';
  const list=document.createElement('div');list.id='choiceOptions';
  const footer=document.createElement('div');footer.className='choice-footer';
  const cancel=document.createElement('button');cancel.type='button';cancel.id='choiceCancel';cancel.textContent='Annuler';
  const done=document.createElement('button');done.type='button';done.id='choiceDone';done.className='primary';done.textContent='Terminer';
  footer.append(cancel,done);dialog.append(title,help,list,footer);document.body.append(dialog);
  // Explicit pages on short viewports; no scroll/pinch interception of taps.
  const pages=document.createElement('nav');pages.className='choice-pages';pages.hidden=true;
  pages.setAttribute('aria-label','Pages des problèmes');
  const prev=document.createElement('button'),pageLabel=document.createElement('span'),nextPage=document.createElement('button');
  prev.type=nextPage.type='button';prev.textContent='Précédent';nextPage.textContent='Suivant';
  pages.append(prev,pageLabel,nextPage);footer.before(pages);
  let page=0,pageRows=[],pageCount=1;
  function showPage(){
    page=Math.min(Math.max(0,page),pageCount-1);
    for(const [index,rows]of pageRows.entries())for(const row of rows)row.hidden=index!==page;
    prev.disabled=page===0;nextPage.disabled=page===pageCount-1;
    pageLabel.textContent=(page+1)+' / '+pageCount;
  }
  function paginate(){
    if(!current||!problemMode)return;
    const rows=Array.from(list.querySelectorAll('.choice-problem-pair'));
    for(const row of rows)row.hidden=false;
    pages.hidden=false;
    const fixed=Array.from(list.children).filter(row=>!rows.includes(row)).reduce((sum,row)=>sum+row.getBoundingClientRect().height,0);
    const heights=rows.map(row=>Math.max(44,row.getBoundingClientRect().height));
    const available=Math.max(44,list.clientHeight-fixed-4);
    pageRows=[[]];let used=0;
    rows.forEach((row,index)=>{const height=heights[index];if(used&&used+height>available){pageRows.push([]);used=0;}pageRows[pageRows.length-1].push(row);used+=height;});
    pageCount=pageRows.length;showPage();
  }
  prev.addEventListener('click',()=>{page--;showPage();});
  nextPage.addEventListener('click',()=>{page++;showPage();});
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(paginate):null;
  observer?.observe(list);

  const nameOf=entry=>entry.select?.name||entry.input?.name||entry.button?.name||'';
  const multipleOf=entry=>(entry.kind==='kit-text'||entry.kind==='kit-native')||!!entry.select?.multiple;
  const disabledOf=entry=>entry.quantity||entry.kind==='kit-native'||entry.kind==='kit-text'?false:!!(entry.select?.disabled||entry.input?.disabled);
  const sourceOf=entry=>entry.select||entry.input;
  const titleOf=entry=>entry.quantity?.title||TITLES[nameOf(entry)]||sourceOf(entry)?.title||nameOf(entry);

  function selected(entry){
    if(entry.quantity)return [String(entry.count)];
    if((entry.kind==='kit-text'||entry.kind==='kit-native')){
      const text=String(entry.input?.value||'').trim();
      return text?text.split(/\s*\+\s*/).map(x=>x.trim()).filter(Boolean):[];
    }
    return Array.from(entry.select.selectedOptions).filter(o=>o.value.trim()).map(o=>o.value);
  }
  // Group identical periods in the menu only. Keep the PDF's original
  // option (including an annual alias) when an old choice is confirmed.
  const frequencyNames=new Set(['frequence','frequence_etalonnage','essai_cdq_frequence_etalonnage']);
  const inMonths=label=>label==='1 an'?'12 mois':label==='2 ans'?'24 mois':label;
  // Le formulaire de compteuse est conçu sans colonne, y compris dans la
  // Liste. Filtrer le dialogue CDQ sans réécrire les options PDF de la table.
  function colonneCompteuse(){
    const type=entries.get('type_balance')?.select,col=entries.get('colonne')?.select;
    if(type?.value!=='Balance compteuse'||!col||col.disabled||col.multiple)return null;
    const valeurs=select=>Array.from(select.options,o=>o.value).filter(Boolean).join('|');
    return valeurs(type)==='Balance de table|Balance compteuse'&&valeurs(col)==='Sans|Avec'?col:null;
  }
  function options(entry){
    if(entry.quantity)return entry.quantity.values.map(n=>({value:String(n),label:entry.quantity.label(n)}));
    if((entry.kind==='kit-text'||entry.kind==='kit-native'))return CDQ_STANDARD_KITS.map(value=>({value,label:value}));
    const all=Array.from(entry.select.options)
      .filter(option=>option.value.trim())
      .map(option=>({value:option.value,label:option.textContent.trim()}));
    if(nameOf(entry)==='colonne'&&colonneCompteuse())return all.filter(o=>o.value==='Sans');
    if(multipleOf(entry)||nameOf(entry)!=='frequence')return all;
    const unique=new Map();
    for(const option of all){
      const text=cdqPlainProblemLabelV3(option.label),label=inMonths(text),existing=unique.get(label);
      if(!existing||option.value===entry.select.value||
        (existing.value!==entry.select.value&&text===label))unique.set(label,{...option,label});
    }
    return [...unique.values()];
  }
  // Pair only the known problem field, and only when every original option can
  // be represented. The PDF's export values and its own calculations stay intact.
  function problemPairs(entry){
    if(entry.kind!=='select'||!['probleme_constate','essai_cdq_probleme_constate'].includes(nameOf(entry)))return null;
    const all=options(entry),byValue=new Map(all.map(option=>[option.value,option]));
    if(byValue.size!==all.length||!byValue.has('aucun'))return null;
    const base=all.filter(option=>option.value!=='aucun'&&!option.value.endsWith('_corrige'));
    if(!base.length||all.length!==1+base.length*2||base.some(option=>!byValue.has(option.value+'_corrige')))return null;
    return {none:byValue.get('aucun'),rows:base.map(option=>({problem:option,corrected:byValue.get(option.value+'_corrige')}))};
  }
  // PDF.js uses nonbreaking spaces, and some PDFs add zero-width menu breaks.
  // Normalize presentation text only, never the <option> or its export value.
  const plainLabel=cdqPlainProblemLabelV3;
  function problemDraft(values,pairs){
    const given=new Set(values),normalized=new Set();
    for(const {problem,corrected}of pairs.rows){
      if(given.has(problem.value))normalized.add(problem.value);
      else if(given.has(corrected.value))normalized.add(corrected.value);
    }
    if(!normalized.size)normalized.add(pairs.none.value);
    return normalized;
  }
  function labels(entry){
    if(entry.quantity)return [String(entry.count)];
    if((entry.kind==='kit-text'||entry.kind==='kit-native'))return selected(entry);
    return Array.from(entry.select.selectedOptions).map(o=>o.textContent.trim()).filter(Boolean);
  }
  function paint(entry){
    let currentLabels=labels(entry);
    let display=currentLabels.join(' + ');
    const pairs=entry.select?.multiple?problemPairs(entry):null;
    const css=getComputedStyle(sourceOf(entry));
    entry.button.style.fontSize=css.fontSize;
    entry.button.style.fontFamily=css.fontFamily;
    entry.button.style.fontWeight=css.fontWeight;
    if(pairs&&nameOf(entry)==='essai_cdq_probleme_constate'){
      const chosen=problemDraft(selected(entry),pairs),all=[pairs.none,...pairs.rows.flatMap(row=>[row.problem,row.corrected])];
      currentLabels=all.filter(option=>chosen.has(option.value)).map(option=>plainLabel(option.label));
      const source=sourceOf(entry),spec=authoredUniformTrialTextSpecV2935(cdqTrialTextSpecV4(nameOf(entry)),source.dataset.cdqAuthoredTextFont,source.dataset.cdqAuthoredTextBase),scale=(parseFloat(css.fontSize)||spec.base)/spec.base;
      const caption=cdqProblemCaptionV3(currentLabels,spec.width-6,spec.base,spec.authoredUniform?(text,size)=>cdqTrialDomTextWidthV2935(source,text,size,spec):undefined);
      const fitted={size:spec.base*scale};
      display=caption.text;
      entry.button.style.setProperty('font-size',fitted.size+'px','important');
      entry.button.style.fontFamily=spec.cssFontFamily||'CDQSummary, Arial, sans-serif';
      entry.button.style.fontWeight=spec.cssFontWeight||'400';
      if(entry.label){entry.label.style.textAlign='left';entry.label.style.padding='0 '+(3*scale)+'px';entry.label.style.textOverflow='clip';}
    }else if(pairs){
      const count=Array.from(problemDraft(selected(entry),pairs)).filter(value=>value!==pairs.none.value).length;
      display=count>1?'Plusieurs problèmes constatés':count?plainLabel(currentLabels[0]).replace(/ \(corrigé\)$/,''):'Aucun problème constaté';
    }
    if(entry.quantity)currentLabels=[entry.quantity.label(entry.count)];
    if(entry.label)entry.label.textContent=display;
    entry.button.title=currentLabels.join(' ; ');
    entry.button.setAttribute('aria-label',titleOf(entry)+(currentLabels.length?' : '+currentLabels.join(', '):''));
    entry.button.disabled=disabledOf(entry)||isReadOnly();
  }
  function commit(entry){
    if((entry.kind==='kit-text'||entry.kind==='kit-native')){
      const values=Array.from(draft);
      const text=values.join(' + ');
      entry.input.value=text;
      // Mirror the private kit-order field used by the PDF's Acrobat menu. This
      // keeps a document filled in CDQ compatible with the PDF's own menu later.
      const order=surface.querySelector('.textWidgetAnnotation input[name="_cdq_kits_ordre"],input[name="_cdq_kits_ordre"]');
      if(order){
        order.value=values.join('|');
        order.dispatchEvent(new Event('input',{bubbles:true}));
        order.dispatchEvent(new Event('change',{bubbles:true}));
      }
      // PDF.js owns annotationStorage; real input/change events write the value
      // without making this read-only result field directly editable.
      entry.input.dispatchEvent(new Event('input',{bubbles:true}));
      entry.input.dispatchEvent(new Event('change',{bubbles:true}));
      paint(entry);
      return;
    }
    // This is the free text to the right of the problem menu, not the lower
    // general comment. Cancel never reaches this path.
    if(problemMode&&!Array.from(draft).some(value=>value!=='aucun')){
      const comment=surface.querySelector('[name="essai_cdq_precisions"],[name="precisions"]');
      if(comment){comment.value='';comment.dispatchEvent(new Event('input',{bubbles:true}));comment.dispatchEvent(new Event('change',{bubbles:true}));}
    }
    for(const option of entry.select.options)option.selected=draft.has(option.value);
    if(!entry.select.multiple&&!draft.size)entry.select.value='';
    const colonne=nameOf(entry)==='type_balance'&&colonneCompteuse();
    if(colonne&&colonne.value!=='Sans'){
      colonne.value='Sans';
      colonne.dispatchEvent(new Event('input',{bubbles:true}));
      colonne.dispatchEvent(new Event('change',{bubbles:true}));
    }
    entry.select.dispatchEvent(new Event('input',{bubbles:true}));
    entry.select.dispatchEvent(new Event('change',{bubbles:true}));
    paint(entry);
  }
  function entryFor(button){return entries.get(button?.dataset?.cdqChoiceKey||button?.name);}
  function renderOptions(){
    const choices=Array.from(list.querySelectorAll('button[data-value]')).filter(button=>!button.closest('[hidden]'));
    if(problemMultiple&&current){
      const affected=values=>JSON.stringify([...values].filter(v=>v!=='aucun'&&v.replace(/_corrige$/,'')!=='niveau').sort());
      help.textContent=problemWarning()&&affected(selected(current))!==affected(draft)?
        'Ce changement peut obliger à reprendre les essais aux coins. Vérifiez les lectures après correction.':
        'Plusieurs problèmes possibles. Un seul état par ligne.';
    }
    const focused=problemMultiple&&choices.includes(document.activeElement)?document.activeElement:null;
    const tabStop=focused||choices.find(row=>draft.has(row.dataset.value))||choices[0];
    for(const row of choices){
      const checked=draft.has(row.dataset.value);
      row.setAttribute('aria-checked',String(checked));
      row.querySelector('.choice-check').textContent=checked?'✓':'';
      if(problemMode)row.tabIndex=row===tabStop?0:-1;
    }
  }
  function choiceButton(entry,option,{compact=false,label=option.label,state=''}={}){
    const row=document.createElement('button');row.type='button';row.className=compact?'choice-problem-state':'choice-row';row.dataset.value=option.value;
    row.setAttribute('role',multipleOf(entry)?'checkbox':'radio');
    if(compact){row.dataset.state=state;row.setAttribute('aria-label',label);row.title=label;}
    else{const text=document.createElement('span');text.className='choice-text';text.textContent=label;row.append(text);}
    const check=document.createElement('span');check.className='choice-check';check.setAttribute('aria-hidden','true');row.append(check);
    if(nameOf(entry)==='reference_01_02')surface.dispatchEvent(new CustomEvent('cdq:weight-kit-option',{detail:{choice:row,serial:option.value}}));
    row.addEventListener('click',()=>{
      if(problemMultiple){
        if(option.value==='aucun'){draft.clear();draft.add('aucun');}
        else{
          const base=option.value.replace(/_corrige$/,'');
          draft.delete('aucun');
          if(draft.has(option.value))draft.delete(option.value);
          else{draft.delete(base);draft.delete(base+'_corrige');draft.add(option.value);}
          if(!draft.size)draft.add('aucun');
        }
      }
      else if(multipleOf(entry)){if(draft.has(option.value))draft.delete(option.value);else draft.add(option.value);}
      else{draft.clear();draft.add(option.value);}
      renderOptions();
    });
    return row;
  }
  // The second press of an opening double-click can land on a newly
  // inserted row. Reject this one continuation, not a deliberate new click
  // elsewhere. Keyboard and assistive activation have click detail zero.
  let opening=null,pressed=null;
  const targetRow=event=>event.target.closest?.('button[data-value]');
  list.addEventListener('pointerdown',event=>{
    const row=targetRow(event);
    const repeated=opening&&event.timeStamp-opening.timeStamp<420&&
      Math.hypot(event.clientX-opening.clientX,event.clientY-opening.clientY)<=6;
    pressed=event.button===0&&row&&!repeated?row:null;
    opening=null;
  },true);
  list.addEventListener('pointercancel',()=>{pressed=null;},true);
  list.addEventListener('click',event=>{
    const row=targetRow(event);
    if(event.detail>0&&row&&row!==pressed&&current&&frequencyNames.has(nameOf(current))){
      event.preventDefault();event.stopImmediatePropagation();
    }
    pressed=null;
  },true);
  function open(button,event){
    const entry=entryFor(button);if(!entry||isReadOnly()||disabledOf(entry))return false;
    if(current)return true;
    pressed=null;
    opening=event?.detail>0&&frequencyNames.has(nameOf(entry))?
      {timeStamp:event.timeStamp,clientX:event.clientX,clientY:event.clientY}:null;
    current=entry;draft=new Set(selected(entry));
    const pairs=problemPairs(entry);problemMode=!!pairs;problemMultiple=problemMode&&multipleOf(entry);
    if(problemMultiple)draft=problemDraft(draft,pairs);
    dialog.classList.toggle('choice-problems',problemMode);
    dialog.classList.toggle('choice-problems-multiple',problemMultiple);
    help.hidden=!problemMultiple;
    if(problemMultiple)dialog.setAttribute('aria-describedby','choiceHelp');else dialog.removeAttribute('aria-describedby');
    title.textContent=problemMode?'Problèmes constatés':titleOf(entry);
    list.replaceChildren();list.setAttribute('role',multipleOf(entry)?'group':'radiogroup');list.setAttribute('aria-label',title.textContent);
    if(pairs){
      const none=choiceButton(entry,pairs.none,{label:plainLabel(pairs.none.label)});none.classList.add('choice-problem-none');list.append(none);
      const heading=document.createElement('div');heading.className='choice-problem-heading';heading.setAttribute('aria-hidden','true');
      for(const text of ['Problème','Non corrigé','Corrigé']){const cell=document.createElement('span');cell.textContent=text;heading.append(cell);}
      list.append(heading);
      for(const pair of pairs.rows){
        const row=document.createElement('div');row.className='choice-problem-pair';
        const label=plainLabel(pair.problem.label),text=document.createElement('span');text.className='choice-problem-label';text.textContent=label;
        row.append(text,
          choiceButton(entry,pair.problem,{compact:true,label:label+' — Non corrigé',state:'uncorrected'}),
          choiceButton(entry,pair.corrected,{compact:true,label:label+' — Corrigé',state:'corrected'}));
        list.append(row);
      }
    }else{
      for(const option of options(entry))list.append(choiceButton(entry,option));
    }
    list.scrollTop=0;
    renderOptions();entry.button.setAttribute('aria-expanded','true');
    document.body.classList.add('cdq-choice-open');
    onOpen(entry.button);
    dialog.showModal();
    page=0;pages.hidden=!problemMode;if(problemMode)paginate();
    // Focus a button, never a text field: opening choices does not request IME.
    const visibleChoices=Array.from(list.querySelectorAll('button')).filter(button=>!button.closest('[hidden]'));
    const focus=visibleChoices.find(button=>button.getAttribute('aria-checked')==='true')||visibleChoices[0]||done;
    focus.focus({preventScroll:true});
    // Keep the PDF's scroll/zoom position; the menu has explicit page controls.
    return true;
  }
  function close(commitChanges){
    if(!current)return;
    const entry=current,wasProblem=problemMode,hasProblems=Array.from(draft).some(value=>value!=='aucun');
    const count=entry.quantity?Number([...draft][0]):null;
    if(commitChanges&&!entry.quantity){
      if(commitProblem&&problemMultiple&&nameOf(entry)==='essai_cdq_probleme_constate')commitProblem(entry.select,()=>commit(entry));
      else commit(entry);
    }
    current=null;
    draft.clear();entry.button.setAttribute('aria-expanded','false');
    dialog.close();dialog.classList.remove('choice-problems','choice-problems-multiple');pages.hidden=true;
    document.body.classList.remove('cdq-choice-open');onClose(entry.button);
    entry.button.focus({preventScroll:true});
    if(commitChanges&&entry.quantity){
      if(count!==entry.count&&entry.quantity.values.includes(count))entry.quantity.control.change(count);
      return;
    }
    if(commitChanges)onConfirm(entry.button,{problem:wasProblem,hasProblems});
  }
  cancel.addEventListener('click',()=>close(false));done.addEventListener('click',()=>close(true));
  dialog.addEventListener('cancel',e=>{e.preventDefault();close(false);});
  dialog.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(false);}
    else if(e.key==='Tab')e.stopPropagation();
    else if(problemMode&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key)){
      const button=e.target.closest?.('#choiceOptions button[data-value]');if(!button)return;
      const choices=Array.from(list.querySelectorAll('button[data-value]')).filter(button=>!button.closest('[hidden]')),index=choices.indexOf(button);if(index<0)return;
      e.preventDefault();e.stopPropagation();
      const next=e.key==='Home'?0:e.key==='End'?choices.length-1:(index+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1)+choices.length)%choices.length;
      choices[next].focus();
      if(problemMultiple)renderOptions();else choices[next].click();
    }
  });

  function makeButton(name,source,kind,mount=null){
    const button=document.createElement('button');button.type='button';button.name=name;
    button.className='cdq-choice-field';button.dataset.cdqChoice='true';button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-expanded','false');
    if(kind==='kit-text')button.dataset.cdqKitText='true';
    const label=document.createElement('span');label.className='cdq-choice-value';
    const arrow=document.createElement('span');arrow.className='cdq-choice-arrow';arrow.setAttribute('aria-hidden','true');
    button.append(label);
    if(mount)mount.append(button);else source.after(button);
    source.dataset.cdqChoiceSource='true';source.tabIndex=-1;source.setAttribute('aria-hidden','true');
    button.addEventListener('click',e=>open(button,e));
    return {button,label};
  }
  function refreshNativeSelects(){
    // The annotation layer can be reconstructed between refreshes. Keep this
    // exact-name index local to this pass, never retain replaced mirror nodes.
    const mirrors=new Map();
    for(const mirror of surface.querySelectorAll('[name^="_cdq_affichage_"]')){
      const name=mirror.getAttribute('name');let matches=mirrors.get(name);
      if(!matches)mirrors.set(name,matches=[]);matches.push(mirror);
    }
    for(const select of surface.querySelectorAll('.choiceWidgetAnnotation select')){
      if(select.closest('[hidden]')||select.getAttribute('aria-hidden')==='true'&&!select.dataset.cdqChoiceSource)continue;
      let entry=entries.get(select.name);
      if(!entry||entry.kind!=='select'||entry.select!==select||!entry.button.isConnected){
        entry?.button.remove();
        const made=makeButton(select.name,select,'select');
        entry={kind:'select',select,...made};entries.set(select.name,entry);
        select.addEventListener('change',()=>paint(entry));
      }
      paint(entry);
      // The dialog button paints the value once. PDF mirror text must not
      // remain underneath it now that the interaction layer is transparent.
      for(const mirror of mirrors.get('_cdq_affichage_'+select.name)||[])mirror.closest('section')?.classList.add('cdq-choice-mirror');
    }
  }
  const quantities=[
    {name:'points_test',control:siloPoints,title:'Nombre de points de test',values:[3,4,5,6,7,8],label:n=>n+' points'},
    {name:'section',control:sections,title:'Nombre de sections',values:[1,2,3,4,5,6],label:n=>n===1?'1 section':n+' sections'}
  ];
  function refreshQuantity(quantity){
    const {name,control,values}=quantity,count=control?.current();
    if(!values.includes(count)||isReadOnly())return;
    const input=surface.querySelector('.textWidgetAnnotation input[name="'+name+'"]');
    if(!input)return;
    let entry=entries.get(name);
    if(entry?.input!==input||!entry.button.isConnected){
      entry?.button.remove();
      entry={kind:'quantity',quantity,input,...makeButton(name,input,'quantity')};
      input.title=quantity.title;
      entry.button.style.visibility='visible';
      // Dans le silo le chiffre fait déjà partie du dessin. Pour les
      // sections, le bouton remplace le texte du champ masqué par PDF.js.
      if(name==='points_test')entry.label.style.opacity='0';
      entries.set(name,entry);
    }
    entry.count=count;
    paint(entry);
  }
  function refreshKitText(){
    // Micro-correction: use the PDF's own full-width Acrobat opener.
    // Do not create, resize or paint any rectangle over the PDF.
    if(entries.get('etalon_utilise')?.kind==='select')return;
    const input=surface.querySelector('.textWidgetAnnotation input[name="etalon_utilise"]');
    if(!input)return;
    const opener=surface.querySelector('[name="_cdq_kits_ouvrir"]');
    if(!opener)return;
    let entry=entries.get('etalon_utilise');
    if(!entry||entry.kind!=='kit-native'||entry.input!==input||entry.button!==opener||!opener.isConnected){
      if(entry?.generated)entry.button?.remove();
      opener.dataset.cdqChoice='true';
      opener.dataset.cdqChoiceKey='etalon_utilise';
      opener.setAttribute('aria-haspopup','dialog');
      opener.setAttribute('aria-expanded','false');
      opener.setAttribute('aria-label','Étalon utilisé');
      input.dataset.cdqChoiceSource='true';
      input.tabIndex=-1;
      entry={kind:'kit-native',input,button:opener,label:null,generated:false};
      entries.set('etalon_utilise',entry);
      if(!opener.dataset.cdqKitBound){
        opener.dataset.cdqKitBound='true';
        opener.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();open(opener);});
      }
      input.addEventListener('change',()=>paint(entry));
    }
    paint(entry);
  }
  surface.addEventListener('click',e=>{
    let button=e.target.closest?.('[data-cdq-choice]');
    if(!button&&e.target.name?.startsWith('_cdq_affichage_'))button=entries.get(e.target.name.slice('_cdq_affichage_'.length))?.button;
    if(!button||!entryFor(button))return;
    e.preventDefault();e.stopImmediatePropagation();open(button,e);
  },{capture:true});
  function refresh(){
    refreshNativeSelects();
    for(const quantity of quantities)refreshQuantity(quantity);
    refreshKitText();
  }
  return {refresh,open,isOpen:()=>!!current,cancel:()=>close(false)};
}

