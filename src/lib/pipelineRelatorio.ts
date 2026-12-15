import {
  FASES_ATIVAS,
  SUBCOLUNAS_DESCARTE,
  isFaseDescarte,
  type HistoricoFase,
  type Terreno,
} from '@/types/terreno'

/**
 * Mapa de lookup de última movimentação por id do terreno.
 */
export type MapaUltimaMovimentacaoTerreno = Record<string, string>

/**
 * Data de CADASTRAMENTO do terreno usada pelos relatórios (mês/ano de cadastro):
 * - `data_cadastro` ("Criado em" da planilha, ou data de reativação em reciclagem);
 * - fallback para `created` quando `data_cadastro` estiver vazio (terrenos criados pela UI).
 * Não confundir com a última movimentação (cards do Pipeline), que continua usando historico_fases.
 */
export function dataCadastroDoTerreno(terreno: Terreno): string {
  return terreno.data_cadastro || terreno.created || ''
}

/**
 * Constrói um mapa rápido com a data da ÚLTIMA movimentação (maior `created` em historico_fases)
 * para cada terreno.
 */
export function construirMapaUltimaMovimentacao(
  historicos: readonly HistoricoFase[],
): MapaUltimaMovimentacaoTerreno {
  const mapa: Record<string, string> = {}
  for (const h of historicos) {
    if (!h.terreno || !h.created) continue
    const atual = mapa[h.terreno]
    if (!atual || new Date(h.created).getTime() > new Date(atual).getTime()) {
      mapa[h.terreno] = h.created
    }
  }
  return mapa
}

/**
 * Obtém a data de referência para os cards do Pipeline:
 * - A data da ÚLTIMA movimentação: `created` do registro mais recente em historico_fases.
 * - Se não houver transição registrada em historico_fases, usa a própria `created` (data de cadastro) como fallback.
 */
export function obterDataReferenciaPipeline(
  terreno: Terreno,
  historicosOuMapa?: readonly HistoricoFase[] | MapaUltimaMovimentacaoTerreno,
): string {
  if (!historicosOuMapa) {
    return terreno.created || ''
  }

  // Se já for o mapa pré-computado
  if (!Array.isArray(historicosOuMapa)) {
    const dataUltima = (historicosOuMapa as MapaUltimaMovimentacaoTerreno)[terreno.id]
    return dataUltima || terreno.created || ''
  }

  // Se for array de historicos
  const lista = historicosOuMapa as readonly HistoricoFase[]
  let maiorData: string | null = null
  let maiorTimestamp = -Infinity

  for (const h of lista) {
    if (h.terreno === terreno.id && h.created) {
      const ts = new Date(h.created).getTime()
      if (!isNaN(ts) && ts > maiorTimestamp) {
        maiorTimestamp = ts
        maiorData = h.created
      }
    }
  }

  return maiorData || terreno.created || ''
}

/**
 * Normaliza e agrupa cartões de terrenos exatamente como o Kanban em src/pages/Index.tsx.
 * Garante consistência perfeita entre o Pipeline Kanban e os Relatórios.
 */
export function matchPipelinePhaseCards(phase: string, items: Terreno[]): Terreno[] {
  const phaseNorm = (phase || '').trim().toLowerCase()

  // Subcolunas de Descarte
  if (isFaseDescarte(phase)) {
    return items.filter((item) => {
      const isDiscarded =
        isFaseDescarte(item.fase) || item.qualificacao_resultado === 'Desqualificado'
      if (!isDiscarded) return false

      const origem = (item.fase_origem_descarte || '').trim().toLowerCase()
      const itemFase = (item.fase || '').trim().toLowerCase()

      if (phase === 'Descarte Pré-Qualificação' || phase === 'Descarte – Pré-qualificação') {
        return (
          origem.includes('pré') ||
          origem.includes('pre') ||
          itemFase.includes('pré-qualificação') ||
          itemFase.includes('pre-qualificacao') ||
          itemFase.includes('pre qualificacao')
        )
      }
      if (phase === 'Descarte Qualificação') {
        // Atenção: não pode casar com 'Pré-Qualificação'
        const isPre =
          origem.includes('pré') ||
          origem.includes('pre') ||
          itemFase.includes('pré-qualificação') ||
          itemFase.includes('pre-qualificacao')
        if (isPre) return false
        return (
          origem.includes('qualificação') ||
          origem.includes('qualificacao') ||
          itemFase === 'descarte qualificação' ||
          itemFase === 'descarte – qualificação'
        )
      }
      if (phase === 'Descarte em Proposta' || phase === 'Descarte Proposta') {
        return origem.includes('proposta') || itemFase.includes('proposta')
      }
      if (phase === 'Descarte Contrato') {
        return origem.includes('contrato') || itemFase.includes('contrato')
      }
      if (
        phase === 'Descarte Estudo de Implantação' ||
        phase === 'Descarte Estudo' ||
        phase === 'Descarte – Estudo de Implantação'
      ) {
        return (
          origem.includes('estudo') ||
          origem.includes('implantação') ||
          origem.includes('implantacao') ||
          itemFase.includes('estudo') ||
          itemFase.includes('implantação') ||
          itemFase.includes('implantacao')
        )
      }

      // Fallback genérico para a coluna "Descarte" pura
      if (phase === 'Descarte') return true
      return false
    })
  }

  // Fases ativas regulares
  return items.filter((item) => {
    // Ignora terrenos descartados nas colunas ativas
    if (isFaseDescarte(item.fase) || item.qualificacao_resultado === 'Desqualificado') {
      return false
    }
    const itemFase = (item.fase || '').trim()
    if (itemFase === phase) return true
    if (itemFase.toLowerCase() === phaseNorm) return true
    // Variações de Negócio Fechado
    if (phaseNorm === 'negócio fechado') {
      const f = itemFase.toLowerCase()
      return (
        f === 'negocio fechado' || f === 'negócio fechado' || f === 'fechado' || f === 'fechados'
      )
    }
    return false
  })
}

/**
 * Extrai todos os anos disponíveis dinamicamente a partir dos dados:
 * - data de criação do terreno (created)
 * - ano_fechamento (para Negócio Fechado)
 * - data de descarte (data_descarte / descartado_em)
 */
export function extrairAnosDisponiveis(
  terrenos: Terreno[],
  historicosOuMapa?: readonly HistoricoFase[] | MapaUltimaMovimentacaoTerreno,
): string[] {
  const anosSet = new Set<string>()
  const anoAtual = new Date().getFullYear().toString()
  anosSet.add(anoAtual)

  terrenos.forEach((t) => {
    // Data de referência (última movimentação ou fallback data de criação)
    const dataRef = obterDataReferenciaPipeline(t, historicosOuMapa)
    if (dataRef) {
      const y = new Date(dataRef).getFullYear().toString()
      if (y && !isNaN(Number(y))) anosSet.add(y)
    }
    const dataCadastro = dataCadastroDoTerreno(t)
    if (dataCadastro) {
      const yc = new Date(dataCadastro).getFullYear().toString()
      if (yc && !isNaN(Number(yc))) anosSet.add(yc)
    }
    if (t.ano_fechamento && Number(t.ano_fechamento) > 0) {
      anosSet.add(String(t.ano_fechamento))
    }
    const dataDesc = t.data_descarte || t.descartado_em
    if (dataDesc) {
      const yd = new Date(dataDesc).getFullYear().toString()
      if (yd && !isNaN(Number(yd))) anosSet.add(yd)
    }
  })

  return Array.from(anosSet).sort((a, b) => Number(b) - Number(a))
}

/**
 * Verifica se um terreno pertence ao período filtrado (mês e ano).
 * Regra:
 * - Para terrenos em 'Negócio Fechado', se ano_fechamento estiver preenchido,
 *   ele é considerado no ano_fechamento (ou na data de criação).
 * - Para os demais terrenos, utiliza-se a data de criação (created), gravada da planilha.
 */
export function terrenoPertenceAoPeriodo(
  terreno: Terreno,
  selectedAno: string,
  selectedMes: string,
): boolean {
  if (selectedAno === 'all' && selectedMes === 'all') {
    return true
  }

  // Tratamento especial para Negócio Fechado com ano_fechamento
  const isNegocioFechado =
    (terreno.fase || '').toLowerCase().includes('fechado') ||
    (terreno.ano_fechamento && Number(terreno.ano_fechamento) > 0)

  if (isNegocioFechado && terreno.ano_fechamento && Number(terreno.ano_fechamento) > 0) {
    const anoFech = String(terreno.ano_fechamento)
    // Se selecionou apenas ano e bate com ano_fechamento
    if (selectedAno !== 'all' && anoFech === selectedAno && selectedMes === 'all') {
      return true
    }
  }

  // Base principal: data de cadastro (data_cadastro, com fallback para created)
  const dataCadastro = dataCadastroDoTerreno(terreno)
  if (!dataCadastro) return false
  const d = new Date(dataCadastro)
  if (isNaN(d.getTime())) return false

  const ano = d.getFullYear().toString()
  const mesNum = (d.getMonth() + 1).toString().padStart(2, '0')

  // Se tem ano_fechamento e o ano bate com ano_fechamento (mas não com created)
  if (
    selectedAno !== 'all' &&
    ano !== selectedAno &&
    terreno.ano_fechamento &&
    String(terreno.ano_fechamento) === selectedAno
  ) {
    if (selectedMes === 'all') return true
    // Se filtrou por mês e tem created, verifica o mês de created
    if (selectedMes !== 'all' && mesNum === selectedMes) return true
    return false
  }

  if (selectedAno !== 'all' && ano !== selectedAno) return false
  if (selectedMes !== 'all' && mesNum !== selectedMes) return false

  return true
}

/**
 * Verifica se um terreno atende ao filtro de MÚLTIPLOS anos e meses selecionados.
 * Baseia-se na DATA DE CRIAÇÃO (campo created de terrenos preservado da planilha),
 * mantendo o suporte opcional a ano_fechamento para Negócio Fechado quando aplicável.
 * Quando a lista de anos/meses estiver vazia = sem restrição para aquela dimensão.
 */
export function terrenoPertenceAosAnosMeses(
  terreno: Terreno,
  selectedAnos: readonly string[],
  selectedMeses: readonly string[],
  historicosOuMapa?: readonly HistoricoFase[] | MapaUltimaMovimentacaoTerreno,
): boolean {
  const temFiltroAno = selectedAnos.length > 0
  const temFiltroMes = selectedMeses.length > 0

  if (!temFiltroAno && !temFiltroMes) {
    return true
  }

  // Data de referência: última movimentação em historico_fases, com fallback para data de criação (created)
  const dataRef = obterDataReferenciaPipeline(terreno, historicosOuMapa)
  if (!dataRef) {
    return false
  }

  const d = new Date(dataRef)
  if (isNaN(d.getTime())) {
    return false
  }

  const anoRef = d.getFullYear().toString()
  const mesRef = (d.getMonth() + 1).toString().padStart(2, '0')

  // Tratamento especial para Negócio Fechado com ano_fechamento
  const isNegocioFechado =
    (terreno.fase || '').toLowerCase().includes('fechado') ||
    (Boolean(terreno.ano_fechamento) && Number(terreno.ano_fechamento) > 0)

  let matchAno = !temFiltroAno
  if (temFiltroAno) {
    if (selectedAnos.includes(anoRef)) {
      matchAno = true
    } else if (
      isNegocioFechado &&
      terreno.ano_fechamento &&
      selectedAnos.includes(String(terreno.ano_fechamento))
    ) {
      matchAno = true
    }
  }

  let matchMes = !temFiltroMes
  if (temFiltroMes) {
    matchMes = selectedMeses.includes(mesRef)
  }

  return matchAno && matchMes
}

export type EtapaFunilPipelineKey =
  | 'Recebidos'
  | 'Qualificados'
  | 'Estudo'
  | 'Proposta'
  | 'Contrato'

/**
 * Fases do Kanban correspondentes a cada um dos 5 degraus do Funil Geral:
 * - Recebidos = fase Recebimento
 * - Qualificados = fase Qualificação
 * - Estudo = fases Estudo de Implantação + Estudo de Massa
 * - Proposta = fase Proposta
 * - Contrato/Fechado = fase Contrato + Negócio Fechado
 */
export const FASES_KANBAN_POR_ETAPA_FUNIL: Record<EtapaFunilPipelineKey, readonly string[]> = {
  Recebidos: ['Recebimento'],
  Qualificados: ['Qualificação'],
  Estudo: ['Estudo de Implantação', 'Estudo de Massa'],
  Proposta: ['Proposta'],
  Contrato: ['Contrato', 'Negócio Fechado'],
}

/**
 * Retorna se um terreno está ATUALMENTE na etapa do funil informada,
 * usando a lógica 1:1 de matchPipelinePhaseCards do Kanban.
 * Terrenos descartados nunca entram em nenhum degrau.
 */
export function terrenoPertenceAEtapaFunil(
  etapaKey: EtapaFunilPipelineKey,
  item: Terreno,
): boolean {
  if (isFaseDescarte(item.fase) || item.qualificacao_resultado === 'Desqualificado') {
    return false
  }
  const fasesDaEtapa = FASES_KANBAN_POR_ETAPA_FUNIL[etapaKey]
  return fasesDaEtapa.some((fase) => matchPipelinePhaseCards(fase, [item]).length > 0)
}

/**
 * Retorna a etapa ATUAL do funil para um terreno do pipeline, ou null se for descarte / não pertencer a nenhum degrau.
 */
export function extrairEtapaFunilAtual(t: Terreno): EtapaFunilPipelineKey | null {
  if (isFaseDescarte(t.fase) || t.qualificacao_resultado === 'Desqualificado') {
    return null
  }
  const etapas: EtapaFunilPipelineKey[] = [
    'Recebidos',
    'Qualificados',
    'Estudo',
    'Proposta',
    'Contrato',
  ]
  for (const etapa of etapas) {
    if (terrenoPertenceAEtapaFunil(etapa, t)) {
      return etapa
    }
  }
  return null
}

/**
 * Agrupa terrenos ativos do pipeline por etapa do funil (foto atual 1:1 com as colunas do Kanban).
 * Terrenos descartados NÃO entram em nenhum degrau.
 */
export function agruparTerrenosPorEtapaFunil(
  terrenos: Terreno[],
): Record<EtapaFunilPipelineKey, Terreno[]> {
  return {
    Recebidos: terrenos.filter((t) => terrenoPertenceAEtapaFunil('Recebidos', t)),
    Qualificados: terrenos.filter((t) => terrenoPertenceAEtapaFunil('Qualificados', t)),
    Estudo: terrenos.filter((t) => terrenoPertenceAEtapaFunil('Estudo', t)),
    Proposta: terrenos.filter((t) => terrenoPertenceAEtapaFunil('Proposta', t)),
    Contrato: terrenos.filter((t) => terrenoPertenceAEtapaFunil('Contrato', t)),
  }
}

export interface MotivoDescarteItem {
  motivo: string
  qtd: number
  pct: number
}

export interface DescartePorFaseResumo {
  faseOrigem: string // Ex: "Pré-Qualificação"
  rotulo: string // Ex: "Descarte Pré-Qualificação"
  qtd: number
  pctDoTotalDescartes: number
  motivos: MotivoDescarteItem[]
  terrenos: Terreno[]
}

/**
 * Extrai o motivo do descarte de um terreno a partir de qualquer campo gravado.
 */
export function extrairMotivoDescarte(t: Terreno): string {
  const motivo =
    t.motivo_descarte ||
    t.motivo_descarte_qualificacao ||
    t.motivo_descarte_proposta ||
    t.motivo_descarte_estudo ||
    t.motivo_descarte_contrato
  return motivo && motivo.trim() ? motivo.trim() : 'Sem motivo informado'
}

/**
 * Agrupa os descartes por fase_origem_descarte com detalhamento dos motivos.
 * Rótulos padronizados no formato "Descarte <Fase>" correspondendo às subcolunas do Kanban.
 */
export function calcularDescartesPorFase(terrenosDescartados: Terreno[]): DescartePorFaseResumo[] {
  const totalDescartes = terrenosDescartados.length || 1

  // Fases de origem mapeadas para as subcolunas
  const fasesMapeadas: Array<{
    faseOrigem: string
    rotulo: string
    matcher: (t: Terreno) => boolean
  }> = [
    {
      faseOrigem: 'Pré-Qualificação',
      rotulo: 'Descarte Pré-Qualificação',
      matcher: (t) => {
        const origem = (t.fase_origem_descarte || '').toLowerCase()
        const fase = (t.fase || '').toLowerCase()
        return (
          origem.includes('pré') ||
          origem.includes('pre') ||
          fase.includes('pré-qualificação') ||
          fase.includes('pre-qualificacao') ||
          fase.includes('pre qualificacao')
        )
      },
    },
    {
      faseOrigem: 'Qualificação',
      rotulo: 'Descarte Qualificação',
      matcher: (t) => {
        const origem = (t.fase_origem_descarte || '').toLowerCase()
        const fase = (t.fase || '').toLowerCase()
        const isPre =
          origem.includes('pré') ||
          origem.includes('pre') ||
          fase.includes('pré-qualificação') ||
          fase.includes('pre-qualificacao')
        if (isPre) return false
        return (
          origem.includes('qualificação') ||
          origem.includes('qualificacao') ||
          fase === 'descarte qualificação' ||
          fase === 'descarte – qualificação' ||
          // Se não tiver origem explícita mas qualificacao_resultado for Desqualificado
          (!origem && t.qualificacao_resultado === 'Desqualificado' && !isFaseDescarte(t.fase))
        )
      },
    },
    {
      faseOrigem: 'Estudo de Implantação',
      rotulo: 'Descarte Estudo de Implantação',
      matcher: (t) => {
        const origem = (t.fase_origem_descarte || '').toLowerCase()
        const fase = (t.fase || '').toLowerCase()
        return (
          origem.includes('estudo') ||
          origem.includes('implantação') ||
          origem.includes('implantacao') ||
          fase.includes('estudo') ||
          fase.includes('implantação') ||
          fase.includes('implantacao')
        )
      },
    },
    {
      faseOrigem: 'Proposta',
      rotulo: 'Descarte em Proposta',
      matcher: (t) => {
        const origem = (t.fase_origem_descarte || '').toLowerCase()
        const fase = (t.fase || '').toLowerCase()
        return origem.includes('proposta') || fase.includes('proposta')
      },
    },
    {
      faseOrigem: 'Contrato',
      rotulo: 'Descarte Contrato',
      matcher: (t) => {
        const origem = (t.fase_origem_descarte || '').toLowerCase()
        const fase = (t.fase || '').toLowerCase()
        return origem.includes('contrato') || fase.includes('contrato')
      },
    },
  ]

  const resultados: DescartePorFaseResumo[] = fasesMapeadas.map(
    ({ faseOrigem, rotulo, matcher }) => {
      const terrenosDaFase = terrenosDescartados.filter(matcher)
      const contagemMotivos: Record<string, number> = {}

      terrenosDaFase.forEach((t) => {
        const motivo = extrairMotivoDescarte(t)
        contagemMotivos[motivo] = (contagemMotivos[motivo] || 0) + 1
      })

      const motivos: MotivoDescarteItem[] = Object.entries(contagemMotivos)
        .map(([motivo, qtd]) => ({
          motivo,
          qtd,
          pct: Math.round((qtd / (terrenosDaFase.length || 1)) * 100),
        }))
        .sort((a, b) => b.qtd - a.qtd)

      return {
        faseOrigem,
        rotulo,
        qtd: terrenosDaFase.length,
        pctDoTotalDescartes: Math.round((terrenosDaFase.length / totalDescartes) * 100),
        motivos,
        terrenos: terrenosDaFase,
      }
    },
  )

  return resultados
}

function normalizarFaseOuOrigem(valor: string | null | undefined): string {
  return (valor || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

/**
 * Retorna se a fase (ou fase de origem de descarte) corresponde a Negócio Fechado
 */
export function isFaseNegocioFechado(faseRaw: string | null | undefined): boolean {
  const norm = normalizarFaseOuOrigem(faseRaw)
  if (!norm) return false
  return norm === 'negocio fechado' || norm.includes('fechado') || norm.includes('fechados')
}

/**
 * Retorna se o terreno alcançou o estágio de Negócio Fechado e pertence ao período (ano_fechamento)
 */
export function terrenoChegouANegocioFechado(t: Terreno): boolean {
  // Descartados não contam em Fechados
  if (isFaseDescarte(t.fase) || t.qualificacao_resultado === 'Desqualificado') {
    return false
  }
  return isFaseNegocioFechado(t.fase) || (Boolean(t.ano_fechamento) && Number(t.ano_fechamento) > 0)
}

// -----------------------------------------------------------------------------
// NOVO FUNIL DE TERRENOS COMPLETO (8 DEGRAUS HORIZONTAIS)
// Réplica visual da referência: Recebimento -> Pré-qualificação -> Qualificação
// -> Visita ao terreno -> Proposta -> Estudo de Implantação -> Contrato -> Negócio fechado
// -----------------------------------------------------------------------------

export type EtapaFunilHorizontalKey =
  | 'recebimento'
  | 'pre_qualificacao'
  | 'qualificacao'
  | 'visita_terreno'
  | 'proposta'
  | 'estudo_implantacao'
  | 'contrato'
  | 'negocio_fechado'

export interface DegrauFunilHorizontal {
  id: EtapaFunilHorizontalKey
  nome: string
  ordem: number
  total: number
  pctTotalGeral: number
  pctEtapaAnterior: number | null
  avancaram: number
  emAndamento: number
  fechados: number
  descartados: number
  pctAvancaram: number
  pctEmAndamento: number
  pctFechados: number
  pctDescartados: number
  terrenos: Terreno[]
  terrenosAvancaram: Terreno[]
  terrenosEmAndamento: Terreno[]
  terrenosFechados: Terreno[]
  terrenosDescartados: Terreno[]
  textoDetalhe: string
}

export interface FunilHorizontalResultado {
  degraus: DegrauFunilHorizontal[]
  totalCadastrados: number
  totalEmAndamento: number
  totalFechados: number
  totalDescartados: number
  terrenosEmAndamento: Terreno[]
  pctEmAndamento: number
  pctFechados: number
  pctDescartados: number
  periodoMinimoStr: string
  periodoMaximoStr: string
}

/**
 * Retorna o índice da fase mais avançada (0 a 7).
 * Ordem do funil:
 * 0: Recebimento
 * 1: Pré-qualificação
 * 2: Qualificação
 * 3: Visita ao terreno
 * 4: Proposta
 * 5: Estudo de Implantação (inclui Estudo de Massa)
 * 6: Contrato
 * 7: Negócio fechado
 */
export function classificarEstagioTerreno(t: Terreno): number {
  // 1. Negócio fechado
  if (terrenoChegouANegocioFechado(t)) {
    return 7
  }

  const isDesc = isFaseDescarte(t.fase) || t.qualificacao_resultado === 'Desqualificado'
  const faseRef = isDesc ? t.fase_origem_descarte || t.fase : t.fase
  const norm = normalizarFaseOuOrigem(faseRef)

  // Negócio fechado por string
  if (isFaseNegocioFechado(norm)) return 7

  // Contrato
  if (norm.includes('contrato')) return 6

  // Estudo de Implantação / Massa
  if (norm.includes('estudo') || norm.includes('implantacao') || norm.includes('massa')) {
    return 5
  }

  // Proposta
  if (norm.includes('proposta')) return 4

  // Visita ao terreno
  if (norm.includes('visita')) return 3

  // Qualificação (cuidado com Pré-Qualificação)
  const isPre =
    norm.includes('pre') || norm.includes('pre-qualificacao') || norm.includes('pre qualificacao')
  if (norm.includes('qualificacao') && !isPre) return 2

  // Pré-Qualificação
  if (isPre) return 1

  // Recebimento (padrão)
  return 0
}

export const ETAPAS_FUNIL_HORIZONTAL: Array<{
  id: EtapaFunilHorizontalKey
  nome: string
  ordem: number
  faseOrigemMatch: (norm: string) => boolean
  faseAtivaMatch: (t: Terreno) => boolean
}> = [
  {
    id: 'recebimento',
    nome: 'Recebimento',
    ordem: 0,
    faseOrigemMatch: (norm) => norm.includes('recebimento'),
    faseAtivaMatch: (t) => {
      const f = (t.fase || '').trim().toLowerCase()
      return f === 'recebimento'
    },
  },
  {
    id: 'pre_qualificacao',
    nome: 'Pré-qualificação',
    ordem: 1,
    faseOrigemMatch: (norm) =>
      norm.includes('pré-qualificação') ||
      norm.includes('pre-qualificacao') ||
      norm.includes('pre qualificacao') ||
      norm.includes('pre') ||
      norm.includes('pré'),
    faseAtivaMatch: (t) => {
      const f = (t.fase || '').trim().toLowerCase()
      return (
        f === 'pré-qualificação' ||
        f === 'pre-qualificacao' ||
        f === 'pre qualificacao' ||
        f.startsWith('pré-quali') ||
        f.startsWith('pre-quali')
      )
    },
  },
  {
    id: 'qualificacao',
    nome: 'Qualificação',
    ordem: 2,
    faseOrigemMatch: (norm) => {
      const isPre =
        norm.includes('pre') ||
        norm.includes('pre-qualificacao') ||
        norm.includes('pre qualificacao') ||
        norm.includes('pré')
      return norm.includes('qualificacao') && !isPre
    },
    faseAtivaMatch: (t) => {
      const f = (t.fase || '').trim().toLowerCase()
      const isPre = f.includes('pre') || f.includes('pré')
      return (f === 'qualificação' || f === 'qualificacao') && !isPre
    },
  },
  {
    id: 'visita_terreno',
    nome: 'Visita ao terreno',
    ordem: 3,
    faseOrigemMatch: (norm) => norm.includes('visita'),
    faseAtivaMatch: (t) => {
      const f = (t.fase || '').trim().toLowerCase()
      return f.includes('visita')
    },
  },
  {
    id: 'proposta',
    nome: 'Proposta',
    ordem: 4,
    faseOrigemMatch: (norm) => norm.includes('proposta'),
    faseAtivaMatch: (t) => {
      const f = (t.fase || '').trim().toLowerCase()
      return f === 'proposta'
    },
  },
  {
    id: 'estudo_implantacao',
    nome: 'Estudo de implantação',
    ordem: 5,
    faseOrigemMatch: (norm) =>
      norm.includes('estudo') || norm.includes('implantacao') || norm.includes('massa'),
    faseAtivaMatch: (t) => {
      const f = (t.fase || '').trim().toLowerCase()
      return (
        f.includes('estudo de implantação') ||
        f.includes('estudo de implantacao') ||
        f.includes('estudo de massa') ||
        f === 'estudo de implantação' ||
        f === 'estudo de massa'
      )
    },
  },
  {
    id: 'contrato',
    nome: 'Contrato',
    ordem: 6,
    faseOrigemMatch: (norm) => norm.includes('contrato'),
    faseAtivaMatch: (t) => {
      const f = (t.fase || '').trim().toLowerCase()
      return f === 'contrato'
    },
  },
  {
    id: 'negocio_fechado',
    nome: 'Negócio fechado',
    ordem: 7,
    faseOrigemMatch: (norm) => isFaseNegocioFechado(norm),
    faseAtivaMatch: (t) => terrenoChegouANegocioFechado(t),
  },
]

/**
 * Calcula o Funil Horizontal Completo de 8 Degraus.
 * Cada etapa K:
 * - Chegaram até ela: classificarEstagioTerreno(t) >= K
 * - Se classificarEstagioTerreno(t) === K:
 *     - se descartado: "Descartados na etapa"
 *     - se ativo: "Em andamento na etapa"
 * - Se classificarEstagioTerreno(t) > K:
 *     - se K == 7 (negócio fechado): são os fechados
 *     - se t é negócio fechado (estágio 7) e K < 7: contam em "Avançaram" (ou fechados se K==7)
 *     - se t alcançou estágio > K: contam em "Avançaram"
 */
/**
 * Recalcula o `% da etapa anterior` para uma lista de degraus visíveis.
 * O primeiro degrau visível tem `pctEtapaAnterior: null` (mantendo o comportamento padrão).
 * Cada degrau subsequente calcula `(degrau.total / totalAnterior) * 100`.
 */
export function recalcularPercentuaisEtapaAnterior(
  degraus: DegrauFunilHorizontal[],
): DegrauFunilHorizontal[] {
  return degraus.map((degrau, idx) => {
    let pctEtapaAnterior: number | null = null
    if (idx > 0) {
      const totalAnterior = degraus[idx - 1].total
      if (totalAnterior > 0) {
        pctEtapaAnterior = (degrau.total / totalAnterior) * 100
      }
    }
    return {
      ...degrau,
      pctEtapaAnterior,
    }
  })
}

export function calcularFunilHorizontal(terrenosFiltrados: Terreno[]): FunilHorizontalResultado {
  const totalCadastrados = terrenosFiltrados.length

  // Terrenos ativos gerais vs descartados gerais vs fechados
  const terrenosFechadosGerais = terrenosFiltrados.filter(terrenoChegouANegocioFechado)
  const terrenosDescartadosGerais = terrenosFiltrados.filter((t) => {
    if (terrenoChegouANegocioFechado(t)) return false
    return isFaseDescarte(t.fase) || t.qualificacao_resultado === 'Desqualificado'
  })
  const terrenosEmAndamentoGerais = terrenosFiltrados.filter((t) => {
    if (terrenoChegouANegocioFechado(t)) return false
    if (isFaseDescarte(t.fase) || t.qualificacao_resultado === 'Desqualificado') return false
    return true
  })

  const totalFechados = terrenosFechadosGerais.length
  const totalDescartados = terrenosDescartadosGerais.length
  const totalEmAndamento = terrenosEmAndamentoGerais.length

  const pctEmAndamento = totalCadastrados > 0 ? (totalEmAndamento / totalCadastrados) * 100 : 0
  const pctFechados = totalCadastrados > 0 ? (totalFechados / totalCadastrados) * 100 : 0
  const pctDescartados = totalCadastrados > 0 ? (totalDescartados / totalCadastrados) * 100 : 0

  // Período dinâmico min/max baseado na data de cadastro (data_cadastro, fallback created)
  let minDate: Date | null = null
  let maxDate: Date | null = null

  terrenosFiltrados.forEach((t) => {
    const dataCadastro = dataCadastroDoTerreno(t)
    if (!dataCadastro) return
    const d = new Date(dataCadastro)
    if (isNaN(d.getTime())) return
    if (!minDate || d < minDate) minDate = d
    if (!maxDate || d > maxDate) maxDate = d
  })

  const mesesAbrev = [
    'jan',
    'fev',
    'mar',
    'abr',
    'mai',
    'jun',
    'jul',
    'ago',
    'set',
    'out',
    'nov',
    'dez',
  ]

  const formatMesAno = (d: Date | null): string => {
    if (!d) return ''
    const mes = mesesAbrev[d.getMonth()]
    const ano = String(d.getFullYear()).slice(-2)
    return `${mes}/${ano}`
  }

  const periodoMinimoStr = formatMesAno(minDate) || 'jan/21'
  const periodoMaximoStr = formatMesAno(maxDate) || 'out/26'

  // Pre-classifica cada terreno com seu estágio
  const terrenosComEstagio = terrenosFiltrados.map((t) => {
    const estagio = classificarEstagioTerreno(t)
    const isDesc = isFaseDescarte(t.fase) || t.qualificacao_resultado === 'Desqualificado'
    const isFech = terrenoChegouANegocioFechado(t)
    return {
      terreno: t,
      estagio,
      isDesc,
      isFech,
    }
  })

  let quantidadeEtapaAnterior: number | null = null

  const degraus: DegrauFunilHorizontal[] = ETAPAS_FUNIL_HORIZONTAL.map((etapaDef, idx) => {
    const k = etapaDef.ordem

    // Todos que chegaram até a etapa k (estagio >= k)
    const chegaram = terrenosComEstagio.filter((item) => item.estagio >= k)
    const total = chegaram.length

    // Avançaram: estagio > k
    const avancaramItems = chegaram.filter((item) => item.estagio > k)

    // Em andamento na etapa: estagio === k && !isDesc && !isFech
    const emAndamentoItems = chegaram.filter(
      (item) => item.estagio === k && !item.isDesc && !item.isFech,
    )

    // Fechados na etapa: se k === 7, são todos que chegaram aqui (todos são fechados)
    const fechadosItems = k === 7 ? chegaram.filter((item) => item.isFech) : []

    // Descartados na etapa: estagio === k && isDesc
    const descartadosItems = chegaram.filter((item) => item.estagio === k && item.isDesc)

    const avancaram = avancaramItems.length
    const emAndamento = emAndamentoItems.length
    const fechados = fechadosItems.length
    const descartados = descartadosItems.length

    // Percentuais em relação ao total da etapa (para segmentos da barra)
    const pctAvancaram = total > 0 ? (avancaram / total) * 100 : 0
    const pctEmAndamento = total > 0 ? (emAndamento / total) * 100 : 0
    const pctFechados = total > 0 ? (fechados / total) * 100 : 0
    const pctDescartados = total > 0 ? (descartados / total) * 100 : 0

    // Percentual em relação ao total geral
    const pctTotalGeral = totalCadastrados > 0 ? (total / totalCadastrados) * 100 : 0

    // Percentual em relação à etapa anterior
    let pctEtapaAnterior: number | null = null
    if (idx > 0 && quantidadeEtapaAnterior !== null && quantidadeEtapaAnterior > 0) {
      pctEtapaAnterior = (total / quantidadeEtapaAnterior) * 100
    }
    quantidadeEtapaAnterior = total

    // Texto de detalhe abaixo da barra
    let textoDetalhe = ''
    if (k === 7) {
      textoDetalhe = `${fechados.toLocaleString('pt-BR')} fechados`
    } else {
      textoDetalhe = `${avancaram.toLocaleString('pt-BR')} avançaram, ${emAndamento.toLocaleString('pt-BR')} em andamento, ${descartados.toLocaleString('pt-BR')} descartados`
    }

    return {
      id: etapaDef.id,
      nome: etapaDef.nome,
      ordem: k,
      total,
      pctTotalGeral,
      pctEtapaAnterior,
      avancaram,
      emAndamento,
      fechados,
      descartados,
      pctAvancaram,
      pctEmAndamento,
      pctFechados,
      pctDescartados,
      terrenos: chegaram.map((i) => i.terreno),
      terrenosAvancaram: avancaramItems.map((i) => i.terreno),
      terrenosEmAndamento: emAndamentoItems.map((i) => i.terreno),
      terrenosFechados: fechadosItems.map((i) => i.terreno),
      terrenosDescartados: descartadosItems.map((i) => i.terreno),
      textoDetalhe,
    }
  })

  return {
    degraus,
    totalCadastrados,
    totalEmAndamento,
    totalFechados,
    totalDescartados,
    terrenosEmAndamento: terrenosEmAndamentoGerais,
    pctEmAndamento,
    pctFechados,
    pctDescartados,
    periodoMinimoStr,
    periodoMaximoStr,
  }
}

// -----------------------------------------------------------------------------
// EVOLUÇÃO TEMPORAL MULTI-ANO (ENTRADAS E FECHAMENTOS)
// -----------------------------------------------------------------------------

export const MESES_NOMES_ABREV = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
] as const

// -----------------------------------------------------------------------------
// FUNIL DA PROSPECÇÃO ATIVA (COM SUPORTE A DESCARTADOS)
// Adicionado para suportar o card Funil Geral na frente "Prospecção Ativa",
// incluindo os descartados ao final do funil (após Qualificado) e total de 118 registros.
// -----------------------------------------------------------------------------

export type EtapaFunilAtivaKey =
  | 'Recebidos'
  | 'Qualificados'
  | 'Estudo'
  | 'Proposta'
  | 'Contrato'
  | 'Descartados'

export interface ItemFunilAtivaInput {
  id: string
  fase?: string
  municipio?: string
  created?: string
  valor_terreno?: number | string
  area_m2?: number | string
  promovido_pipeline_id?: string
  passou_reciclagem?: boolean
  historico_reciclagem?: unknown
}

export interface FunilAtivaResultado {
  recebidos: number
  qualificados: number
  descartados: number
  totalReferencia: number // ativos + descartados
  totalAtivos: number
}

// -----------------------------------------------------------------------------
// FUNIL DE PROGRESSÃO DA PROSPECÇÃO ATIVA
// Degraus cumulativos: cada degrau conta os terrenos que CHEGARAM àquela etapa.
// 1. Cadastrados: todos os registros da coleção no período filtrado
// 2. Enviado - Parceiro: registros com parceiro_1_data_envio preenchida (ou já em etapa igual/posterior)
// 3. Enviado - Parceiro 2: registros que chegaram a Enviado - Parceiro 2 (ou dados de 2º parceiro preenchidos)
// 4. Qualificado: terreno_qualificado = Sim (ou promovido / fase Qualificado)
// 5. Descartados: descartado_definitivo = true (ou fase = Descartado)
// -----------------------------------------------------------------------------

export type DegrauProgressaoAtivaKey =
  | 'cadastrados'
  | 'enviado_parceiro'
  | 'enviado_parceiro_2'
  | 'qualificado'
  | 'descartados'

export interface ItemProgressaoAtivaInput {
  id: string
  titulo?: string
  endereco?: string
  bairro?: string
  municipio?: string
  fase?: string
  fase_anterior?: string
  valor_terreno?: number | string
  area_total_m2?: number | string
  created?: string
  descartado_definitivo?: boolean
  motivo_descarte?: string
  motivo_descarte_detalhe?: string
  terreno_qualificado?: string
  promovido_pipeline_id?: string
  promovido_pipeline_em?: string
  parceiro_1_nome?: string
  parceiro_1_celular?: string
  parceiro_1_data_envio?: string
  parceiro_1_data_retorno?: string
  parceiro_2_nome?: string
  parceiro_2_celular?: string
  parceiro_2_data_envio?: string
  parceiro_2_data_retorno?: string
  nome_completo?: string
  empresa?: string
  etiquetas?: string[]
  observacoes?: string
}

export interface DegrauProgressaoCalculado<T = ItemProgressaoAtivaInput> {
  key: DegrauProgressaoAtivaKey
  nome: string
  ordem: number
  descricao: string
  count: number
  pctCadastrados: number
  valorTotal: number
  itens: T[]
  corGradiente: string
  corBarra: string
  badgeCor: string
  isDescarte?: boolean
}

export interface ProgressaoAtivaResultado<T = ItemProgressaoAtivaInput> {
  totalCadastrados: number
  totalEmAndamento: number
  totalDescartados: number
  pctEmAndamento: string
  pctDescartados: string
  degraus: DegrauProgressaoCalculado<T>[]
}

/**
 * Avalia se o terreno chegou à etapa "Enviado - Parceiro".
 * Critério: parceiro_1_data_envio preenchida (string não vazia).
 * Fallback seguro: se já avançou para Enviado - Parceiro 2, Qualificado ou fase_anterior indica passagem.
 */
export function terrenoChegouAEnviadoParceiro(item: ItemProgressaoAtivaInput): boolean {
  if (item.parceiro_1_data_envio && String(item.parceiro_1_data_envio).trim() !== '') {
    return true
  }
  const f = (item.fase || '').trim().toLowerCase()
  const fa = (item.fase_anterior || '').trim().toLowerCase()
  if (f === 'enviado - parceiro 2' || fa.includes('parceiro 2')) return true
  if (f === 'qualificado' || item.terreno_qualificado === 'Sim' || item.promovido_pipeline_id) {
    return true
  }
  if (item.parceiro_2_data_envio && String(item.parceiro_2_data_envio).trim() !== '') return true
  if (item.parceiro_2_nome && String(item.parceiro_2_nome).trim() !== '') return true
  return false
}

/**
 * Avalia se o terreno chegou à etapa "Enviado - Parceiro 2".
 * Critério: chegou à fase "Enviado - Parceiro 2" (fase atual ou fase anterior)
 * ou possui dados de segundo parceiro preenchidos (parceiro_2_nome, celular ou data_envio).
 */
export function terrenoChegouAEnviadoParceiro2(item: ItemProgressaoAtivaInput): boolean {
  const f = (item.fase || '').trim().toLowerCase()
  const fa = (item.fase_anterior || '').trim().toLowerCase()
  if (f === 'enviado - parceiro 2' || fa.includes('parceiro 2')) {
    return true
  }
  if (item.parceiro_2_nome && String(item.parceiro_2_nome).trim() !== '') {
    return true
  }
  if (item.parceiro_2_celular && String(item.parceiro_2_celular).trim() !== '') {
    return true
  }
  if (item.parceiro_2_data_envio && String(item.parceiro_2_data_envio).trim() !== '') {
    return true
  }
  return false
}

/**
 * Avalia se o terreno é Qualificado.
 * Critério: terreno_qualificado = 'Sim' (case-insensitive) ou fase = 'Qualificado' ou promovido ao Pipeline.
 */
export function terrenoChegouAQualificado(item: ItemProgressaoAtivaInput): boolean {
  if (
    String(item.terreno_qualificado || '')
      .trim()
      .toLowerCase() === 'sim'
  ) {
    return true
  }
  const f = (item.fase || '').trim().toLowerCase()
  if (f === 'qualificado') {
    return true
  }
  if (item.promovido_pipeline_id && String(item.promovido_pipeline_id).trim() !== '') {
    return true
  }
  return false
}

/**
 * Avalia se o terreno é Descartado.
 * Critério: descartado_definitivo = true ou fase = 'Descartado'.
 */
export function terrenoEDescartado(item: ItemProgressaoAtivaInput): boolean {
  return (
    Boolean(item.descartado_definitivo) || (item.fase || '').trim().toLowerCase() === 'descartado'
  )
}

/**
 * Configuração dos 5 degraus do Funil de Progressão da Prospecção Ativa.
 */
export const DEGRAUS_PROGRESSAO_CONFIG: Array<{
  key: DegrauProgressaoAtivaKey
  nome: string
  ordem: number
  descricao: string
  corGradiente: string
  corBarra: string
  badgeCor: string
  isDescarte?: boolean
  pertence: (item: ItemProgressaoAtivaInput) => boolean
}> = [
  {
    key: 'cadastrados',
    nome: 'Cadastrados',
    ordem: 1,
    descricao: 'Todos os terrenos identificados e cadastrados para prospecção ativa no período',
    corGradiente: 'from-[#064e3b] via-[#065F46] to-[#047857]',
    corBarra: '#065F46',
    badgeCor: 'bg-emerald-950 text-white border-emerald-800',
    pertence: () => true, // Todos os cadastrados do coorte
  },
  {
    key: 'enviado_parceiro',
    nome: 'Enviado - Parceiro',
    ordem: 2,
    descricao: 'Terrenos enviados para o primeiro parceiro / corretor responsável',
    corGradiente: 'from-[#065F46] via-[#047857] to-[#059669]',
    corBarra: '#047857',
    badgeCor: 'bg-emerald-900 text-white border-emerald-700',
    pertence: (item) => terrenoChegouAEnviadoParceiro(item),
  },
  {
    key: 'enviado_parceiro_2',
    nome: 'Enviado - Parceiro 2',
    ordem: 3,
    descricao: 'Terrenos que chegaram à fase de segundo parceiro para viabilização',
    corGradiente: 'from-[#047857] via-[#059669] to-[#10B981]',
    corBarra: '#059669',
    badgeCor: 'bg-emerald-800 text-white border-emerald-600',
    pertence: (item) => terrenoChegouAEnviadoParceiro2(item),
  },
  {
    key: 'qualificado',
    nome: 'Qualificado',
    ordem: 4,
    descricao: 'Terrenos qualificados com vocação e viabilidade validadas',
    corGradiente: 'from-[#0d9488] via-[#14b8a6] to-[#2dd4bf]',
    corBarra: '#0d9488',
    badgeCor: 'bg-teal-800 text-white border-teal-600',
    pertence: (item) => terrenoChegouAQualificado(item),
  },
  {
    key: 'descartados',
    nome: 'Descartados',
    ordem: 5,
    descricao: 'Terrenos descartados na Prospecção Ativa com motivo registrado',
    corGradiente: 'from-[#be123c] via-[#e11d48] to-[#f43f5e]',
    corBarra: '#e11d48',
    badgeCor: 'bg-rose-900 text-white border-rose-700',
    isDescarte: true,
    pertence: (item) => terrenoEDescartado(item),
  },
]

/**
 * Calcula o Funil de Progressão para uma lista (filtrada) de terrenos da Prospecção Ativa.
 */
export function calcularFunilProgressaoAtiva<T extends ItemProgressaoAtivaInput>(
  terrenos: T[],
): ProgressaoAtivaResultado<T> {
  const totalCadastrados = terrenos.length
  const descartadosList = terrenos.filter(terrenoEDescartado)
  const totalDescartados = descartadosList.length
  const totalEmAndamento = Math.max(0, totalCadastrados - totalDescartados)

  const pctEmAndamento =
    totalCadastrados > 0
      ? ((totalEmAndamento / totalCadastrados) * 100).toFixed(1).replace('.', ',')
      : '0,0'

  const pctDescartados =
    totalCadastrados > 0
      ? ((totalDescartados / totalCadastrados) * 100).toFixed(1).replace('.', ',')
      : '0,0'

  const degraus: DegrauProgressaoCalculado<T>[] = DEGRAUS_PROGRESSAO_CONFIG.map((config) => {
    const itens = terrenos.filter(config.pertence)
    const count = itens.length
    const pctCadastrados = totalCadastrados > 0 ? Math.round((count / totalCadastrados) * 100) : 0
    const valorTotal = itens.reduce((acc, t) => acc + (Number(t.valor_terreno) || 0), 0)

    return {
      key: config.key,
      nome: config.nome,
      ordem: config.ordem,
      descricao: config.descricao,
      count,
      pctCadastrados,
      valorTotal,
      itens,
      corGradiente: config.corGradiente,
      corBarra: config.corBarra,
      badgeCor: config.badgeCor,
      isDescarte: config.isDescarte,
    }
  })

  return {
    totalCadastrados,
    totalEmAndamento,
    totalDescartados,
    pctEmAndamento,
    pctDescartados,
    degraus,
  }
}

/**
 * Classifica um terreno da Prospecção Ativa na etapa do funil correspondente,
 * incluindo o degrau 'Descartados'.
 * Retorna null se não pertencer ao funil.
 */
export function classificarEtapaFunilProspeccaoAtiva(
  item: ItemFunilAtivaInput,
): EtapaFunilAtivaKey | null {
  const fase = (item.fase || '').trim()
  const isDesc = fase === 'Descartado' || fase === 'Descarte (Enviado)'

  if (isDesc) {
    return 'Descartados'
  }

  const naColunaQualificado = fase === 'Qualificado'
  const promovido = Boolean(item.promovido_pipeline_id)
  const historicoArr = Array.isArray(item.historico_reciclagem)
    ? (item.historico_reciclagem as Array<{ acao?: string }>)
    : []
  const recuperadoQualif =
    Boolean(item.passou_reciclagem) &&
    historicoArr.some((h) => h && typeof h === 'object' && h.acao === 'qualificar')

  if (naColunaQualificado || promovido || recuperadoQualif) {
    return 'Qualificados'
  }

  // Demais fases ativas: "Terreno Mapeado", "Enviado - Parceiro", "Enviado - Parceiro 2", etc.
  return 'Recebidos'
}

/**
 * Calcula os totais do funil para itens da Prospecção Ativa, incluindo os descartados.
 * Degraus existentes contam apenas ativos (Recebidos e Qualificados).
 * Degrau Descartados conta os registros descartados.
 * Total de referência = ativos + descartados.
 */
export function calcularFunilProspeccaoAtiva(itens: ItemFunilAtivaInput[]): FunilAtivaResultado {
  let recebidos = 0
  let qualificados = 0
  let descartados = 0

  itens.forEach((item) => {
    const etapa = classificarEtapaFunilProspeccaoAtiva(item)
    if (etapa === 'Recebidos') recebidos += 1
    else if (etapa === 'Qualificados') qualificados += 1
    else if (etapa === 'Descartados') descartados += 1
  })

  const totalAtivos = recebidos + qualificados
  const totalReferencia = totalAtivos + descartados

  return {
    recebidos,
    qualificados,
    descartados,
    totalReferencia,
    totalAtivos,
  }
}

export interface PontoEvolucaoMultiAno {
  mes: string // Jan, Fev, ...
  mesNum: string // "01", "02", ...
  [metricKey: string]: string | number
}

/**
 * Agrega terrenos por mês (Jan a Dez) para uma lista de anos selecionados.
 *
 * Regras mantidas conforme especificação:
 * - Entradas: por mês da data de criação gravada do terreno (created).
 * - Fechamentos: terrenos com fase "Negócio Fechado" ou fechados identificados,
 *   contados no ano filtrado por ano_fechamento, e o ponto posicionado no mês
 *   da data de criação (created) gravada da planilha (com fallback para Jan/idx=0).
 * - Descartes: REMOVIDOS deste gráfico conforme solicitação do usuário.
 *
 * Cada linha do array retornado (um item por mês) contém propriedades dinâmicas:
 * - entradas_<ano>: número de terrenos criados naquele mês e ano
 * - fechados_<ano>: número de negócios fechados do ano com criação naquele mês
 */
export function calcularEvolucaoMultiAno(
  terrenos: Terreno[],
  anosSelecionados: string[],
): PontoEvolucaoMultiAno[] {
  return MESES_NOMES_ABREV.map((mesNome, idx) => {
    const mesNum = (idx + 1).toString().padStart(2, '0')
    const ponto: PontoEvolucaoMultiAno = {
      mes: mesNome,
      mesNum,
    }

    for (const ano of anosSelecionados) {
      // 1. Entradas: filtradas pela data de criação (created) no ano selecionado
      const criadosNoMes = terrenos.filter((t) => {
        const dataCadastro = dataCadastroDoTerreno(t)
        if (!dataCadastro) return false
        const d = new Date(dataCadastro)
        if (isNaN(d.getTime())) return false
        const matchAno = d.getFullYear().toString() === ano
        return matchAno && (d.getMonth() + 1).toString().padStart(2, '0') === mesNum
      })

      // 2. Fechamentos: ano filtrado por ano_fechamento; mês posicionado pela data de criação (created)
      const fechadosNoMes = terrenos.filter((t) => {
        const isFechado =
          (t.fase || '').toLowerCase().includes('fechado') ||
          (t.ano_fechamento && Number(t.ano_fechamento) > 0)
        if (!isFechado) return false

        if (t.ano_fechamento && Number(t.ano_fechamento) > 0) {
          if (String(t.ano_fechamento) !== ano) return false
          const dataRef = dataCadastroDoTerreno(t)
          if (dataRef) {
            const d = new Date(dataRef)
            if (!isNaN(d.getTime())) {
              return (d.getMonth() + 1).toString().padStart(2, '0') === mesNum
            }
          }
          return idx === 0
        }
        return false
      })

      ponto[`entradas_${ano}`] = criadosNoMes.length
      ponto[`fechados_${ano}`] = fechadosNoMes.length
    }

    return ponto
  })
}
