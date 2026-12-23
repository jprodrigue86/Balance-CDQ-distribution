/* Réglages partagés de l’équipe. Aucun effet sur les tarifs ni les approbations. */
;(() => {
  'use strict'
  const O = window.One
  const {db, office, who, esc, link, icon, button, act, save, redraw, toast} = O
  const defaults = Object.freeze({notice:'', contact:'', serviceCopyEmail:'', weeklyReminder:0})
  const values = () => ({...defaults,...db().settings.team})

  function notice() {
    const {notice,contact} = values()
    if (!notice && !contact) return ''
    return '<section class="card" style="margin-bottom:14px" data-team-notice>' +
      '<div class="row">'+icon('bell',26)+'<h2>Message du bureau</h2></div>' +
      (notice ? '<p style="white-space:pre-wrap;margin-top:8px">'+esc(notice)+'</p>' : '') +
      (contact ? '<p class="accent">Contact · '+esc(contact)+'</p>' : '') +
      '</section>'
  }

  function panel() {
    const current = values()
    if (!office()) {
      return notice() + (current.weeklyReminder ? '<p class="muted" style="margin-bottom:14px">Rappel dans Mes heures à partir de ' +
        esc(current.weeklyReminder) + ' h par semaine.</p>' : '')
    }
    const links = [
      ['Équipe et véhicules','team','users'], ['Répartition','plan','deadline'],
      ['Clients et ententes','clients','folder'], ['Approbations','approvals','history'],
      ['Catalogue et tarifs','catalog','price'], ['Nouvelle pièce ou service','newItem','add'],
      ['Inventaire','inventory','inventory'],
      ['Opportunités','opportunities','opportunities'], ['Soumissions','quotes','price'],
      ['Facturation','invoices','invoices'], ['Échéances','due','deadline']
    ]
    return '<section class="columns" style="margin-bottom:18px">' +
      '<div class="card stack" id="team-settings" data-author="'+esc(who().id)+'">' +
        '<div class="row">'+icon('settings',33)+'<h2>Réglages de l’équipe</h2></div>' +
        '<label class="field">Consigne pour Ma journée et Horaire' +
          '<textarea id="team-notice" maxlength="400" rows="3" placeholder="Message pour tous les techniciens">'+esc(current.notice)+'</textarea></label>' +
        '<label class="field">Contact du bureau' +
          '<input id="team-contact" maxlength="100" placeholder="Nom et coordonnées" value="'+esc(current.contact)+'"></label>' +
        '<label class="field">Copie des bons signés · Samuel' +
          '<input id="team-receipt-copy" type="email" maxlength="254" placeholder="Courriel professionnel" value="'+esc(current.serviceCopyEmail)+'"></label>'+
        '<label class="field">Rappel dans Mes heures (heures par semaine)' +
          '<input id="team-reminder" type="number" min="0" max="40" step="1" inputmode="numeric" placeholder="Désactivé" ' +
            'aria-describedby="team-help" value="'+esc(current.weeklyReminder || '')+'"></label>' +
        '<small id="team-help" class="muted">De 1 à 40 h. Laisse vide pour désactiver le rappel. Le calcul des heures supplémentaires reste inchangé.</small>' +
        button('Enregistrer les réglages','teamSettingsSave',{},'primary','save') +
      '</div>' +
      '<nav class="card stack" aria-label="Gestion du bureau"><h2>Gestion du bureau</h2>' +
        '<div class="grid2">'+links.map(([text,path,img])=>link(text,path,{},'small',img)).join('')+'</div>' +
        '<small class="muted">Pour modifier un tarif, ouvre la fiche de la pièce ou du service dans le catalogue.</small>' +
      '</nav></section>'
  }

  const read = (box,key='value') => ({
    notice:box.querySelector('#team-notice')[key].trim(),
    contact:box.querySelector('#team-contact')[key].trim(),
    serviceCopyEmail:box.querySelector('#team-receipt-copy')[key].trim(),
    weeklyReminder:Number(box.querySelector('#team-reminder')[key])
  })
  const same = (a,b) => Object.keys(defaults).every(k=>a[k]===b[k])
  const dirty = () => {
    const box=document.getElementById('team-settings')
    return !!box && (!same(read(box),read(box,'defaultValue')) ||
      !box.querySelector('#team-reminder').validity.valid)
  }
  const previousGuard=O.guard
  O.guard=() => previousGuard?.()!==false && (!dirty() || window.confirm('Quitter sans enregistrer les réglages de l’équipe ?'))
  window.addEventListener('beforeunload', e=>{
    if (dirty()) { e.preventDefault(); e.returnValue='' }
  })

  // Si un autre poste change la même consigne pendant la saisie, ne pas l’écraser.
  act('teamSettingsSave',async el=>{
    const box=el.closest('#team-settings')
    if (!office() || !box?.isConnected || box.dataset.author!==who().id)
      return toast('Seul le bureau peut modifier ces réglages.','error')
    if (!same(read(box,'defaultValue'),values()))
      return toast('Les réglages ont changé. Rouvre la page avant de les modifier.','error')
    const next=read(box)
    if (!box.querySelector('#team-reminder').checkValidity() || !Number.isInteger(next.weeklyReminder) ||
        next.weeklyReminder<0 || next.weeklyReminder>40)
      return toast('Saisis un nombre entier de 1 à 40, ou laisse vide.','error')
    if(!box.querySelector('#team-receipt-copy').reportValidity() ||
       next.serviceCopyEmail&&!/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/u.test(next.serviceCopyEmail))
      return toast('Vérifie le courriel professionnel de Samuel.','error')
    if (next.notice.length>400 || next.contact.length>100)
      return toast('Utilise au plus 400 caractères pour la consigne et 100 pour le contact.','error')
    if (same(next,values())) return toast('Les réglages sont déjà à jour.')
    db().settings.team=next
    await save('Réglages de l’équipe mis à jour')
    redraw()
    toast('Réglages enregistrés.')
  })
  O.settings=Object.freeze({values,notice,panel,dirty})
})()
