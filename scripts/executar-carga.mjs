import fs from 'node:fs'
import path from 'node:path'
import * as XLSX from 'xlsx'

const BACKEND_URL =
  process.env.VITE_POCKETBASE_URL || 'https://gestao-de-terrenos-b8d2a.shrd03.internal.goskip.dev'
const FILE_URL =
  'https://dagtlwojkqyivnjgveda.supabase.co/storage/v1/object/public/message-attachments/2ba6a68a-e79d-495d-8583-b8706a8f8648/relatorio-skipe-9b38e.xlsx'
const LOCAL_ASSET = path.resolve('src/assets/relatorio-skipe-9b38e.xlsx')

function parseArea(val) {
  if (val === undefined || val === null || val === '') return 0
  if (typeof val === 'number') return isNaN(val) ? 0 : val
  const str = String(val).trim()
  if (!str || /^[-–—\s]+$/.test(str)) return 0
  let cleaned = str
    .replace(/[\u00A0\u1680\u180e\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\s]/g, '')
    .replace(/m²/gi, '')
    .replace(/m2/gi, '')
    .trim()
  if (!cleaned || /^[-–—]+$/.test(cleaned)) return 0

  if (cleaned.includes('.') && cleaned.includes(',')) {
    const lastDot = cleaned.lastIndexOf('.')
    const lastComma = cleaned.lastIndexOf(',')
    if (lastComma > lastDot) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.')
    } else {
      cleaned = cleaned.replace(/,/g, '')
    }
    const n = parseFloat(cleaned)
    return isNaN(n) ? 0 : n
  }

  if (cleaned.includes(',')) {
    if (/^-?\d{1,3}(,\d{3})+$/.test(cleaned)) {
      cleaned = cleaned.replace(/,/g, '')
    } else {
      cleaned = cleaned.replace(',', '.')
    }
    const n = parseFloat(cleaned)
    return isNaN(n) ? 0 : n
  }

  if (cleaned.includes('.')) {
    if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
      cleaned = cleaned.replace(/\./g, '')
      const n = parseFloat(cleaned)
      return isNaN(n) ? 0 : n
    }
    if (/^-?\d+\.\d{3}$/.test(cleaned)) {
      cleaned = cleaned.replace('.', '')
      const n = parseFloat(cleaned)
      return isNaN(n) ? 0 : n
    }
    const n = parseFloat(cleaned)
    return isNaN(n) ? 0 : n
  }

  const n = parseFloat(cleaned)
  return isNaN(n) ? 0 : n
}

function parseNumber(val) {
  if (val === undefined || val === null || val === '') return 0
  if (typeof val === 'number') return isNaN(val) ? 0 : val
  const str = String(val).trim()
  if (!str || /^[-–—\s]+$/.test(str)) return 0
  const cleaned = str
    .replace(/R\$/gi, '')
    .replace(/[\u00A0\u1680\u180e\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\s]/g, '')
    .replace(/m²/gi, '')
    .replace(/%/g, '')
    .trim()
  if (!cleaned || /^[-–—]+$/.test(cleaned)) return 0
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
    const n = parseFloat(cleaned)
    return isNaN(n) ? 0 : n
  }
  if (cleaned.includes('.') && cleaned.includes(',')) {
    const lastDot = cleaned.lastIndexOf('.')
    const lastComma = cleaned.lastIndexOf(',')
    const norm =
      lastComma > lastDot ? cleaned.replace(/\./g, '').replace(',', '.') : cleaned.replace(/,/g, '')
    const n = parseFloat(norm)
    return isNaN(n) ? 0 : n
  }
  if (cleaned.includes(',')) {
    const n = parseFloat(cleaned.replace(',', '.'))
    return isNaN(n) ? 0 : n
  }
  if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    const n = parseFloat(cleaned.replace(/\./g, ''))
    return isNaN(n) ? 0 : n
  }
  const n = parseFloat(cleaned)
  return isNaN(n) ? 0 : n
}

const MONTHS = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  may: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  sep: '09',
  oct: '10',
  nov: '11',
  dec: '12',
}

function parseDataSemFuso(val) {
  if (!val) return null
  if (val instanceof Date) {
    const y = val.getUTCFullYear()
    const m = String(val.getUTCMonth() + 1).padStart(2, '0')
    const d = String(val.getUTCDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }
  const str = String(val).trim()
  if (!str) return null
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10)
  }
  const ddmmyyyy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/)
  if (ddmmyyyy) {
    return `${ddmmyyyy[3]}-${ddmmyyyy[2].padStart(2, '0')}-${ddmmyyyy[1].padStart(2, '0')}`
  }
  // Ex: "Thu Oct 06 2022 17:04:18 GMT+0000" or "Wed Oct 21 2026 16:02:01 GMT+0000"
  const gmtMatch = str.match(/^[A-Za-z]{3}\s+([A-Za-z]{3})\s+(\d{1,2})\s+(\d{4})/)
  if (gmtMatch) {
    const mesStr = gmtMatch[1].toLowerCase()
    const mes = MONTHS[mesStr] || '01'
    const dia = gmtMatch[2].padStart(2, '0')
    const ano = gmtMatch[3]
    return `${ano}-${mes}-${dia}`
  }
  const d = new Date(str)
  if (!isNaN(d.getTime())) {
    const y = d.getUTCFullYear()
    const m = String(d.getUTCMonth() + 1).padStart(2, '0')
    const dia = String(d.getUTCDate()).padStart(2, '0')
    return `${y}-${m}-${dia}`
  }
  return null
}

const CONDICOES_VALIDAS = [
  'Aceita Permuta Financeira',
  'Aceita Permuta Física no Local',
  'Não aceita permuta',
  'Exigência de Entrada',
  'Outro',
]

function sanitizarCondicaoNegociacao(val) {
  if (!val) return []
  const rawList = Array.isArray(val) ? val : String(val).split(/[,;]+/)
  const out = []
  for (const item of rawList) {
    const s = String(item).trim()
    for (const valid of CONDICOES_VALIDAS) {
      if (s.toLowerCase() === valid.toLowerCase() && !out.includes(valid)) {
        out.push(valid)
      }
    }
  }
  return out
}

async function run() {
  console.log('--- INICIANDO EXECUÇÃO DE CARGA ---')
  let buf
  if (fs.existsSync(LOCAL_ASSET)) {
    console.log('Usando arquivo local salvo:', LOCAL_ASSET)
    buf = fs.readFileSync(LOCAL_ASSET)
  } else {
    console.log('Baixando via URL:', FILE_URL)
    const res = await fetch(FILE_URL)
    if (!res.ok) throw new Error(`Falha ao baixar arquivo: ${res.statusText}`)
    const ab = await res.arrayBuffer()
    buf = Buffer.from(ab)
  }

  const wb = XLSX.read(buf, { type: 'buffer', cellDates: false })
  const sheetName = wb.SheetNames[0]
  console.log('Planilha detectada:', sheetName)
  const ws = wb.Sheets[sheetName]
  const rawRows = XLSX.utils.sheet_to_json(ws, { defval: '', raw: false })
  console.log(`Linhas lidas do Excel: ${rawRows.length}`)

  // Mapeia linhas para o formato de terrenos
  const records = []
  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i]
    // Identificar chaves com suporte a case-insensitive e acentos
    const getVal = (candidates) => {
      for (const c of candidates) {
        if (row[c] !== undefined && row[c] !== '') return row[c]
        const foundKey = Object.keys(row).find((k) => k.trim().toLowerCase() === c.toLowerCase())
        if (foundKey && row[foundKey] !== undefined && row[foundKey] !== '') return row[foundKey]
      }
      return ''
    }

    const enderecoCompleto = String(
      getVal(['Endereço Completo', 'Endereco Completo', 'Endereço', 'Endereco']),
    ).trim()
    if (!enderecoCompleto) continue

    const rawFase = String(getVal(['Fase atual', 'Fase Atual', 'Fase'])).trim()
    const rawCriadoEm = getVal(['Criado em', 'Criado Em', 'Data de criação', 'Created'])
    const rawArea = getVal([
      'Área Total (m²)',
      'Area Total (m²)',
      'Área Total',
      'Area Total',
      'Área (m²)',
      'Area (m²)',
    ])
    const corretorNome = String(
      getVal(['Nome completo do corretor', 'corretor', 'Corretor', 'Nome do corretor']),
    ).trim()
    const empresa = String(getVal(['Empresa', 'Imobiliária'])).trim()
    const cidade = String(getVal(['Cidade', 'Município', 'Municipio'])).trim()
    const rawCondicao = getVal([
      'Condição de Negociação',
      'Condicao de Negociacao',
      'Condições de Negociação',
    ])
    const motivoDescarte = String(
      getVal(['Motivo para descarte', 'Motivo para Descarte', 'Motivo descarte', 'Motivo']),
    ).trim()
    const email = String(getVal(['E-mail', 'Email'])).trim()
    const telefone = String(
      getVal(['Telefone / Celular do parceiro', 'Telefone', 'Celular']),
    ).trim()
    const rawValor = getVal(['Valor do Terreno', 'Valor do terreno', 'Valor'])

    // Mapeamento de Fase
    let fase = 'Recebimento'
    let faseOrigemDescarte = ''
    let dataDescarte = ''
    let descartadoEm = ''
    let qualificacaoResultado = ''

    const faseLower = rawFase.toLowerCase()
    const dataCriacao = parseDataSemFuso(rawCriadoEm) || '2025-01-01'

    if (faseLower.startsWith('descarte')) {
      fase = 'Descarte'
      faseOrigemDescarte = rawFase
      descartadoEm = dataCriacao
      dataDescarte = dataCriacao
      qualificacaoResultado = 'Desqualificado'
    } else if (
      faseLower.includes('desenvolvimento de proposta') ||
      faseLower.includes('desenvolvimento da proposta')
    ) {
      fase = 'Proposta'
    } else if (faseLower.includes('negócio fechado') || faseLower.includes('negocio fechado')) {
      fase = 'Negócio Fechado'
    } else if (faseLower.includes('contrato')) {
      fase = 'Contrato'
    } else if (faseLower.includes('proposta')) {
      fase = 'Proposta'
    } else if (faseLower.includes('massa')) {
      fase = 'Estudo de Massa'
    } else if (
      faseLower.includes('estudo') ||
      faseLower.includes('implantação') ||
      faseLower.includes('implantacao')
    ) {
      fase = 'Estudo de Implantação'
    } else if (
      faseLower.includes('pré-qualificação') ||
      faseLower.includes('pre-qualificacao') ||
      faseLower.includes('pre qualificacao')
    ) {
      fase = 'Pré-Qualificação'
    } else if (faseLower.includes('qualificação') || faseLower.includes('qualificacao')) {
      fase = 'Qualificação'
    } else if (faseLower.includes('recebimento')) {
      fase = 'Recebimento'
    }

    const areaM2 = parseArea(rawArea)
    const preco = parseNumber(rawValor)
    const condicoes = sanitizarCondicaoNegociacao(rawCondicao)

    records.push({
      titulo: enderecoCompleto,
      endereco: enderecoCompleto,
      fase,
      prioridade: 'Média',
      cidade,
      estado: 'PR',
      area_parana: true,
      corretor_nome: corretorNome,
      corretor_empresa: empresa,
      corretor_email: email,
      telefone,
      area_m2: areaM2,
      preco,
      origem_lead: 'Planilha Report',
      condicao_negociacao: condicoes,
      fase_origem_descarte: faseOrigemDescarte,
      motivo_descarte: motivoDescarte,
      descartado_em: descartadoEm,
      data_descarte: dataDescarte,
      qualificacao_resultado: qualificacaoResultado,
      created: `${dataCriacao} 12:00:00.000Z`,
    })
  }

  console.log(`Registros processados e válidos: ${records.length} (esperado ~1.786)`)

  // Envia em chunks de 300 via POST /backend/v1/importar-lote-terrenos com mode: 'sql'
  const CHUNK_SIZE = 300
  let totalInserted = 0
  let totalSkipped = 0

  for (let i = 0; i < records.length; i += CHUNK_SIZE) {
    const chunk = records.slice(i, i + CHUNK_SIZE)
    const isFirst = i === 0
    console.log(
      `Enviando chunk ${Math.floor(i / CHUNK_SIZE) + 1}/${Math.ceil(records.length / CHUNK_SIZE)} (${chunk.length} registros)...`,
    )

    const payload = {
      cleanBefore: isFirst, // limpa antes do primeiro chunk
      deduplicate: true,
      mode: 'sql',
      records: chunk,
    }

    const res = await fetch(`${BACKEND_URL}/backend/v1/importar-lote-terrenos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    if (!res.ok) {
      const txt = await res.text()
      console.error(`Erro no chunk ${i}: ${res.status} - ${txt}`)
      throw new Error(`Falha na rota de lote: ${txt}`)
    }

    const data = await res.json()
    console.log(`Chunk resultado:`, {
      inserted: data.inserted,
      skipped: data.skipped,
      totalInDb: data.totalInDb,
      errorsCount: data.errorsCount,
    })
    totalInserted += data.inserted || 0
    totalSkipped += data.skipped || 0
  }

  console.log('--- CARGA CONCLUÍDA COM SUCESSO ---')
  console.log({ totalInserted, totalSkipped })

  // Diagnóstico final
  const diagRes = await fetch(`${BACKEND_URL}/backend/v1/status-carga-terrenos`)
  if (diagRes.ok) {
    const diag = await diagRes.json()
    console.log('Status final no banco:', JSON.stringify(diag))
    fs.writeFileSync('/tmp/carga_status.json', JSON.stringify(diag))
  }

  // Opcional: reconciliar parceiros se sobrar tempo
  try {
    console.log('Disparando reconciliação de parceiros...')
    const recRes = await fetch(`${BACKEND_URL}/backend/v1/reconciliar-parceiros-terrenos`, {
      method: 'POST',
    })
    if (recRes.ok) {
      const recData = await recRes.json()
      console.log('Reconciliação de parceiros concluída:', recData)
    }
  } catch (e) {
    console.warn('Reconciliação de parceiros pulada:', e.message)
  }

  return { totalInserted, totalSkipped }
}

export { run }

run().catch((err) => {
  console.error('ERRO FATAL NA EXECUÇÃO:', err)
  process.exit(1)
})
