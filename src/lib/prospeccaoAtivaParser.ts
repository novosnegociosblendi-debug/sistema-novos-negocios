import * as XLSX from 'xlsx'
import {
  FASES_PROSPECCAO_ATIVA,
  type FaseProspeccaoAtiva,
  type NovoTerrenoProspeccaoAtivaInput,
} from '@/types/prospeccao-ativa'
import { converterBRparaISO } from '@/lib/utils'

/**
 * Normaliza string para chave de comparação:
 * minúsculo, sem acentos, sem pontuações
 */
export function normalizarChave(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
}

/**
 * Converte valor numérico de Excel/CSV (string com vírgula ou float)
 */
export function parseNumeroProspeccao(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null
  if (typeof val === 'number') return isNaN(val) ? null : val

  const str = String(val).trim()
  if (!str) return null

  // Remove caracteres monetários R$, $, espaços
  let limpo = str.replace(/[R$\s]/g, '')

  // Se tiver formato brasileiro como 1.250.000,50
  if (limpo.includes(',') && limpo.includes('.')) {
    if (limpo.lastIndexOf(',') > limpo.lastIndexOf('.')) {
      limpo = limpo.replace(/\./g, '').replace(',', '.')
    } else {
      limpo = limpo.replace(/,/g, '')
    }
  } else if (limpo.includes(',')) {
    limpo = limpo.replace(',', '.')
  }

  const num = parseFloat(limpo)
  return isNaN(num) ? null : num
}

/**
 * Parse de data de planilha Excel/CSV para ISO YYYY-MM-DD
 */
export function parseDataPlanilha(val: unknown): string {
  if (!val) return ''

  if (val instanceof Date && !isNaN(val.getTime())) {
    const y = val.getFullYear()
    const m = String(val.getMonth() + 1).padStart(2, '0')
    const d = String(val.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }

  // Se for serial numérico do Excel (ex: 45000)
  if (typeof val === 'number' && val > 20000 && val < 70000) {
    try {
      const parsedDate = new Date(Math.round((val - 25569) * 86400 * 1000))
      if (!isNaN(parsedDate.getTime())) {
        const y = parsedDate.getUTCFullYear()
        const m = String(parsedDate.getUTCMonth() + 1).padStart(2, '0')
        const d = String(parsedDate.getUTCDate()).padStart(2, '0')
        return `${y}-${m}-${d}`
      }
    } catch {
      /* intentionally ignored */
    }
  }

  const str = String(val).trim()
  return converterBRparaISO(str)
}

/**
 * Mapeia fase do Excel para uma das 6 colunas oficiais.
 * "Quando a 'Fase atual' não corresponder a uma das 6 colunas, importar para 'Terreno Mapeado'."
 */
export function mapearFaseProspeccaoAtiva(faseRaw: unknown): FaseProspeccaoAtiva {
  if (!faseRaw) return 'Terreno Mapeado'
  const str = String(faseRaw).trim()
  const norm = normalizarChave(str)

  for (const fase of FASES_PROSPECCAO_ATIVA) {
    if (fase === str) return fase
    if (normalizarChave(fase) === norm) return fase
  }

  // Comparações parciais amigáveis
  if (norm.includes('descarte') || norm.includes('descartado')) return 'Descartado'
  if (norm.includes('qualificado')) return 'Qualificado'
  if (norm.includes('qualificacao')) return 'Qualificação'
  if (norm.includes('parceiro_2') || norm.includes('novo_parceiro')) return 'Enviado - Parceiro 2'
  if (norm.includes('parceiro') || norm.includes('enviado')) return 'Enviado - Parceiro'
  if (norm.includes('mapeado')) return 'Terreno Mapeado'

  return 'Terreno Mapeado'
}

/**
 * Lista de colunas irrelevantes a desconsiderar explicitamente
 */
export const COLUNAS_DESCONSIDERADAS = [
  'criador',
  'criado_em',
  'criado em',
  'created',
  'created_at',
  'creator',
  'updated',
  'atualizado_em',
  'responsavel',
  'assignee',
  'id',
  'codigo',
]

/**
 * Mapeamento das colunas requeridas com seus aliases prováveis
 */
export const COLUNAS_MAPEAMENTO_PROSPECCAO: Partial<
  Record<keyof NovoTerrenoProspeccaoAtivaInput, { label: string; aliases: string[] }>
> = {
  titulo: {
    label: 'Título / Nome do Terreno',
    aliases: [
      'titulo',
      'title',
      'terreno',
      'nome_do_terreno',
      'imovel',
      'nome_do_empreendimento',
      'empreendimento',
    ],
  },
  fase: {
    label: 'Fase atual',
    aliases: ['fase_atual', 'fase', 'current_phase', 'etapa', 'status', 'coluna'],
  },
  endereco: {
    label: 'Endereço',
    aliases: ['endereco', 'logradouro', 'rua', 'address', 'local'],
  },
  municipio: {
    label: 'Município / Cidade',
    aliases: ['municipio', 'cidade', 'municipio_do_terreno_pr', 'cidade_pr', 'localidade', 'city'],
  },
  bairro: {
    label: 'Bairro',
    aliases: ['bairro', 'neighborhood', 'regiao'],
  },
  area_total_m2: {
    label: 'Área Total (m²)',
    aliases: [
      'area_total_m2',
      'area_total',
      'area_m2',
      'metragem',
      'area',
      'area_total_m',
      'tamanho_m2',
    ],
  },
  data_mapeamento: {
    label: 'Data de Mapeamento',
    aliases: ['data_mapeamento', 'data_de_mapeamento', 'mapeado_em', 'dt_mapeamento'],
  },
  parceiro_1_nome: {
    label: 'Parceiro 1 - Nome',
    aliases: [
      'nome_completo',
      'nome_do_parceiro',
      'nome_parceiro',
      'nome_do_corretor',
      'nome_corretor',
      'parceiro_1_nome',
      'parceiro_nome',
      'parceiro_1',
      'corretor_1_nome',
      'corretor',
      'parceiro',
      'nome',
      'contato',
    ],
  },
  parceiro_1_celular: {
    label: 'Parceiro 1 - Celular',
    aliases: [
      'parceiro_1_celular',
      'parceiro_celular',
      'parceiro_1_telefone',
      'telefone',
      'celular',
      'whatsapp',
      'fone',
      'tel',
    ],
  },
  parceiro_1_data_envio: {
    label: 'Parceiro 1 - Data de Envio',
    aliases: ['parceiro_1_data_envio', 'data_envio_parceiro_1', 'data_envio_1', 'dt_envio_1'],
  },
  parceiro_1_data_limite_retorno: {
    label: 'Parceiro 1 - Data Limite Retorno',
    aliases: [
      'parceiro_1_data_limite_retorno',
      'parceiro_1_data_limite',
      'data_limite_retorno_1',
      'limite_retorno_1',
    ],
  },
  parceiro_1_retornou: {
    label: 'Parceiro 1 - Retornou (Sim/Não)',
    aliases: ['parceiro_1_retornou', 'retornou_1', 'parceiro_retornou'],
  },
  parceiro_1_data_retorno: {
    label: 'Parceiro 1 - Data do Retorno',
    aliases: ['parceiro_1_data_retorno', 'data_retorno_1', 'dt_retorno_1'],
  },
  parceiro_2_nome: {
    label: 'Parceiro 2 - Nome',
    aliases: ['parceiro_2_nome', 'parceiro_2', 'corretor_2_nome'],
  },
  parceiro_2_celular: {
    label: 'Parceiro 2 - Celular',
    aliases: ['parceiro_2_celular', 'parceiro_2_telefone', 'celular_2'],
  },
  parceiro_2_data_envio: {
    label: 'Parceiro 2 - Data de Envio',
    aliases: ['parceiro_2_data_envio', 'data_envio_parceiro_2', 'data_envio_2'],
  },
  parceiro_2_data_limite_retorno: {
    label: 'Parceiro 2 - Data Limite Retorno',
    aliases: ['parceiro_2_data_limite_retorno', 'data_limite_2', 'limite_retorno_2'],
  },
  parceiro_2_retornou: {
    label: 'Parceiro 2 - Retornou (Sim/Não)',
    aliases: ['parceiro_2_retornou', 'retornou_2'],
  },
  parceiro_2_data_retorno: {
    label: 'Parceiro 2 - Data do Retorno',
    aliases: ['parceiro_2_data_retorno', 'data_retorno_2'],
  },
  quantidade_unidades: {
    label: 'Quantidade de Unidades (Qualificação)',
    aliases: ['quantidade_unidades', 'qtd_unidades', 'num_uh', 'unidades', 'densidade'],
  },
  entorno_terreno: {
    label: 'Entorno do Terreno',
    aliases: ['entorno_terreno', 'entorno', 'vizinhanca', 'street_view'],
  },
  documentacao_completa: {
    label: 'Documentação está Completa (Sim/Não)',
    aliases: [
      'documentacao_completa',
      'documentacao_esta_completa',
      'doc_completa',
      'matricula_completa',
    ],
  },
  documentacao_observacoes: {
    label: 'Documentação - Observações',
    aliases: ['documentacao_observacoes', 'doc_obs', 'observacoes_documentacao'],
  },
  viabilidade: {
    label: 'Viabilidade (Tipologia / TKT / MG)',
    aliases: ['viabilidade', 'viabilidade_previa', 'estudo_viabilidade'],
  },
  terreno_qualificado: {
    label: 'Terreno está Qualificado (Sim/Não)',
    aliases: ['terreno_qualificado', 'terreno_esta_qualificado', 'qualificado_sim_nao'],
  },
  observacoes_terreno: {
    label: 'Observações sobre o Terreno',
    aliases: ['observacoes_terreno', 'observacoes_sobre_o_terreno', 'observacoes', 'obs'],
  },
  motivo_descarte: {
    label: 'Motivo do Descarte',
    aliases: ['motivo_descarte', 'motivo_do_descarte', 'descarte_motivo'],
  },
  motivo_descarte_detalhe: {
    label: 'Motivo do Descarte - Detalhe (Outros)',
    aliases: ['motivo_descarte_detalhe', 'descarte_detalhe', 'detalhe_motivo_descarte'],
  },
  valor_terreno: {
    label: 'Valor do Terreno (R$)',
    aliases: ['valor_terreno', 'valor_do_terreno', 'preco', 'valor'],
  },
  valor_m2: {
    label: 'Valor m² (R$)',
    aliases: ['valor_m2', 'valor_do_m2', 'preco_m2'],
  },
  link_anuncio: {
    label: 'Link do Anúncio',
    aliases: ['link_anuncio', 'link_do_anuncio', 'url', 'link'],
  },
  nome_completo: {
    label: 'Nome Completo (Geral)',
    aliases: ['nome_completo_geral'],
  },
  empresa: {
    label: 'Empresa',
    aliases: [
      'empresa',
      'imobiliaria',
      'empresa_do_parceiro',
      'imobiliaria_parceira',
      'empresa_parceira',
    ],
  },
  email: {
    label: 'E-mail',
    aliases: ['email', 'e_mail', 'e_mail_do_parceiro', 'email_parceiro', 'email_do_parceiro'],
  },
  telefone: {
    label: 'Telefone',
    aliases: ['telefone_geral'],
  },
  area_m2: {
    label: 'Área m² (legado)',
    aliases: ['area_m2_legado'],
  },
  origem: {
    label: 'Origem',
    aliases: ['origem', 'origem_do_lead'],
  },
  observacoes: {
    label: 'Observações (legado)',
    aliases: ['observacoes_legado'],
  },
  arquivo_kmz: {
    label: 'Arquivo KMZ',
    aliases: ['arquivo_kmz', 'kmz'],
  },
}

export interface LeituraArquivoResult {
  headers: string[]
  rawRows: Record<string, unknown>[]
  sheetName: string
  suggestedMapping: Record<string, string>
}

/**
 * Lê o arquivo .xlsx ou .csv em tempo de execução via XLSX
 */
export async function lerArquivoProspeccao(file: File): Promise<LeituraArquivoResult> {
  const buffer = await file.arrayBuffer()
  const workbook = XLSX.read(buffer, {
    type: 'array',
    cellDates: true,
  })

  const sheetName = workbook.SheetNames[0] || 'Sheet1'
  const sheet = workbook.Sheets[sheetName]

  const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
  })

  const headersSet = new Set<string>()
  for (const row of jsonRows) {
    Object.keys(row).forEach((k) => {
      const trimmed = k.trim()
      if (trimmed) headersSet.add(trimmed)
    })
  }

  const headers = Array.from(headersSet)
  const suggestedMapping: Record<string, string> = {}

  for (const header of headers) {
    const norm = normalizarChave(header)

    if (COLUNAS_DESCONSIDERADAS.some((irr) => norm === irr || norm.includes(irr))) {
      suggestedMapping[header] = 'ignorar'
      continue
    }

    let mapped = false
    // 1º passo: correspondência exata de alias
    for (const [fieldKey, fieldDef] of Object.entries(COLUNAS_MAPEAMENTO_PROSPECCAO)) {
      if (fieldDef.aliases.some((alias) => norm === alias)) {
        suggestedMapping[header] = fieldKey
        mapped = true
        break
      }
    }

    // 2º passo: correspondência por includes (caso não tenha encontrado exata)
    if (!mapped) {
      for (const [fieldKey, fieldDef] of Object.entries(COLUNAS_MAPEAMENTO_PROSPECCAO)) {
        if (fieldDef.aliases.some((alias) => norm.includes(alias))) {
          suggestedMapping[header] = fieldKey
          mapped = true
          break
        }
      }
    }

    if (!mapped) {
      suggestedMapping[header] = 'ignorar'
    }
  }

  return {
    headers,
    rawRows: jsonRows,
    sheetName,
    suggestedMapping,
  }
}

/**
 * Transforma as linhas cruas aplicando o mapeamento e deduplicação
 */
export function aplicarMapeamentoProspeccao(
  rawRows: Record<string, unknown>[],
  mapping: Record<string, string>,
): { items: NovoTerrenoProspeccaoAtivaInput[]; duplicatasIgnoradas: number } {
  const resultados: NovoTerrenoProspeccaoAtivaInput[] = []
  const chavesVistas = new Set<string>()
  let duplicatasIgnoradas = 0

  for (const row of rawRows) {
    const item: Partial<NovoTerrenoProspeccaoAtivaInput> = {}

    for (const [header, targetField] of Object.entries(mapping)) {
      if (targetField === 'ignorar' || !targetField) continue
      const val = row[header]
      if (val === undefined || val === null || val === '') continue

      switch (targetField) {
        case 'titulo':
          item.titulo = String(val).trim()
          break
        case 'fase':
          item.fase = mapearFaseProspeccaoAtiva(val)
          break
        case 'endereco':
          item.endereco = String(val).trim()
          break
        case 'municipio':
          item.municipio = String(val).trim()
          break
        case 'bairro':
          item.bairro = String(val).trim()
          break
        case 'area_total_m2':
        case 'area_m2': {
          const num = parseNumeroProspeccao(val)
          item.area_total_m2 = num
          item.area_m2 = num
          break
        }
        case 'data_mapeamento':
          item.data_mapeamento = parseDataPlanilha(val)
          break
        case 'parceiro_1_nome':
          item.parceiro_1_nome = String(val).trim()
          break
        case 'parceiro_1_celular':
          item.parceiro_1_celular = String(val).trim()
          break
        case 'parceiro_1_data_envio':
          item.parceiro_1_data_envio = parseDataPlanilha(val)
          break
        case 'parceiro_1_data_limite_retorno':
          item.parceiro_1_data_limite_retorno = parseDataPlanilha(val)
          break
        case 'parceiro_1_retornou': {
          const str = String(val).trim().toLowerCase()
          item.parceiro_1_retornou = str.startsWith('s') ? 'Sim' : 'Não'
          break
        }
        case 'parceiro_1_data_retorno':
          item.parceiro_1_data_retorno = parseDataPlanilha(val)
          break
        case 'parceiro_2_nome':
          item.parceiro_2_nome = String(val).trim()
          break
        case 'parceiro_2_celular':
          item.parceiro_2_celular = String(val).trim()
          break
        case 'parceiro_2_data_envio':
          item.parceiro_2_data_envio = parseDataPlanilha(val)
          break
        case 'parceiro_2_data_limite_retorno':
          item.parceiro_2_data_limite_retorno = parseDataPlanilha(val)
          break
        case 'parceiro_2_retornou': {
          const str = String(val).trim().toLowerCase()
          item.parceiro_2_retornou = str.startsWith('s') ? 'Sim' : 'Não'
          break
        }
        case 'parceiro_2_data_retorno':
          item.parceiro_2_data_retorno = parseDataPlanilha(val)
          break
        case 'quantidade_unidades':
          item.quantidade_unidades = String(val).trim()
          break
        case 'entorno_terreno':
          item.entorno_terreno = String(val).trim()
          break
        case 'documentacao_completa': {
          const str = String(val).trim().toLowerCase()
          item.documentacao_completa = str.startsWith('s') ? 'Sim' : 'Não'
          break
        }
        case 'documentacao_observacoes':
          item.documentacao_observacoes = String(val).trim()
          break
        case 'viabilidade':
          item.viabilidade = String(val).trim()
          break
        case 'terreno_qualificado': {
          const str = String(val).trim().toLowerCase()
          item.terreno_qualificado = str.startsWith('s') ? 'Sim' : 'Não'
          break
        }
        case 'observacoes_terreno':
          item.observacoes_terreno = String(val).trim()
          break
        case 'motivo_descarte':
          item.motivo_descarte = String(val).trim()
          break
        case 'motivo_descarte_detalhe':
          item.motivo_descarte_detalhe = String(val).trim()
          break
        case 'valor_terreno':
          item.valor_terreno = parseNumeroProspeccao(val)
          break
        case 'valor_m2':
          item.valor_m2 = parseNumeroProspeccao(val)
          break
        case 'link_anuncio':
          item.link_anuncio = String(val).trim()
          break
        case 'nome_completo':
          item.nome_completo = String(val).trim()
          break
        case 'empresa':
          item.empresa = String(val).trim()
          break
        case 'email':
          item.email = String(val).trim()
          break
        case 'telefone':
          item.telefone = String(val).trim()
          break
        case 'origem':
          item.origem = String(val).trim()
          break
        case 'observacoes':
          item.observacoes = String(val).trim()
          break
      }
    }

    // Regra 2 de título:
    // "nunca usar colunas de valor/preço/área como título.
    //  Quando não houver nome do terreno, usar o ENDEREÇO como título (ex.: 'Terreno — Rua X, Londrina').
    //  Se também não houver endereço, usar o nome do parceiro."
    const parceiroNome = (item.parceiro_1_nome || item.nome_completo || '').trim()
    const isParceiroGenerico =
      parceiroNome.toLowerCase() === 'prospeccao' || parceiroNome.toLowerCase() === 'prospecção'

    // Verifica se titulo parece ser valor numérico/área/preço inválido
    const tituloTrim = (item.titulo || '').trim()
    const tituloEhValor =
      tituloTrim !== '' &&
      (/^[\d.,]+$/.test(tituloTrim) ||
        /^R\$\s*[\d.,]+/i.test(tituloTrim) ||
        !isNaN(Number(tituloTrim.replace(',', '.'))))

    let tituloCalculado = ''
    if (tituloTrim && !tituloEhValor) {
      tituloCalculado = tituloTrim
    } else if (item.endereco) {
      const cid = item.municipio ? `, ${item.municipio}` : ''
      tituloCalculado = `Terreno — ${item.endereco}${cid}`
    } else if (parceiroNome && !isParceiroGenerico) {
      tituloCalculado = `Terreno — ${parceiroNome}`
    } else if (item.municipio) {
      tituloCalculado = `Terreno em ${item.municipio}`
    } else {
      tituloCalculado = 'Terreno sem identificação'
    }

    const finalTitulo = tituloCalculado

    // Deduplicação: chave por título + município + área
    const chaveDedup = `${normalizarChave(finalTitulo)}_${normalizarChave(item.municipio || '')}_${item.area_total_m2 || 0}`
    if (chavesVistas.has(chaveDedup)) {
      duplicatasIgnoradas++
      continue
    }
    chavesVistas.add(chaveDedup)

    // Se valor_m2 não foi fornecido mas temos valor e área
    let finalValorM2 = item.valor_m2
    const areaCalc = item.area_total_m2 || item.area_m2 || 0
    if (!finalValorM2 && item.valor_terreno && areaCalc > 0) {
      finalValorM2 = Number((item.valor_terreno / areaCalc).toFixed(2))
    }

    resultados.push({
      titulo: finalTitulo,
      fase: item.fase || 'Terreno Mapeado',
      endereco: item.endereco || '',
      municipio: item.municipio || 'Londrina',
      bairro: item.bairro || '',
      area_total_m2: areaCalc,
      area_m2: areaCalc,
      data_mapeamento: item.data_mapeamento || '',
      parceiro_1_nome: item.parceiro_1_nome || item.nome_completo || '',
      parceiro_1_celular: item.parceiro_1_celular || item.telefone || '',
      parceiro_1_data_envio: item.parceiro_1_data_envio || '',
      parceiro_1_data_limite_retorno: item.parceiro_1_data_limite_retorno || '',
      parceiro_1_retornou: item.parceiro_1_retornou || '',
      parceiro_1_data_retorno: item.parceiro_1_data_retorno || '',
      parceiro_2_nome: item.parceiro_2_nome || '',
      parceiro_2_celular: item.parceiro_2_celular || '',
      parceiro_2_data_envio: item.parceiro_2_data_envio || '',
      parceiro_2_data_limite_retorno: item.parceiro_2_data_limite_retorno || '',
      parceiro_2_retornou: item.parceiro_2_retornou || '',
      parceiro_2_data_retorno: item.parceiro_2_data_retorno || '',
      quantidade_unidades: item.quantidade_unidades || '',
      entorno_terreno: item.entorno_terreno || '',
      documentacao_completa: item.documentacao_completa || '',
      documentacao_observacoes: item.documentacao_observacoes || '',
      viabilidade: item.viabilidade || '',
      terreno_qualificado: item.terreno_qualificado || '',
      observacoes_terreno: item.observacoes_terreno || item.observacoes || '',
      motivo_descarte: item.motivo_descarte || '',
      motivo_descarte_detalhe: item.motivo_descarte_detalhe || '',
      valor_terreno: item.valor_terreno || 0,
      valor_m2: finalValorM2 || 0,
      link_anuncio: item.link_anuncio || '',
      nome_completo: item.parceiro_1_nome || item.nome_completo || '',
      empresa: item.empresa || '',
      email: item.email || '',
      telefone: item.parceiro_1_celular || item.telefone || '',
      origem: item.origem || 'Importação Excel',
    })
  }

  return { items: resultados, duplicatasIgnoradas }
}
