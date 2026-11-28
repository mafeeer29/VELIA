import { useEffect, useReducer, useState } from 'react'
import { ArrowRight, Clock, Heart, Home, MessageCircle, Users, Shield, Route, WifiOff, CheckCircle, RotateCcw, BookOpen } from 'lucide-react'
import './App.css'

type Task = { person: string; role: string; state: 'Pendiente' | 'Aceptada' | 'Rechazada' }
type State = { phase: 'idle' | 'travel' | 'check' | 'alert' | 'done'; left: number; next: number; interval: number; tasks: Task[]; logs: string[]; reason: string }
type Action = { type: 'start'; duration: number; interval: number } | { type: 'tick'; amount: number } | { type: 'ok' | 'arrive' | 'reset' } | { type: 'extend'; amount: number } | { type: 'alert'; reason: string } | { type: 'task'; index: number; accept: boolean }
const initial: State = { phase: 'idle', left: 0, next: 0, interval: 0, tasks: [], logs: [], reason: '' }
function log(s: State, message: string): State { return { ...s, logs: [message, ...s.logs] } }
function alert(s: State, reason: string): State {
  if (s.phase === 'alert') return s
  return log({ ...s, phase: 'alert', reason, tasks: [
    { person: 'Valeria', role: 'Contactar por el canal seguro acordado', state: 'Pendiente' },
    { person: 'Daniela', role: 'Verificar llegada con alguien del destino', state: 'Pendiente' },
    { person: 'Lucía', role: 'Organizar datos del trayecto', state: 'Pendiente' }
  ] }, 'Protocolo activado: ' + reason)
}
function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'reset': return initial
    case 'start': if (s.phase === 'alert' || s.phase === 'travel' || s.phase === 'check') return s; return log({ ...initial, phase: 'travel', left: a.duration * 60, next: Math.min(a.interval || a.duration,a.duration) * 60, interval: a.interval * 60 }, 'Trayecto iniciado · sesión confirmada en demo')
    case 'tick': {
      if (s.phase !== 'travel' && s.phase !== 'check') return s
      const left = Math.max(0, s.left - a.amount), next = s.next - a.amount
      if (s.phase === 'check' && next <= 0) return alert({ ...s, left, next: 0 }, 'Confirmación pendiente tras tiempo de tolerancia')
      if (s.phase === 'travel' && (next <= 0 || left === 0)) { const elapsed = Math.min(s.next,s.left); const remaining = a.amount-elapsed; const checked=log({...s,left,next:Math.max(0,300-remaining),phase:'check'},'Se solicita confirmación · tolerancia de 5 minutos'); return remaining>=300?alert(checked,'Confirmación pendiente tras tiempo de tolerancia'):checked }
      return { ...s, left, next }
    }
    case 'ok': if(s.left===0 && s.phase==='check') return log({...s,next:300},'Bienestar confirmado; confirma llegada o amplía el plazo'); return s.phase === 'check' || s.phase === 'travel' ? log({ ...s, phase: 'travel', next: Math.min(s.interval || s.left, s.left) }, 'Bienestar confirmado') : s
    case 'extend': return s.phase === 'travel' || s.phase === 'check' ? log({ ...s, left: s.left + a.amount * 60, phase: 'travel', next: Math.min(s.interval || s.left + a.amount * 60,s.left + a.amount * 60) }, 'Trayecto extendido ' + a.amount + ' min') : s
    case 'arrive': return s.phase !== 'idle' && s.phase !== 'done' ? log({ ...s, phase: 'done', left: 0, next: 0, tasks: [] }, 'Llegada confirmada; avisos de cierre simulados') : s
    case 'alert': return alert(s, a.reason)
    case 'task': {
      const task = s.tasks[a.index]
      if (s.phase !== 'alert' || !task || task.state !== 'Pendiente') return s
      const tasks = s.tasks.map((t, i): Task => i === a.index ? { ...t, state: a.accept ? 'Aceptada' : 'Rechazada' } : t)
      if (!a.accept && task.person !== 'Contacto de respaldo') tasks.push({ person: 'Contacto de respaldo', role: task.role, state: 'Pendiente' })
      return log({ ...s, tasks }, task.person + (a.accept ? ' aceptó su tarea' : ' rechazó; revisar disponibilidad de la red'))
    }
  }
}
const format = (v: number) => Math.floor(Math.max(0,v)/60).toString().padStart(2,'0') + ':' + (Math.max(0,v)%60).toString().padStart(2,'0')
function Brand() { return <div className="brand"><svg viewBox="0 0 44 44" aria-hidden="true"><path d="M5 13 Q13 13 22 37 Q31 13 39 13" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/><path d="M13 10 Q22 2 31 10" fill="none" stroke="currentColor" strokeWidth="2"/><circle cx="22" cy="15" r="3.5" fill="currentColor"/></svg><span>velia<span className="dot">.</span></span></div> }
function App() {
  const [s, dispatch] = useReducer(reducer, initial)
  const [page, setPage] = useState<'home'|'trip'|'network'|'care'|'lab'>('home')
  const [destination, setDestination] = useState('Casa')
  const [duration, setDuration] = useState(30)
  const [interval, setInterval] = useState(10)
  const [offline, setOffline] = useState(false)
  const [noSignal, setNoSignal] = useState(false)
  const [transport, setTransport] = useState('Bus / combi')
  const [reference, setReference] = useState('')
  const [incidentType, setIncidentType] = useState('Acoso durante el trayecto')
  const [incidentDate, setIncidentDate] = useState('2026-11-28')
  const [incidentPlace, setIncidentPlace] = useState('')
  const [includeTimeline, setIncludeTimeline] = useState(false)
  const [safeChannel, setSafeChannel] = useState('Mensaje de texto')
  const [settings, setSettings] = useState(false)
  const [secret, setSecret] = useState('ceviche')
  const [sms, setSms] = useState('')
  const [messages, setMessages] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState(false)
  useEffect(() => { const id = window.setInterval(() => dispatch({ type: 'tick', amount: 1 }), 1000); return () => window.clearInterval(id) }, [])
  const active = s.phase === 'travel' || s.phase === 'check'
  function send() {
    const value = sms.trim(); if (!value) return
    if (noSignal) { setMessages(m=>[...m,'Tú: '+value,'Sistema: No enviado. Sin cobertura celular simulada.']); setSms(''); return }
    const command = value.toUpperCase()
    let response = 'Comando no reconocido (demo)'
    if (value.toLowerCase() === secret.trim().toLowerCase() && secret.trim()) { dispatch({type:'alert',reason:'Solicitud discreta por SMS simulado'}); response = 'Mensaje recibido.' }
    else if (/^SALGO .+ (15|30|45|60)$/.test(command) && !active && s.phase !== 'alert') { const parts=value.split(' '); const mins=Number(parts.pop()); setDestination(parts.slice(1).join(' ')); setDuration(mins); dispatch({type:'start',duration:mins,interval}); response='Viaje activado (simulado).' }
    else if (command === 'AYUDA') { dispatch({type:'alert',reason:'Solicitud explícita por SMS simulado'}); response='Solicitud recibida.' }
    else if (command === 'BIEN' && active) { dispatch({type:'ok'}); response='Confirmación recibida.' }
    else if (command === 'LLEGUE' && (active || s.phase === 'alert')) { dispatch({type:'arrive'}); response='Llegada registrada.' }
    else if (/^MAS (10|15|20)$/.test(command) && active) { dispatch({type:'extend',amount:Number(command.split(' ')[1])}); response='Tiempo ampliado.' }
    setMessages(m => [...m, 'Tú: '+value, 'VELIA: '+response]); setSms('')
  }
  function trip() {
    return <div className="stack">
      {s.phase === 'idle' || s.phase === 'done' ? <><p className="eyebrow">01 / ACOMPAÑAMIENTO</p><h2>Prepara tu trayecto</h2><p className="muted">Tú eliges cuándo compartir y cuándo confirmar.</p><label>Destino<input value={destination} onChange={e=>setDestination(e.target.value)}/></label><label>Duración estimada<select value={duration} onChange={e=>setDuration(Number(e.target.value))}>{[15,30,45,60].map(n=><option key={n} value={n}>{n} minutos</option>)}</select></label><label>Medio de transporte<select value={transport} onChange={e=>setTransport(e.target.value)}>{['Bus / combi','Taxi','A pie','Metro','Mototaxi','Otro'].map(x=><option key={x}>{x}</option>)}</select></label><label>Referencia opcional<input value={reference} onChange={e=>setReference(e.target.value)} placeholder="Ruta o placa ficticia"/></label><label>Confirmaciones<select value={interval} onChange={e=>setInterval(Number(e.target.value))}>{[0,5,10,15,30].map(n=><option key={n} value={n}>{n ? 'Cada '+n+' minutos' : 'Solo al llegar'}</option>)}</select></label><button className="primary" disabled={!destination.trim()||offline||noSignal} onClick={()=>dispatch({type:'start',duration,interval})}>Activar acompañamiento <ArrowRight size={17}/></button></> : <><span className={'status '+(s.phase==='alert'?'danger':'')}>{s.phase==='alert'?'Asistencia activada':s.phase==='check'?'Confirmación pendiente':'Trayecto activo'}</span><h2>En camino a {destination}</h2><p className="muted">{transport}{reference?' · '+reference:''}</p><div className="timer">{format(s.left)}</div><p className="muted">{s.phase==='check'?'Tiempo de tolerancia': 'Próxima confirmación'}: {format(s.next)}</p>{s.phase==='alert'?<p>{s.reason}. Si hay peligro inmediato, llama al 105 si puedes hacerlo de forma segura.</p>:<><button disabled={offline||noSignal} className="primary" onClick={()=>dispatch({type:'ok'})}><CheckCircle size={18}/> Estoy bien</button><button disabled={offline||noSignal} onClick={()=>dispatch({type:'extend',amount:15})}>Necesito 15 minutos más</button></>}<button disabled={offline||noSignal} onClick={()=>dispatch({type:'arrive'})}>Llegué a mi destino</button></>}
      {active&&<button disabled={offline||noSignal} onClick={()=>dispatch({type:'alert',reason:'Solicitud preventiva de acompañamiento'})}>Quiero compañía</button>}<button disabled={offline||noSignal} className="help" onClick={()=>dispatch({type:'alert',reason:'Solicitud directa desde la app'})}>Solicitar ayuda</button>
      {(offline||noSignal)&&<p className="notice">{noSignal?'Sin señal simulada: no se pueden enviar mensajes nuevos. El reloj local representa el futuro servidor.':'Datos móviles desactivados en la simulación. Usa el panel SMS.'}</p>}
    </div>
  }
  function network() { return <div className="stack"><h2>Mi red de confianza</h2><p className="muted">Personas ficticias previamente autorizadas. Tus registros privados no se comparten.</p><button onClick={()=>setSettings(v=>!v)}>{settings?'Ocultar preferencias':'Preferencias de asistencia'}</button>{settings&&<><label>Canal seguro acordado<select value={safeChannel} onChange={e=>setSafeChannel(e.target.value)}><option>Mensaje de texto</option><option>Llamada si es seguro</option></select></label><label>Palabra secreta ficticia<input value={secret} onChange={e=>setSecret(e.target.value)}/></label></>}{s.tasks.length===0?<>{['Valeria','Daniela','Lucía'].map((p,i)=><div className="contact" key={p}><span className="avatar">{p[0]}</span><div><strong>{p}</strong><small>{['Amiga','Hermana','Compañera'][i]} · Autorizada</small></div></div>)}</>:s.tasks.map((t,i)=><div className="task" key={i}><strong>{t.person}</strong><p>{t.role}{t.role.startsWith('Contactar')?' · '+safeChannel:''}</p><small className={'taskstate '+(t.state==='Aceptada'?'accepted':'')}>{t.state}</small>{t.state==='Pendiente'&&<div className="actions"><button className="primary" onClick={()=>dispatch({type:'task',index:i,accept:true})}>Aceptar</button><button onClick={()=>dispatch({type:'task',index:i,accept:false})}>No disponible</button></div>}</div>)}<p className="muted">No confrontar ni exponerse. Ante peligro inmediato, contactar servicios de emergencia sin esperar asignaciones.</p></div> }
  return <div className="shell"><aside><Brand/><p className="tag">Ve libre.<br/>Ve acompañada.</p><nav>{([{id:'home',label:'Inicio',icon:Home},{id:'trip',label:'Acompáñame',icon:Route},{id:'network',label:'Mi red',icon:Users},{id:'care',label:'Mi bienestar',icon:Heart},{id:'lab',label:'Demo Lab',icon:MessageCircle}] as const).map(item=><button className={page===item.id?'selected':''} key={item.id} onClick={()=>setPage(item.id)}><item.icon size={19}/>{item.label}</button>)}</nav><div className="sidefoot"><Shield size={18}/> LEADHer 2026<br/> Prototipo experimental</div></aside><main><header><span>VELIA / {page==='lab'?'ENTORNO DE PRUEBAS':'MI ESPACIO'}</span><span className="demo-label">DEMO · Datos ficticios</span></header>
  {page==='home'&&<><section className="welcome"><div><p className="eyebrow">TU CAMINO, TUS DECISIONES</p><h1>Hola, Camila.</h1><p>La libertad de ir. La tranquilidad de contar con alguien.</p></div><span className="avatar big">C</span></section><section className="hero"><div><span className="eyebrow">ACOMPÁÑAME</span><h2>¿A dónde vamos hoy?</h2><p>Planea tu trayecto y elige cómo quieres mantenerte en contacto.</p><button className="light" onClick={()=>setPage('trip')}>{active?'Ver trayecto':'Preparar mi trayecto'} <ArrowRight size={18}/></button></div><svg viewBox="0 0 220 180" aria-hidden="true"><path d="M20 145 C25 45 155 180 165 85 S75 15 195 25" fill="none" stroke="#bda4dc" strokeWidth="3" strokeDasharray="6 8"/><circle cx="20" cy="145" r="9" fill="#e8ddf5"/><circle cx="195" cy="25" r="14" fill="#e8ddf5"/><circle cx="195" cy="25" r="5" fill="#7956a6"/><circle cx="165" cy="85" r="6" fill="#bda4dc"/></svg></section><div className="tiles"><button onClick={()=>setPage('network')}><Users/><h3>Mi red</h3><p>Las personas que elijo para acompañarme.</p><ArrowRight size={19}/></button><button onClick={()=>setPage('care')}><Heart/><h3>Mi bienestar</h3><p>Un espacio privado para orientarme y recuperar el control.</p><ArrowRight size={19}/></button></div><button className="help" onClick={()=>{dispatch({type:'alert',reason:'Solicitud directa'});setPage('network')}}>Solicitar ayuda (simulación)</button></>}
  {page==='trip'&&<section className="panel narrow">{trip()}</section>}
  {page==='network'&&<section className="panel narrow">{network()}</section>}
  {page==='care'&&<section className="panel narrow stack"><BookOpen size={26}/><p className="eyebrow">03 / RECUPERA EL CONTROL</p><h1>Mi bienestar</h1><p>Tú decides qué registrar y cuándo buscar orientación. No es necesario denunciar para recibir apoyo.</p><div className="notice">Espacio de prueba: no ingreses datos reales. Nada se envía a terceros.</div><label>Tipo de situación<select value={incidentType} onChange={e=>{setIncidentType(e.target.value);setSaved(false)}}>{['Acoso durante el trayecto','Amenaza o intimidación','Otra situación','Prefiero no especificar'].map(x=><option key={x}>{x}</option>)}</select></label><label>Fecha (opcional)<input type="date" value={incidentDate} onChange={e=>{setIncidentDate(e.target.value);setSaved(false)}}/></label><label>Lugar o referencia (opcional)<input value={incidentPlace} onChange={e=>{setIncidentPlace(e.target.value);setSaved(false)}} placeholder="Referencia ficticia"/></label><label>Registro de ejemplo<textarea value={note} onChange={e=>{setNote(e.target.value);setSaved(false)}} placeholder="Solo información ficticia para esta demo" rows={5}/></label><label className="checkline"><input type="checkbox" checked={includeTimeline} onChange={e=>{setIncludeTimeline(e.target.checked);setSaved(false)}}/> Incluir cronología simulada en mi ficha</label><button className="primary" onClick={()=>setSaved(true)}>Preparar ficha de orientación</button>{saved&&<div className="casefile stack"><p className="eyebrow">FICHA PERSONAL · EJEMPLO</p><h2>{incidentType}</h2><p>{incidentDate||'Sin fecha'} · {incidentPlace||'Sin referencia'}</p><p>{note||'Sin relato adicional'}</p>{includeTimeline&&s.logs.slice().reverse().map((l,i)=><small key={i}>{l}</small>)}<p className="muted">No es una denuncia oficial ni acredita que ocurrió un hecho.</p><button onClick={()=>window.print()}>Imprimir / guardar PDF</button><button onClick={()=>{setNote('');setIncidentPlace('');setSaved(false);setIncludeTimeline(false)}}>Eliminar ficha de esta sesión</button></div>}<h2>Orientación</h2><p>105 — Policía, ante peligro inmediato.</p><p>100 — Orientación sobre violencia.</p><a href="https://www.gob.pe/" target="_blank" rel="noreferrer">Consultar servicios oficiales del Estado ↗</a><p className="muted">Puedes solicitar orientación sin presentar una denuncia ni completar esta ficha.</p></section>}
  {page==='lab'&&<><div className="welcome"><div><p className="eyebrow">DEMOSTRACIÓN INTERACTIVA</p><h1>Un trayecto, una red.</h1><p>Prueba el motor de asistencia con comunicaciones simuladas.</p></div></div><div className="toolbar"><button disabled={noSignal} onClick={()=>setOffline(v=>!v)}><WifiOff size={17}/>{offline?'Restaurar datos':'Simular falta de datos'}</button><button onClick={()=>{setNoSignal(v=>!v);setOffline(false)}}>{noSignal?'Restaurar señal':'Simular sin cobertura'}</button><button onClick={()=>dispatch({type:'tick',amount:300})}><Clock size={17}/> +5 min</button><button onClick={()=>{dispatch({type:'reset'});setMessages([]);setOffline(false);setNoSignal(false);setNote('');setSaved(false)}}><RotateCcw size={16}/> Reiniciar</button></div><div className="scenario"><strong>Recorrido sugerido</strong><span>1. Activa un viaje</span><span>2. Avanza el reloj</span><span>3. Simula falta de datos</span><span>4. Envía el código secreto</span><span>5. Acepta tareas</span></div><div className="labgrid"><section className="panel"><p className="eyebrow">01 / USUARIA</p>{trip()}</section><section className="panel stack"><p className="eyebrow">02 / SMS SIMULADO</p><h2>Canal alternativo</h2><label>Palabra secreta ficticia<input value={secret} onChange={e=>setSecret(e.target.value)}/></label><div className="chat" aria-live="polite">{messages.length?messages.map((m,i)=><p key={i}>{m}</p>):<p className="muted">Aún no hay mensajes.</p>}</div><form onSubmit={e=>{e.preventDefault();send()}}><input aria-label="Mensaje simulado" value={sms} onChange={e=>setSms(e.target.value)} placeholder="Escribe un SMS"/><button className="primary">Enviar</button></form><small>SALGO CASA 30 · BIEN · MAS 15 · LLEGUE · AYUDA · palabra secreta. Se simula cobertura celular.</small></section><section className="panel"><p className="eyebrow">03 / CONTACTOS</p>{network()}</section></div><section className="panel events"><h2>Cronología de eventos</h2>{s.logs.length?s.logs.map((l,i)=><p key={i}>• {l}</p>):<p className="muted">Inicia un trayecto para ver la lógica.</p>}</section></>}
  <footer>VELIA · Demostración académica. Sin conexión a servicios reales de emergencia ni envío real de SMS.</footer></main></div>
}
export default App
