// Local draft handoff for private qualification. The reader retains its original
// notion of session. A previous task must never open a file on a new launch.
import {withRetirementLocks} from './offline-retirement-lock-v186.mjs'
import {createReaderResumeV2767} from './reader-resume-v2767.mjs'
import {journalDraftEventV3045} from './reader-draft-journal-v3045.mjs'
import {reportFieldsV2754} from './report-engine-client-v2754.mjs'

const PREFIX = 'cdq-reader-draft-v2767:'
const RECOVERED = 'cdq-recovered:3013:'
const valid = value => typeof value==='string' && !!value.trim() && value===value.trim()
const hold = () => Object.freeze({status:'HOLD'})
const contextOnly = ({owner,clientId,fileId,revision,localCopy,sessionId}) =>
  ({owner,clientId,fileId,revision,localCopy,sessionId})

// Host supplies a fresh observation of its own active editor, never a key
// selected from a stored draft. Call after the report and its revision
// are authorized, before the active reader takes its shared lock.
function identity(state) {
  const c = state?.context
  if (state?.canEdit!==true || state?.editorClean!==true || state?.noPendingWrite!==true ||
      !Number.isSafeInteger(state?.epoch) || state.epoch<0 ||
      ![c?.owner,c?.clientId,c?.fileId,c?.sessionId,c?.revision].every(valid) ||
      c.localCopy!==false || c.owner!==c.owner.toLowerCase()) return null
  const v = JSON.parse(c.revision)
  if (!Array.isArray(v) || JSON.stringify(v)!==c.revision || v.length!==3 || typeof v[2]!=='string' ||
      !(v[0]==='' && v[1]===null && valid(v[2]) ||
        valid(v[0]) && /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v[0]) &&
          Number.isSafeInteger(v[1]) && v[1]>0 && (!v[2] || valid(v[2])))) return null
  return JSON.stringify([c.owner,c.clientId,c.fileId,c.revision,c.localCopy,c.sessionId,state.epoch])
}

function scan(storage, c) {
  const count = storage.length
  if(!Number.isSafeInteger(count) || count<0 || typeof storage.key!=='function') throw Error()
  const ownerPrefix = PREFIX+JSON.stringify([c.owner]).slice(0,-1)+','
  let result = null
  for (let i=0; i<count; i++) {
    const key = storage.key(i)
    if (key===null) throw Error()
    if (!key.startsWith(ownerPrefix)) continue
    const id = key.slice(PREFIX.length)
    const parts = JSON.parse(id)
    if (!Array.isArray(parts) || parts.length!==3) throw Error()
    const [owner,session,file] = parts
    if (owner!==c.owner || file!==c.fileId) continue
    const raw = storage.getItem(key)
    if (!raw || raw.length>1024*1024 || !valid(session)) throw Error()
    const draft = JSON.parse(raw), d = draft?.context
    if (draft?.identity!==id || JSON.stringify(parts)!==id || !valid(d?.owner) ||
        d.owner!==owner || d.fileId!==file || d.sessionId!==session ||
        typeof draft.dirty!=='boolean' || Object.hasOwn(draft,'interventionCDQ') ||
        d.clientId!==c.clientId || d.localCopy!==false || d.revision!==c.revision) throw Error()
    if (!draft.dirty) {
      if(draft.fields!==null) throw Error()
      continue
    }
    if(session===c.sessionId) throw Error()
    const marker = storage.getItem(RECOVERED+id)
    if (marker!==null) {
      if (marker!==String(draft.at)) throw Error()
      continue
    }
    if (result || !Number.isSafeInteger(draft.at) || draft.at<=0) throw Error()
    // Validate without passing any stored field to the host. Do not silently
    // strip metadata or coerce flags while transferring a journal entry.
    const normalized=reportFieldsV2754(draft.fields)
    const same=(a,b)=>a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&
      Array.isArray(a)===Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&
      Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]))
    if(!same(draft.fields,normalized)) throw Error()
    result = {raw,key,id,stamp:String(draft.at)}
  }
  if (storage.length!==count) throw Error()
  return result
}

// A manual choice creates an unconfirmed local checkpoint. A marker in the
// existing PC format is written only after the same session can read it back.
// The original is never removed, even if the second write fails.
export function reviewPreviousDraft(observe, storage, verifyLocked=null) {
  try {
    storage ??= globalThis.localStorage
    const state = observe(), id = identity(state)
    if (!id || !globalThis.navigator?.locks) return hold()
    const context = contextOnly(state.context)
    const saved = scan(storage, context)
    if (!saved) return Object.freeze({status:'NONE'})
    let used = false
    return Object.freeze({status:'OFFER', async confirm(accepted){
      if (used) return hold()
      used = true
      if (accepted!==true) return hold()
      try {
        return await withRetirementLocks(context.owner,[context.fileId],async()=>{
          if(verifyLocked && await verifyLocked()!==true) return hold()
          const fresh = observe()
          if (identity(fresh)!==id) return hold()
          const current = scan(storage, context)
          if (!current || current.key!==saved.key || current.raw!==saved.raw ||
              identity(observe())!==id) return hold()
          const reader = createReaderResumeV2767({storage})
          const fields = reportFieldsV2754(JSON.parse(current.raw).fields)
          if (!reader.write(context,{fields,dirty:true})) return hold()
          const copy = reader.restore(context)
          if (!copy?.dirty || copy.conflict || JSON.stringify(copy.fields)!==JSON.stringify(fields) ||
              storage.getItem(saved.key)!==saved.raw || storage.getItem(RECOVERED+saved.id)!==null ||
              identity(observe())!==id) return hold()
          storage.setItem(RECOVERED+saved.id,saved.stamp)
          if (storage.getItem(RECOVERED+saved.id)!==saved.stamp) return hold()
          // Lot G-2 : la sortie de l'ancienne ligne est un transfert
          // accepté; elle laisse une trace journalisée, et le travail
          // reste rouvrable sous la clé stable de la nouvelle session.
          journalDraftEventV3045(storage,{owner:context.owner,cause:'transfert-reprise',identity:saved.id,
            fileId:context.fileId,clientId:context.clientId,draftAt:Number(saved.stamp)||0})
          return {status:'COPY',dirty:true,fields}
        })
      } catch { return hold() }
    }})
  } catch { return hold() }
}
