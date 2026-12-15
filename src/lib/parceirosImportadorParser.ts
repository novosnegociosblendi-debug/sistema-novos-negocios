import * as XLSX from 'xlsx'
import {
  type NovoParceiroCadastroInput,
  type NivelCorretor,
  type StatusContatoCorretor,
  type TeveResposta,
} from '@/types/parceiros-cadastro'

export interface CampoMapeamentoParceiro {
  label: string
  obrigatorio?: boolean
  sinonimos: string[]
}

export const CAMPOS_MAPEAMENTO_PARCEIRO: Record<string, CampoMapeamentoParceiro> = {
  nome: {
    label: 'Nome Completo',
    obrigatorio: true,
    sinonimos: [
      'nome completo',
      'nome corretor',
      'nome do corretor',
      'corretor',
      'parceiro',
      'nome',
      'contato',
    ],
  },
  data_ultimo_contato: {
    label: 'Data Último Contato',
    sinonimos: [
      'data ultimo contato',
      'data do ultimo contato',
      'data do último contato',
      'data do ult contato',
      'ultimo contato',
      'último contato',
      'ult contato',
      'data contato',
      'data ligacao',
      'data ligação',
      'data do contato',
      'dia do contato',
    ],
  },
  empresa: {
    label: 'Empresa / Imobiliária',
    sinonimos: ['imobiliaria', 'imobiliária', 'empresa', 'razao social', 'imob'],
  },
  municipio: {
    label: 'Município',
    sinonimos: [
      'municipio do terreno (pr)',
      'municipio do terreno',
      'municipio',
      'município',
      'cidade',
    ],
  },
  email: {
    label: 'E-mail',
    sinonimos: ['e-mail', 'email', 'correio eletronico', 'mail'],
  },
  telefone: {
    label: 'Telefone / WhatsApp',
    sinonimos: [
      'telefone / whatsapp',
      'telefone',
      'celular',
      'whatsapp',
      'fone',
      'tel',
      'contato tel',
    ],
  },
  nivel: {
    label: 'Nível (1/2/3)',
    sinonimos: ['nivel', 'nível', 'tier', 'grau', 'classificacao'],
  },
  status_do_contato: {
    label: 'Status do Contato',
    sinonimos: ['status do contato', 'status contato', 'status', 'situacao'],
  },
  teve_resposta: {
    label: 'Teve Resposta? (Sim/Não)',
    sinonimos: ['teve resposta?', 'teve resposta', 'resposta', 'respondeu', 'houve resposta'],
  },
  anotacao_ultimo_contato: {
    label: 'Anotações / Observações',
    sinonimos: [
      'anotacao ultimo contato',
      'anotação último contato',
      'anotacoes',
      'anotações',
      'anotacao',
      'observacao',
      'observações',
      'notas',
      'historico',
    ],
  },
  quantidade_terrenos: {
    label: 'Quantidade de Terrenos',
    sinonimos: [
      'quantidade de terrenos',
      'qtd terrenos',
      'terrenos vinculados',
      'num terrenos',
      'total terrenos',
      'terrenos',
    ],
  },
}

export function normalizarChave(str?: string | null): string {
  if (!str) return ''
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim()
}

export function sugerirCampo(headerOriginal: string): string {
  const hNorm = normalizarChave(headerOriginal)
  if (!hNorm) return 'ignorar'

  // Colunas calculadas que NÃO devem ser importadas (calculadas em tempo real)
  if (
    hNorm.includes('diassemcontato') ||
    hNorm.includes('diasdesdeoultimo') ||
    hNorm.includes('diasdeinatividade') ||
    hNorm.includes('statusdeinatividade') ||
    hNorm.includes('semaforodias') ||
    hNorm === 'dias'
  ) {
    return 'ignorar'
  }

  // 1º passo: Checar se bate com 'data_ultimo_contato' primeiro para evitar que "data do contato"
  // seja capturada por "contato" em nome
  for (const sin of CAMPOS_MAPEAMENTO_PARCEIRO.data_ultimo_contato.sinonimos) {
    const sinNorm = normalizarChave(sin)
    if (hNorm === sinNorm || hNorm.includes(sinNorm) || sinNorm.includes(hNorm)) {
      return 'data_ultimo_contato'
    }
  }

  // 2º passo: Verificar casamento exato ou substring específica com prioridade por tamanho de sinônimo
  // Ordem de campos: campos mais específicos primeiro
  const ordemCampos = [
    'email',
    'telefone',
    'status_do_contato',
    'teve_resposta',
    'quantidade_terrenos',
    'anotacao_ultimo_contato',
    'nivel',
    'municipio',
    'empresa',
    'nome',
  ]

  // Primeiro match exato
  for (const campo of ordemCampos) {
    const def = CAMPOS_MAPEAMENTO_PARCEIRO[campo]
    if (!def) continue
    for (const sin of def.sinonimos) {
      const sinNorm = normalizarChave(sin)
      if (hNorm === sinNorm) {
        return campo
      }
    }
  }

  // Depois match por inclusão onde hNorm contém o sinônimo
  for (const campo of ordemCampos) {
    const def = CAMPOS_MAPEAMENTO_PARCEIRO[campo]
    if (!def) continue
    // Ordenar sinônimos do mais longo ao mais curto
    const sinonimosOrdenados = [...def.sinonimos].sort((a, b) => b.length - a.length)
    for (const sin of sinonimosOrdenados) {
      const sinNorm = normalizarChave(sin)
      if (sinNorm.length >= 3 && hNorm.includes(sinNorm)) {
        return campo
      }
    }
  }

  return 'ignorar'
}

export function parseExcelDate(val: unknown): string {
  if (val === null || val === undefined || val === '') return ''

  // 1. Se já for Date (xlsx com cellDates: true)
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return ''
    // Usar métodos locais ou UTC para extrair dia/mês/ano com precisão
    const ano = val.getFullYear()
    const mes = String(val.getMonth() + 1).padStart(2, '0')
    const dia = String(val.getDate()).padStart(2, '0')
    return `${ano}-${mes}-${dia}`
  }

  // 2. Se for número serial do Excel (ex: 46338 = 11/11/2026 ou similar)
  if (typeof val === 'number') {
    if (isNaN(val) || val <= 0) return ''
    try {
      // Offset do Excel (1900 leap year bug): 25569 dias entre 30/12/1899 e 01/01/1970
      // Usar Math.floor e UTC para evitar desvios de fuso horário
      const ms = Math.round((val - 25569) * 86400 * 1000)
      const date = new Date(ms)
      if (!isNaN(date.getTime())) {
        const ano = date.getUTCFullYear()
        const mes = String(date.getUTCMonth() + 1).padStart(2, '0')
        const dia = String(date.getUTCDate()).padStart(2, '0')
        return `${ano}-${mes}-${dia}`
      }
    } catch {
      /* ignore */
    }
  }

  const str = String(val).trim()
  if (!str) return ''

  // 3. Se for string puramente numérica com número serial (ex: "45900")
  if (/^\d{4,6}(\.\d+)?$/.test(str)) {
    const num = parseFloat(str)
    if (!isNaN(num) && num > 1000 && num < 100000) {
      try {
        const ms = Math.round((num - 25569) * 86400 * 1000)
        const date = new Date(ms)
        if (!isNaN(date.getTime())) {
          const ano = date.getUTCFullYear()
          const mes = String(date.getUTCMonth() + 1).padStart(2, '0')
          const dia = String(date.getUTCDate()).padStart(2, '0')
          return `${ano}-${mes}-${dia}`
        }
      } catch {
        /* ignore */
      }
    }
  }

  // 4. Formato ISO YYYY-MM-DD
  const isoMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (isoMatch) {
    const a = isoMatch[1]
    const m = isoMatch[2].padStart(2, '0')
    const d = isoMatch[3].padStart(2, '0')
    return `${a}-${m}-${d}`
  }

  // 5. Formato brasileiro estrito D/M/AA ou DD/MM/AAAA (ex: "8/11/26", "08/11/2026", "20/09/2026")
  // Separadores suportados: "/" ou "-"
  const slashMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/)
  if (slashMatch) {
    const diaNum = parseInt(slashMatch[1], 10)
    const mesNum = parseInt(slashMatch[2], 10)
    let anoNum = parseInt(slashMatch[3], 10)

    if (anoNum < 100) {
      anoNum = anoNum < 70 ? 2000 + anoNum : 1900 + anoNum
    }

    // Regra brasileira estrita: o primeiro número É O DIA, o segundo número É O MÊS.
    // Ex: "8/11/26" -> dia 8 de novembro de 2026 -> 2026-11-08 (NUNCA 11 de agosto).
    // Única exceção: se o mês for > 12 e o dia <= 12, a string foi invertida na origem (ex: 11/20/2026).
    let dia = diaNum
    let mes = mesNum
    if (mesNum > 12 && diaNum <= 12) {
      dia = mesNum
      mes = diaNum
    }

    // Validações básicas de calendário
    if (mes < 1) mes = 1
    if (mes > 12) mes = 12
    if (dia < 1) dia = 1
    if (dia > 31) dia = 31

    const diaStr = String(dia).padStart(2, '0')
    const mesStr = String(mes).padStart(2, '0')
    return `${anoNum}-${mesStr}-${diaStr}`
  }

  return ''
}

export function mapearStatusContato(val: unknown): StatusContatoCorretor {
  const norm = normalizarChave(String(val || ''))
  if (norm.includes('inativo')) return 'Inativo'
  if (norm.includes('aguardando')) return 'Aguardando resposta'
  if (norm.includes('semresposta')) return 'Sem resposta'
  if (norm.includes('naorealizado') || norm.includes('contatonao')) return 'Contato não realizado'
  return 'Ativo'
}

export function mapearNivel(val: unknown): NivelCorretor {
  const str = String(val || '').trim()
  if (str === '1' || str === '2' || str === '3') return str as NivelCorretor
  return '2'
}

export function mapearTeveResposta(val: unknown): TeveResposta | undefined {
  const norm = normalizarChave(String(val || ''))
  if (norm === 'sim' || norm === 's' || norm === 'true') return 'Sim'
  if (norm === 'nao' || norm === 'n' || norm === 'false') return 'Não'
  return undefined
}

export interface LeituraPlanilhaParceirosResult {
  headers: string[]
  rawRows: Record<string, unknown>[]
  sheetName: string
  suggestedMapping: Record<string, string>
}

/**
 * Lê arquivo .xlsx, .xls ou .csv no navegador
 */
export async function lerArquivoPlanilhaParceiros(
  file: File,
): Promise<LeituraPlanilhaParceirosResult> {
  const buffer = await file.arrayBuffer()
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true })

  const sheetName = workbook.SheetNames[0] || 'Planilha1'
  const sheet = workbook.Sheets[sheetName]
  if (!sheet) {
    throw new Error('A planilha está vazia ou não pôde ser lida.')
  }

  const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: false,
  })

  if (!jsonRows.length) {
    return {
      headers: [],
      rawRows: [],
      sheetName,
      suggestedMapping: {},
    }
  }

  const headers = Object.keys(jsonRows[0] || {})
  const suggestedMapping: Record<string, string> = {}

  for (const h of headers) {
    suggestedMapping[h] = sugerirCampo(h)
  }

  return {
    headers,
    rawRows: jsonRows,
    sheetName,
    suggestedMapping,
  }
}

/**
 * Converte rawRows aplicando o mapeamento selecionado e realiza deduplicação em memória
 * por telefone e por e-mail antes de gravar no banco de dados.
 */
export function processarEDeduplicarLinhas(
  rawRows: Record<string, unknown>[],
  mapping: Record<string, string>,
): {
  registrosValidos: NovoParceiroCadastroInput[]
  linhasIgnoradasVazias: number
  duplicatasMescladas: number
} {
  const fieldToHeader: Record<string, string> = {}
  for (const [header, field] of Object.entries(mapping)) {
    if (field && field !== 'ignorar') {
      fieldToHeader[field] = header
    }
  }

  const listaBruta: NovoParceiroCadastroInput[] = []
  let linhasIgnoradasVazias = 0

  for (const row of rawRows) {
    let nomeRaw = String(row[fieldToHeader.nome || ''] || '').trim()
    const telRaw = String(row[fieldToHeader.telefone || ''] || '').trim()
    const emailRaw = String(row[fieldToHeader.email || ''] || '').trim()
    const empRaw = String(row[fieldToHeader.empresa || ''] || '').trim()
    let dataContatoRaw = parseExcelDate(row[fieldToHeader.data_ultimo_contato || ''])

    // Proteção: se o nome veio no formato de data (ex: '8/11/26', '8/18/26', '7/18/26')
    // significa que uma coluna de data caiu no campo Nome!
    if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(nomeRaw)) {
      if (!dataContatoRaw) {
        dataContatoRaw = parseExcelDate(nomeRaw)
      }
      // Se tiver empresa, usar o nome da empresa ou corretor sem nome
      nomeRaw = empRaw ? empRaw : 'Corretor sem nome'
    }

    // Regra: Ignorar linhas vazias
    if (!nomeRaw && !telRaw && !emailRaw) {
      linhasIgnoradasVazias++
      continue
    }

    const item: NovoParceiroCadastroInput = {
      nome: nomeRaw || 'Corretor sem nome',
      empresa: empRaw,
      municipio: String(row[fieldToHeader.municipio || ''] || '').trim(),
      email: emailRaw,
      telefone: telRaw,
      nivel: mapearNivel(row[fieldToHeader.nivel || '']),
      status_do_contato: mapearStatusContato(row[fieldToHeader.status_do_contato || '']),
      teve_resposta: mapearTeveResposta(row[fieldToHeader.teve_resposta || '']),
      data_ultimo_contato: dataContatoRaw,
      anotacao_ultimo_contato: String(
        row[fieldToHeader.anotacao_ultimo_contato || ''] || '',
      ).trim(),
      quantidade_terrenos:
        parseInt(String(row[fieldToHeader.quantidade_terrenos || ''] || '0'), 10) || 0,
    }

    listaBruta.push(item)
  }

  // Deduplicação em memória:
  // "DESCONSIDERAR cadastros duplicados — tratar como o mesmo corretor registros com mesmo telefone (ou mesmo e-mail),
  // mesclando nome/empresa/município quando variarem. Nunca criar dois corretores com o mesmo telefone."
  const deduplicados: NovoParceiroCadastroInput[] = []
  let duplicatasMescladas = 0

  const normalizarTel = (t?: string) => {
    if (!t) return ''
    const d = t.replace(/\D/g, '')
    if (d.startsWith('55') && d.length >= 12) return d.slice(2)
    return d
  }

  const normalizarMail = (e?: string) => {
    if (!e) return ''
    const em = e.trim().toLowerCase()
    if (em.startsWith('ni@') || em.startsWith('ni.ni@')) return ''
    return em
  }

  for (const item of listaBruta) {
    const telNorm = normalizarTel(item.telefone)
    const mailNorm = normalizarMail(item.email)

    let matchIdx = -1

    if (telNorm && telNorm.length >= 8) {
      matchIdx = deduplicados.findIndex((d) => {
        const dTel = normalizarTel(d.telefone)
        return (
          dTel &&
          dTel.length >= 8 &&
          (dTel === telNorm || dTel.endsWith(telNorm) || telNorm.endsWith(dTel))
        )
      })
    }

    if (matchIdx === -1 && mailNorm && mailNorm.includes('@')) {
      matchIdx = deduplicados.findIndex((d) => {
        const dMail = normalizarMail(d.email)
        return dMail && dMail === mailNorm
      })
    }

    if (matchIdx >= 0) {
      duplicatasMescladas++
      const existente = deduplicados[matchIdx]

      // Mesclar dados escolhendo a informação mais completa
      if (
        item.nome &&
        item.nome.length > existente.nome.length &&
        !item.nome.startsWith('Corretor sem')
      ) {
        existente.nome = item.nome
      }
      if (item.empresa && (!existente.empresa || item.empresa.length > existente.empresa.length)) {
        existente.empresa = item.empresa
      }
      if (item.municipio && !existente.municipio) {
        existente.municipio = item.municipio
      }
      if (item.email && !existente.email) {
        existente.email = item.email
      }
      if (item.telefone && !existente.telefone) {
        existente.telefone = item.telefone
      }
      if (item.data_ultimo_contato) {
        if (
          !existente.data_ultimo_contato ||
          item.data_ultimo_contato > existente.data_ultimo_contato
        ) {
          existente.data_ultimo_contato = item.data_ultimo_contato
        }
      }
      if (item.anotacao_ultimo_contato) {
        if (!existente.anotacao_ultimo_contato) {
          existente.anotacao_ultimo_contato = item.anotacao_ultimo_contato
        } else if (!existente.anotacao_ultimo_contato.includes(item.anotacao_ultimo_contato)) {
          existente.anotacao_ultimo_contato = `${existente.anotacao_ultimo_contato} | ${item.anotacao_ultimo_contato}`
        }
      }
      if (item.teve_resposta === 'Sim') {
        existente.teve_resposta = 'Sim'
      }
      if (item.status_do_contato && existente.status_do_contato !== 'Ativo') {
        existente.status_do_contato = item.status_do_contato
      }
      if (
        item.quantidade_terrenos &&
        item.quantidade_terrenos > (existente.quantidade_terrenos || 0)
      ) {
        existente.quantidade_terrenos = item.quantidade_terrenos
      }
    } else {
      deduplicados.push(item)
    }
  }

  return {
    registrosValidos: deduplicados,
    linhasIgnoradasVazias,
    duplicatasMescladas,
  }
}
