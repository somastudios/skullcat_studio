/* De la impresora apagada a la que imprime sola: se abre un archivo en la computadora del estudio y se escribe un código. Se hace una vez. */
import { useEffect, useState } from 'react'
import { NUBE } from '../comun/config.js'
import { datos, EJEMPLO } from '../comun/datos/panel.js'
import { sitio, useMesa } from './App.jsx'
import { Boton, Selector, cuando, guarda } from './piezas.jsx'
import { enQueEstas, paraMac, paraWindows } from './puente.js'

export function Conecta() {
  const { b, haz, dueno, trae, di } = useMesa()
  const puente = b.puentes?.[0]
  const vivo = puente?.visto_en && Date.now() - new Date(puente.visto_en) < 12e4
  const [en, setEn] = useState(() => enQueEstas())
  const [linea, setLinea] = useState('')
  const [bajo, setBajo] = useState(false)
  const [otra, setOtra] = useState(false)
  // mientras lo abre, se le pregunta seguido a la base si ya contestó
  useEffect(() => {
    if (!bajo || vivo) return
    const t = setInterval(trae, 4000)
    return () => clearInterval(t)
  }, [bajo, vivo])
  const clave = async () => {
    if (EJEMPLO) return void di('Esto es el ejemplo, aquí no se conecta nada de verdad.')
    const k = await haz(() => datos.creaPuente('Computadora del estudio'))
    return typeof k === 'string' ? { clave: k, nube: NUBE.url, sitio } : null
  }
  const windows = async () => {
    const x = await clave()
    if (x) (guarda('Conectar la impresora.bat', paraWindows(x), 'application/x-bat'), setBajo(true))
  }
  const mac = async () => {
    const x = await clave()
    if (!x) return
    setLinea(paraMac(x))
    setBajo(true)
    await navigator.clipboard?.writeText(paraMac(x)).then(() => di('Copiada. Pégala en la Terminal.'), () => {})
  }
  if (vivo && !otra) return (<>
    <h2>La impresora ya está conectada</h2>
    <p>{puente.estado?.como === 'sin conexión' ? `La computadora del estudio contesta, pero no encuentra la impresora. ${puente.estado.dice || ''}` : 'Lo que mandes desde aquí, o desde tu celular, sale solo después de que digas que la cama está limpia.'}</p>
    <div className="fila"><Boton tipo="chico" onClick={() => setOtra(true)}>Conectar otra computadora</Boton></div>
  </>)
  return (<>
    <h2>Conectar la impresora</h2>
    <p>{puente?.visto_en ? `La computadora del estudio contestó ${cuando(puente.visto_en)}. Si está apagada, préndela y vuelve sola.` : 'Se hace una vez. Desde entonces, cualquier lámpara sale con dos clics, también desde el celular.'}</p>
    <Selector nombre="Qué computadora es" valor={en === 'otro' ? '' : en} onCambia={setEn} opciones={[['windows', 'Windows'], ['mac', 'Mac o Linux']]} />
    <ol className="pasos-p">
      <li><b>En la impresora, prende «Solo LAN».</b> Está en su pantalla, en Ajustes, Red. Ahí mismo sale un código.</li>
      {en === 'otro' ? <li><b>Abre esta pantalla en la computadora del estudio,</b> la que está en la misma red que la impresora. Desde el celular no se puede instalar.</li>
        : <li><b>En la computadora del estudio, {en === 'windows' ? 'baja este archivo y ábrelo.' : 'abre la Terminal y pega una línea.'}</b> {en === 'windows' ? 'Windows va a preguntar si confías en él: toca «Más información» y luego «Ejecutar de todas formas».' : 'En Mac está en Aplicaciones, Utilidades. Pégala y dale Enter.'}
          <div className="fila">{en === 'windows' ? <Boton tipo="pri" icono="baja" disabled={!dueno} onClick={windows}>Bajar el archivo</Boton> : <Boton tipo="pri" icono="copia" disabled={!dueno} onClick={mac}>Copiar la línea</Boton>}</div>
          {linea && en === 'mac' && <code className="linea">{linea}</code>}</li>}
      <li><b>Se abre una página que ya encontró la impresora.</b> Escribe el código y listo.</li>
    </ol>
    {bajo && <p role="status">Esperando a que conteste. Esta pantalla se entera sola.</p>}
    <p className="chico">{puente ? 'Si conectas otra, la de antes deja de funcionar.' : 'Lleva la clave de tu estudio, no se lo pases a nadie.'} No instala nada: todo queda en una carpeta y se quita borrándola.</p>
  </>)
}
