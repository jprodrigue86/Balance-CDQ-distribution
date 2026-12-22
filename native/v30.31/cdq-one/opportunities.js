// Suivi commercial du bureau. La conversion crée un bon, sans transfert de notes ni de prix.
;(() => {
  'use strict'
  const O = window.One
  const {act,route,db,office,who,client,order,esc,link,button,after,today,save,go,toast,confirmAsk} = O
  const page = 'opportunities'
  const stages = {new:'Nouveau contact', contacted:'En discussion', negotiation:'Négociation', won:'Convertie en bon', lost:'Fermée'}
  const open = o => ['new','contacted','negotiation'].includes(o.stage)
  const rows = () => office() ? db().opportunities || [] : []
  const due = o => open(o) && o.due <= today()
  const owners = () => db().users.filter(u => u.role === 'bureau' && u.active !== false)
  const owner = o => owners().find(u => u.id === o.ownerId)
  const name = c => [c.name,c.site].filter(Boolean).join(' · ')
  const company = o => name(client(o.clientId))
  const fold = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ')
  const duplicate = x => rows().some(o => o.id !== x.id && open(o) && o.clientId === x.clientId && fold(o.title) === fold(x.title))
  const amount = o => o.cents === null ? 'Valeur à préciser' : esc(O.money(o.cents / 100))
  const options = (pairs,id) => pairs.map(([k,v]) =>
    '<option value="'+esc(k)+'"'+(k===id?' selected':'')+'>'+esc(v)+'</option>').join('')
  const all = () => link('Toutes les opportunités',page,{},'small ghost','list')
  const current = id => rows().find(x => x.id === id)
  const problem = msg => toast(msg,'error')
  const status = o => '<span class="badge op-'+o.stage+'">'+stages[o.stage]+'</span>'
  function summary(o) {
    const person = owner(o) || db().users.find(u => u.id === o.ownerId)
    const subtitle = open(o)
      ? '<span class="'+(due(o)?'accent':'muted')+'">Suivi · '+esc(O.fmtDate(o.due))+'</span>'
      : '<span class="muted">'+(o.orderId?esc(order(o.orderId).number):'Sans bon')+'</span>'
    return '<div class="stack op-summary"><div class="split">'+status(o)+'<strong>'+amount(o)+'</strong></div>'+
      '<div><h3>'+esc(o.title)+'</h3><p>'+esc(company(o))+'</p></div>'+
      '<div class="split">'+subtitle+'<small class="muted">'+esc(person?.name)+'</small></div>'+
      (open(o) && !owner(o) ? '<p class="warn">Responsable à remplacer</p>' : '')+'</div>'
  }

  function listing(p) {
    const list = [...rows()].sort((a,b) => Number(open(b))-Number(open(a)) ||
      (open(a) ? a.due.localeCompare(b.due) : b.updatedAt.localeCompare(a.updatedAt)))
    const count = list.filter(open).length, pending = list.filter(due).length
    const filters = [['','Toutes'],['open','En cours'],['due','À relancer'],['mine','Mes suivis'],...Object.entries(stages)]
    // Conserver la recherche lors d’une actualisation de la liste par le serveur.
    const previous = document.querySelector('.op-search')
    const sameScreen = previous?.dataset.source === location.hash
    const filter = sameScreen ? previous.querySelector('select').value : p.filter
    const term = sameScreen ? previous.querySelector('input').value : ''
    after(() => {
      const query = document.querySelector('#op-query'), stage = document.querySelector('#op-filter')
      const results = document.querySelector('#op-results')
      const show = () => {
        // Un filtre n’est pas une saisie à enregistrer.
        delete stage.dataset.teamEdit
        const search = fold(query.value), k = stage.value
        const found = list.filter(o => {
          if (k==='open' && !open(o) || k==='due' && !due(o) ||
              k==='mine' && (!open(o) || o.ownerId!==who().id) || Object.hasOwn(stages,k) && o.stage!==k) return false
          return fold([company(o),o.title,owner(o)?.name,order(o.orderId)?.number].join(' ')).includes(search)
        })
        results.innerHTML = found.map(o => '<a class="card op-item" href="'+esc(O.hash(page,{id:o.id}))+'">'+
          summary(o)+'<span class="op-more" aria-hidden="true">›</span></a>').join('') ||
          '<p class="empty">'+(list.length?'Aucune opportunité pour cette recherche.':'Crée une opportunité pour suivre une demande avant d’ouvrir un bon.')+'</p>'
      }
      query.addEventListener('input',show)
      stage.addEventListener('input',show)
      stage.addEventListener('change',show)
      show()
    })
    return '<div class="stack"><div class="split"><div><h2>'+count+' en cours</h2><p class="accent">'+pending+' à relancer</p></div>'+
      link('Nouvelle opportunité',page,{new:1},'primary','add')+'</div>'+
      '<div class="op-search" data-source="'+esc(location.hash)+'"><input id="op-query" type="search" aria-label="Rechercher une opportunité" value="'+esc(term)+'" placeholder="Client, projet, responsable ou bon">'+
      '<select aria-label="Filtrer les opportunités" id="op-filter">'+options(filters,filter)+'</select></div>'+
      '<div class="grid2" id="op-results"></div></div>'
  }

  const dirty = () => document.querySelector('#op-edit[data-dirty]')
  const previousGuard = O.guard
  O.guard = () => {
    if (previousGuard?.() === false) return false
    const form = dirty()
    if (!form) return true
    if (!window.confirm('Quitter sans enregistrer cette opportunité ?')) return false
    delete form.dataset.dirty
    return true
  }
  window.addEventListener('beforeunload',e => {
    if (dirty()) { e.preventDefault(); e.returnValue='' }
  })
  function editor(p,o) {
    const clients = db().clients.map(c => [c.id,name(c)]).sort((a,b) => a[1].localeCompare(b[1],'fr-CA'))
    if (!clients.length) return '<section class="stack"><p>Aucune compagnie synchronisée depuis Étalonnage.</p>'+all()+'</section>'
    const selected = o?.clientId || p.client || ''
    const assigned = owners().map(u => [u.id,u.name])
    if (o && !owner(o)) assigned.unshift(['','Choisir un responsable actif'])
    const estimate = o?.cents == null ? '' : (o.cents / 100).toFixed(2).replace('.',',')
    after(() => {
      const form = document.querySelector('#op-edit')
      form.addEventListener('input',() => { form.dataset.dirty='1' })
      form.addEventListener('submit',e => {
        e.preventDefault()
        form.querySelector('[data-act="opSave"]').click()
      })
    })
    return '<form id="op-edit" class="card stack op-panel" data-revision="'+db().revision+'"><div class="split"><h2>'+
      (o?'Modifier le suivi':'Nouvelle opportunité')+'</h2>'+'</div>'+
      '<label class="field">Compagnie et site<select name="client" required>'+
      options([['','Choisir une compagnie'],...clients],selected)+'</select></label>'+
      '<label class="field">Projet<input name="title" required maxlength="130" value="'+esc(o?.title)+'" placeholder="Remplacement de la balance du quai"></label>'+
      '<div class="op-pair"><label class="field">Étape<select name="stage">'+
      options(Object.entries(stages).filter(([stage])=>open({stage})),o?.stage)+'</select></label>'+
      '<label class="field">Valeur estimée en $ CA (facultatif)<input name="estimate" inputmode="decimal" value="'+estimate+'" placeholder="0,00"></label>'+
      '<label class="field">Responsable du bureau<select name="owner" required>'+options(assigned,o?.ownerId || who().id)+'</select></label>'+
      '<label class="field">Prochain suivi<input type="date" name="due" required value="'+esc(o?.due || today())+'"></label></div>'+
      '<label class="field">Notes du bureau (facultatif)<textarea rows="3" name="note" maxlength="1800">'+esc(o?.note)+'</textarea></label>'+
      '<div class="row">'+button('Enregistrer','opSave',{},'primary','save')+link('Annuler',page,o?{id:o.id}:{},'ghost','cancel')+'</div></form>'
  }
  function detail(o) {
    const id = o.id
    const follow = '<div class="row">'+link('Modifier le suivi',page,{id,edit:1},'','rename')+
      (owner(o) ? button('Créer le bon','opConvert',{id},'primary','bon') : '')+'</div>'+
      '<details class="op-close"><summary>Fermer sans créer de bon</summary><label class="field">Motif de fermeture'+
      '<input id="op-reason" maxlength="300" placeholder="Projet annulé"></label>'+button('Fermer l’opportunité','opClose',{id},'danger','close')+'</details>'
    const linked = o.orderId && order(o.orderId)
    const result = linked ? '<div class="row">'+link('Ouvrir '+linked.number,'order',{order:linked.id},'primary','bon')+
      link('Soumissions du bon','quotes',{order:linked.id},'','price')+'</div>' :
      '<div class="stack"><p>Motif de fermeture · '+esc(o.reason)+'</p>'+button('Rouvrir le suivi','opReopen',{id},'','back')+'</div>'
    return '<div class="stack op-panel">'+all()+'<section class="card stack" id="op-detail" data-revision="'+db().revision+'">'+
      summary(o)+link('Fiche client','client',{client:o.clientId},'small ghost','users')+
      (o.note ? '<div><h3>Notes du bureau</h3><p class="op-note">'+esc(o.note)+'</p></div>':'')+
      '<hr>'+(open(o) ? follow : result)+'</section></div>'
  }
  route(page,'Opportunités','opportunities',p => {
    if (!office()) return '<p class="empty">Accès réservé au bureau.</p>'
    const o = current(p.id)
    if (p.id && !o) return '<p class="empty">Opportunité introuvable.</p>'+all()
    if (o) return p.edit==='1' && open(o) ? editor(p,o) : detail(o)
    return p.new==='1' ? editor(p) : listing(p)
  })

  function fresh(el) {
    const section = el.closest('[data-revision]')
    if (office() && el.isConnected && section && Number(section.dataset.revision)===db().revision && O.current().name===page) return true
    problem('Le dossier a changé. Rouvre l’opportunité.')
    return false
  }
  act('opSave', async el => {
    if (!fresh(el)) return
    const form = el.closest('form')
    if (!form?.reportValidity()) return
    const p = O.current().params, old = current(p.id)
    if (p.id ? !old || !open(old) : p.new!=='1') return
    const get = k => form.elements.namedItem(k).value.trim()
    const raw = get('estimate').replace(',','.')
    if (raw && !/^\d{1,12}(?:\.\d{1,2})?$/.test(raw)) return problem('Saisis un montant positif avec au plus deux décimales.')
    const [whole,fraction=''] = raw.split('.')
    const o = {id:old?.id || O.uid('op'), clientId:get('client'), title:get('title'), stage:get('stage'), ownerId:get('owner'),
      due:get('due'), note:get('note'), cents:raw ? Number(whole)*100 + Number(fraction.padEnd(2,'0')) : null,
      orderId:'',reason:'',updatedAt:new Date().toISOString()}
    if (!o.title || !client(o.clientId) || !owner(o) || !open(o) || !/^\d{4}-\d{2}-\d{2}$/.test(o.due))
      return problem('Précise le projet, le client, le suivi et son responsable.')
    if (duplicate(o)) return problem('Un suivi du même nom est déjà ouvert pour ce client.')
    if (old) Object.assign(old,o)
    else (db().opportunities ||= []).push(o)
    await save((old?'Suivi modifié':'Opportunité créée')+' · '+o.title)
    delete form.dataset.dirty
    go(page,{id:o.id})
    toast(old?'Suivi enregistré.':'Opportunité enregistrée.')
  })
  async function decide(el,next) {
    const id = el.dataset.id, o = current(id)
    if (!fresh(el) || O.current().params.id !== id || !o || o.orderId) return
    const reopen = next==='contacted', convert = next==='won'
    if (reopen ? o.stage!=='lost' : !open(o)) return
    if (reopen && duplicate(o)) return problem('Ce client a déjà un suivi ouvert du même nom.')
    if (convert && !owner(o)) return problem('Choisis un responsable actif avant de créer le bon.')
    const reason = next==='lost' ? document.querySelector('#op-reason').value.trim() : ''
    if (next==='lost' && !reason) return problem('Précise le motif de fermeture.')
    const number = convert ? O.nextOrderNumber() : ''
    const title = convert ? 'Créer '+number+' à planifier ?' : reopen ? 'Rouvrir le suivi ?' : 'Fermer cette opportunité ?'
    const info = convert ? 'Seuls le client et le titre passent au bon. Aucune facturation.' :
      reopen ? 'Le prochain suivi sera fixé à aujourd’hui.' : reason
    if (!await confirmAsk(title,company(o)+' · '+o.title+' — '+info)) return
    if (!fresh(el) || current(id)!==o) return
    if (convert) {
      o.orderId = O.uid('bt')
      db().orders.push({id:o.orderId,number,clientId:o.clientId,title:o.title,description:'',equipment:'',
        priority:'Normale',location:'Site',created:today(),createdBy:who().id,status:'open'})
    }
    if (reopen) {
      o.due = today()
      if (!owner(o)) o.ownerId=who().id
    }
    Object.assign(o,{stage:next,reason,updatedAt:new Date().toISOString()})
    await save('Opportunité · '+o.title+' · '+(number || reason || 'Suivi rouvert'))
    if (convert) go('order',{order:o.orderId})
    else O.redraw()
    toast(convert ? number+' créé. Ajoute une visite pour l’attribuer.' : reopen ? 'Suivi rouvert.' : 'Opportunité fermée.')
  }
  act('opClose', el => decide(el,'lost'))
  act('opConvert', el => decide(el,'won'))
  act('opReopen', el => decide(el,'contacted'))
  O.opportunities = {
    dueCount: () => rows().filter(due).length,
    orderLink(id) {
      const o = id && rows().find(x => x.orderId===id)
      return o ? link('Opportunité',page,{id:o.id},'small','opportunities') : ''
    }
  }
})()
