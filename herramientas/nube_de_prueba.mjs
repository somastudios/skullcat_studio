/* Un Supabase de mentiras, en memoria: Postgres de verdad (PGlite) con las migraciones, y encima lo necesario de REST, Auth,
   Storage y las funciones del servidor. También un Mercado Pago que contesta como el de prueba.
   Todo pasa por `fetch`, así la página y el panel se prueban con su propio código y sin red. */
import { createHmac, randomUUID } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { cargarPGlite, ENTORNO, prepararMigracion } from './sql_lab.mjs'

const URL_ = 'https://utvcssgvtsnmmzepdbgj.supabase.co'
const SERVICIO = 'eyJ.servicio.x'
const raiz = new URL('../', import.meta.url)
const VAULT = `create schema if not exists vault;
create table vault.secrets (id uuid primary key default gen_random_uuid(), name text, secret text);
create view vault.decrypted_secrets as select id, name, secret as decrypted_secret from vault.secrets;
create function vault.create_secret(s text, n text default null, d text default '') returns uuid language sql as $$ insert into vault.secrets (name, secret) values (n, s) returning id $$;
create function vault.update_secret(i uuid, s text) returns void language sql as $$ update vault.secrets set secret = s where id = i $$;`

const json = (d, estado = 200) => new Response(estado === 204 ? null : JSON.stringify(d), { status: estado, headers: { 'Content-Type': 'application/json' } })
const id = (t) => '"' + t.replace(/"/g, '') + '"'

export async function levanta() {
  const { PGlite, extensions } = await cargarPGlite()
  const db = await PGlite.create({ extensions })
  await db.exec(ENTORNO)
  await db.exec(VAULT)
  const dir = new URL('supabase/migrations/', raiz)
  for (const f of readdirSync(dir).sort()) await db.exec(prepararMigracion(readFileSync(new URL(f, dir), 'utf8'), [], f))
  await db.exec('reset role')

  // ── REST: una transacción por llamada, con el papel de quien llama ──
  const llaves = (await db.query(`select c.conrelid::regclass::text as de, a.attname as col, c.confrelid::regclass::text as a, b.attname as acol from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1] join pg_attribute b on b.attrelid = c.confrelid and b.attnum = c.confkey[1] where c.contype = 'f' and c.connamespace = 'public'::regnamespace`)).rows
  const sin = (t) => t.replace(/^public\./, '').replace(/"/g, '')
  const usuarios = new Map() // token → id
  async function como(req, f) {
    const t = (req.headers.get('authorization') || '').replace(/^Bearer /i, '')
    const u = usuarios.get(t)
    const rol = t === SERVICIO ? 'service_role' : u ? 'authenticated' : 'anon'
    return db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claims', $1, true), set_config('request.headers', $2, true)`, [JSON.stringify({ role: rol, ...(u ? { sub: u } : {}) }), JSON.stringify({ 'x-forwarded-for': req.headers.get('x-forwarded-for') || '10.0.0.1' })])
      await tx.exec(`set local role ${rol}`)
      return f(tx)
    })
  }
  function parte(t) { // «a,b,hijos(c,d)» sin romper los paréntesis
    const l = []
    let n = 0
    let s = ''
    for (const c of t) {
      if (c === ',' && !n) (l.push(s), (s = ''))
      else ((s += c), c === '(' && n++, c === ')' && n--)
    }
    return s ? [...l, s] : l
  }
  function columnas(tabla, sel, al) {
    return parte(sel).map((q) => {
      const m = /^(?:(\w+):)?(\w+)(?:\((.*)\))?$/s.exec(q.trim())
      if (q.trim() === '*') return `${al}.*`
      const [, alias, nombre, dentro] = m
      if (dentro === undefined) return `${al}.${id(nombre)}${alias ? ` as ${id(alias)}` : ''}`
      const hijo = al + 'x'
      const arriba = llaves.find((k) => sin(k.de) === tabla && sin(k.a) === nombre)
      const abajo = llaves.find((k) => sin(k.de) === nombre && sin(k.a) === tabla)
      const cs = columnas(nombre, dentro, hijo)
      if (arriba) return `(select row_to_json(j) from (select ${cs} from public.${id(nombre)} ${hijo} where ${hijo}.${id(arriba.acol)} = ${al}.${id(arriba.col)}) j) as ${id(alias || nombre)}`
      return `(select coalesce(json_agg(j), '[]') from (select ${cs} from public.${id(nombre)} ${hijo} where ${hijo}.${id(abajo.col)} = ${al}.${id(abajo.acol)}) j) as ${id(alias || nombre)}`
    }).join(', ')
  }
  function filtros(q, al, v) {
    const w = []
    for (const [k, t] of q) {
      if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue
      const m = /^(not\.)?(eq|neq|gt|gte|lt|lte|in|is)\.(.*)$/s.exec(t)
      const c = `${al}.${id(k)}`
      let s
      if (m[2] === 'is') s = `${c} is ${/^(null|true|false)$/.exec(m[3])[0]}`
      else if (m[2] === 'in') s = `${c}::text in (${parte(m[3].slice(1, -1)).map((x) => (v.push(x.replace(/^"|"$/g, '')), `$${v.length}`))})`
      else (v.push(m[3]), (s = `${c} ${{ eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' }[m[2]]} $${v.length}`))
      w.push(m[1] ? `not (${s})` : s)
    }
    return w.length ? ' where ' + w.join(' and ') : ''
  }
  const orden = (q, al) => (q.get('order') ? ' order by ' + q.get('order').split(',').map((o) => `${al}.${id(o.split('.')[0])}${o.includes('.desc') ? ' desc' : ''}`) : '') + (q.get('limit') ? ` limit ${+q.get('limit')}` : '')
  const tipos = {}
  async function rest(req, u) {
    const [, , , a, b] = u.pathname.split('/')
    try {
      if (a === 'rpc') {
        const x = await req.json()
        const f = (tipos[b] ||= (await db.query(`select proargnames as n, (select array_agg(format_type(t, null)) from unnest(proargtypes) t) as t, prorettype::regtype::text as r from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace`, [b])).rows[0])
        if (!f) return json({ code: 'PGRST202', message: 'no existe ' + b }, 404)
        const ks = Object.keys(x)
        const args = ks.map((k, i) => `${id(k)} => $${i + 1}::${f.t[f.n.indexOf(k)]}`)
        const r = await como(req, (tx) => tx.query(`select public.${id(b)}(${args}) as r`, ks.map((k) => (x[k] !== null && typeof x[k] === 'object' ? JSON.stringify(x[k]) : x[k]))))
        return f.r === 'void' ? json(null, 204) : json(r.rows[0].r)
      }
      const q = u.searchParams
      const v = []
      if (req.method === 'GET') {
        const r = await como(req, (tx) => tx.query(`select ${columnas(a, q.get('select') || '*', 't')} from public.${id(a)} t${filtros(q, 't', v)}${orden(q, 't')}`, v))
        if ((req.headers.get('accept') || '').includes('pgrst.object')) return r.rows.length === 1 ? json(r.rows[0]) : json({ code: 'PGRST116', message: 'no es una', details: `The result contains ${r.rows.length} rows` }, 406)
        return json(r.rows)
      }
      if (req.method === 'DELETE') return await como(req, (tx) => tx.query(`delete from public.${id(a)} t${filtros(q, 't', v)}`, v)), json(null, 204)
      const cuerpo = await req.json()
      const col = Object.keys(Array.isArray(cuerpo) ? cuerpo[0] : cuerpo)
      const pasa = `(select * from json_populate_record(null::public.${id(a)}, $1))`
      if (req.method === 'PATCH') {
        v.push(JSON.stringify(cuerpo))
        const w = filtros(q, 't', v)
        await como(req, (tx) => tx.query(`update public.${id(a)} t set ${col.map((c) => `${id(c)} = n.${id(c)}`)} from ${pasa} n${w}`, v))
        return json(null, 204)
      }
      const pk = (await db.query(`select array_agg(a.attname) as k from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey) where i.indrelid = $1::regclass and i.indisprimary`, ['public.' + a])).rows[0].k
      const sube = (req.headers.get('prefer') || '').includes('merge-duplicates')
      await como(req, (tx) => tx.query(`insert into public.${id(a)} (${col.map(id)}) select ${col.map((c) => 'n.' + id(c))} from ${pasa} n${sube ? ` on conflict (${pk.map(id)}) do update set ${col.map((c) => `${id(c)} = excluded.${id(c)}`)}` : ''}`, [JSON.stringify(cuerpo)]))
      return json(null, 201)
    } catch (e) {
      return json({ code: e.code || 'XX000', message: e.message }, e.code === '42501' ? 403 : 400)
    }
  }

  // ── Auth y Storage, lo justo ──
  const cuentas = new Map()
  const archivos = new Set()
  async function auth(req, u) {
    const x = req.method === 'POST' ? await req.json().catch(() => ({})) : {}
    if (u.pathname.endsWith('/token')) {
      const c = cuentas.get(x.email)
      if (!c || c.clave !== x.password) return json({ error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400)
      const t = `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ sub: c.id, exp: 4e9, role: 'authenticated' })).toString('base64url')}.${randomUUID()}`
      usuarios.set(t, c.id)
      return json({ access_token: t, token_type: 'bearer', expires_in: 3600, expires_at: 4e9, refresh_token: randomUUID(), user: { id: c.id, email: x.email, aud: 'authenticated', role: 'authenticated' } })
    }
    if (u.pathname.endsWith('/user')) {
      const i = usuarios.get((req.headers.get('authorization') || '').slice(7))
      return i ? json({ id: i }) : json({ msg: 'no' }, 401)
    }
    if (u.pathname.includes('/admin/users')) {
      if (req.headers.get('apikey') !== SERVICIO) return json({ msg: 'no' }, 401)
      if (req.method === 'DELETE') {
        const i = u.pathname.split('/').pop()
        for (const [k, c] of cuentas) if (c.id === i) cuentas.delete(k)
        await db.query('delete from auth.users where id = $1', [i])
        return json({})
      }
      if (cuentas.has(x.email)) return json({ code: 'email_exists', msg: 'A user with this email address has already been registered' }, 422)
      const i = randomUUID()
      cuentas.set(x.email, { id: i, clave: x.password })
      await db.query('insert into auth.users (id, email) values ($1, $2)', [i, x.email])
      return json({ id: i })
    }
    return u.pathname.endsWith('/logout') ? json(null, 204) : json({}, 404)
  }
  function storage(req, u) {
    const r = u.pathname.replace('/storage/v1/object/', '')
    if (r.startsWith('upload/sign/')) {
      const k = r.slice(12)
      if (req.method === 'POST') return json({ url: `/object/upload/sign/${k}?token=abc` })
      return archivos.add(k), json({ Key: k })
    }
    if (r.startsWith('info/')) return archivos.has(r.slice(5)) ? json({ size: 1 }) : json({ message: 'Object not found' }, 404)
    if (r.startsWith('sign/')) return json({ signedURL: '/object/' + r + '?token=x' })
    return archivos.add(r), json({ Key: r })
  }

  // ── Mercado Pago de mentiras ──
  const mp = { cobros: [], devueltos: new Map(), pagos: new Map(), clave: 'APP_USR-clave-de-prueba-000000000001', firma: 'secreto-de-los-avisos', caido: false }
  async function mercado(req, u) {
    if (mp.caido) throw new TypeError('fetch failed')
    if (req.headers.get('authorization') !== `Bearer ${mp.clave}`) return json({ message: 'invalid_token' }, 401)
    if (u.pathname === '/checkout/preferences') {
      const x = await req.json()
      const n = { id: 'pref-' + mp.cobros.length, ...x, init_point: 'https://mp.ejemplo/real', sandbox_init_point: 'https://mp.ejemplo/prueba' }
      mp.cobros.push(n)
      return json(n, 201)
    }
    const dev = /^\/v1\/payments\/(\w+)\/refunds$/.exec(u.pathname)
    if (dev) {
      const g = mp.pagos.get(dev[1])
      const llave = req.headers.get('x-idempotency-key')
      if (mp.devueltos.has(llave)) return json(mp.devueltos.get(llave), 201) // la misma llave no devuelve dos veces
      const { amount } = await req.json()
      if (!g || amount > g.transaction_amount - g.transaction_amount_refunded) return json({ message: 'amount' }, 400)
      g.transaction_amount_refunded += amount
      if (g.transaction_amount_refunded >= g.transaction_amount) g.status = 'refunded'
      mp.devueltos.set(llave, { id: 1, amount })
      return json({ id: 1, amount }, 201)
    }
    if (u.pathname === '/users/me') return json({ id: 7, nickname: 'TESTUSER7', site_id: 'MLM' })
    const p = mp.pagos.get(u.pathname.split('/').pop())
    return p ? json(p) : json({ message: 'Payment not found' }, 404)
  }

  // ── Las funciones, con el mismo código que se sube ──
  const funciones = {}
  const env = { SUPABASE_URL: URL_, SUPABASE_SERVICE_ROLE_KEY: SERVICIO }
  for (const f of ['tienda', 'aviso-pago', 'panel', 'puente']) {
    globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => (funciones[f] = h) }
    await import(new URL(`supabase/functions/${f}/index.ts`, raiz).href)
  }
  const celulares = [] // lo que le llega al servicio de avisos de Google o de Apple
  const callada = console.error
  let registro = []
  const fetch_ = async (url, op) => {
    const req = new Request(url, { ...op, duplex: 'half' })
    const u = new URL(req.url)
    if (u.hostname === 'api.mercadopago.com') return mercado(req, u)
    if (u.hostname === 'push.ejemplo') {
      if (u.pathname === '/se-fue') return new Response(null, { status: 410 })
      celulares.push({ liga: u.href, cabeza: Object.fromEntries(req.headers), cuerpo: Buffer.from(await req.arrayBuffer()) })
      return new Response(null, { status: 201 })
    }
    if (u.origin !== URL_) throw new Error('nadie contesta en ' + u.origin)
    if (u.pathname.startsWith('/rest/v1/')) return rest(req, u)
    if (u.pathname.startsWith('/auth/v1/')) return auth(req, u)
    if (u.pathname.startsWith('/storage/v1/')) return storage(req, u)
    const f = funciones[u.pathname.split('/')[3]]
    console.error = (...a) => registro.push(a.join(' '))
    try {
      return await f(req)
    } finally {
      console.error = callada
    }
  }
  /** Mercado Pago manda su aviso, firmado como lo firma de verdad. */
  mp.avisa = async (pago, { firma = mp.firma, veces = 1 } = {}) => {
    mp.pagos.set(String(pago.id), pago)
    let r
    for (let i = 0; i < veces; i++) {
      const ts = String(Math.floor(Date.now() / 1000))
      const rid = randomUUID()
      const v1 = createHmac('sha256', firma).update(`id:${pago.id};request-id:${rid};ts:${ts};`).digest('hex')
      r = await fetch_(`${URL_}/functions/v1/aviso-pago?data.id=${pago.id}&type=payment`, { method: 'POST', headers: { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': rid, 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'payment', data: { id: String(pago.id) } }) })
    }
    return { estado: r.status, ...(await r.json()) }
  }
  return { db, fetch: fetch_, mp, url: URL_, registro: () => registro.splice(0), archivos, celulares }
}
