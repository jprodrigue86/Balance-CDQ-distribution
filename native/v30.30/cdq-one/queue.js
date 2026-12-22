// CDQ One · sauvegarde locale et échange explicite en environnement d'essai.
;(() => {
  'use strict'
  const O = window.One
  const {db,office,button,link,after,confirmAsk,sync,storage,remote,esc,save,toast,redraw,icon}=O
  const slots = new Map([['previous','Avant le dernier remplacement'],['conflict','Modification concurrente']])
  const count = (n,label)=>n+' '+label+(n>1?'s':'')
  const summary = d=>[count(d.orders.length,'bon'),count(d.visits.length,'visite'),
    count(d.reports.length,'rapport'),count(d.attachments.length,'fichier')].join(' · ')
  const last = date=>date && Number.isFinite(Date.parse(date)) ? new Date(date).toLocaleString('fr-CA',
    {timeZone:'America/Toronto',dateStyle:'medium',timeStyle:'short'}) : ''
  const card = (title,ic,content)=>'<section class="card stack"><div class="row">'+icon(ic,35)+
    '<h2>'+title+'</h2></div>'+content+'</section>'
  const text = msg=>'<div class="muted">'+esc(msg)+'</div>'
  const row = body=>'<div class="row">'+body+'</div>'
  const required = (revision=db().revision)=>{
    if (O.team.active || !office() || O.current().name!=='queue') throw Error('Ouvre les sauvegardes en mode Bureau.')
    if (db().revision!==revision) throw Error('Le dossier a changé. Relis la version actuelle.')
  }
  const sameSpace = (m,s)=>{
    if (m.scope && m.scope.space!==s.space)
      throw Error('La session a changé d’espace. Conserve les données dans leur espace d’origine.')
  }

  async function listCopies(target) {
    try {
      const html=[]
      for (const [slot,title] of slots) {
        const record=await storage.read(slot)
        if (!record) continue
        const d=sync.validate(record.data)
        html.push('<div class="stack"><strong>'+title+'</strong>'+text(summary(d))+
          text('Révision '+d.revision+' · '+last(d.audit[0]?.at))+
          row(button('Restaurer','qRestore',{slot},'small','history')+
            button('Exporter la copie','qExport',{slot},'small','download'))+'</div>')
      }
      if (target?.isConnected && office())
        target.innerHTML=html.join('') || text('Aucun remplacement ni conflit local enregistré.')
    } catch {
      if (target?.isConnected) target.textContent='Lecture des copies impossible. Le dossier actuel reste intact.'
    }
  }

  function transfer(meta) {
    if (!sync.enabled()) return card('Mode local','offline',
      text('Aucune connexion à un serveur. Utilise le fichier de sauvegarde pour déplacer les essais entre les appareils.'))
    const pending=meta.pending
    const info=pending?'Envoi en attente · révision locale '+pending.value.revision :
      meta.dirty?'Modifications locales à transmettre.':
      meta.base?'Dernier échange confirmé · version '+meta.base:'Aucun échange confirmé.'
    let controls=''
    if (pending || !meta.base || meta.dirty)
      controls+=button(pending?'Reprendre l’envoi':'Transmettre','qSend',{},'primary','send')
    controls+=button('Consulter la version distante','qPull',{},'','refresh')
    return card('Espace de qualification','share',
      '<strong class="'+(pending?'warn':'accent')+'">'+esc(info)+'</strong>'+
      (meta.at?text(last(meta.at)):'')+
      (pending?text('La reprise utilise la copie initiale. Les modifications suivantes restent sur cet appareil.'):'')+
      row(controls)+text('Échange manuel du dossier complet, limité à 8 Mio. Aucun envoi au client.'))
  }

  O.route('queue','Sauvegardes','offline',()=>{
    const d=db()
    const local=card('Sur cet appareil','save',
      '<div class="split"><span class="badge">Révision '+d.revision+'</span><span class="good">Mémoire locale</span></div>'+
      text(last(d.audit[0]?.at) || 'Dossier d’essai initial')+
      (office()?text(summary(d)):text('Tes modifications enregistrées restent disponibles après la fermeture de l’application.')))
    if (O.team.active) return O.team.panel(local)
    if (!office()) return '<div class="stack">'+local+card('Transfert du dossier','protect',
      text('L’exportation et la restauration de tout le dossier sont réservées au bureau.')+
      row(link('Choisir le profil d’essai','settings',{},'','users')))+'</div>'
    after(()=>{
      listCopies(document.getElementById('one-copies'))
      const input=document.getElementById('one-backup')
      const selected=document.getElementById('one-backup-status')
      const submit=document.querySelector('[data-act="qImport"]')
      const onChange=()=>{
        const file=input.files?.[0]
        selected.textContent=file ? file.name : 'Aucun fichier sélectionné.'
        submit.disabled=!file
      }
      input.addEventListener('change',onChange)
      onChange()
    })
    const archive=card('Fichier de sauvegarde','download',
      text('Les bons, les signatures et les pièces jointes sont inclus. Le fichier JSON est lisible en clair. Conserve-le dans un emplacement privé.')+
      row(button(O.androidHost?'Consulter et copier le dossier':'Exporter le dossier','qExport',{},'primary','download'))+
      '<input id="one-backup" type="file" accept=".json,application/json" hidden>'+
      row(button('Choisir une sauvegarde','qChoose',{},'','folder'))+
      '<p class="muted" role="status" id="one-backup-status"></p>'+
      row(button('Vérifier et importer','qImport',{},'','import'))+
      text('Une importation remplace le dossier local après confirmation. Les données des appareils ne sont pas fusionnées.'))
    const copies=card('Copies de récupération','history',
      '<div class="stack" id="one-copies" aria-live="polite">Lecture des copies…</div>')
    const log=d.audit.length ? card('Dernières modifications','list',d.audit.slice(0,6).map(e=>
      '<div><strong>'+esc(e.label)+'</strong>'+text(e.by+' · '+last(e.at))+'</div>').join('')):''
    return '<div class="stack"><div class="grid2">'+local+transfer(remote())+'</div>'+
      '<div class="grid2">'+archive+copies+'</div>'+log+'</div>'
  })

  O.act('qChoose',()=>{
    required()
    document.getElementById('one-backup').click()
  })

  async function saved(slot) {
    if (!slots.has(slot)) throw Error('Copie de récupération inconnue.')
    const record=await storage.read(slot)
    if (!record) throw Error('Cette copie n’est plus disponible.')
    return sync.validate(record.data)
  }

  O.act('qExport',async el=>{
    required()
    const d=el.dataset.slot ? await saved(el.dataset.slot) : db()
    const file=await sync.pack(d)
    required()
    O.download('CDQ-One-essai-'+O.today()+'-r'+d.revision+'.json',file)
    if(!O.androidHost) toast('Téléchargement demandé. Vérifie le fichier dans tes téléchargements.')
  })

  async function replace(value,label,meta,rev) {
    required(rev)
    const details=summary(value)+'. La version actuelle deviendra la copie de récupération. '+
      'La copie précédente sera remplacée.'+
      (remote().pending?' L’envoi en attente ne sera pas repris automatiquement.':'')
    if (!await confirmAsk(label+' ?',details)) return
    required(rev)
    // L'ancien dossier et l'import sont enregistrés dans la même transaction locale.
    await save(label,{replace:value,remote:meta})
    await storage.load()
    redraw()
    toast('Dossier local remplacé. La version précédente a été conservée.')
  }

  O.act('qRestore',async el=>{
    required()
    const rev=db().revision, slot=el.dataset.slot
    const d=await saved(slot)
    await replace(d,'Restaurer « '+slots.get(slot)+' »',{base:0,dirty:true},rev)
  })

  O.act('qImport',async()=>{
    required()
    const rev=db().revision
    const file=document.getElementById('one-backup')?.files?.[0]
    if (!file) throw Error('Choisis le fichier JSON de sauvegarde.')
    const value=await sync.open(file)
    await replace(value,'Importer la révision '+value.revision,{base:0,dirty:true},rev)
  })

  O.act('qPull',async()=>{
    required()
    const rev=db().revision
    const scope=await sync.scope()
    sameSpace(remote(),scope)
    const d=await sync.pull(scope)
    required(rev)
    if (!d.rev) return toast('Aucun dossier dans cet espace de qualification.')
    if (d.rev<remote().base) throw Error('La version distante est antérieure à la dernière version reçue.')
    if (d.rev===remote().base && !remote().dirty && !remote().pending)
      return toast('Cette version est déjà sur ton appareil.')
    await replace(d.value,'Charger la version distante '+d.rev,{base:d.rev,scope,at:new Date().toISOString()},rev)
  })

  O.act('qSend',async()=>{
    required()
    const rev=db().revision, meta=remote()
    const scope=await sync.scope()
    sameSpace(meta,scope)
    required(rev)
    if (!meta.pending) {
      if (!meta.dirty && meta.base) return toast('Aucune nouvelle modification locale.')
      if (new Blob([JSON.stringify(db())]).size>8*1024*1024-256)
        throw Error('Le dossier dépasse la limite de transfert de 8 Mio. Exporte le fichier local.')
      if (!await confirmAsk('Transmettre le dossier d’essai ?',summary(db())+' · Espace '+scope.space)) return
      required(rev)
      // Une reprise conserve à la fois l'identifiant et la version exacte de la requête.
      meta.scope=scope
      meta.pending={value:db(),requestId:O.uid('sync'),base:meta.base,scope}
      await save('Préparation du transfert privé',{remote:meta})
      redraw()
    }
    const p=meta.pending
    const ack=await sync.push(p.value,p)
    required()
    if (remote().pending?.requestId!==p.requestId) throw Error('Le dossier a changé pendant l’envoi.')
    const dirty=db().revision!==p.value.revision+1
    await save('Confirmation du transfert privé',{remote:{base:ack.rev,dirty,scope,at:new Date().toISOString()}})
    redraw()
    toast(dirty?'Envoi confirmé. Il reste des modifications locales.':'Envoi confirmé · version '+ack.rev)
  })
})()
