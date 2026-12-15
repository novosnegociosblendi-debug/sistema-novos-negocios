import fs from 'node:fs'
import path from 'node:path'
import * as XLSX from 'xlsx'

const BACKEND_URL =
  process.env.VITE_POCKETBASE_URL || 'https://gestao-de-terrenos-b8d2a.shrd03.internal.goskip.dev'
const FILE_URL =
  'https://dagtlwojkqyivnjgveda.supabase.co/storage/v1/object/public/message-attachments/2ba6a68a-e79d-495d-8583-b8706a8f8648/relatorio-skipe-9b38e.xlsx'
const LOCAL_ASSET = path.resolve('src/assets/relatorio-skipe-9b38e.xlsx')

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

/**
 * Converte data da planilha sem conversão de fuso horário.
 * Ex: "Thu Oct 06 2022 17:04:18 GMT+0000" -> "2022-10-06"
 * Ex: "06/10/2022" -> "2022-10-06"
 * Ex: "2022-10-06" -> "2022-10-06"
 * Aceita datas futuras ou antigas sem alterar ano/mês/dia.
 */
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
    return `${y}-${mes}-${dia}`
  }
  return null
}

/**
 * Remove prefixo "Descarte" e caracteres conectivos (" - ", " – ", " em ").
 * Ex:
 *  "Descarte Qualificação" -> "Qualificação"
 *  "Descarte em Proposta" -> "Proposta"
 *  "Descarte Proposta" -> "Proposta"
 *  "Descarte Contrato" -> "Contrato"
 *  "Descarte Estudo" -> "Estudo" (ou "Estudo de Implantação")
 *  "Descarte Pré-Qualificação" -> "Pré-Qualificação"
 */
function limparPrefixoDescarte(faseStr) {
  if (!faseStr) return ''
  let cleaned = String(faseStr).trim()

  // Remove variações do prefixo "Descarte", "Descarte –", "Descarte -", "Descarte em"
  cleaned = cleaned.replace(/^descarte\s*([–—-]|em\s+)?\s*/i, '').trim()

  // Normalização fina para coincidir com as fases conhecidas
  const lower = cleaned.toLowerCase()
  if (lower.includes('implantação') || lower.includes('implantacao') || lower === 'estudo') {
    return 'Estudo de Implantação'
  }
  if (lower.includes('massa')) {
    return 'Estudo de Massa'
  }
  if (lower.includes('proposta')) {
    return 'Proposta'
  }
  if (lower.includes('contrato')) {
    return 'Contrato'
  }
  if (
    lower.includes('pré-qualificação') ||
    lower.includes('pre-qualificacao') ||
    lower.includes('pre qualificacao')
  ) {
    return 'Pré-Qualificação'
  }
  if (lower.includes('qualificação') || lower.includes('qualificacao')) {
    return 'Qualificação'
  }
  if (lower.includes('negócio fechado') || lower.includes('negocio fechado')) {
    return 'Negócio Fechado'
  }
  if (lower.includes('recebimento')) {
    return 'Recebimento'
  }

  return cleaned || 'Qualificação'
}

/**
 * Normaliza a fase para busca no banco de dados.
 */
function mapearFaseBanco(rawFase) {
  const faseLower = String(rawFase || '')
    .trim()
    .toLowerCase()
  if (faseLower.startsWith('descarte')) {
    return 'Descarte'
  }
  if (
    faseLower.includes('desenvolvimento de proposta') ||
    faseLower.includes('desenvolvimento da proposta')
  ) {
    return 'Proposta'
  }
  if (faseLower.includes('negócio fechado') || faseLower.includes('negocio fechado')) {
    return 'Negócio Fechado'
  }
  if (faseLower.includes('contrato')) {
    return 'Contrato'
  }
  if (faseLower.includes('proposta')) {
    return 'Proposta'
  }
  if (faseLower.includes('massa')) {
    return 'Estudo de Massa'
  }
  if (
    faseLower.includes('estudo') ||
    faseLower.includes('implantação') ||
    faseLower.includes('implantacao')
  ) {
    return 'Estudo de Implantação'
  }
  if (
    faseLower.includes('pré-qualificação') ||
    faseLower.includes('pre-qualificacao') ||
    faseLower.includes('pre qualificacao')
  ) {
    return 'Pré-Qualificação'
  }
  if (faseLower.includes('qualificação') || faseLower.includes('qualificacao')) {
    return 'Qualificação'
  }
  return 'Recebimento'
}

export async function executarCorrecao() {
  console.log('=== [CORREÇÃO DADOS SKIPE] INICIANDO ===')

  let buf
  if (fs.existsSync(LOCAL_ASSET)) {
    console.log('[CORREÇÃO] Lendo arquivo local:', LOCAL_ASSET)
    buf = fs.readFileSync(LOCAL_ASSET)
  } else {
    console.log('[CORREÇÃO] Baixando planilha:', FILE_URL)
    const res = await fetch(FILE_URL)
    if (!res.ok) throw new Error(`Falha ao baixar planilha: ${res.statusText}`)
    const ab = await res.arrayBuffer()
    buf = Buffer.from(ab)
  }

  const wb = XLSX.read(buf, { type: 'buffer', cellDates: false })
  const sheetName = wb.SheetNames.includes('Report') ? 'Report' : wb.SheetNames[0]
  console.log(`[CORREÇÃO] Aba selecionada: "${sheetName}"`)

  const ws = wb.Sheets[sheetName]
  const rawRows = XLSX.utils.sheet_to_json(ws, { defval: '', raw: false })
  console.log(`[CORREÇÃO] Linhas na planilha: ${rawRows.length}`)

  const itemsToUpdate = []

  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i]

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
    const motivoDescarteRaw = String(
      getVal(['Motivo para descarte', 'Motivo para Descarte', 'Motivo descarte', 'Motivo']),
    ).trim()

    const faseBanco = mapearFaseBanco(rawFase)
    const dataCriacaoStr = parseDataSemFuso(rawCriadoEm) || '2025-01-01'

    const campos = {}

    // Regra 1: TODOS os terrenos -> data de criação do terreno = coluna "Criado em"
    // Formato 'YYYY-MM-DD 12:00:00.000Z' para o campo created
    campos.created = `${dataCriacaoStr} 12:00:00.000Z`

    // Regra 2: Linhas cuja "Fase atual" começa com "Descarte"
    if (rawFase.toLowerCase().startsWith('descarte')) {
      const faseOrigem = limparPrefixoDescarte(rawFase)
      campos.fase_origem_descarte = faseOrigem
      campos.descartado_em = dataCriacaoStr
      campos.data_descarte = dataCriacaoStr
      campos.qualificacao_resultado = 'Desqualificado'
      campos.motivo_descarte = motivoDescarteRaw || 'Sem motivo informado'
    }

    // Regra 3: Negócio Fechado -> ano_fechamento = ano da coluna "Criado em"
    if (faseBanco === 'Negócio Fechado') {
      const anoNum = parseInt(dataCriacaoStr.slice(0, 4), 10)
      campos.ano_fechamento = !isNaN(anoNum) && anoNum > 0 ? anoNum : 2025
    }

    itemsToUpdate.push({
      endereco: enderecoCompleto,
      titulo: enderecoCompleto,
      fase: faseBanco,
      campos,
    })
  }

  console.log(`[CORREÇÃO] Itens mapeados para atualização: ${itemsToUpdate.length}`)

  // Envio em lotes para a rota POST /backend/v1/corrigir-lote-terrenos
  const CHUNK_SIZE = 250
  let totalUpdated = 0
  let totalSkipped = 0

  for (let i = 0; i < itemsToUpdate.length; i += CHUNK_SIZE) {
    const chunk = itemsToUpdate.slice(i, i + CHUNK_SIZE)
    const chunkNum = Math.floor(i / CHUNK_SIZE) + 1
    const totalChunks = Math.ceil(itemsToUpdate.length / CHUNK_SIZE)

    console.log(`[CORREÇÃO] Enviando lote ${chunkNum}/${totalChunks} (${chunk.length} itens)...`)

    const res = await fetch(`${BACKEND_URL}/backend/v1/corrigir-lote-terrenos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: chunk }),
    })

    if (!res.ok) {
      const txt = await res.text()
      console.error(`[CORREÇÃO] Erro no lote ${chunkNum}: ${res.status} - ${txt}`)
      throw new Error(`Falha na rota /backend/v1/corrigir-lote-terrenos: ${txt}`)
    }

    const data = await res.json()
    totalUpdated += data.updated || 0
    totalSkipped += data.skipped || 0

    if (data.errors && data.errors.length > 0) {
      console.warn(`[CORREÇÃO] Avisos no lote ${chunkNum}:`, data.errors.slice(0, 3))
    }
  }

  console.log('=== [CORREÇÃO DADOS SKIPE] FINALIZADO COM SUCESSO ===')
  console.log(`Total atualizados: ${totalUpdated}, Pulados: ${totalSkipped}`)

  // Busca diagnóstico
  const diagRes = await fetch(`${BACKEND_URL}/backend/v1/diagnostico-correcao-terrenos`)
  if (diagRes.ok) {
    const diag = await diagRes.json()
    console.log('[CORREÇÃO] Diagnóstico pós-correção:', JSON.stringify(diag, null, 2))
    fs.writeFileSync('/tmp/correcao_diagnostico.json', JSON.stringify(diag, null, 2))
  }

  return { totalUpdated, totalSkipped }
}

// Executa se chamado diretamente
if (process.argv[1] && process.argv[1].endsWith('corrigir-dados-skipe.mjs')) {
  executarCorrecao().catch((err) => {
    console.error('[CORREÇÃO] ERRO:', err)
    process.exit(1)
  })
}
