import fs from 'node:fs'
import path from 'node:path'
import * as XLSX from 'xlsx'

const BACKEND_URL =
  process.env.VITE_POCKETBASE_URL || 'https://gestao-de-terrenos-b8d2a.shrd03.internal.goskip.dev'

const LOCAL_ASSET = path.resolve('src/assets/novorelatrio29-10-2026-1-62df0.xlsx')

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

function parseDataPlanilha(val) {
  if (!val) return ''
  if (val instanceof Date) {
    const y = val.getUTCFullYear()
    if (y < 1900 || y > 2100) return ''
    const m = String(val.getUTCMonth() + 1).padStart(2, '0')
    const d = String(val.getUTCDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }
  const str = String(val).trim()
  if (!str) return ''

  // Validação de ano anômalo como "0005-01-17"
  const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (isoMatch) {
    const ano = parseInt(isoMatch[1], 10)
    if (ano < 1900 || ano > 2100) return ''
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`
  }

  const ddmmyyyy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/)
  if (ddmmyyyy) {
    const ano = parseInt(ddmmyyyy[3], 10)
    if (ano < 1900 || ano > 2100) return ''
    return `${ddmmyyyy[3]}-${ddmmyyyy[2].padStart(2, '0')}-${ddmmyyyy[1].padStart(2, '0')}`
  }

  const gmtMatch = str.match(/^[A-Za-z]{3}\s+([A-Za-z]{3})\s+(\d{1,2})\s+(\d{4})/)
  if (gmtMatch) {
    const ano = parseInt(gmtMatch[3], 10)
    if (ano < 1900 || ano > 2100) return ''
    const mesStr = gmtMatch[1].toLowerCase()
    const mes = MONTHS[mesStr] || '01'
    const dia = gmtMatch[2].padStart(2, '0')
    return `${ano}-${mes}-${dia}`
  }

  const d = new Date(str)
  if (!isNaN(d.getTime())) {
    const ano = d.getUTCFullYear()
    if (ano < 1900 || ano > 2100) return ''
    const mes = String(d.getUTCMonth() + 1).padStart(2, '0')
    const dia = String(d.getUTCDate()).padStart(2, '0')
    return `${ano}-${mes}-${dia}`
  }

  return ''
}

function parseAreaTotal(valor) {
  if (valor === undefined || valor === null || valor === '') return 0
  if (typeof valor === 'number') return isNaN(valor) ? 0 : valor
  const str = String(valor).trim()
  if (!str) return 0

  let cleaned = str
    .replace(/[\u00A0\u1680\u180e\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\s]/g, '')
    .replace(/m²/gi, '')
    .replace(/m2/gi, '')
    .trim()

  if (!cleaned || /^[-–—]+$/.test(cleaned)) return 0

  // Se contiver ponto e vírgula
  if (cleaned.includes('.') && cleaned.includes(',')) {
    const lastDot = cleaned.lastIndexOf('.')
    const lastComma = cleaned.lastIndexOf(',')
    if (lastComma > lastDot) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.')
    } else {
      cleaned = cleaned.replace(/,/g, '')
    }
    const num = parseFloat(cleaned)
    return isNaN(num) ? 0 : num
  }

  // Se contiver vírgula
  if (cleaned.includes(',')) {
    if (/^-?\d{1,3}(,\d{3})+$/.test(cleaned)) {
      cleaned = cleaned.replace(/,/g, '')
    } else {
      cleaned = cleaned.replace(',', '.')
    }
    const num = parseFloat(cleaned)
    return isNaN(num) ? 0 : num
  }

  // Se contiver ponto
  if (cleaned.includes('.')) {
    // Padrão de milhar com múltiplos pontos: "1.234.567"
    if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
      cleaned = cleaned.replace(/\./g, '')
      const num = parseFloat(cleaned)
      return isNaN(num) ? 0 : num
    }
    // Heurística especificada no briefing:
    // "14.894" = 14894 (ponto seguido de exatamente 3 dígitos)
    // "9.2514" = 9.2514 (não são 3 dígitos -> decimal)
    // "71011.48" = 71011.48 (2 dígitos -> decimal)
    if (/^-?\d+\.\d{3}$/.test(cleaned)) {
      cleaned = cleaned.replace('.', '')
      const num = parseFloat(cleaned)
      return isNaN(num) ? 0 : num
    }
    const num = parseFloat(cleaned)
    return isNaN(num) ? 0 : num
  }

  const num = parseFloat(cleaned)
  return isNaN(num) ? 0 : num
}

function parseNumero(valor) {
  if (valor === undefined || valor === null || valor === '') return 0
  if (typeof valor === 'number') return isNaN(valor) ? 0 : valor
  let s = String(valor).trim().replace(',', '.')
  const num = parseFloat(s)
  return isNaN(num) ? 0 : num
}

function parseSimNao(valor) {
  if (!valor) return ''
  const s = String(valor).trim().toLowerCase()
  if (s === 'sim' || s === 's' || s === 'true') return 'Sim'
  if (s === 'não' || s === 'nao' || s === 'n' || s === 'false') return 'Não'
  return ''
}

export async function carregarProspeccaoAtiva() {
  console.log('=== [CARGA PROSPECÇÃO ATIVA] INICIANDO ===')

  if (!fs.existsSync(LOCAL_ASSET)) {
    console.warn('[CARGA PROSPECÇÃO ATIVA] Arquivo não encontrado:', LOCAL_ASSET)
    return { ok: false, message: 'Arquivo não encontrado' }
  }

  const buf = fs.readFileSync(LOCAL_ASSET)
  const wb = XLSX.read(buf, { type: 'buffer', cellDates: false })
  const sheetName = wb.SheetNames.includes('Report') ? 'Report' : wb.SheetNames[0]
  const ws = wb.Sheets[sheetName]
  const rawRows = XLSX.utils.sheet_to_json(ws, { defval: '', raw: false })

  console.log(`[CARGA PROSPECÇÃO ATIVA] Linhas lidas da planilha: ${rawRows.length}`)

  const ETIQUETAS_VALIDAS = [
    'PROSPECÇÃO ATIVA',
    'ZEIS',
    'Prioridade Alta',
    'Média Prioridade',
    'NOVO PARCEIRO',
    'Terreno Vendido',
  ]

  const records = []

  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i]

    const getVal = (col) => {
      if (row[col] !== undefined && row[col] !== '') return row[col]
      const k = Object.keys(row).find((key) => key.trim().toLowerCase() === col.toLowerCase())
      return k ? row[k] : ''
    }

    const titulo = String(getVal('Título')).trim()
    const faseAtualRaw = String(getVal('Fase atual')).trim()
    const etiquetasRaw = String(getVal('Etiquetas')).trim()
    const criadoEmRaw = getVal('Criado em')
    const nomeCompleto = String(getVal('Nome completo')).trim()
    const empresa = String(getVal('Empresa')).trim()
    const email = String(getVal('E-mail')).trim()
    const telefone = String(getVal('Telefone')).trim()
    const municipio = String(getVal('Município do Terreno (PR)')).trim()
    const endereco = String(getVal('Endereço')).trim()
    const areaTotalRaw = getVal('Área Total (m²)')
    const valorTerrenoRaw = getVal('Valor do Terreno')
    const valorM2Raw = getVal('Valor do m2 Terreno')
    const condicaoNegociacaoRaw = String(getVal('Condição de Negociação.')).trim()
    const dataEnvioParceiroRaw = getVal('Data de Envio - Parceiro')
    const qualificadoRaw = getVal('Qualificado?')
    const descartadoRaw = String(getVal('Descartado')).trim()
    const dataLimiteRetornoRaw = getVal('Data Limite Retorno')
    const parceirosRetornouRaw = getVal('Parceiros Retornou?')
    const dataRetornoRaw = getVal('Data Retorno')
    const observacaoRaw = String(getVal('Observação')).trim()
    const primeiraVezRaw = String(
      getVal('Primeira vez que entrou na fase Enviado - Parceiro'),
    ).trim()

    // 1. Mapeamento de Fase e regras de Descarte (Enviado)
    let fase = 'Terreno Mapeado'
    let faseAnterior = ''
    let descartadoDefinitivo = false
    let descartadoEm = ''

    const faseLower = faseAtualRaw.toLowerCase()
    if (faseLower.includes('descarte (enviado)') || faseLower === 'descarte (enviado)') {
      fase = 'Descartado'
      faseAnterior = 'Enviado - Parceiro'
      descartadoDefinitivo = true
      const dtRet = parseDataPlanilha(dataRetornoRaw)
      if (dtRet) {
        descartadoEm = dtRet
      }
    } else if (faseLower.includes('passar para novo parceiro')) {
      fase = 'Enviado - Parceiro 2'
    } else if (faseLower.includes('enviado - parceiro')) {
      fase = 'Enviado - Parceiro'
    } else if (faseLower.includes('qualificado')) {
      fase = 'Qualificado'
    } else if (faseLower.includes('qualificação') || faseLower.includes('qualificacao')) {
      fase = 'Qualificação'
    } else if (faseLower.includes('terreno mapeado')) {
      fase = 'Terreno Mapeado'
    }

    // 2. Criado em da planilha deve virar a data de criação
    const dataCriacaoStr = parseDataPlanilha(criadoEmRaw)
    const created = dataCriacaoStr ? `${dataCriacaoStr} 12:00:00.000Z` : null

    // 3. Área e Valores
    const areaTotalM2 = parseAreaTotal(areaTotalRaw)
    const valorTerreno = parseNumero(valorTerrenoRaw)
    const valorM2 = parseNumero(valorM2Raw)

    // 4. Datas
    const parceiro1DataEnvio = parseDataPlanilha(dataEnvioParceiroRaw)
    const parceiro1DataLimiteRetorno = parseDataPlanilha(dataLimiteRetornoRaw)
    const parceiro1DataRetorno = parseDataPlanilha(dataRetornoRaw)

    // 5. Sim / Não
    const parceiro1Retornou = parseSimNao(parceirosRetornouRaw)
    const terrenoQualificado = parseSimNao(qualificadoRaw)

    // 6. Observações combinadas com Condição de Negociação e Primeira vez que entrou na fase
    const observacoesPartes = []
    if (observacaoRaw) observacoesPartes.push(observacaoRaw)
    if (condicaoNegociacaoRaw) {
      observacoesPartes.push(`Condição de Negociação: ${condicaoNegociacaoRaw}`)
    }
    if (primeiraVezRaw) {
      observacoesPartes.push(
        `Primeira vez que entrou na fase Enviado - Parceiro: ${primeiraVezRaw}`,
      )
    }
    const observacoes = observacoesPartes.join('\n\n')

    // 7. Etiquetas
    const etiquetas = []
    if (etiquetasRaw) {
      const parts = etiquetasRaw.split(',').map((p) => p.trim())
      for (const p of parts) {
        const match = ETIQUETAS_VALIDAS.find((val) => val.toLowerCase() === p.toLowerCase())
        if (match && !etiquetas.includes(match)) {
          etiquetas.push(match)
        }
      }
    }

    // 8. Copiar nome_completo -> parceiro_1_nome e telefone -> parceiro_1_celular
    const parceiro1Nome = nomeCompleto
    const parceiro1Celular = telefone

    records.push({
      titulo: titulo || endereco || `Terreno ${i + 1}`,
      fase,
      fase_anterior: faseAnterior,
      nome_completo: nomeCompleto,
      empresa,
      email,
      telefone,
      municipio: municipio || 'Londrina',
      endereco: endereco || titulo,
      area_total_m2: areaTotalM2,
      valor_terreno: valorTerreno,
      valor_m2: valorM2,
      parceiro_1_nome: parceiro1Nome,
      parceiro_1_celular: parceiro1Celular,
      parceiro_1_data_envio: parceiro1DataEnvio,
      parceiro_1_data_limite_retorno: parceiro1DataLimiteRetorno,
      parceiro_1_retornou: parceiro1Retornou,
      parceiro_1_data_retorno: parceiro1DataRetorno,
      terreno_qualificado: terrenoQualificado,
      motivo_descarte: descartadoRaw,
      observacoes,
      descartado_definitivo: descartadoDefinitivo,
      descartado_em: descartadoEm,
      etiquetas,
      created,
    })
  }

  console.log(`[CARGA PROSPECÇÃO ATIVA] Enviando ${records.length} registros para o PocketBase...`)

  const res = await fetch(`${BACKEND_URL}/backend/v1/importar-lote-prospeccao-ativa`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      cleanBefore: true,
      records,
    }),
  })

  if (!res.ok) {
    const txt = await res.text()
    console.error(`[CARGA PROSPECÇÃO ATIVA] Erro HTTP: ${res.status} - ${txt}`)
    throw new Error(`Falha na carga: ${txt}`)
  }

  const result = await res.json()
  console.log('[CARGA PROSPECÇÃO ATIVA] Resultado:', result)
  return result
}

if (process.argv[1] && process.argv[1].endsWith('carregar-prospeccao-ativa.mjs')) {
  carregarProspeccaoAtiva().catch((err) => {
    console.error('[CARGA PROSPECÇÃO ATIVA] ERRO FATAL:', err)
    process.exit(1)
  })
}
