#!/usr/bin/env node
/**
 * Importa um backup do PocketBase (Skip) para o Supabase.
 *
 * Uso:
 *   1. Descompacte o backup .zip baixado do painel do PocketBase (Settings → Backups).
 *      Dentro dele ficam data.db e a pasta storage/.
 *   2. SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
 *        node scripts/importar-backup-skip.mjs <pasta-do-backup> [--simular]
 *
 * O que faz:
 *   - Usuários → Supabase Auth com a MESMA senha (hash bcrypt do PocketBase) e perfil em usuarios.
 *   - Coleções → tabelas com os mesmos IDs (upsert: pode rodar de novo sem duplicar).
 *   - Arquivos de storage/ → bucket "anexos" (<tabela>/<id>/<arquivo>).
 *   --simular só lê e mostra as contagens, sem gravar nada.
 *
 * Requer Node 22.13+ (node:sqlite).
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, extname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createClient } from '@supabase/supabase-js'

const pasta = process.argv[2]
const simular = process.argv.includes('--simular')
if (!pasta) {
  console.error('Uso: node scripts/importar-backup-skip.mjs <pasta-do-backup> [--simular]')
  process.exit(1)
}
const arquivoDb = [join(pasta, 'data.db'), join(pasta, 'pb_data', 'data.db')].find(existsSync)
if (!arquivoDb) {
  console.error(`data.db não encontrado em ${pasta}`)
  process.exit(1)
}
const pastaStorage = [join(pasta, 'storage'), join(pasta, 'pb_data', 'storage')].find(existsSync)

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env
if (!simular && (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY)) {
  console.error('Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (ou use --simular).')
  process.exit(1)
}
const sb = simular
  ? null
  : createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const schema = JSON.parse(
  readFileSync(new URL('../src/lib/pocketbase/schema.json', import.meta.url), 'utf8'),
).collections
const MULTIPLOS = {
  terrenos: ['formato_pagamento', 'formato_garantia_caixa', 'condicao_negociacao'],
  terrenos_prospeccao_ativa: ['etiquetas', 'anexos'],
  documentos: ['arquivo'],
}
// ordem respeita as chaves estrangeiras
const ORDEM = [
  'terrenos', 'comentarios', 'documentos', 'historico_fases', 'terrenos_geo',
  'terrenos_prospeccao', 'terrenos_prospeccao_ativa', 'crm_agendas', 'crm_integracoes_oauth',
  'parceiros', 'crm_configuracoes_alerta', 'motivos_descarte',
]
const MIME = {
  '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.kmz': 'application/vnd.google-earth.kmz',
  '.kml': 'application/vnd.google-earth.kml+xml', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.zip': 'application/zip',
}

const db = new DatabaseSync(arquivoDb, { readOnly: true })
const colecoesPb = db.prepare('select id, name from _collections').all()
const idDaColecao = Object.fromEntries(colecoesPb.map((c) => [c.name, c.id]))

const lerJson = (v, padrao) => {
  if (v === null || v === undefined || v === '') return padrao
  if (typeof v !== 'string') return v
  try {
    return JSON.parse(v)
  } catch {
    return padrao
  }
}

function converter(colecao, linha, mapaUsuarios) {
  const campos = schema.find((c) => c.name === colecao)?.fields || []
  const out = { id: linha.id }
  for (const nome of ['created', 'updated']) if (linha[nome]) out[nome] = linha[nome]
  for (const f of campos) {
    if (!(f.name in linha) || ['created', 'updated'].includes(f.name)) continue
    let v = linha[f.name]
    if ((MULTIPLOS[colecao] || []).includes(f.name)) {
      const lista = lerJson(v, v ? [v] : [])
      out[f.name] = Array.isArray(lista) ? lista.filter(Boolean) : [lista]
      continue
    }
    switch (f.type) {
      case 'number':
        out[f.name] = v === '' || v === null ? null : Number(v)
        break
      case 'bool':
        out[f.name] = v === 1 || v === true || v === 'true'
        break
      case 'date':
        out[f.name] = v ? v : null
        break
      case 'json':
        out[f.name] = lerJson(v, null)
        break
      case 'relation': {
        const id = Array.isArray(lerJson(v, null)) ? lerJson(v)[0] : v
        out[f.name] = f.collectionRef === 'users' ? mapaUsuarios.get(id) || null : id || null
        break
      }
      default:
        out[f.name] = v ?? ''
    }
  }
  return out
}

async function importarUsuarios() {
  const usuarios = db.prepare('select * from users').all()
  console.log(`users: ${usuarios.length}`)
  const mapa = new Map()
  if (simular) {
    usuarios.forEach((u) => mapa.set(u.id, `<uuid de ${u.email}>`))
    return mapa
  }
  const { data: existentes } = await sb.auth.admin.listUsers({ perPage: 1000 })
  const porEmail = new Map((existentes?.users || []).map((u) => [u.email?.toLowerCase(), u.id]))
  for (const u of usuarios) {
    const email = String(u.email || '').toLowerCase()
    if (!email) continue
    let id = porEmail.get(email)
    if (!id) {
      const { data, error } = await sb.auth.admin.createUser({
        email,
        password_hash: u.password, // bcrypt do PocketBase: a senha continua a mesma
        email_confirm: true,
        user_metadata: { name: u.name || '', pb_id: u.id },
      })
      if (error) {
        console.warn(`  ! ${email}: ${error.message}`)
        continue
      }
      id = data.user.id
    }
    mapa.set(u.id, id)
    const { error } = await sb.from('usuarios').upsert({
      id, pb_id: u.id, email, name: u.name || '',
      role: u.role === 'admin' ? 'admin' : 'usuario',
      ativo: !(u.ativo === 0 || u.ativo === false || u.ativo === 'false'),
      created: u.created || undefined,
    })
    if (error) console.warn(`  ! perfil ${email}: ${error.message}`)
  }
  console.log(`  ✓ ${mapa.size} usuários com acesso`)
  return mapa
}

async function importarColecao(colecao, mapaUsuarios) {
  const existe = db.prepare("select 1 from sqlite_master where type='table' and name=?").get(colecao)
  if (!existe) return console.log(`${colecao}: (não existe no backup)`)
  const linhas = db.prepare(`select * from "${colecao}"`).all()
  console.log(`${colecao}: ${linhas.length}`)
  if (simular && linhas.length) console.log('  exemplo:', JSON.stringify(converter(colecao, linhas[0], mapaUsuarios)))
  if (simular || !linhas.length) return
  const convertidas = linhas.map((l) => converter(colecao, l, mapaUsuarios))
  if (colecao === 'comentarios') {
    const semAutor = convertidas.filter((c) => !c.user).length
    if (semAutor) console.warn(`  ! ${semAutor} comentários sem autor válido foram ignorados`)
  }
  const validas = colecao === 'comentarios' ? convertidas.filter((c) => c.user) : convertidas
  for (let i = 0; i < validas.length; i += 500) {
    const lote = validas.slice(i, i + 500)
    const { error } = await sb.from(colecao).upsert(lote)
    if (error) throw new Error(`${colecao} (lote ${i / 500 + 1}): ${error.message}`)
  }
  console.log(`  ✓ ${validas.length} gravados`)
}

async function importarArquivos() {
  if (!pastaStorage) return console.log('storage/: não encontrado (sem anexos)')
  const nomesPorId = Object.fromEntries(colecoesPb.map((c) => [c.id, c.name]))
  let total = 0
  for (const colId of readdirSync(pastaStorage)) {
    const colecao = nomesPorId[colId]
    if (!colecao) continue
    const tabela = colecao === 'users' ? 'usuarios' : colecao
    const pastaCol = join(pastaStorage, colId)
    if (!statSync(pastaCol).isDirectory()) continue
    for (const recId of readdirSync(pastaCol)) {
      const pastaRec = join(pastaCol, recId)
      if (!statSync(pastaRec).isDirectory()) continue
      for (const nome of readdirSync(pastaRec)) {
        const caminho = join(pastaRec, nome)
        if (statSync(caminho).isDirectory() || nome.startsWith('thumbs_')) continue
        total++
        if (simular) continue
        const { error } = await sb.storage
          .from('anexos')
          .upload(`${tabela}/${recId}/${nome}`, readFileSync(caminho), {
            contentType: MIME[extname(nome).toLowerCase()] || 'application/octet-stream',
            upsert: true,
          })
        if (error) console.warn(`  ! ${tabela}/${recId}/${nome}: ${error.message}`)
      }
    }
  }
  console.log(`arquivos: ${total}${simular ? '' : ' enviados'}`)
}

console.log(simular ? '— SIMULAÇÃO (nada será gravado) —' : `— Importando para ${SUPABASE_URL} —`)
console.log(`coleções no backup: ${Object.keys(idDaColecao).filter((n) => !n.startsWith('_')).join(', ')}`)
const mapaUsuarios = await importarUsuarios()
for (const c of ORDEM) await importarColecao(c, mapaUsuarios)
await importarArquivos()
console.log('Concluído.')
