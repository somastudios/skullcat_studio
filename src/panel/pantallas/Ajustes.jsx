/* Ajustes: lo que cambia del negocio sin tocar código */
import { useEffect, useState } from 'react'
import { NUBE } from '../../comun/config.js'
import { datos, EJEMPLO } from '../../comun/datos/panel.js'
import { ligaLetras } from '../../comun/ligas.js'
import * as L from '../../../motor/index.js'
import { useMesa } from '../App.jsx'
import { apaga, faltaInstalar, prende, prendidos, puede } from '../avisos.js'
import { Boton, Campo, Interruptor, centavos, cuando, guarda } from '../piezas.jsx'

const SECC = [['precios', 'Precios'], ['envio', 'Envío y tiempos'], ['negocio', 'El negocio'], ['textos', 'Lo que dice la página'], ['mensajes', 'Mensajes'], ['costos', 'Lo que cuesta'], ['impresora', 'Impresora'], ['equipo', 'Equipo'], ['avisos', 'Avisos'], ['respaldo', 'Respaldo']]
const CAMBIOS = 'Si llega rota o no es la que pediste, te hacemos otra o te regresamos tu dinero, tú escoges. Mándanos una foto en cuanto la abras.\nSi quieres cambiar tu pedido, escríbenos lo antes posible. Se puede mientras no haya salido.'
/** De la impresora apagada a la que imprime sola: bajar un archivo, abrirlo y escribir un código. */
function Conecta({ puente, dueno, haz }) {
  const vivo = puente?.visto_en && Date.now() - new Date(puente.visto_en) < 12e4
  const baja = async () => {
    const clave = await haz(() => datos.creaPuente('Computadora del estudio'))
    if (typeof clave !== 'string') return
    const { armaPuente } = await import('../puente.js')
    guarda('puente-de-skullcat.zip', await armaPuente({ clave, nube: NUBE.url }), 'application/zip')
  }
  return (<>
    <h2>Conectar la impresora</h2>
    <p>{vivo ? 'Está conectada. Lo que mandes desde Impresora se prepara y empieza solo, después de que digas que la cama está limpia.' : puente?.visto_en ? `La computadora del estudio contestó ${cuando(puente.visto_en)}. Si quieres imprimir desde aquí, abre el puente.` : 'Con esto, el botón de imprimir de verdad imprime. Se hace una vez.'}</p>
    {!vivo && <ol className="pasos-p">
      <li><b>Prende «Solo LAN» en la impresora.</b> Está en su pantalla, en Ajustes, Red. Ahí mismo sale un código.</li>
      <li><b>Instala ElegooSlicer</b> en la computadora del estudio, si no lo tiene. <a href="https://www.elegoo.com/pages/download" target="_blank" rel="noopener">Bajarlo</a></li>
      <li><b>Baja el puente, descomprímelo y ábrelo.</b> Encuentra la impresora y te pide el código. Es lo único que se escribe.</li>
    </ol>}
    <Boton tipo={vivo ? '' : 'pri'} icono="baja" disabled={!dueno} onClick={baja}>{puente ? 'Bajar otro puente' : 'Bajar el puente'}</Boton>
    <p className="chico">{puente ? 'Si bajas otro, el de antes deja de funcionar.' : 'Trae la clave de tu estudio adentro, no se lo pases a nadie.'}</p>
  </>)
}
/** La pieza que calibra todo: se imprime una vez y dice hasta dónde aguanta la impresora. */
function Prueba() {
  const p = L.piezaDePrueba()
  return (<details className="tarjeta prueba-p"><summary>La pieza de prueba</summary>
    <p>Es una trompeta que se va abriendo, con una rayita en cada cambio. Imprímela con capa de 0.2, dos paredes, sin relleno y sin soportes. Cuenta desde abajo hasta la última que salió limpia y pon ese número arriba.</p>
    <table><thead><tr><th>Rayita</th><th>Ángulo</th><th>Pon</th></tr></thead><tbody>{p.escalones.map((e) => <tr key={e.n}><td>{e.n}</td><td>{e.angulo}°</td><td>{e.cuelga} %</td></tr>)}</tbody></table>
    <Boton icono="baja" onClick={() => guarda('pieza-de-prueba.stl', L.stl(p.malla, 'Skullcat Studio, pieza de prueba'))}>Descargar la pieza</Boton></details>)
}
function Avisos({ di }) {
  const [si, setSi] = useState(null)
  useEffect(() => void prendidos().then(setSi, () => setSi(false)), [])
  const cambia = async () => {
    try {
      if (si) (await apaga(), setSi(false), di('Este celular ya no avisa.'))
      else (await prende(), setSi(true), di('Listo, te acaba de llegar uno de prueba.'))
    } catch (e) {
      di(e.message, true)
    }
  }
  return (<><h2>Que te avise el celular</h2><p>Vibra cuando cae un pedido pagado, cuando alguien manda su comprobante o cuando piden en efectivo. Aunque el panel esté cerrado.</p>
    {!puede() || faltaInstalar() ? <div className="tarjeta aviso"><p>{faltaInstalar() ? 'En iPhone, primero pon el panel en tu pantalla de inicio: toca Compartir y luego «Agregar a inicio». Ábrelo desde ahí y regresa a esta pantalla.' : 'Este navegador no puede recibir avisos. Prueba con Chrome o con Safari.'}</p></div>
      : <Boton tipo={si ? '' : 'pri'} disabled={si === null} onClick={cambia}>{si ? 'Apagarlos en este celular' : 'Prenderlos en este celular'}</Boton>}
    <p className="chico">Para tenerlo como app: en el menú del navegador, «Agregar a la pantalla de inicio».</p>{EJEMPLO && <p className="chico">En el ejemplo, pide una lámpara desde la página en otra pestaña y mira cómo cae aquí.</p>}</>)
}

export default function Ajustes() {
  const { b, haz, dueno, id, ve, pregunta, di, yo } = useMesa()
  const s = SECC.some((x) => x[0] === id) ? id : 'precios'
  const A = b.ajustes
  const pon = (clave, q, t = 'Guardado.') => haz(() => datos.ajusta(clave, { ...A[clave], ...q }), t)
  const num = (v, min = 0, max = 1e9) => Math.min(max, Math.max(min, parseFloat(String(v).replace(',', '.')) || 0))
  useEffect(() => void document.querySelector('.indice [aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' }), [s])
  const [nuevo, setNuevo] = useState(null)
  const C = (p) => <Campo disabled={!dueno} {...p} />
  return (
    <div className="pantalla">
      <header className="tope"><h1>Ajustes</h1></header>
      <div className="ajustes"><nav className="indice" aria-label="Ajustes">{SECC.map(([k, t]) => <a key={k} href={`#/ajustes/${k}`} aria-current={k === s ? 'page' : undefined}>{t}</a>)}</nav>
        <div className="hoja-a">
          {!dueno && <p className="mal">Tu cuenta puede verlos, pero solo quien administra los cambia.</p>}
          {s === 'precios' && <><h2>A la medida</h2><p>Un precio por tamaño, contando solo la pantalla. La página escoge sola según el alto.</p>
            {A.tarifas.tamanos.map((t, i) => <div className="dos" key={t.id}>{C({ etiqueta: t.nombre, unidad: '$', inputMode: 'decimal', valor: String(t.centavos / 100), onListo: (v) => pon('tarifas', { tamanos: A.tarifas.tamanos.map((x, j) => (j === i ? { ...x, centavos: centavos(v) } : x)), ejemplo: false }, 'La página ya trae ese precio.') })}{i < A.tarifas.tamanos.length - 1 ? C({ etiqueta: 'Hasta', unidad: 'cm', inputMode: 'decimal', valor: String(t.hasta / 10), onListo: (v) => pon('tarifas', { tamanos: A.tarifas.tamanos.map((x, j) => (j === i ? { ...x, hasta: num(v, 9, 24) * 10 } : x)) }) }) : <p className="de-ahi">De ahí hasta 24.5 cm</p>}</div>)}
            {C({ etiqueta: 'Cada color extra', unidad: '$', inputMode: 'decimal', valor: String((A.tarifas.colorExtra || 0) / 100), onListo: (v) => pon('tarifas', { colorExtra: centavos(v), ejemplo: false }) })}
            {A.tarifas.ejemplo && <div className="tarjeta aviso"><p>Estos precios son de ejemplo y la página lo dice. Cuando los cambies, el letrero se quita solo.</p><Boton disabled={!dueno} onClick={() => pon('tarifas', { ejemplo: false }, 'La página ya no dice que son de ejemplo.')}>Estos son los buenos</Boton></div>}
            <p>El precio de las que ya tienes hechas se cambia en <a href="#/lamparas">Lámparas</a>.</p></>}
          {s === 'envio' && <><h2>Envío</h2><div className="dos">{C({ etiqueta: 'Cuesta', unidad: '$', inputMode: 'decimal', valor: String(A.envio.centavos / 100), onListo: (v) => pon('envio', { centavos: centavos(v), ejemplo: false }) })}{C({ etiqueta: 'Gratis desde', unidad: '$', inputMode: 'decimal', valor: String(A.envio.gratis_desde / 100), onListo: (v) => pon('envio', { gratis_desde: centavos(v) }) })}</div>
            <Interruptor si={A.envio.recoger !== false} disabled={!dueno} onCambia={(v) => pon('envio', { recoger: v })}>Pueden pasar por ella</Interruptor>{C({ etiqueta: 'Dónde', valor: A.envio.donde, onListo: (v) => pon('envio', { donde: v }) })}
            <h2>Tiempos</h2><div className="dos">{C({ etiqueta: 'De', unidad: 'días hábiles', inputMode: 'numeric', valor: String(A.tiempos.min), onListo: (v) => pon('tiempos', { min: num(v, 1, 60) }) })}{C({ etiqueta: 'A', unidad: 'días hábiles', inputMode: 'numeric', valor: String(A.tiempos.max), onListo: (v) => pon('tiempos', { max: num(v, 1, 90) }) })}</div>
            {C({ etiqueta: 'Cuántas haces a la semana', inputMode: 'numeric', valor: A.capacidad.por_semana ? String(A.capacidad.por_semana) : '', placeholder: 'Sin límite', onListo: (v) => pon('capacidad', { por_semana: parseInt(v) || null }), ayuda: 'La página dice cuántos lugares quedan de verdad. Si se llena, sigue vendiendo y avisa que entra la semana que sigue.' })}</>}
          {s === 'negocio' && <><h2>El negocio</h2>{C({ etiqueta: 'WhatsApp', inputMode: 'tel', valor: A.negocio.whatsapp || '', placeholder: '10 números', onListo: (v) => { const t = v.replace(/\D/g, '').slice(-10); return pon('negocio', { whatsapp: t.length === 10 ? t : null }) }, ayuda: 'Si lo dejas vacío, la página no lo enseña.' })}{C({ etiqueta: 'Instagram', valor: A.negocio.instagram, onListo: (v) => pon('negocio', { instagram: v.replace(/^@/, '') }) })}{C({ etiqueta: 'Dónde estamos', valor: A.negocio.ciudad, onListo: (v) => pon('negocio', { ciudad: v }) })}
            <h2>Las letras chicas</h2><p>La ley pide un aviso de privacidad con tu domicilio y una forma de escribirte. Ya está escrito, solo le faltan estos dos.</p>{C({ etiqueta: 'Domicilio', valor: A.negocio.domicilio || '', placeholder: A.negocio.ciudad, onListo: (v) => pon('negocio', { domicilio: v.trim() || null }), ayuda: 'Calle, número y colonia. Mientras falte, solo dice la ciudad.' })}{C({ etiqueta: 'Correo', tipo: 'email', valor: A.negocio.correo || '', onListo: (v) => pon('negocio', { correo: v.trim() || null }) })}{C({ etiqueta: 'Cambios y devoluciones', filas: 5, valor: A.textos.cambios || CAMBIOS, onListo: (v) => pon('textos', { cambios: v.trim() }), ayuda: 'Si algo llega mal, la ley deja que el cliente escoja entre otra lámpara o su dinero. Lo que ofrezcas de más, escríbelo aquí.' })}<Boton icono="ojo" onClick={() => window.open(ligaLetras(b.demo ? '?ejemplo' : ''), '_blank', 'noopener')}>Ver la hoja</Boton></>}
          {s === 'textos' && <><h2>Qué trae cada lámpara</h2><p>Sale en la página debajo de cada una, junto a lo que mide. En una frase: material, foco y cable.</p>{C({ etiqueta: 'Qué trae', valor: A.textos.trae || '', onListo: (v) => pon('textos', { trae: v.trim() }) })}<h2>Las dudas de la página</h2>{A.textos.dudas.map((q, i) => <div key={i + q.p} className="tarjeta duda">{C({ etiqueta: 'Pregunta', valor: q.p, onListo: (v) => pon('textos', { dudas: A.textos.dudas.map((x, j) => (j === i ? { ...x, p: v } : x)) }) })}{C({ etiqueta: 'Respuesta', filas: 2, valor: q.r, onListo: (v) => pon('textos', { dudas: A.textos.dudas.map((x, j) => (j === i ? { ...x, r: v } : x)) }) })}<Boton tipo="chico" disabled={!dueno} onClick={() => pon('textos', { dudas: A.textos.dudas.filter((_, j) => j !== i) }, 'Pregunta fuera.')}>Quitar</Boton></div>)}<Boton disabled={!dueno} onClick={() => pon('textos', { dudas: [...A.textos.dudas, { p: '¿…?', r: '…' }] }, 'Escríbela y se ve en la página.')}>Otra pregunta</Boton></>}
          {s === 'mensajes' && <><h2>Lo que se manda por WhatsApp</h2><p>Lo que va entre llaves se llena solo: {'{nombre}, {folio}, {liga}, {lampara}, {guia}'}.</p>{[['recibido', 'Cuando cae el pedido'], ['cobro', 'Si no ha pagado'], ['imprimiendo', 'Mientras se imprime'], ['listo', 'Cuando está lista'], ['en_camino', 'Cuando sale'], ['resena', 'Una semana después'], ['regreso', 'Meses después']].map(([k, t]) => <div key={k}>{C({ etiqueta: t, filas: 3, valor: A.mensajes[k], onListo: (v) => pon('mensajes', { [k]: v }) })}</div>)}</>}
          {s === 'costos' && <><h2>Lo que te cuesta hacer una</h2><p>Con esto el panel calcula cuánto deja cada lámpara. La gente nunca lo ve.</p>{A.costos.ejemplo && <p className="mal">Son números de ejemplo. Cambia los que no sean.</p>}
            <div className="dos">{[['kiloFilamento', 'Un kilo de filamento'], ['horaMaquina', 'Una hora de máquina, con luz'], ['foco', 'El foco'], ['electrico', 'Socket, cable y clavija'], ['empaque', 'Caja y lámina'], ['manoDeObra', 'Armarla y probarla']].map(([k, t]) => <div key={k}>{C({ etiqueta: t, unidad: '$', inputMode: 'decimal', valor: String(A.costos[k] / 100), onListo: (v) => pon('costos', { [k]: centavos(v), ejemplo: false }) })}</div>)}{C({ etiqueta: 'De cada 100, se echan a perder', inputMode: 'numeric', valor: String(Math.round(A.costos.merma * 100)), onListo: (v) => pon('costos', { merma: num(v, 0, 60) / 100 }) })}</div></>}
          {s === 'impresora' && <><Conecta puente={b.puentes?.[0]} dueno={dueno} haz={haz} />
            <h2>A qué horas trabaja la {A.impresora.nombre}</h2><p>El horario sirve para calcular a qué hora acaba cada cosa: fuera de él no se empieza una pieza nueva.</p><div className="dos">{C({ etiqueta: 'Desde las', inputMode: 'numeric', valor: String(A.impresora.horario.de), onListo: (v) => pon('impresora', { horario: { ...A.impresora.horario, de: num(v, 0, 23) } }) })}{C({ etiqueta: 'Hasta las', inputMode: 'numeric', valor: String(A.impresora.horario.a), onListo: (v) => pon('impresora', { horario: { ...A.impresora.horario, a: num(v, 1, 24) } }) })}</div>
            <h2>Qué tan grande puede ser una lámpara</h2><p>Si cambian de impresora, se cambia aquí y la página se ajusta sola.</p><div className="dos">{C({ etiqueta: 'Ancho de la cama', unidad: 'mm', inputMode: 'numeric', valor: String(A.impresora.cama), onListo: (v) => pon('impresora', { cama: num(v, 120, 500) }), ayuda: 'Deja 8 mm libres por lado.' })}{C({ etiqueta: 'Alto máximo', unidad: 'mm', inputMode: 'numeric', valor: String(A.impresora.alto_max), onListo: (v) => pon('impresora', { alto_max: num(v, 120, 500) }) })}{C({ etiqueta: 'Qué tanto puede colgar una línea', unidad: '%', inputMode: 'numeric', valor: String(A.impresora.cuelga ?? 50), onListo: (v) => pon('impresora', { cuelga: num(v, 25, 75) }), ayuda: 'Lo dice la pieza de prueba. Si sale limpia, súbele.' })}</div>
            <Prueba />
            </>}
          {s === 'equipo' && <><h2>Quién entra al panel</h2><ul className="lista">{b.equipo.map((e) => <li key={e.id} className="renglon quieto"><i className="inicial">{e.nombre[0]}</i><span><b>{e.nombre}</b><small>{e.rol === 'dueno' ? 'Administra todo' : 'Ve y mueve pedidos, no cambia ajustes ni cobros'}</small></span>{dueno && e.id !== yo.id && <Boton tipo="chico" onClick={() => pregunta({ titulo: `¿Sacar a ${e.nombre}?`, dice: 'Deja de poder entrar en ese momento.', boton: 'Sacar', peligro: true, si: () => haz(() => datos.sacaDelEquipo(e.id), `${e.nombre} ya no entra.`) })}>Sacar</Boton>}</li>)}</ul>
            {nuevo ? <div className="tarjeta"><Campo etiqueta="Nombre" onEscribe={(v) => setNuevo((q) => ({ ...q, nombre: v }))} /><Campo etiqueta="Correo" tipo="email" onEscribe={(v) => setNuevo((q) => ({ ...q, correo: v }))} /><Campo etiqueta="Contraseña para empezar" tipo="text" onEscribe={(v) => setNuevo((q) => ({ ...q, clave: v }))} ayuda="De 10 letras o más. Dásela en persona." /><Interruptor si={nuevo.rol === 'dueno'} onCambia={(v) => setNuevo((q) => ({ ...q, rol: v ? 'dueno' : 'taller' }))}>También administra</Interruptor><div className="fila"><Boton tipo="pri" onClick={async () => (await haz(() => datos.invita(nuevo), `${nuevo.nombre} ya puede entrar.`)) !== false && setNuevo(null)}>Darle entrada</Boton><Boton onClick={() => setNuevo(null)}>No</Boton></div></div> : <Boton disabled={!dueno} onClick={() => setNuevo({ rol: 'taller' })}>Meter a alguien</Boton>}</>}
          {s === 'avisos' && <Avisos di={di} />}
          {s === 'respaldo' && <><h2>Una copia de todo</h2><p>Clientes, pedidos, pagos, rollos y ajustes en un solo archivo. Guárdalo fuera de aquí, en tu computadora o en una memoria. Las fotos y los comprobantes no van.</p>
            <p>{A.respaldo?.hecho ? `La última la bajaste ${cuando(A.respaldo.hecho)}.` : 'Todavía no bajas ninguna.'} Cada mes te lo recordamos en Hoy.</p>
            <Boton tipo="pri" icono="baja" disabled={!dueno} onClick={async () => { const r = await haz(() => datos.respaldo()); if (r) (guarda(`skullcat-respaldo-${L.fechaDe()}.json`, JSON.stringify(r), 'application/json'), await pon('respaldo', { hecho: new Date().toISOString() }, 'Ahí está tu copia.')) }}>Descargar la copia</Boton>
            <p className="chico">Trae teléfonos y direcciones, no la mandes por mensaje. Para regresarla está escrito cómo en el proyecto: se mete en una base nueva y siguen los mismos folios.</p></>}
          <Boton className="oculto" onClick={() => ve('hoy')}>Listo</Boton>
        </div></div>
    </div>
  )
}
