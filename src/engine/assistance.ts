export type Task = { person: string; role: string; state: 'Pendiente' | 'Aceptada' | 'Rechazada' | 'Completada'; result?: string }
export type State = { phase: 'idle' | 'travel' | 'check' | 'alert' | 'done'; left: number; next: number; interval: number; tasks: Task[]; logs: string[]; reason: string; contacts: string[]; elapsed: number; clock: number; started: number; ended: number; history: TripRecord[]; meta: TripMeta }
export type TripMeta={destination:string;transport:string;reference:string;channel:'App'|'SMS'}
export type TripRecord={id:number;started:number;ended:number;meta:TripMeta;logs:string[];reason:string;tasks:Task[]}
export type Action = { type: 'start'; duration: number; interval: number; meta?: TripMeta; now?: number } | { type: 'tick'; amount: number } | { type: 'ok' | 'arrive' | 'reset'; channel?: 'App'|'SMS' } | {type:'newTrip'} | {type:'deleteHistory'; id:number} | {type:'meta';meta:TripMeta} | { type: 'extend'; amount: number } | { type: 'interval'; minutes: number } | { type: 'alert'; reason: string; contacts?: string[] } | { type: 'contacts'; names: string[] } | { type: 'task'; index: number; accept: boolean } | { type: 'complete'; index: number; result: string }
export const initial: State = { phase: 'idle', left: 0, next: 0, interval: 0, tasks: [], logs: [], reason: '', contacts: ['Valeria','Daniela','Lucía'], elapsed: 0, clock: Date.now(), started:0, ended:0, history:[], meta:{destination:'',transport:'',reference:'',channel:'App'} }
function log(s: State, message: string): State { return { ...s, logs: [new Date(s.clock).toISOString()+' | '+message, ...s.logs] } }
function alert(s: State, reason: string, contacts = s.contacts): State {
  if (s.phase === 'alert' && !s.reason.includes('preventiva')) return s
  return log({ ...s, phase: 'alert', reason, elapsed:0, tasks: contacts.slice(0,reason.includes('preventiva')||reason.includes('tolerancia')?1:3).map((person,i): Task=>({person,role:reason.includes('preventiva')?['Acompañar mediante el canal acordado','Estar disponible si se requiere apoyo','Mantenerse pendiente del trayecto'][i]:['Contactar por el canal seguro acordado','Verificar llegada con alguien del destino','Organizar datos del trayecto'][i],state:'Pendiente'})) }, 'Protocolo activado: ' + reason)
}
export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'reset': return {...initial,clock:Date.now()}
    case 'newTrip': return s.phase==='done'?{...initial,clock:s.clock,history:s.history,contacts:s.contacts}:s
    case 'deleteHistory': return {...s,history:s.history.filter(h=>h.id!==a.id),...(s.phase==='done'&&s.started===a.id?{phase:'idle' as const,logs:[],tasks:[],started:0,ended:0,reason:''}: {})}
    case 'meta': return log({...s,meta:a.meta},'Datos del trayecto actualizados')
    case 'contacts': return {...s,contacts:a.names}
    case 'start': if (s.phase === 'alert' || s.phase === 'travel' || s.phase === 'check') return s; return log({ ...initial, history:s.history, clock:Math.max(s.clock,a.now??s.clock), started:Math.max(s.clock,a.now??s.clock), meta:a.meta??s.meta, contacts:s.contacts, phase: 'travel', left: a.duration * 60, next: Math.min(a.interval || a.duration,a.duration) * 60, interval: a.interval * 60 }, 'Trayecto iniciado · '+(a.meta?.channel??'App')+' · sesión confirmada en demo')
    case 'tick': {
      s={...s,clock:s.clock+a.amount*1000}
      if (s.phase === 'alert') { const elapsed=s.elapsed+a.amount; if(elapsed<120)return {...s,elapsed}; const pending=s.tasks.findIndex(t=>t.state==='Pendiente'); if(pending<0)return {...s,elapsed:0}; return reducer({...s,elapsed:0},{type:'task',index:pending,accept:false}) }
      if (s.phase !== 'travel' && s.phase !== 'check') return s
      const left = Math.max(0, s.left - a.amount), next = s.next - a.amount
      if (s.phase === 'check' && next <= 0) return alert({ ...s, left, next: 0 }, 'Confirmación pendiente tras tiempo de tolerancia')
      if (s.phase === 'travel' && (next <= 0 || left === 0)) { const elapsed = Math.min(s.next,s.left); const remaining = a.amount-elapsed; const checked=log({...s,left,next:Math.max(0,300-remaining),phase:'check'},'Se solicita confirmación · tolerancia de 5 minutos'); return remaining>=300?alert(checked,'Confirmación pendiente tras tiempo de tolerancia'):checked }
      return { ...s, left, next }
    }
    case 'ok': if(s.left===0 && s.phase==='check') return log({...s,next:300},'Bienestar confirmado; confirma llegada o amplía el plazo'); return s.phase === 'check' || s.phase === 'travel' ? log({ ...s, phase: 'travel', next: Math.min(s.interval || s.left, s.left) }, 'Bienestar confirmado · '+(a.channel??'App')) : s
    case 'interval': return s.phase==='travel'||s.phase==='check'?log({...s,interval:a.minutes*60,next:s.phase==='check'?s.next:Math.min(a.minutes*60||s.left,s.left)},a.minutes?'Confirmaciones cada '+a.minutes+' minutos':'Confirmación solo al llegar'):s
    case 'extend': return s.phase === 'travel' || s.phase === 'check' ? log({ ...s, left: s.left + a.amount * 60, phase: 'travel', next: Math.min(s.interval || s.left + a.amount * 60,s.left + a.amount * 60) }, 'Trayecto extendido ' + a.amount + ' min') : s
    case 'arrive': {if(s.phase==='idle'||s.phase==='done')return s;const finished=log({...s,phase:'done',left:0,next:0,ended:s.clock},'Llegada confirmada · '+(a.channel??'App')+'; avisos de cierre simulados');return {...finished,history:[{id:s.started||s.clock,started:s.started||s.clock,ended:s.clock,meta:s.meta,logs:finished.logs,reason:s.reason,tasks:s.tasks},...s.history]}}
    case 'alert': return alert(s.started?s:{...s,started:s.clock}, a.reason, a.contacts)
    case 'complete': { const task=s.tasks[a.index]; if(s.phase!=='alert'||!task||task.state!=='Aceptada'||!a.result.trim())return s; return log({...s,tasks:s.tasks.map((t,i):Task=>i===a.index?{...t,state:'Completada',result:a.result.trim()}:t)},task.person+' completó su acción: '+a.result.trim()) }
    case 'task': {
      const task = s.tasks[a.index]
      if (s.phase !== 'alert' || !task || task.state !== 'Pendiente') return s
      const tasks = s.tasks.map((t, i): Task => i === a.index ? { ...t, state: a.accept ? 'Aceptada' : 'Rechazada' } : t)
      if (a.accept&&s.reason.includes('tolerancia')&&tasks.length===1){const others=s.contacts.filter(n=>n!==task.person).slice(0,2);others.forEach((person,i)=>tasks.push({person,role:['Verificar llegada con alguien del destino','Organizar datos del trayecto'][i],state:'Pendiente'}))}
      if (!a.accept) { const backup=s.contacts.find(n=>!tasks.some(t=>t.person===n)); if(backup)tasks.push({person:backup,role:task.role,state:'Pendiente'}); else { const available=tasks.find(t=>(t.state==='Aceptada'||t.state==='Completada')&&!tasks.some(x=>x.person===t.person&&x.role===task.role)); if(available)tasks.push({person:available.person,role:task.role,state:'Pendiente'}) } }
      return log({ ...s, tasks, elapsed:0 }, task.person + (a.accept ? ' aceptó su tarea' : ' no disponible; se revisó la red para reasignar'))
    }
  }
}
export const format = (v: number) => Math.floor(Math.max(0,v)/60).toString().padStart(2,'0') + ':' + (Math.max(0,v)%60).toString().padStart(2,'0')
