/**
 * Cliente de dados do app — Supabase com a MESMA interface que o app usava
 * do PocketBase (collection().getList/create/update..., authStore, files,
 * filter, send). Assim as telas e serviços continuam iguais.
 *
 * O que muda por baixo:
 *  - Tabelas do Postgres no Supabase (ver supabase/migrations).
 *  - "users" → tabela public.usuarios (perfil) + Supabase Auth.
 *  - Arquivos → bucket privado "anexos" (<tabela>/<id>/<arquivo>).
 *  - pb.send('/backend/v1/...') → Netlify Function "backend" (mesma rota).
 *  - Valores vazios voltam como o PocketBase devolvia ('' / 0 / false / []),
 *    e datas no formato "AAAA-MM-DD HH:MM:SS.sssZ".
 */
import { createClient, type RealtimeChannel, type Session } from '@supabase/supabase-js'

import schemaJson from './schema.json'

// ------------------------------------------------------------------ tipos
export interface RecordModel {
  id: string
  created?: string
  updated?: string
  collectionName?: string
  [key: string]: any // eslint-disable-line @typescript-eslint/no-explicit-any
}

export interface ListResult<T> {
  page: number
  perPage: number
  totalItems: number
  totalPages: number
  items: T[]
}

export interface RecordSubscription<T = RecordModel> {
  action: 'create' | 'update' | 'delete'
  record: T
}

interface ListOptions {
  sort?: string
  filter?: string
  fields?: string
  expand?: string
  [key: string]: unknown
}

/** Erro no mesmo formato do ClientResponseError do PocketBase */
export class ClientResponseError extends Error {
  status: number
  response: { code?: number; message: string; data: Record<string, unknown> }
  constructor(status: number, message: string, data: Record<string, unknown> = {}) {
    super(message)
    this.name = 'ClientResponseError'
    this.status = status
    this.response = { code: status, message, data }
  }
}

// ------------------------------------------------------------ Supabase
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error(
    '[config] Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (Netlify → Environment variables).',
  )
}

export const supabase = createClient(
  SUPABASE_URL || 'https://configure-o-supabase.invalid',
  SUPABASE_ANON_KEY || 'chave-ausente',
  { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'blendi-terrenos-auth' } },
)

const BUCKET = 'anexos'

// --------------------------------------------------------------- esquema
type TipoCampo =
  | 'text' | 'email' | 'url' | 'number' | 'bool' | 'date' | 'autodate'
  | 'select' | 'json' | 'file' | 'relation' | 'editor' | 'password'

interface CampoSchema {
  name: string
  type: TipoCampo
  collectionRef?: string
}

/** Campos com vários valores (select múltiplo / vários arquivos) → text[] */
const CAMPOS_MULTIPLOS: Record<string, string[]> = {
  terrenos: ['formato_pagamento', 'formato_garantia_caixa', 'condicao_negociacao'],
  terrenos_prospeccao_ativa: ['etiquetas', 'anexos'],
  documentos: ['arquivo'],
  empreendimentos_mercado: ['anexos'],
}

const TABELA: Record<string, string> = { users: 'usuarios', _pb_users_auth_: 'usuarios' }
const tabelaDe = (colecao: string) => TABELA[colecao] || colecao

const SCHEMA: Record<string, Map<string, CampoSchema>> = {}
for (const c of (schemaJson as { collections: { name: string; fields: CampoSchema[] }[] })
  .collections) {
  const mapa = new Map<string, CampoSchema>()
  for (const f of c.fields) mapa.set(f.name, f)
  mapa.set('id', { name: 'id', type: 'text' })
  mapa.set('created', { name: 'created', type: 'autodate' })
  mapa.set('updated', { name: 'updated', type: 'autodate' })
  if (c.name === 'users') mapa.set('email', { name: 'email', type: 'email' })
  SCHEMA[tabelaDe(c.name)] = mapa
}

const ehMultiplo = (tabela: string, campo: string) =>
  (CAMPOS_MULTIPLOS[tabela] || []).includes(campo)

const pad = (n: number, t = 2) => String(n).padStart(t, '0')
/** ISO/Postgres → formato PocketBase "2026-01-05 13:04:05.123Z" */
function dataParaPb(valor: unknown): string {
  if (valor === null || valor === undefined || valor === '') return ''
  const d = new Date(String(valor))
  if (Number.isNaN(d.getTime())) return String(valor)
  return (
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ` +
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.` +
    `${pad(d.getUTCMilliseconds(), 3)}Z`
  )
}

/** Linha do banco → registro como o PocketBase devolvia */
function normalizarSaida<T>(colecao: string, linha: Record<string, unknown>): T {
  const tabela = tabelaDe(colecao)
  const campos = SCHEMA[tabela]
  const out: Record<string, unknown> = { ...linha, collectionName: colecao }
  if (!campos) return out as T
  for (const [nome, campo] of campos) {
    if (!(nome in linha)) continue
    const v = linha[nome]
    if (ehMultiplo(tabela, nome)) {
      out[nome] = Array.isArray(v) ? v : v ? [v] : []
      continue
    }
    switch (campo.type) {
      case 'number':
        out[nome] = v === null ? 0 : Number(v)
        break
      case 'bool':
        out[nome] = v === null ? false : v
        break
      case 'date':
      case 'autodate':
        out[nome] = dataParaPb(v)
        break
      case 'json':
        out[nome] = v ?? null
        break
      default:
        out[nome] = v === null || v === undefined ? '' : v
    }
  }
  return out as T
}

const IGNORAR = new Set(['collectionId', 'collectionName', 'expand', 'created', 'updated'])

/** Registro do app → linha do banco (descarta campos inexistentes, '' → null) */
function normalizarEntrada(colecao: string, dados: Record<string, unknown>) {
  const tabela = tabelaDe(colecao)
  const campos = SCHEMA[tabela]
  const out: Record<string, unknown> = {}
  for (const [nome, valor] of Object.entries(dados)) {
    if (IGNORAR.has(nome)) continue
    const campo = campos?.get(nome)
    if (campos && !campo) continue // campo que não existe na tabela (PocketBase ignorava)
    if (!campo) {
      out[nome] = valor
      continue
    }
    if (ehMultiplo(tabela, nome)) {
      out[nome] = Array.isArray(valor) ? valor : valor ? [valor] : []
      continue
    }
    switch (campo.type) {
      case 'number':
        out[nome] = valor === '' || valor === null || valor === undefined ? null : Number(valor)
        break
      case 'date':
      case 'autodate':
        out[nome] = valor === '' || valor === null || valor === undefined ? null : valor
        break
      case 'bool':
        out[nome] = valor === 'true' ? true : valor === 'false' ? false : Boolean(valor)
        break
      case 'json':
        if (typeof valor === 'string') {
          try {
            out[nome] = valor === '' ? null : JSON.parse(valor)
          } catch {
            out[nome] = valor
          }
        } else out[nome] = valor ?? null
        break
      default:
        out[nome] = valor === undefined ? null : valor
    }
  }
  return out
}

// ----------------------------------------------------------------- ids
const ALFABETO = 'abcdefghijklmnopqrstuvwxyz0123456789'
function gerarId(tamanho = 15): string {
  const bytes = crypto.getRandomValues(new Uint8Array(tamanho))
  return Array.from(bytes, (b) => ALFABETO[b % ALFABETO.length]).join('')
}

// -------------------------------------------------------------- filtros
type Consulta = any // eslint-disable-line @typescript-eslint/no-explicit-any

/** pb.filter('terreno = {:terreno}', { terreno }) */
function montarFiltro(expr: string, params: Record<string, unknown> = {}): string {
  return expr.replace(/\{:(\w+)\}/g, (_, chave: string) => {
    const v = params[chave]
    if (v === null || v === undefined) return 'null'
    if (typeof v === 'number' || typeof v === 'boolean') return String(v)
    if (v instanceof Date) return `'${v.toISOString()}'`
    return `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
  })
}

interface Condicao {
  campo: string
  op: string
  valor: string | number | boolean | null
}

function lerCondicoes(filtro: string): { condicoes: Condicao[]; ou: boolean } {
  const ou = /\|\|/.test(filtro) && !/&&/.test(filtro)
  const partes = filtro.split(ou ? /\s*\|\|\s*/ : /\s*&&\s*/).filter(Boolean)
  const re =
    /^\(?\s*([\w.]+)\s*(!=|>=|<=|!~|=|~|>|<)\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|[^\s)]+)\s*\)?$/
  const condicoes = partes.map((p) => {
    const m = p.trim().match(re)
    if (!m) throw new ClientResponseError(400, `Filtro não suportado: ${p}`)
    const bruto = m[3]
    let valor: Condicao['valor']
    if (/^['"]/.test(bruto)) valor = bruto.slice(1, -1).replace(/\\(.)/g, '$1')
    else if (bruto === 'true' || bruto === 'false') valor = bruto === 'true'
    else if (bruto === 'null') valor = null
    else if (!Number.isNaN(Number(bruto))) valor = Number(bruto)
    else valor = bruto
    return { campo: m[1], op: m[2], valor }
  })
  return { condicoes, ou }
}

const escOr = (v: unknown) => `"${String(v).replace(/"/g, '\\"')}"`

function aplicarFiltro(q: Consulta, filtro?: string): Consulta {
  if (!filtro || !filtro.trim()) return q
  const { condicoes, ou } = lerCondicoes(filtro.trim())
  if (ou) {
    const partes = condicoes.map(({ campo, op, valor }) => {
      const mapa: Record<string, string> = { '=': 'eq', '!=': 'neq', '>': 'gt', '<': 'lt', '>=': 'gte', '<=': 'lte' }
      if (op === '~') return `${campo}.ilike.${escOr(`%${valor}%`)}`
      if (op === '!~') return `${campo}.not.ilike.${escOr(`%${valor}%`)}`
      if (valor === '' || valor === null) return op === '=' ? `${campo}.is.null` : `${campo}.not.is.null`
      return `${campo}.${mapa[op]}.${escOr(valor)}`
    })
    return q.or(partes.join(','))
  }
  for (const { campo, op, valor } of condicoes) {
    const vazio = valor === '' || valor === null
    switch (op) {
      case '=':
        q = vazio ? q.or(`${campo}.is.null,${campo}.eq.""`) : q.eq(campo, valor)
        break
      case '!=':
        q = vazio ? q.not(campo, 'is', null).neq(campo, '') : q.neq(campo, valor)
        break
      case '~':
        q = q.ilike(campo, `%${valor}%`)
        break
      case '!~':
        q = q.not(campo, 'ilike', `%${valor}%`)
        break
      case '>':
        q = q.gt(campo, valor)
        break
      case '<':
        q = q.lt(campo, valor)
        break
      case '>=':
        q = q.gte(campo, valor)
        break
      case '<=':
        q = q.lte(campo, valor)
        break
    }
  }
  return q
}

function aplicarOrdem(q: Consulta, sort?: string): Consulta {
  if (!sort) return q
  for (const parte of sort.split(',').map((s) => s.trim()).filter(Boolean)) {
    const desc = parte.startsWith('-')
    const campo = parte.replace(/^[-+]/, '')
    if (campo === '@random') continue
    q = q.order(campo, { ascending: !desc, nullsFirst: !desc })
  }
  return q
}

function colunas(colecao: string, fields?: string): string {
  if (!fields) return '*'
  const campos = SCHEMA[tabelaDe(colecao)]
  const lista = fields
    .split(',')
    .map((f) => f.trim())
    .filter((f) => f && !f.startsWith('expand') && (!campos || campos.has(f)))
  if (!lista.includes('id')) lista.unshift('id')
  return lista.map((c) => (c === 'user' ? '"user"' : c)).join(',')
}

function erroSupabase(error: { message: string; code?: string; details?: string } | null, padrao = 400) {
  if (!error) return
  const status =
    error.code === 'PGRST116' ? 404 : error.code === '42501' ? 403 : error.code === '23505' ? 400 : padrao
  throw new ClientResponseError(status, error.message, { details: error.details })
}

/** expand: 'user' → anexa { expand: { user: { id, name, email } } } */
async function expandir<T>(colecao: string, itens: T[], expand?: string): Promise<T[]> {
  if (!expand || !itens.length) return itens
  const campos = SCHEMA[tabelaDe(colecao)]
  for (const nome of expand.split(',').map((e) => e.trim()).filter(Boolean)) {
    const ref = campos?.get(nome)?.collectionRef
    if (!ref) continue
    const lista = itens as unknown as RecordModel[]
    const ids = [...new Set(lista.map((i) => i[nome]).filter(Boolean))]
    if (!ids.length) continue
    const { data } =
      ref === 'users'
        ? await supabase.rpc('nomes_usuarios', { ids })
        : await supabase.from(tabelaDe(ref)).select('*').in('id', ids)
    const porId = new Map((data || []).map((r: RecordModel) => [r.id, normalizarSaida(ref, r)]))
    for (const item of lista) {
      const alvo = porId.get(item[nome])
      if (alvo) item.expand = { ...(item.expand || {}), [nome]: alvo }
    }
  }
  return itens
}

// -------------------------------------------------------------- arquivos
const CAMPOS_ARQUIVO: Record<string, string[]> = {
  documentos: ['arquivo'],
  terrenos_prospeccao_ativa: ['anexos', 'arquivo_kmz'],
  empreendimentos_mercado: ['anexos'],
  usuarios: ['avatar'],
}

function nomeArquivoSeguro(original: string): string {
  const ponto = original.lastIndexOf('.')
  const base = (ponto > 0 ? original.slice(0, ponto) : original)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80) || 'arquivo'
  const ext = ponto > 0 ? original.slice(ponto).toLowerCase().replace(/[^a-z0-9.]/g, '') : ''
  return `${base}_${gerarId(10)}${ext}`
}

const caminhoArquivo = (tabela: string, id: string, nome: string) => `${tabela}/${id}/${nome}`

/**
 * Separa FormData em campos comuns + operações de arquivo.
 * 'campo' (File) → adiciona · 'campo+' → adiciona · 'campo-' (nome) → remove
 */
function lerEntrada(colecao: string, entrada: unknown) {
  const tabela = tabelaDe(colecao)
  const arquivosCampos = CAMPOS_ARQUIVO[tabela] || []
  const dados: Record<string, unknown> = {}
  const adicionar: Record<string, File[]> = {}
  const remover: Record<string, string[]> = {}

  const tratar = (chaveBruta: string, valor: unknown) => {
    const chave = chaveBruta.replace(/[+-]$/, '')
    const sufixo = chaveBruta.slice(chave.length)
    if (arquivosCampos.includes(chave)) {
      if (valor instanceof File) (adicionar[chave] ||= []).push(valor)
      else if (sufixo === '-' && valor) (remover[chave] ||= []).push(String(valor))
      else if (valor === '' || valor === null) dados[chave] = ehMultiplo(tabela, chave) ? [] : null
      return
    }
    if (ehMultiplo(tabela, chave)) {
      const atual = (dados[chave] as unknown[]) || []
      dados[chave] = Array.isArray(valor) ? [...atual, ...valor] : [...atual, valor]
    } else dados[chave] = valor
  }

  if (entrada instanceof FormData) {
    entrada.forEach((valor, chave) => tratar(chave, valor))
  } else if (entrada && typeof entrada === 'object') {
    for (const [chave, valor] of Object.entries(entrada as Record<string, unknown>)) {
      if (Array.isArray(valor) && valor.some((v) => v instanceof File)) {
        valor.forEach((v) => tratar(chave, v))
      } else tratar(chave, valor)
    }
  }
  return { dados, adicionar, remover }
}

async function enviarArquivos(tabela: string, id: string, adicionar: Record<string, File[]>) {
  const enviados: Record<string, string[]> = {}
  for (const [campo, arquivos] of Object.entries(adicionar)) {
    for (const arquivo of arquivos) {
      const nome = nomeArquivoSeguro(arquivo.name)
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(caminhoArquivo(tabela, id, nome), arquivo, {
          contentType: arquivo.type || undefined,
          upsert: false,
        })
      if (error) throw new ClientResponseError(400, `Falha ao enviar ${arquivo.name}: ${error.message}`)
      ;(enviados[campo] ||= []).push(nome)
    }
  }
  return enviados
}

async function apagarArquivos(tabela: string, id: string, nomes: string[]) {
  if (!nomes.length) return
  await supabase.storage.from(BUCKET).remove(nomes.map((n) => caminhoArquivo(tabela, id, n)))
}

// ------------------------------------------------------------ auth store
type Ouvinte = (token: string, record: RecordModel | null) => void

class AuthStore {
  record: RecordModel | null = null
  token = ''
  private ouvintes = new Set<Ouvinte>()

  get model() {
    return this.record
  }
  get isValid() {
    return Boolean(this.token && this.record && this.record.ativo !== false)
  }
  get isSuperuser() {
    return false
  }
  save(token: string, record: RecordModel | null) {
    this.token = token
    this.record = record
    this.ouvintes.forEach((fn) => fn(token, record))
  }
  clear() {
    this.save('', null)
    supabase.auth.signOut().catch(() => {})
  }
  onChange(fn: Ouvinte, imediato = false): () => void {
    this.ouvintes.add(fn)
    if (imediato) fn(this.token, this.record)
    return () => {
      this.ouvintes.delete(fn)
    }
  }
}

async function carregarPerfil(session: Session | null): Promise<RecordModel | null> {
  if (!session) return null
  const { data } = await supabase.from('usuarios').select('*').eq('id', session.user.id).maybeSingle()
  const base = data || { id: session.user.id, email: session.user.email, role: 'usuario', ativo: true }
  return normalizarSaida<RecordModel>('users', { email: session.user.email, ...base })
}

// ------------------------------------------------------------ coleções
const CANAIS = new Map<string, Set<RealtimeChannel>>()

class Colecao {
  constructor(private nome: string) {}

  private get tabela() {
    return tabelaDe(this.nome)
  }

  async getList<T = RecordModel>(page = 1, perPage = 30, opcoes: ListOptions = {}): Promise<ListResult<T>> {
    const inicio = (page - 1) * perPage
    let q = supabase.from(this.tabela).select(colunas(this.nome, opcoes.fields), { count: 'exact' })
    q = aplicarFiltro(q, opcoes.filter)
    q = aplicarOrdem(q, opcoes.sort)
    const { data, error, count } = await q.range(inicio, inicio + perPage - 1)
    erroSupabase(error)
    const linhas = (data || []) as unknown as Record<string, unknown>[]
    const itens = linhas.map((l) => normalizarSaida<T>(this.nome, l))
    await expandir(this.nome, itens, opcoes.expand)
    const total = count ?? itens.length
    return { page, perPage, totalItems: total, totalPages: Math.max(1, Math.ceil(total / perPage)), items: itens }
  }

  async getFullList<T = RecordModel>(opcoes: ListOptions | number = {}): Promise<T[]> {
    const opts = typeof opcoes === 'number' ? { batch: opcoes } : opcoes
    const tamanho = Math.min(Number(opts.batch) || 500, 1000)
    const todos: T[] = []
    for (let page = 1; ; page++) {
      const r = await this.getList<T>(page, tamanho, opts)
      todos.push(...r.items)
      if (r.items.length < tamanho || page >= r.totalPages) break
    }
    return todos
  }

  async getOne<T = RecordModel>(id: string, opcoes: ListOptions = {}): Promise<T> {
    const { data, error } = await supabase
      .from(this.tabela)
      .select(colunas(this.nome, opcoes.fields))
      .eq('id', id)
      .maybeSingle()
    erroSupabase(error)
    if (!data) throw new ClientResponseError(404, 'Registro não encontrado.')
    const linha = data as unknown as Record<string, unknown>
    const [item] = await expandir(this.nome, [normalizarSaida<T>(this.nome, linha)], opcoes.expand)
    return item
  }

  async getFirstListItem<T = RecordModel>(filtro: string, opcoes: ListOptions = {}): Promise<T> {
    const r = await this.getList<T>(1, 1, { ...opcoes, filter: filtro })
    if (!r.items.length) throw new ClientResponseError(404, 'Registro não encontrado.')
    return r.items[0]
  }

  async create<T = RecordModel>(entrada: unknown): Promise<T> {
    if (this.tabela === 'usuarios') return pb.send<T>('/backend/v1/admin/usuarios', { method: 'POST', body: entrada })
    const { dados, adicionar } = lerEntrada(this.nome, entrada)
    const id = (dados.id as string) || gerarId()
    const enviados = await enviarArquivos(this.tabela, id, adicionar)
    for (const [campo, nomes] of Object.entries(enviados)) {
      dados[campo] = ehMultiplo(this.tabela, campo) ? [...((dados[campo] as string[]) || []), ...nomes] : nomes[0]
    }
    const linha = { ...normalizarEntrada(this.nome, dados), id }
    if (!pb.authStore.isValid) {
      // formulário público: anônimo pode inserir mas não ler de volta
      const { error } = await supabase.from(this.tabela).insert(linha)
      erroSupabase(error)
      return normalizarSaida<T>(this.nome, { ...linha, created: new Date().toISOString(), updated: new Date().toISOString() })
    }
    const { data, error } = await supabase.from(this.tabela).insert(linha).select().single()
    erroSupabase(error)
    return normalizarSaida<T>(this.nome, data)
  }

  async update<T = RecordModel>(id: string, entrada: unknown): Promise<T> {
    const { dados, adicionar, remover } = lerEntrada(this.nome, entrada)
    const temArquivos = Object.keys(adicionar).length || Object.keys(remover).length
    if (temArquivos) {
      const atual = (await this.getOne<RecordModel>(id)) as RecordModel
      const enviados = await enviarArquivos(this.tabela, id, adicionar)
      const campos = new Set([...Object.keys(enviados), ...Object.keys(remover)])
      for (const campo of campos) {
        const tirar = remover[campo] || []
        if (ehMultiplo(this.tabela, campo)) {
          const lista = (Array.isArray(atual[campo]) ? atual[campo] : []) as string[]
          dados[campo] = [...lista.filter((n) => !tirar.includes(n)), ...(enviados[campo] || [])]
        } else {
          if (atual[campo] && enviados[campo]) tirar.push(atual[campo])
          dados[campo] = enviados[campo]?.[0] ?? (tirar.includes(atual[campo]) ? null : atual[campo])
        }
        await apagarArquivos(this.tabela, id, tirar)
      }
    }
    const linha = normalizarEntrada(this.nome, dados)
    delete linha.id
    const q = supabase.from(this.tabela)
    const { data, error } = Object.keys(linha).length
      ? await q.update(linha).eq('id', id).select().maybeSingle()
      : await q.select('*').eq('id', id).maybeSingle()
    erroSupabase(error)
    if (!data) throw new ClientResponseError(404, 'Registro não encontrado ou sem permissão.')
    const saida = normalizarSaida<T & RecordModel>(this.nome, data)
    if (this.tabela === 'usuarios' && pb.authStore.record?.id === id) {
      pb.authStore.save(pb.authStore.token, { ...pb.authStore.record, ...saida })
    }
    return saida
  }

  async delete(id: string): Promise<boolean> {
    if (this.tabela === 'usuarios') {
      await pb.send('/backend/v1/admin/usuarios', { method: 'DELETE', body: { id } })
      return true
    }
    const camposArq = CAMPOS_ARQUIVO[this.tabela]
    if (camposArq) {
      const { data } = await supabase.storage.from(BUCKET).list(`${this.tabela}/${id}`)
      if (data?.length) await apagarArquivos(this.tabela, id, data.map((f) => f.name))
    }
    const { error, count } = await supabase.from(this.tabela).delete({ count: 'exact' }).eq('id', id)
    erroSupabase(error)
    if (!count) throw new ClientResponseError(403, 'Sem permissão para excluir este registro.')
    return true
  }

  async authWithPassword(email: string, senha: string) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: senha })
    if (error || !data.session) throw new ClientResponseError(400, 'E-mail ou senha inválidos.')
    const record = await carregarPerfil(data.session)
    if (!record || record.ativo === false) {
      await supabase.auth.signOut()
      throw new ClientResponseError(403, 'Sua conta foi desativada pelo administrador.')
    }
    pb.authStore.save(data.session.access_token, record)
    return { token: data.session.access_token, record }
  }

  async subscribe<T = RecordModel>(_topico: string, callback: (e: RecordSubscription<T>) => void) {
    const canal: RealtimeChannel = supabase
      .channel(`rt-${this.tabela}-${gerarId(6)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: this.tabela }, (payload) => {
        const action = payload.eventType === 'INSERT' ? 'create' : payload.eventType === 'UPDATE' ? 'update' : 'delete'
        const linha = (payload.eventType === 'DELETE' ? payload.old : payload.new) as Record<string, unknown>
        callback({ action, record: normalizarSaida<T>(this.nome, linha) })
      })
      .subscribe()
    const lista = CANAIS.get(this.tabela) || new Set<RealtimeChannel>()
    lista.add(canal)
    CANAIS.set(this.tabela, lista)
    return async () => {
      lista.delete(canal)
      await supabase.removeChannel(canal)
    }
  }

  /** Remove todas as assinaturas desta tabela */
  async unsubscribe(_topico?: string) {
    const lista = CANAIS.get(this.tabela)
    if (!lista) return
    for (const canal of lista) await supabase.removeChannel(canal)
    lista.clear()
  }
}

// ------------------------------------------------------------- cliente
class ClienteBlendi {
  authStore = new AuthStore()
  baseUrl = typeof window !== 'undefined' ? window.location.origin : ''
  private pronto: Promise<void> | null = null

  collection(nome: string) {
    return new Colecao(nome)
  }

  filter(expr: string, params?: Record<string, unknown>) {
    return montarFiltro(expr, params)
  }

  autoCancellation(_ativo: boolean) {
    /* sem efeito no Supabase */
  }

  files = {
    /** Link para /arquivo/... — a rota do app gera o link assinado e redireciona */
    getURL: (registro: RecordModel, nome: string) => {
      const tabela = tabelaDe(registro.collectionName || '')
      return `/arquivo/${encodeURIComponent(tabela)}/${encodeURIComponent(registro.id)}/${encodeURIComponent(nome)}`
    },
    linkAssinado: async (tabela: string, id: string, nome: string, segundos = 300) => {
      const { data, error } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(caminhoArquivo(tabela, id, nome), segundos)
      if (error || !data) throw new ClientResponseError(404, 'Arquivo não encontrado.')
      return data.signedUrl
    },
  }

  /** Carrega a sessão salva antes da primeira tela */
  iniciar(): Promise<void> {
    if (this.pronto) return this.pronto
    this.pronto = (async () => {
      const { data } = await supabase.auth.getSession()
      const record = await carregarPerfil(data.session)
      if (data.session && record?.ativo === false) await supabase.auth.signOut()
      else if (data.session) this.authStore.save(data.session.access_token, record)
      supabase.auth.onAuthStateChange((evento, sessao) => {
        if (evento === 'SIGNED_OUT' || !sessao) {
          if (this.authStore.token) this.authStore.save('', null)
        } else if (evento === 'TOKEN_REFRESHED' && this.authStore.record) {
          this.authStore.save(sessao.access_token, this.authStore.record)
        }
      })
    })()
    return this.pronto
  }

  /** Rotas de servidor: Netlify Function "backend" (netlify/functions/backend.mts) */
  async send<T = unknown>(caminho: string, opcoes: { method?: string; body?: unknown; headers?: Record<string, string>; query?: Record<string, unknown> } = {}): Promise<T> {
    // rotas que agora rodam direto no Supabase
    if (caminho.startsWith('/backend/v1/search/terrenos')) return buscarTerrenosTexto(opcoes.body) as Promise<T>
    if (caminho.startsWith('/backend/v1/terrenos/excluir')) return excluirTerrenoCompleto(opcoes.body) as Promise<T>
    if (caminho.startsWith('/backend/v1/prospeccao/promover')) return promoverProspeccaoWeb(opcoes.body) as Promise<T>

    const { data } = await supabase.auth.getSession()
    const corpo =
      opcoes.body === undefined || typeof opcoes.body === 'string' || opcoes.body instanceof FormData
        ? (opcoes.body as BodyInit | undefined)
        : JSON.stringify(opcoes.body)
    const url = new URL(caminho, this.baseUrl)
    for (const [k, v] of Object.entries(opcoes.query || {})) url.searchParams.set(k, String(v))
    const resp = await fetch(url.toString(), {
      method: opcoes.method || 'GET',
      body: corpo,
      headers: {
        ...(typeof corpo === 'string' ? { 'Content-Type': 'application/json' } : {}),
        ...(data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {}),
        ...(opcoes.headers || {}),
      },
    })
    const texto = await resp.text()
    let json: unknown = texto
    try {
      json = texto ? JSON.parse(texto) : {}
    } catch {
      /* resposta não-JSON */
    }
    if (!resp.ok) {
      const msg = (json as { message?: string })?.message || `Erro ${resp.status}`
      throw new ClientResponseError(resp.status, msg, (json as { data?: Record<string, unknown> })?.data)
    }
    return json as T
  }
}

const pb = new ClienteBlendi()

// ---------------------------------------- rotas que viraram consultas diretas
function lerCorpo(body: unknown): Record<string, unknown> {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body)
    } catch {
      return {}
    }
  }
  return (body as Record<string, unknown>) || {}
}

/** Antiga busca semântica (IA do Skip) → busca por texto nos campos principais */
async function buscarTerrenosTexto(body: unknown) {
  const { query, k } = lerCorpo(body) as { query?: string; k?: number }
  const termo = String(query || '').trim().replace(/[%,()"]/g, ' ')
  if (!termo) return []
  const campos = ['titulo', 'endereco', 'cidade', 'corretor_nome', 'corretor_empresa', 'descricao', 'observacao', 'zoneamento']
  const { data, error } = await supabase
    .from('terrenos')
    .select('*')
    .or(campos.map((c) => `${c}.ilike.%${termo}%`).join(','))
    .order('updated', { ascending: false })
    .limit(Number(k) || 50)
  erroSupabase(error)
  return (data || []).map((l) => normalizarSaida('terrenos', l))
}

/** Exclusão definitiva do terreno + documentos (arquivos) — RLS exige admin */
async function excluirTerrenoCompleto(body: unknown) {
  const { id } = lerCorpo(body) as { id?: string }
  if (!id) throw new ClientResponseError(400, 'Informe o id do terreno.')
  const { data: docs } = await supabase.from('documentos').select('id, arquivo').eq('terreno', id)
  for (const d of docs || []) await apagarArquivos('documentos', d.id, d.arquivo || [])
  const { error, count } = await supabase.from('terrenos').delete({ count: 'exact' }).eq('id', id)
  erroSupabase(error)
  if (!count) throw new ClientResponseError(403, 'Apenas administradores podem excluir terrenos.')
  return { ok: true }
}

/** Prospecção Web → Pipeline (era pocketbase/hooks/prospeccao_promover.js) */
async function promoverProspeccaoWeb(body: unknown) {
  const { prospeccao_id: id } = lerCorpo(body) as { prospeccao_id?: string }
  if (!id) throw new ClientResponseError(400, 'prospeccao_id é obrigatório')
  const prospeccoes = pb.collection('terrenos_prospeccao')
  const terrenos = pb.collection('terrenos')
  const rec = await prospeccoes.getOne<RecordModel>(id)
  const hoje = new Date().toISOString().slice(0, 10)

  if (rec.promovido_terreno_id) {
    try {
      const existente = await terrenos.getOne<RecordModel>(rec.promovido_terreno_id)
      return { success: true, terreno_id: existente.id, titulo: existente.titulo, mensagem: 'Terreno já havia sido promovido para o Pipeline Principal' }
    } catch {
      /* vínculo antigo quebrado: segue */
    }
  }

  const titulo = String(rec.titulo || 'Terreno Prospectado').trim()
  const marcarPromovido = (terrenoId: string) =>
    prospeccoes.update(id, { status: 'promovido', promovido_terreno_id: terrenoId, promovido_em: hoje })

  const duplicado = await terrenos.getList<RecordModel>(1, 1, {
    filter: pb.filter("origem_lead = 'Prospecção Web' && titulo = {:titulo}", { titulo }),
    sort: '-created',
  })
  if (duplicado.items.length) {
    const achado = duplicado.items[0]
    await marcarPromovido(achado.id)
    return { success: true, terreno_id: achado.id, titulo: achado.titulo, mensagem: 'Terreno já existente no Pipeline Principal reaproveitado sem duplicação' }
  }

  const preco = Number(rec.preco) || 0
  const area = Number(rec.area_m2) || 0
  const cidade = String(rec.cidade || 'Londrina').trim()
  const estado = String(rec.estado || 'PR').trim()
  const link = String(rec.link_anuncio || '').trim()
  const fonte = String(rec.fonte || 'Prospecção Web').trim()
  const novo = await terrenos.create<RecordModel>({
    titulo,
    corretor_nome: fonte || 'Prospecção Web',
    corretor_empresa: fonte,
    endereco: cidade + (estado ? ' - ' + estado : '') + (link ? ' (Anúncio: ' + link + ')' : ''),
    fase: 'Recebimento',
    prioridade: 'Média',
    cidade,
    estado,
    area_parana: estado.toUpperCase() === 'PR',
    origem_lead: 'Prospecção Web',
    area_m2: area > 0 ? area : null,
    preco: preco > 0 ? preco : null,
    valor_m2_terreno: area > 0 && preco > 0 ? Number((preco / area).toFixed(2)) : null,
    descricao: `Promovido da Prospecção Web (${fonte})` + (link ? '\nLink original: ' + link : ''),
    observacao: `Origem: Prospecção Web (${fonte})` + (link ? ' | Link: ' + link : ''),
  })
  await terrenos.update(novo.id, { fase: 'Qualificação' })
  await marcarPromovido(novo.id)
  return { success: true, terreno_id: novo.id, titulo, pipeline_fase: 'Qualificação', mensagem: 'Terreno promovido para o Pipeline Principal (Qualificação) com sucesso.' }
}

export default pb
