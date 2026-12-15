import fs from 'fs'
import path from 'path'
import * as XLSX from 'xlsx'

const filePath = 'src/assets/relatorio-skipe-6d63e.xlsx'
const buffer = fs.readFileSync(filePath)
const wb = XLSX.read(buffer, { type: 'buffer' })
const sheetName = wb.SheetNames[0]
const ws = wb.Sheets[sheetName]
const rawRows = XLSX.utils.sheet_to_json(ws, { defval: '', raw: false })

console.log('Total de linhas lidas:', rawRows.length)

const FASES = [
  'Recebimento',
  'Pré-Qualificação',
  'Qualificação',
  'Estudo de Implantação',
  'Estudo de Massa',
  'Proposta',
  'Contrato',
  'Negócio Fechado',
  'Descarte',
]

function mapFase(rawFase) {
  if (!rawFase) return 'Recebimento'
  const str = String(rawFase).trim()
  const lower = str.toLowerCase()

  if (lower.startsWith('descarte') || lower === 'descarte') {
    return 'Descarte'
  }
  if (lower.includes('negocio fechado') || lower.includes('fechado') || lower.includes('ganho')) {
    return 'Negócio Fechado'
  }
  if (lower.includes('contrato')) return 'Contrato'
  if (lower.includes('proposta')) return 'Proposta'
  if (lower.includes('massa')) return 'Estudo de Massa'
  if (lower.includes('estudo') || lower.includes('implantacao') || lower.includes('implantação')) {
    return 'Estudo de Implantação'
  }
  if (
    lower.includes('pre-qualificacao') ||
    lower.includes('pre qualificacao') ||
    lower.includes('pré-qualificação')
  ) {
    return 'Pré-Qualificação'
  }
  if (lower.includes('qualificacao') || lower.includes('qualificação')) {
    return 'Qualificação'
  }
  if (
    lower.includes('recebimento') ||
    lower.includes('triagem') ||
    lower.includes('inbox') ||
    lower.includes('lead')
  ) {
    return 'Recebimento'
  }

  const verbatim = FASES.find((f) => f.toLowerCase() === lower)
  if (verbatim) return verbatim

  return 'Recebimento'
}

function parseExcelDate(val) {
  if (!val) return undefined
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? undefined : val.toISOString().slice(0, 10)
  }
  if (typeof val === 'number') {
    const utcDays = Math.floor(val - 25569)
    const utcValue = utcDays * 86400
    const dateInfo = new Date(utcValue * 1000)
    if (!isNaN(dateInfo.getTime())) {
      return dateInfo.toISOString().slice(0, 10)
    }
  }
  const str = String(val).trim()
  if (!str) return undefined

  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10)
  }

  const ddmmyyyy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/)
  if (ddmmyyyy) {
    const day = ddmmyyyy[1].padStart(2, '0')
    const month = ddmmyyyy[2].padStart(2, '0')
    const year = ddmmyyyy[3]
    return `${year}-${month}-${day}`
  }

  const d = new Date(str)
  if (!isNaN(d.getTime())) {
    return d.toISOString().slice(0, 10)
  }

  return undefined
}

function parseNumber(val, fallbackIfEmpty) {
  if (val === undefined || val === null || val === '') {
    return fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined
  }
  if (typeof val === 'number') {
    return isNaN(val) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : val
  }
  const str = String(val).trim()
  if (!str) return fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined

  if (/^[-–—\s]+$/.test(str)) return 0

  const cleaned = str
    .replace(/R\$/gi, '')
    .replace(/[\u00A0\u1680\u180e\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\s]/g, '')
    .replace(/m²/gi, '')
    .replace(/%/g, '')
    .trim()

  if (!cleaned || /^[-–—]+$/.test(cleaned)) return 0

  if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
    const n = parseFloat(cleaned)
    return isNaN(n) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : n
  }

  if (cleaned.includes('.') && cleaned.includes(',')) {
    const lastDot = cleaned.lastIndexOf('.')
    const lastComma = cleaned.lastIndexOf(',')

    if (lastComma > lastDot) {
      const normalized = cleaned.replace(/\./g, '').replace(',', '.')
      const n = parseFloat(normalized)
      return isNaN(n) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : n
    } else {
      const normalized = cleaned.replace(/,/g, '')
      const n = parseFloat(normalized)
      return isNaN(n) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : n
    }
  }

  if (cleaned.includes(',')) {
    const normalized = cleaned.replace(',', '.')
    const n = parseFloat(normalized)
    return isNaN(n) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : n
  }

  if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    const normalized = cleaned.replace(/\./g, '')
    const n = parseFloat(normalized)
    return isNaN(n) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : n
  }

  const n = parseFloat(cleaned)
  return isNaN(n) ? (fallbackIfEmpty !== undefined ? fallbackIfEmpty : undefined) : n
}

function sanitizeCondicaoNegociacao(val) {
  if (!val) return undefined
  const CONDICOES_VALIDAS = [
    'Aceita Permuta Financeira',
    'Aceita Permuta Física no Local',
    'Não aceita permuta',
    'Exigência de Entrada',
    'Outro',
  ]
  const parts = Array.isArray(val) ? val : String(val).split(',')
  for (const p of parts) {
    const trimmed = String(p).trim()
    if (!trimmed) continue
    const match = CONDICOES_VALIDAS.find((c) => c.toLowerCase() === trimmed.toLowerCase())
    if (match) return match
  }
  return undefined
}

function sanitizeEmail(val) {
  if (!val) return undefined
  const s = String(val).trim()
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) {
    return s
  }
  return undefined
}

const parsedRecords = []
for (let i = 0; i < rawRows.length; i++) {
  const r = rawRows[i]

  const rawEndereco = r['Endereço Completo'] || ''
  const rawFase = r['Fase atual'] || ''
  const rawCriadoEm = r['Criado em'] || ''
  const rawArea = r['Área Total (m²)']
  const rawCorretor = r['Nome completo do corretor'] || ''
  const rawEmpresa = r['Empresa'] || ''
  const rawCidade = r['Cidade'] || ''
  const rawCondicao = r['Condição de Negociação'] || ''
  const rawMotivo = r['Motivo para descarte'] || ''
  const rawEmail = r['E-mail'] || ''
  const rawTel = r['Telefone / Celular do parceiro'] || ''
  const rawPreco = r['Valor do Terreno']

  const fase = mapFase(rawFase)
  const rawFaseStr = String(rawFase).trim()
  const isDescarte = rawFaseStr.toLowerCase().startsWith('descarte') || fase === 'Descarte'

  let faseOrigem = undefined
  if (isDescarte) {
    const lower = rawFaseStr.toLowerCase()
    if (
      lower.includes('pré-qualificação') ||
      lower.includes('pre-qualificacao') ||
      lower.includes('pre qualificacao')
    ) {
      faseOrigem = 'Pré-Qualificação'
    } else if (lower.includes('qualificação') || lower.includes('qualificacao')) {
      faseOrigem = 'Qualificação'
    } else if (
      lower.includes('implantação') ||
      lower.includes('implantacao') ||
      lower.includes('estudo de implantação')
    ) {
      faseOrigem = 'Estudo de Implantação'
    } else if (lower.includes('massa')) {
      faseOrigem = 'Estudo de Massa'
    } else if (lower.includes('proposta')) {
      faseOrigem = 'Proposta'
    } else if (lower.includes('contrato')) {
      faseOrigem = 'Contrato'
    } else {
      faseOrigem = 'Recebimento'
    }
  }

  const dataCriacaoISO = parseExcelDate(rawCriadoEm)
  const areaM2 = parseNumber(rawArea, 0)
  const preco = parseNumber(rawPreco, 0)

  let titulo = rawEndereco ? String(rawEndereco).trim() : ''
  if (!titulo) {
    titulo = rawCidade ? `Terreno em ${String(rawCidade).trim()}` : `Terreno #${i + 1}`
  }

  let endereco = rawEndereco ? String(rawEndereco).trim() : ''
  if (!endereco) {
    endereco = rawCidade ? `${rawCidade} - PR` : 'Endereço a confirmar'
  }

  let corretorNome = rawCorretor ? String(rawCorretor).trim() : ''
  if (!corretorNome) {
    corretorNome = rawEmpresa ? String(rawEmpresa).trim() : 'Não informado'
  }

  const condicao = sanitizeCondicaoNegociacao(rawCondicao)
  const emailSanitizado = sanitizeEmail(rawEmail)

  const payload = {
    titulo,
    corretor_nome: corretorNome,
    endereco,
    fase: isDescarte ? 'Descarte' : fase,
    prioridade: 'Média',
    area_parana: true,
    estado: 'PR',
    cidade: String(rawCidade || '').trim() || 'Não informada',
    area_m2: areaM2 !== undefined ? areaM2 : 0,
    preco: preco !== undefined ? preco : 0,
  }

  if (String(rawEmpresa).trim()) payload.corretor_empresa = String(rawEmpresa).trim()
  if (String(rawTel).trim()) payload.telefone = String(rawTel).trim()
  if (emailSanitizado) payload.corretor_email = emailSanitizado
  if (condicao) payload.condicao_negociacao = condicao

  if (isDescarte) {
    payload.qualificacao_resultado = 'Desqualificado'
    payload.fase_origem_descarte = faseOrigem
    payload.motivo_descarte = String(rawMotivo || '').trim()
    if (dataCriacaoISO) {
      payload.descartado_em = dataCriacaoISO
      payload.data_descarte = dataCriacaoISO
    }
  }

  parsedRecords.push(payload)
}

console.log('Parsed total:', parsedRecords.length)

// Divide em chunks de 100 e grava no diretório scripts/chunks/
fs.mkdirSync('scripts/chunks', { recursive: true })
const CHUNK_SIZE = 100
const totalChunks = Math.ceil(parsedRecords.length / CHUNK_SIZE)

for (let c = 0; c < totalChunks; c++) {
  const slice = parsedRecords.slice(c * CHUNK_SIZE, (c + 1) * CHUNK_SIZE)
  fs.writeFileSync(`scripts/chunks/chunk_${c}.json`, JSON.stringify(slice))
}

console.log(`Gerados ${totalChunks} chunks em scripts/chunks/`)
