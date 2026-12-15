/**
 * Carga RUNTIME da correção de data_cadastro: lê a planilha salva em src/assets
 * ("Relatorio Skipe 10.26"), converte a coluna "Criado em" (serial do Excel ou
 * texto "Thu Oct 06 2022 17:04:18 GMT+0000") para ISO e POSTa no hook
 * /backend/v1/corrigir-data-cadastro. Nada de dados vai embutido em código —
 * o XLSX é lido do arquivo em tempo de execução do script.
 *
 * Executar: node scripts/carga-data-cadastro.mjs [--dry]
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import XLSX from 'xlsx'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ASSET = path.resolve(__dirname, '../src/assets/relatorio-skipe-10.26-1-78490.xlsx')

const PB_URL =
  process.env.VITE_POCKETBASE_URL || 'https://gestao-de-terrenos-b8d2a.shrd03.internal.goskip.dev'
const TOKEN = process.env.PB_SUPERUSER_TOKEN || ''

// ---------------------------------------------------------------- leitura XLSX
const wb = XLSX.readFile(ASSET, { cellDates: false })
const sheetName = wb.SheetNames.find((n) => n.toLowerCase().includes('report')) || wb.SheetNames[0]
const sheet = wb.Sheets[sheetName]
const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' })
console.log(`[carga] planilha "${sheetName}": ${rows.length} linhas`)

const MESES = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
}

// "Thu Oct 06 2022 17:04:18 GMT+0000" -> Date UTC
// Serial do Excel (ex.: 44840.711 = 06/10/2022): dias desde 1899-12-30
function parseCriadoEm(raw) {
  if (raw instanceof Date) return raw
  if (typeof raw === 'number' && isFinite(raw)) {
    return new Date(Math.round((raw - 25569) * 86400 * 1000))
  }
  const s = String(raw || '').trim()
  if (!s) return null
  if (/^\d+(\.\d+)?$/.test(s)) {
    const d = new Date(Math.round((parseFloat(s) - 25569) * 86400 * 1000))
    return isNaN(d.getTime()) ? null : d
  }
  const m = s.match(/^(\w{3})\s+(\w{3})\s+(\d{2})\s+(\d{4})\s+(\d{2}):(\d{2}):(\d{2})/)
  if (!m) {
    const d = new Date(s)
    return isNaN(d.getTime()) ? null : d
  }
  const mon = MESES[m[2].toLowerCase()]
  if (mon === undefined) return null
  return new Date(Date.UTC(+m[4], mon, +m[3], +m[5], +m[6], +m[7]))
}

const headers = rows.length ? Object.keys(rows[0]) : []
const amostra = rows.length ? rows[0] : null

const items = []
for (const r of rows) {
  const endereco = String(r['Endereço Completo'] || '').trim()
  const fase = String(r['Fase atual'] || '').trim()
  const criadoEmRaw = r['Criado em']
  const d = parseCriadoEm(criadoEmRaw)
  const corretor = String(r['Nome completo do corretor'] || '').trim()
  const telefone = String(r['Telefone / Celular do parceiro'] || '').trim()
  const area = String(r['Área Total (m²)'] || '').trim()

  items.push({
    endereco,
    fase,
    criadoEm: d ? d.toISOString() : null,
    corretorNome: corretor,
    corretorTelefone: telefone,
    areaM2: area,
  })
}

const comData = items.filter((i) => i.criadoEm).length
console.log(`[carga] linhas com data legível: ${comData}/${items.length}`)
console.log(`[carga] colunas:`, JSON.stringify(headers))
console.log(`[carga] amostra linha 1:`, JSON.stringify(amostra))

const semMatchMotivos = {}
let semMatchDetalhesAcum = []

// ---------------------------------------------------------------- chamada hook
async function enviar(itemsChunk, dryRun) {
  // Retry com backoff: o backend pode estar em redeploy (502 Bad Gateway) no momento do POST.
  const MAX_TENTATIVAS = 6
  let ultimoErro = null
  for (let tentativa = 1; tentativa <= MAX_TENTATIVAS; tentativa++) {
    try {
      const res = await fetch(`${PB_URL}/backend/v1/corrigir-data-cadastro`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(TOKEN ? { Authorization: TOKEN } : {}),
        },
        body: JSON.stringify({ items: itemsChunk, dryRun }),
      })
      if (res.status >= 500 || res.status === 429) {
        ultimoErro = `HTTP ${res.status}`
        console.log(
          `[carga] tentativa ${tentativa}/${MAX_TENTATIVAS} falhou (${ultimoErro}), aguardando...`,
        )
        await new Promise((r) => setTimeout(r, 3000 * tentativa))
        continue
      }
      const text = await res.text()
      let body
      try {
        body = JSON.parse(text)
      } catch (_) {
        body = { raw: text.slice(0, 500) }
      }
      return { status: res.status, body }
    } catch (e) {
      ultimoErro = e && e.message ? e.message : String(e)
      console.log(
        `[carga] tentativa ${tentativa}/${MAX_TENTATIVAS} falhou (${ultimoErro}), aguardando...`,
      )
      await new Promise((r) => setTimeout(r, 3000 * tentativa))
    }
  }
  return { status: 0, body: { raw: `falhou apos ${MAX_TENTATIVAS} tentativas: ${ultimoErro}` } }
}

const dryRun = process.argv.includes('--dry')
const TAM = 300
let agregado = {
  updated: 0,
  jaOk: 0,
  semMatch: 0,
  ambiguos: 0,
  recicladosPreservados: 0,
  recicladosRevertidos: 0,
  errorsCount: 0,
}
let ultimoBody = null

for (let i = 0; i < items.length; i += TAM) {
  const chunk = items.slice(i, i + TAM)
  const { status, body } = await enviar(chunk, dryRun)
  console.log(
    `[carga] chunk ${i}-${i + chunk.length}: HTTP ${status}`,
    JSON.stringify(body).slice(0, 400),
  )
  if (body && typeof body.updated !== 'undefined') {
    for (const k of Object.keys(agregado)) {
      if (typeof body[k] === 'number') agregado[k] += body[k]
    }
  }
  if (body && Array.isArray(body.semMatchDetalhes)) {
    for (const d of body.semMatchDetalhes) {
      semMatchMotivos[d.motivo] = (semMatchMotivos[d.motivo] || 0) + 1
    }
    if (semMatchDetalhesAcum.length < 20) {
      semMatchDetalhesAcum = semMatchDetalhesAcum.concat(
        body.semMatchDetalhes.slice(0, 20 - semMatchDetalhesAcum.length),
      )
    }
  }
  ultimoBody = body
}

console.log('[carga] RESUMO AGREGADO:', JSON.stringify(agregado, null, 2))
if (ultimoBody && ultimoBody.distribuicaoAnos) {
  console.log('[carga] DISTRIBUIÇÃO DE ANOS:', JSON.stringify(ultimoBody.distribuicaoAnos))
}
if (semMatchDetalhesAcum.length) {
  console.log('[carga] SEM MATCH (amostra):', JSON.stringify(semMatchDetalhesAcum, null, 2))
}

fs.writeFileSync(
  path.resolve(__dirname, '../carga-data-cadastro-ultimo-resultado.json'),
  JSON.stringify(
    {
      agregado,
      distribuicaoAnos: ultimoBody?.distribuicaoAnos || null,
      diagnostico: {
        sheetName,
        headers,
        amostraLinha1: amostra,
        linhas: items.length,
        comDataLegivel: comData,
        semMatchMotivos,
        semMatchDetalhesAmostra: semMatchDetalhesAcum,
      },
    },
    null,
    2,
  ),
)
console.log('[carga] pronto.')
