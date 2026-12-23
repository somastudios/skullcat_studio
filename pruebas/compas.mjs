/* El control de fluidez con aparatos inventados: a qué resolución llega, a cuántos cuadros por segundo, y si se queda quieto ahí. */
import { hazCompas } from '../src/escena/compas.js'

let mal = 0
const bien = (si, que) => (console.log(si ? '  ✓' : '  ✗', que), si || mal++)
// una pantalla solo enseña cuadros completos: si uno tarda 17 ms en vez de 16, espera hasta el que sigue
const pantalla = (ms, hz) => Math.ceil(ms / (1000 / hz) - 0.02) * (1000 / hz)
/** Veinte segundos de animación en un aparato. `tarda(escala, florece)` dice cuánto le toma un cuadro. */
function corre(op, tarda) {
  const c = hazCompas(op)
  let t = 0
  let brincos = 0
  let lentos = 0
  let antes = c.escala
  const F = []
  for (let i = 1; t < 20000; i++) {
    const ms = tarda(c.escala, c.florece) + (i % 97 === 0 ? 30 : 0) // cada tanto algo estorba
    c.cuida(ms)
    t += ms
    if (t > 10000) {
      F.push(ms)
      if (c.escala !== antes) brincos++
      if (i % 97 && ms > 21) lentos++
    }
    antes = c.escala
  }
  F.sort((a, b) => a - b)
  return { escala: c.escala, florece: c.florece, cps: Math.round(1000 / F[Math.floor(F.length / 2)]), brincos, lentos: (100 * lentos) / F.length }
}
const dice = (r) => `${Math.round(r.escala * 100)} % de resolución, ${r.cps} cuadros/s`

console.log('El compás')
let r = corre({}, (e) => pantalla(6 * e * e, 60))
bien(r.escala === 1 && r.cps === 60 && !r.brincos, `celular bueno: ${dice(r)}`)
r = corre({}, (e) => pantalla(5 * e * e, 120))
bien(r.escala === 1 && r.cps === 120, `pantalla de 120: ${dice(r)}`)
r = corre({ inicial: 0.8 }, (e, f) => pantalla(2 + 22 * e * e + 2 * f, 60))
bien(r.cps === 60 && r.escala > 0.6 && r.lentos < 1.5, `celular regular, no alcanza a toda resolución: ${dice(r)}, ${r.lentos.toFixed(1)} % de cuadros lentos`)
r = corre({ inicial: 0.8 }, (e, f) => pantalla(3 + 54 * e * e + 3 * f, 60))
bien(r.cps === 60 && r.lentos < 1.5, `celular malo: ${dice(r)}, ${r.lentos.toFixed(1)} % de cuadros lentos`)
r = corre({}, () => 33.4)
bien(r.escala === 1 && r.florece === 1 && !r.brincos, `iPhone en ahorro de batería, va a 30 porque quiere: ${dice(r)}`)
r = corre({ minima: 0.5, inicial: 0.5, florece: 0 }, (e) => 8 + 160 * e * e)
bien(r.cps >= 20 && !r.brincos, `sin tarjeta de video: ${dice(r)}`)
{
  // en una pantalla grande se vale pintar una parte más chica que en un celular
  const pesa = (e) => pantalla(4 + 95 * e * e, 60)
  const [celular, grande] = [corre({ minima: 0.42 }, pesa), corre({ minima: 0.3 }, pesa)]
  bien(celular.cps < 60 && grande.cps === 60, `compu grande con tarjeta floja: ${dice(grande)} (con el tope del celular, ${celular.cps})`)
}
{
  // algo lo traba tres segundos y luego se va: tiene que regresar a verse bien
  const c = hazCompas({})
  for (let t = 0; t < 3000; t += 45) c.cuida(20 + 25 * c.escala)
  const abajo = c.escala
  for (let t = 0; t < 40000; t += 16.7) c.cuida(16.7)
  bien(abajo < 0.7 && c.escala > 0.95, `si el estorbo se va, regresa: de ${Math.round(abajo * 100)} a ${Math.round(c.escala * 100)} %`)
}
console.log('El letrero de la pared')
{
  const { mitades } = await import('../src/escena/rotulo.js')
  for (const [n, a, b] of [['MOD 01', '0', '1'], ['MOD 12', '1', '2'], ['MOD 7', '0', '7'], ['hoy', 'H', 'Y'], ['La Luna', 'LU', 'NA'], ['', '', '']]) {
    const m = mitades(n)
    bien(m[0] === a && m[1] === b, `«${n}» → ${m[0] || '·'} | ${m[1] || '·'}`)
  }
}
if (mal) console.log(`\n${mal} fallas`)
else console.log('Todo pasó.')
process.exit(mal ? 1 : 0)
