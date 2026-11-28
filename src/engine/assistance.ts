export type Task = { person: string; role: string; state: 'Pendiente' | 'Aceptada' | 'Rechazada' | 'Completada'; result?: string }
export type State = { phase: 'idle' | 'travel' | 'check' | 'alert' | 'done'; left: number; next: number; interval: number; tasks: Task[]; logs: string[]; reason: string; contacts: string[]; elapsed: number }
export type Action = { type: 'start'; duration: number; interval: number } | { type: 'tick'; amount: number } | { type: 'ok' | 'arrive' | 'reset' } | { type: 'extend'; amount: number } | { type: 'interval'; minutes: number } | { type: 'alert'; reason: string; contacts?: string[] } | { type: 'contacts'; names: string[] } | { type: 'task'; index: number; accept: boolean } | { type: 'complete'; index: number; result: string }
export const initial: State = { phase: 'idle', left: 0, next: 0, interval: 0, tasks: [], logs: [], reason: '', contacts: ['Valeria','Daniela','Lucía'], elapsed: 0 }
function log(s: State, message: string): State { return { ...s, logs: [message, ...s.logs] } }
function alert(s: State, reason: string, contacts = s.contacts): State {
  if (s.phase === 'alert' && !s.reason.includes('preventiva')) return s
  return log({ ...s, phase: 'alert', reason, elapsed:0, tasks: contacts.slice(0,3).map((person,i): Task=>({person,role:reason.includes('preventiva')?['Acompañar mediante el canal acordado','Estar disponible si se requiere apoyo','Mantenerse pendiente del trayecto'][i]:['Contactar por el canal seguro acordado','Verificar llegada con alguien del destino','Organizar datos del trayecto'][i],state:'Pendiente'})) }, 'Protocolo activado: ' + reason)
}
export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'reset': return initial
    case 'contacts': return {...s,contacts:a.names}
    case 'start': if (s.phase === 'alert' || s.phase === 'travel' || s.phase === 'check') return s; return log({ ...initial, contacts:s.contacts, phase: 'travel', left: a.duration * 60, next: Math.min(a.interval || a.duration,a.duration) * 60, interval: a.interval * 60 }, 'Trayecto iniciado · sesión confirmada en demo')
    case 'tick': {
      if (s.phase === 'alert') { const elapsed=s.elapsed+a.amount; if(elapsed<120)return {...s,elapsed}; const pending=s.tasks.findIndex(t=>t.state==='Pendiente'); if(pending<0)return {...s,elapsed:0}; return reducer({...s,elapsed:0},{type:'task',index:pending,accept:false}) }
      if (s.phase !== 'travel' && s.phase !== 'check') return s
      const left = Math.max(0, s.left - a.amount), next = s.next - a.amount
      if (s.phase === 'check' && next <= 0) return alert({ ...s, left, next: 0 }, 'Confirmación pendiente tras tiempo de tolerancia')
      if (s.phase === 'travel' && (next <= 0 || left === 0)) { const elapsed = Math.min(s.next,s.left); const remaining = a.amount-elapsed; const checked=log({...s,left,next:Math.max(0,300-remaining),phase:'check'},'Se solicita confirmación · tolerancia de 5 minutos'); return remaining>=300?alert(checked,'Confirmación pendiente tras tiempo de tolerancia'):checked }
      return { ...s, left, next }
    }
    case 'ok': if(s.left===0 && s.phase==='check') return log({...s,next:300},'Bienestar confirmado; confirma llegada o amplía el plazo'); return s.phase === 'check' || s.phase === 'travel' ? log({ ...s, phase: 'travel', next: Math.min(s.interval || s.left, s.left) }, 'Bienestar confirmado') : s
    case 'interval': return s.phase==='travel'||s.phase==='check'?log({...s,interval:a.minutes*60,next:s.phase==='check'?s.next:Math.min(a.minutes*60||s.left,s.left)},a.minutes?'Confirmaciones cada '+a.minutes+' minutos':'Confirmación solo al llegar'):s
    case 'extend': return s.phase === 'travel' || s.phase === 'check' ? log({ ...s, left: s.left + a.amount * 60, phase: 'travel', next: Math.min(s.interval || s.left + a.amount * 60,s.left + a.amount * 60) }, 'Trayecto extendido ' + a.amount + ' min') : s
    case 'arrive': return s.phase !== 'idle' && s.phase !== 'done' ? log({ ...s, phase: 'done', left: 0, next: 0, tasks: [] }, 'Llegada confirmada; avisos de cierre simulados') : s
    case 'alert': return alert(s, a.reason, a.contacts)
    case 'complete': { const task=s.tasks[a.index]; if(s.phase!=='alert'||!task||task.state!=='Aceptada'||!a.result.trim())return s; return log({...s,tasks:s.tasks.map((t,i):Task=>i===a.index?{...t,state:'Completada',result:a.result.trim()}:t)},task.person+' completó su acción: '+a.result.trim()) }
    case 'task': {
      const task = s.tasks[a.index]
      if (s.phase !== 'alert' || !task || task.state !== 'Pendiente') return s
      const tasks = s.tasks.map((t, i): Task => i === a.index ? { ...t, state: a.accept ? 'Aceptada' : 'Rechazada' } : t)
      if (!a.accept) { const backup=s.contacts.find(n=>!tasks.some(t=>t.person===n)); if(backup)tasks.push({person:backup,role:task.role,state:'Pendiente'}); else { const available=tasks.find(t=>t.state==='Aceptada'&&!t.role.includes(task.role)); if(available)tasks.push({person:available.person,role:task.role,state:'Pendiente'}) } }
      return log({ ...s, tasks, elapsed:0 }, task.person + (a.accept ? ' aceptó su tarea' : ' no disponible; se revisó la red para reasignar'))
    }
  }
}
export const format = (v: number) => Math.floor(Math.max(0,v)/60).toString().padStart(2,'0') + ':' + (Math.max(0,v)%60).toString().padStart(2,'0')
