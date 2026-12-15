import type { Terreno, HistoricoFase } from '@/types/terreno'
import type { TerrenoProspectado } from '@/services/prospeccao'
import type { TerrenoProspeccaoAtiva } from '@/types/prospeccao-ativa'

export type EtapaFunilGeralKey =
  | 'Recebidos'
  | 'Qualificados'
  | 'Estudo'
  | 'Proposta'
  | 'Contrato'
  | 'Descartados'

export type FrenteTrabalhoFiltro =
  | 'todas'
  | 'pipeline'
  | 'web'
  | 'ativa'
  | 'reciclagem'
  | 'operacoes'

export type OrigemLeadFiltro =
  | 'todas'
  | 'Prospecção Web'
  | 'Prospecção Ativa'
  | 'Corretor parceiro'
  | 'Reciclagem'

export interface UnifiedTerrenoItem {
  uid: string
  origemFrente: 'pipeline' | 'web' | 'ativa'
  titulo: string
  cidade: string
  estado: string
  preco: number
  area_m2: number
  etapaAtual: EtapaFunilGeralKey
  faseExibicao: string
  isDescarte: boolean
  motivoDescarte?: string
  recuperadoReciclagem: boolean
  dataRef: string
  origemLead?: string
  rawPipeline?: Terreno
}

export interface DegrauFunilGeralCalculado {
  key: EtapaFunilGeralKey
  nome: string
  ordem: number
  descricao: string
  corGradiente: string
  corBarra: string
  badgeCor: string
  count: number
  pctDoTopo: number
  taxaPassagemDegrau: number
  valorTotal: number
  totalRecuperados: number
  itens: UnifiedTerrenoItem[]
  isDescarte?: boolean
}

export interface FunilGeralResultado {
  degraus: DegrauFunilGeralCalculado[]
  totalRecebidos: number
  totalQualificados: number
  totalEstudo: number
  totalProposta: number
  totalContrato: number
  totalDescartados: number
  totalOportunidadesUnicas: number
  totalRecuperadosGeral: number
  taxaGlobalConversao: string
  taxaRecebidosQualif: string
  maxVolume: number
  contagensOrigemPipeline: Record<string, number>
}

/**
 * Normaliza e mapeia o nome de uma fase (nova ou atual) para uma das 6 etapas do Funil Geral.
 */
export function mapearFaseParaEtapaFunilGeral(
  faseRaw: string | null | undefined,
): EtapaFunilGeralKey | null {
  if (!faseRaw) return null
  const str = String(faseRaw).trim().toLowerCase()
  if (!str) return null

  // 1. Descarte (tem precedência absoluta)
  if (
    str.startsWith('descarte') ||
    str === 'descarte' ||
    str.includes('descarte') ||
    str.includes('desqualific') ||
    str.includes('reprovad')
  ) {
    return 'Descartados'
  }

  // 2. Contrato / Negócio Fechado
  if (
    str.includes('negocio fechado') ||
    str.includes('negócio fechado') ||
    str.includes('fechado') ||
    str.includes('fechados') ||
    str.includes('contrato') ||
    str.includes('5. contrato') ||
    str.includes('ganho')
  ) {
    return 'Contrato'
  }

  // 3. Proposta
  if (str.includes('proposta') || str.includes('4. proposta')) {
    return 'Proposta'
  }

  // 4. Estudo (Implantação ou Massa)
  if (
    str.includes('estudo') ||
    str.includes('implantacao') ||
    str.includes('implantação') ||
    str.includes('massa') ||
    str.includes('3. estudo')
  ) {
    return 'Estudo'
  }

  // 5. Qualificação / Pré-Qualificação / Qualificado
  if (
    str.includes('qualific') ||
    str.includes('pre-qualific') ||
    str.includes('pré-qualific') ||
    str.includes('2. qualificados')
  ) {
    return 'Qualificados'
  }

  // 6. Recebimento / Entrada / Porta de Entrada
  if (
    str.includes('recebi') ||
    str.includes('triagem') ||
    str.includes('inbox') ||
    str.includes('lead') ||
    str.includes('mapead') ||
    str.includes('enviado') ||
    str.includes('entrada') ||
    str.includes('1. recebidos')
  ) {
    return 'Recebidos'
  }

  return 'Recebidos'
}

/**
 * Normaliza a origem do lead de um terreno do Pipeline.
 */
export function normalizarOrigemLead(t?: Terreno | null): string {
  if (!t) return 'Não informada'
  const raw = (t.origem_lead || '').trim()
  const lower = raw.toLowerCase()
  if (lower === 'prospecção web' || lower === 'prospeccao web') return 'Prospecção Web'
  if (lower === 'prospecção ativa' || lower === 'prospeccao ativa') return 'Prospecção Ativa'
  if (lower === 'corretor parceiro' || lower === 'corretor') return 'Corretor parceiro'
  if (lower === 'reciclagem') return 'Reciclagem'
  if (t.passou_reciclagem) return 'Reciclagem'
  return raw || 'Não informada'
}

/**
 * Clampa uma taxa de conversão estritamente entre 0% e 100%.
 */
export function limitarTaxaPercentual(valor: number): number {
  if (isNaN(valor) || valor <= 0) return 0
  if (valor >= 100) return 100
  return valor
}

export interface CalcularFunilGeralParams {
  terrenosPipeline: Terreno[]
  terrenosProspeccaoWeb?: TerrenoProspectado[]
  terrenosProspeccaoAtiva?: TerrenoProspeccaoAtiva[]
  historicos?: HistoricoFase[]
  frenteSelecionada?: FrenteTrabalhoFiltro
  origemLeadSelecionada?: OrigemLeadFiltro
  selectedAnos?: string[]
  selectedMeses?: string[]
  cidadeFiltro?: string
  filterPeriodoDias?: string
}

export function calcularFunilGeralHistorico({
  terrenosPipeline,
  terrenosProspeccaoWeb = [],
  terrenosProspeccaoAtiva = [],
  historicos = [],
  frenteSelecionada = 'todas',
  origemLeadSelecionada = 'todas',
  selectedAnos = [],
  selectedMeses = [],
  cidadeFiltro = 'all',
  filterPeriodoDias = 'todos',
}: CalcularFunilGeralParams): FunilGeralResultado {
  // Mapa O(1) de terrenos do Pipeline por ID
  const pipelineById = new Map<string, Terreno>()
  terrenosPipeline.forEach((t) => pipelineById.set(t.id, t))

  // Filtros auxiliares
  const temFiltroAno = selectedAnos.length > 0
  const temFiltroMes = selectedMeses.length > 0
  const temFiltroData = temFiltroAno || temFiltroMes
  const diasFiltro = filterPeriodoDias !== 'todos' ? Number(filterPeriodoDias) : 0

  const passaFiltroCidade = (cidadeStr?: string | null): boolean => {
    if (cidadeFiltro && cidadeFiltro !== 'all') {
      const cid = (cidadeStr || '').trim().toLowerCase()
      const alvo = cidadeFiltro.trim().toLowerCase()
      return cid.includes(alvo) || alvo.includes(cid)
    }
    return true
  }

  const dataPassaFiltroPeriodo = (dataIso?: string | null): boolean => {
    if (!dataIso) return !temFiltroData && diasFiltro === 0
    const d = new Date(dataIso)
    if (isNaN(d.getTime())) return false

    // Filtro de dias rápidos (7, 30, 90)
    if (diasFiltro > 0) {
      const diff = Date.now() - d.getTime()
      if (diff > diasFiltro * 86400000) return false
    }

    if (!temFiltroData) return true

    const anoRef = d.getFullYear().toString()
    const mesRef = (d.getMonth() + 1).toString().padStart(2, '0')

    const matchAno = !temFiltroAno || selectedAnos.includes(anoRef)
    const matchMes = !temFiltroMes || selectedMeses.includes(mesRef)

    return matchAno && matchMes
  }

  // Verifica se o terreno pertence à frente de trabalho selecionada
  const terrenoPertenceAFrente = (t?: Terreno | null): boolean => {
    if (frenteSelecionada === 'todas') return true
    if (!t) return frenteSelecionada === 'pipeline' || frenteSelecionada === 'operacoes'

    const origem = normalizarOrigemLead(t)
    if (frenteSelecionada === 'pipeline' || frenteSelecionada === 'operacoes') {
      if (origemLeadSelecionada !== 'todas') {
        return origem === origemLeadSelecionada
      }
      return true
    }
    if (frenteSelecionada === 'web') {
      return origem === 'Prospecção Web'
    }
    if (frenteSelecionada === 'ativa') {
      return origem === 'Prospecção Ativa'
    }
    if (frenteSelecionada === 'reciclagem') {
      return Boolean(t.passou_reciclagem || origem === 'Reciclagem')
    }
    return true
  }

  // Contagens por origem no Pipeline para os selects
  const contagensOrigemPipeline: Record<string, number> = {
    todas: 0,
    'Prospecção Web': 0,
    'Prospecção Ativa': 0,
    'Corretor parceiro': 0,
    Reciclagem: 0,
  }

  terrenosPipeline.forEach((t) => {
    if (!passaFiltroCidade(t.cidade)) return
    contagensOrigemPipeline.todas += 1
    const origem = normalizarOrigemLead(t)
    if (origem in contagensOrigemPipeline) {
      contagensOrigemPipeline[origem] += 1
    }
  })

  // Buckets para acumular as transições de cada etapa
  const transicoesPorEtapa: Record<EtapaFunilGeralKey, UnifiedTerrenoItem[]> = {
    Recebidos: [],
    Qualificados: [],
    Estudo: [],
    Proposta: [],
    Contrato: [],
    Descartados: [],
  }

  const terrenosDistintosNoPeriodo = new Set<string>()

  // 1. Processa todas as transições registradas em `historico_fases`
  historicos.forEach((h) => {
    const etapa = mapearFaseParaEtapaFunilGeral(h.fase_nova)
    if (!etapa) return

    // Filtra pela data da transição
    if (!dataPassaFiltroPeriodo(h.created)) return

    const t = h.terreno ? pipelineById.get(h.terreno) : undefined

    // Filtro de cidade baseado no terreno vinculado
    if (t && !passaFiltroCidade(t.cidade)) return

    // Filtro de frente de trabalho
    if (!terrenoPertenceAFrente(t)) return

    if (h.terreno) {
      terrenosDistintosNoPeriodo.add(h.terreno)
    }

    const item: UnifiedTerrenoItem = {
      uid: `${h.id || Math.random().toString(36).slice(2)}-${h.terreno || 'hist'}`,
      origemFrente: t?.origem_lead?.toLowerCase().includes('ativa')
        ? 'ativa'
        : t?.origem_lead?.toLowerCase().includes('web')
          ? 'web'
          : 'pipeline',
      titulo: t?.titulo || `Terreno #${h.terreno || 'sem título'}`,
      cidade: t?.cidade || 'Não informada',
      estado: t?.estado || 'PR',
      preco: Number(t?.preco || 0),
      area_m2: Number(t?.area_m2 || 0),
      etapaAtual: etapa,
      faseExibicao: h.fase_nova,
      isDescarte: etapa === 'Descartados',
      motivoDescarte:
        t?.motivo_descarte ||
        t?.motivo_descarte_qualificacao ||
        t?.motivo_descarte_proposta ||
        t?.motivo_descarte_estudo ||
        t?.motivo_descarte_contrato,
      recuperadoReciclagem: Boolean(t?.passou_reciclagem),
      dataRef: h.created,
      origemLead: t ? normalizarOrigemLead(t) : undefined,
      rawPipeline: t,
    }

    transicoesPorEtapa[etapa].push(item)
  })

  // Se estiver sem filtro de data, adiciona ao conjunto de oportunidades únicas
  // todos os terrenos cadastrados que pertencem à frente selecionada
  if (!temFiltroData) {
    terrenosPipeline.forEach((t) => {
      if (passaFiltroCidade(t.cidade) && terrenoPertenceAFrente(t)) {
        terrenosDistintosNoPeriodo.add(t.id)
      }
    })

    if (frenteSelecionada === 'todas' || frenteSelecionada === 'ativa') {
      terrenosProspeccaoAtiva.forEach((pa) => {
        if (passaFiltroCidade(pa.municipio)) {
          terrenosDistintosNoPeriodo.add(pa.id)
        }
      })
    }

    if (frenteSelecionada === 'todas' || frenteSelecionada === 'web') {
      terrenosProspeccaoWeb.forEach((pw) => {
        if (passaFiltroCidade(pw.cidade)) {
          terrenosDistintosNoPeriodo.add(pw.id)
        }
      })
    }
  }

  // Configurações visuais dos degraus do funil
  const configuracaoEtapas: Array<{
    key: EtapaFunilGeralKey
    nome: string
    ordem: number
    descricao: string
    corGradiente: string
    corBarra: string
    badgeCor: string
    isDescarte?: boolean
  }> =
    frenteSelecionada === 'ativa'
      ? [
          {
            key: 'Recebidos',
            nome: 'Recebidos',
            ordem: 1,
            descricao: 'Fases Mapeado e Enviado Parceiro 1/2',
            corGradiente: 'from-[#064e3b] via-[#065F46] to-[#047857]',
            corBarra: '#065F46',
            badgeCor: 'bg-emerald-950 text-white border-emerald-800',
          },
          {
            key: 'Qualificados',
            nome: 'Qualificado',
            ordem: 2,
            descricao: 'Fase Qualificado da Prospecção Ativa (promovido ao Pipeline)',
            corGradiente: 'from-[#065F46] via-[#047857] to-[#059669]',
            corBarra: '#047857',
            badgeCor: 'bg-emerald-900 text-white border-emerald-700',
          },
          {
            key: 'Descartados',
            nome: 'Descartados',
            ordem: 3,
            descricao: 'Registros descartados na Prospecção Ativa',
            corGradiente: 'from-[#be123c] via-[#e11d48] to-[#f43f5e]',
            corBarra: '#e11d48',
            badgeCor: 'bg-rose-900 text-white border-rose-700',
            isDescarte: true,
          },
        ]
      : [
          {
            key: 'Recebidos',
            nome: 'Recebidos',
            ordem: 1,
            descricao: 'Porta de entrada — fase Recebimento no Pipeline',
            corGradiente: 'from-[#064e3b] via-[#065F46] to-[#047857]',
            corBarra: '#065F46',
            badgeCor: 'bg-emerald-950 text-white border-emerald-800',
          },
          {
            key: 'Qualificados',
            nome: 'Qualificados',
            ordem: 2,
            descricao: 'Fase Qualificação do Pipeline (vocação e viabilidade prévia validadas)',
            corGradiente: 'from-[#065F46] via-[#047857] to-[#059669]',
            corBarra: '#047857',
            badgeCor: 'bg-emerald-900 text-white border-emerald-700',
          },
          {
            key: 'Estudo',
            nome: 'Estudo',
            ordem: 3,
            descricao: 'Estudo de Implantação e Estudo de Massa em elaboração',
            corGradiente: 'from-[#047857] via-[#059669] to-[#10B981]',
            corBarra: '#059669',
            badgeCor: 'bg-emerald-800 text-white border-emerald-600',
          },
          {
            key: 'Proposta',
            nome: 'Proposta',
            ordem: 4,
            descricao: 'Proposta comercial apresentada e em negociação',
            corGradiente: 'from-[#059669] via-[#10B981] to-[#34D399]',
            corBarra: '#10B981',
            badgeCor: 'bg-emerald-700 text-white border-emerald-500',
          },
          {
            key: 'Contrato',
            nome: 'Contrato',
            ordem: 5,
            descricao: 'Fases Contrato e Negócio Fechado',
            corGradiente: 'from-[#0d9488] via-[#14b8a6] to-[#2dd4bf]',
            corBarra: '#0d9488',
            badgeCor: 'bg-teal-800 text-white border-teal-600',
          },
          {
            key: 'Descartados',
            nome: 'Descartados',
            ordem: 6,
            descricao: 'Terrenos descartados com motivo de descarte registrado',
            corGradiente: 'from-[#be123c] via-[#e11d48] to-[#f43f5e]',
            corBarra: '#e11d48',
            badgeCor: 'bg-rose-900 text-white border-rose-700',
            isDescarte: true,
          },
        ]

  const totalRecebidos = transicoesPorEtapa.Recebidos.length
  const totalQualificados = transicoesPorEtapa.Qualificados.length
  const totalEstudo = transicoesPorEtapa.Estudo.length
  const totalProposta = transicoesPorEtapa.Proposta.length
  const totalContrato = transicoesPorEtapa.Contrato.length
  const totalDescartados = transicoesPorEtapa.Descartados.length

  const maxVolume = Math.max(
    totalRecebidos,
    totalQualificados,
    totalEstudo,
    totalProposta,
    totalContrato,
    totalDescartados,
    1,
  )

  const totalOportunidadesUnicas = Math.max(
    terrenosDistintosNoPeriodo.size,
    totalRecebidos > 0 ? totalRecebidos : 0,
  )

  // Conversão topo: Qualificados ÷ Recebidos (estritamente limitada entre 0% e 100%)
  const taxaRecebidosQualif =
    totalRecebidos > 0
      ? limitarTaxaPercentual((totalQualificados / totalRecebidos) * 100).toFixed(1)
      : '0'

  // Conversão Global: Contrato ÷ Recebidos (ou Qualificado ÷ Recebidos na Ativa)
  const taxaGlobalConversao =
    totalRecebidos > 0
      ? frenteSelecionada === 'ativa'
        ? limitarTaxaPercentual((totalQualificados / totalRecebidos) * 100).toFixed(1)
        : limitarTaxaPercentual((totalContrato / totalRecebidos) * 100).toFixed(1)
      : '0'

  // Monta os degraus calculados
  let countEtapaAnterior: number | null = null

  const degraus: DegrauFunilGeralCalculado[] = configuracaoEtapas.map((cfg, index) => {
    const itens = transicoesPorEtapa[cfg.key] || []
    const count = itens.length
    const valorTotal = itens.reduce((acc, it) => acc + (it.preco || 0), 0)
    const totalRecuperados = itens.filter((it) => it.recuperadoReciclagem).length

    // % do topo: relação com totalRecebidos (se descartados, relação com totalOportunidadesUnicas)
    const pctDoTopo = cfg.isDescarte
      ? totalOportunidadesUnicas > 0
        ? Math.round(limitarTaxaPercentual((count / totalOportunidadesUnicas) * 100))
        : 0
      : totalRecebidos > 0
        ? Math.round(limitarTaxaPercentual((count / totalRecebidos) * 100))
        : 0

    // Taxa de passagem em relação ao degrau anterior (estritamente 0% a 100%)
    let taxaPassagemDegrau = 0
    if (index > 0 && countEtapaAnterior !== null && countEtapaAnterior > 0 && !cfg.isDescarte) {
      taxaPassagemDegrau = Math.round(limitarTaxaPercentual((count / countEtapaAnterior) * 100))
    }

    if (!cfg.isDescarte) {
      countEtapaAnterior = count
    }

    return {
      ...cfg,
      count,
      pctDoTopo,
      taxaPassagemDegrau,
      valorTotal,
      totalRecuperados,
      itens,
    }
  })

  // Total de recuperados via reciclagem únicos no período
  const totalRecuperadosGeral = Object.values(transicoesPorEtapa)
    .flat()
    .filter((it) => it.recuperadoReciclagem).length

  return {
    degraus,
    totalRecebidos,
    totalQualificados,
    totalEstudo,
    totalProposta,
    totalContrato,
    totalDescartados,
    totalOportunidadesUnicas,
    totalRecuperadosGeral,
    taxaGlobalConversao,
    taxaRecebidosQualif,
    maxVolume,
    contagensOrigemPipeline,
  }
}
