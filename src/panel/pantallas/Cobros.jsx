/* Cobros: un interruptor por forma de pago. La clave entra una vez y no vuelve a salir. */
import { useState } from 'react'
import { NUBE } from '../../comun/config.js'
import { datos } from '../../comun/datos/panel.js'
import { useMesa } from '../App.jsx'
import { Boton, Campo, Interruptor, cuando } from '../piezas.jsx'

export default function Cobros() {
  const { b, haz, dueno, pregunta, di } = useMesa()
  const c = (f) => b.cobros.find((x) => x.forma === f) || { forma: f, activo: false, modo: 'prueba', publico: {} }
  const mp = c('mercadopago')
  const tr = c('transferencia')
  const ef = c('efectivo')
  const [k, setK] = useState({ clave: '', firma: '' })
  const [vuelta, setVuelta] = useState(0)
  const [cambia, setCambia] = useState(!mp.clave_termina)
  const co = b.ajustes.cobro || {}
  const prende = (x, si) => haz(() => datos.cobro(x.forma, { activo: si }), si ? 'La página ya cobra así.' : 'La página dejó de cobrar así.')
  const pub = (x, q, t) => haz(() => datos.cobro(x.forma, { publico: { ...x.publico, ...q } }), t || 'Guardado.')
  const clabe = (tr.publico.clabe || '').replace(/\D/g, '')
  return (
    <div className="pantalla angosta">
      <header className="tope"><h1>Cobros</h1><p>{[mp, tr, ef].some((x) => x.activo) ? 'La página solo enseña las que estén prendidas. Cuestan lo mismo con cualquiera.' : 'Prende al menos una, si no la página no puede vender.'}</p></header>
      {!dueno && <p className="mal">Solo quien administra puede cambiar esto.</p>}

      <section className={`tarjeta forma ${mp.activo ? 'viva' : ''}`}>
        <div className="cab"><div><h2>Mercado Pago</h2><p>Tarjeta, OXXO y SPEI. El pedido se marca pagado solo.</p></div><Interruptor si={mp.activo} disabled={!dueno || !mp.clave_termina} onCambia={(v) => prende(mp, v)} aria-label="Cobrar con Mercado Pago" /></div>
        {mp.clave_termina && <p className={`letrero ${mp.modo}`}>{mp.modo === 'real' ? 'Modo real: cobra de verdad.' : 'Modo de prueba: no cobra nada.'}</p>}
        {mp.clave_termina && !cambia ? <>
          <dl className="datos"><dt>Clave</dt><dd>termina en <b>{mp.clave_termina}</b>, la pusiste {cuando(mp.clave_desde)}</dd>{mp.probada_en && <><dt>Prueba</dt><dd>{mp.prueba_dijo || 'Contestó bien.'} <small>{cuando(mp.probada_en)}</small></dd></>}</dl>
          <div className="fila"><Boton tipo="pri" disabled={!dueno} onClick={() => haz(() => datos.pruebaClave('mercadopago')).then((r) => r?.dijo && di(r.dijo))}>Probar</Boton><Boton disabled={!dueno} onClick={() => setCambia(true)}>Cambiar</Boton>
            {mp.modo === 'prueba' ? <Boton disabled={!dueno} onClick={() => pregunta({ titulo: '¿Pasar a cobrar de verdad?', dice: 'Desde ese momento los pedidos se cobran con dinero real y caen en tu cuenta de Mercado Pago. Asegúrate de que la clave sea la de producción.', boton: 'Sí, cobrar de verdad', si: () => haz(() => datos.cobro('mercadopago', { modo: 'real' }), 'Ya cobra de verdad.') })}>Pasar a modo real</Boton> : <Boton disabled={!dueno} onClick={() => haz(() => datos.cobro('mercadopago', { modo: 'prueba' }), 'Regresó a modo de prueba.')}>Regresar a prueba</Boton>}
            <Boton tipo="peligro" disabled={!dueno} onClick={() => pregunta({ titulo: '¿Quitar la clave?', dice: 'La página deja de cobrar con Mercado Pago. Los pagos que ya cayeron se quedan como están.', boton: 'Quitarla', peligro: true, si: async () => { const r = await haz(() => datos.quitaClave('mercadopago'), 'Clave borrada.'); if (r !== false) setCambia(true); return r } })}>Quitar</Boton></div></> : <div key={vuelta}>
          <ol className="pasos"><li>Entra a <a href="https://www.mercadopago.com.mx/developers/panel/app" target="_blank" rel="noopener">tus integraciones de Mercado Pago</a> y crea una aplicación de Checkout Pro.</li><li>En Credenciales, copia el Access Token. Empieza con la de prueba.</li><li>En Webhooks, pega esta dirección, escoge Pagos y copia la clave secreta que te da.</li></ol>
          <Campo etiqueta="Dirección para los avisos" valor={`${NUBE.url}/functions/v1/aviso-pago`} readOnly onFocus={(e) => e.target.select()} />
          <Campo etiqueta="Access Token" tipo="password" autoComplete="off" spellCheck={false} onEscribe={(v) => setK((q) => ({ ...q, clave: v }))} ayuda="Se guarda cifrado y no se vuelve a ver, ni aquí." />
          <Campo etiqueta="Clave secreta de los avisos" tipo="password" autoComplete="off" spellCheck={false} onEscribe={(v) => setK((q) => ({ ...q, firma: v }))} ayuda="Con ella sabemos que el aviso sí viene de Mercado Pago." />
          <div className="fila"><Boton tipo="pri" disabled={!dueno || k.clave.length < 12} onClick={async () => { const r = await haz(() => datos.guardaClave('mercadopago', k.clave.trim(), k.firma.trim()), 'Clave guardada. Ahora pruébala.'); setK({ clave: '', firma: '' }); setVuelta(vuelta + 1); if (r !== false) setCambia(false) }}>Guardar clave</Boton>{mp.clave_termina && <Boton onClick={() => setCambia(false)}>Dejar la que está</Boton>}</div></div>}
      </section>

      <section className={`tarjeta forma ${tr.activo ? 'viva' : ''}`}>
        <div className="cab"><div><h2>Transferencia</h2><p>El cliente manda la foto y tú la apruebas de un toque.</p></div><Interruptor si={tr.activo} disabled={!dueno || clabe.length !== 18} onCambia={(v) => prende(tr, v)} aria-label="Cobrar por transferencia" /></div>
        <div className="dos"><Campo etiqueta="Banco" valor={tr.publico.banco} disabled={!dueno} onListo={(v) => pub(tr, { banco: v.trim() })} /><Campo etiqueta="A nombre de" valor={tr.publico.titular} disabled={!dueno} onListo={(v) => pub(tr, { titular: v.trim() })} /></div>
        <Campo etiqueta="CLABE" valor={tr.publico.clabe} disabled={!dueno} inputMode="numeric" maxLength={22} onListo={(v) => { const q = v.replace(/\D/g, ''); return buena(q) ? pub(tr, { clabe: q }, 'CLABE guardada.') : di('Esa CLABE no cuadra, revisa que tenga los 18 números bien.', true) }} ayuda={clabe.length === 18 ? 'Solo la ve quien ya hizo un pedido.' : 'Son 18 números. Sin ella no se puede prender.'} />
      </section>

      <section className={`tarjeta forma ${ef.activo ? 'viva' : ''}`}>
        <div className="cab"><div><h2>Efectivo al entregar</h2><p>Solo si pasan por ella. Se marca cobrado cuando tú lo dices.</p></div><Interruptor si={ef.activo} disabled={!dueno} onCambia={(v) => prende(ef, v)} aria-label="Cobrar en efectivo" /></div>
      </section>

      <section className="tarjeta"><h2>Reglas</h2><div className="dos"><Campo etiqueta="Para empezar hay que pagar" unidad="%" inputMode="numeric" disabled={!dueno} valor={String(co.anticipo_pct ?? 100)} onListo={(v) => haz(() => datos.ajusta('cobro', { ...co, anticipo_pct: Math.min(100, Math.max(10, parseInt(v) || 100)) }), 'Guardado.')} ayuda="Con 50, el pedido entra a la cola cuando cae la mitad." /><Campo etiqueta="Se aparta sin pagar" unidad="horas" inputMode="numeric" disabled={!dueno} valor={String(co.horas_apartado ?? '')} onListo={(v) => haz(() => datos.ajusta('cobro', { ...co, horas_apartado: parseInt(v) || null }), 'Guardado.')} ayuda="Después se cancela solo. Vacío: nunca." /></div></section>
    </div>
  )
}
/** La CLABE trae su propio dígito que revisa los demás. */
function buena(c) {
  if (!/^\d{18}$/.test(c)) return false
  const s = [...c.slice(0, 17)].reduce((a, d, i) => a + ((+d * [3, 7, 1][i % 3]) % 10), 0)
  return (10 - (s % 10)) % 10 === +c[17]
}
