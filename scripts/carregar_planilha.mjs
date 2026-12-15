import fs from 'fs'
import * as XLSX from 'xlsx'

const PB_URL = 'https://gestao-de-terrenos-b8d2a.shrd03.internal.goskip.dev'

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

async function run() {
  const filePath = 'src/assets/relatorio-skipe-6d63e.xlsx'
  if (!fs.existsSync(filePath)) {
    console.error('Arquivo não encontrado:', filePath)
    process.exit(1)
  }

  const buffer = fs.readFileSync(filePath)
  const wb = XLSX.read(buffer, { type: 'buffer' })
  const sheetName = wb.SheetNames[0]
  const ws = wb.Sheets[sheetName]
  const rawRows = XLSX.utils.sheet_to_json(ws, { defval: '', raw: false })

  console.log(`Planilha lida: aba "${sheetName}", total de ${rawRows.length} linhas brutas.`)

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
      titulo: titulo.trim(),
      corretor_nome: corretorNome.trim(),
      endereco: endereco.trim(),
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
      if (String(rawMotivo || '').trim()) {
        payload.motivo_descarte = String(rawMotivo || '').trim()
      }
      if (dataCriacaoISO) {
        payload.descartado_em = dataCriacaoISO
        payload.data_descarte = dataCriacaoISO
      }
    }

    parsedRecords.push(payload)
  }

  console.log(`Parsed total: ${parsedRecords.length} registros prontos para inserção.`)

  // Enviar em blocos de 50 registros para /backend/v1/executar-carga-terrenos
  const BATCH_SIZE = 50
  let totalGravados = 0
  let totalErros = 0

  for (let b = 0; b < parsedRecords.length; b += BATCH_SIZE) {
    const chunk = parsedRecords.slice(b, b + BATCH_SIZE)
    console.log(
      `Enviando lote ${Math.floor(b / BATCH_SIZE) + 1}/${Math.ceil(parsedRecords.length / BATCH_SIZE)} (${chunk.length} registros: ${b + 1} a ${b + chunk.length})...`,
    )

    try {
      const res = await fetch(`${PB_URL}/backend/v1/executar-carga-terrenos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records: chunk }),
      })

      if (!res.ok) {
        const errText = await res.text()
        console.error(`Erro HTTP no lote ${Math.floor(b / BATCH_SIZE) + 1}:`, res.status, errText)
        totalErros += chunk.length
      } else {
        const json = await res.json()
        totalGravados += json.inserted || 0
        totalErros += json.errorsCount || 0
        if (json.errorsCount > 0) {
          console.warn(`Lote teve ${json.errorsCount} erros:`, json.errors)
        }
      }
    } catch (fetchErr) {
      console.error(`Falha de rede no lote ${Math.floor(b / BATCH_SIZE) + 1}:`, fetchErr.message)
      totalErros += chunk.length
    }

    // Pequeno atraso para não sobrecarregar
    await new Promise((resolve) => setTimeout(resolve, 60))
  }

  console.log(`\n=== RESULTADO FINAL DA CARGA ===`)
  console.log(`Total pretendido: ${parsedRecords.length}`)
  console.log(`Total gravados com sucesso: ${totalGravados}`)
  console.log(`Total erros: ${totalErros}`)
}

run().catch((err) => {
  console.error('Falha geral no script:', err)
  process.exit(1)
})
