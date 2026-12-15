/**
 * Funil de movimentação do período: quais terrenos ENTRARAM em cada etapa,
 * separando o que é novo (cadastrado no período) do que já existia e
 * avançou ou retornou na esteira.
 *
 * Fonte: historico_fases (cada mudança de fase vira um registro, por trigger no banco)
 * + data de cadastro do terreno (data_cadastro, senão created).
 */
import { FASES_ATIVAS, isFaseDescarte, type HistoricoFase, type Terreno } from '@/types/terreno'
import { dataCadastroDoTerreno } from '@/lib/pipelineRelatorio'

export const ETAPA_DESCARTADOS = 'Descartados'
export const ETAPAS_MOVIMENTACAO: string[] = [...FASES_ATIVAS, ETAPA_DESCARTADOS]

export type TipoMovimentacao = 'novo' | 'avancou' | 'retornou'

export interface PeriodoMovimentacao {
  anos: string[]
  meses: string[]
}

export interface ItemMovimentacao {
  terreno: Terreno
  tipo: TipoMovimentacao
  de: string
  para: string
  data: string
}

export interface EtapaMovimentacao {
  etapa: string
  itens: ItemMovimentacao[]
  novos: number
  avancaram: number
  retornaram: number
  total: number
}

export interface ResultadoMovimentacao {
  etapas: EtapaMovimentacao[]
  totalNovos: number
  totalAvancaram: number
  totalRetornaram: number
  totalDescartados: number
  movimentacoesNoPeriodo: number
  /** Cadastrados no período sem nenhum registro de movimentação (histórico anterior à migração) */
  novosSemHistorico: number
}

/** Converte a fase gravada na etapa do funil (descartes viram "Descartados") */
export function etapaDaFase(fase: string | null | undefined): string | null {
  const f = (fase || '').trim()
  if (!f) return null
  if (isFaseDescarte(f)) return ETAPA_DESCARTADOS
  if (f === 'Estudo de Massa') return 'Estudo de Implantação' // coluna removida
  return (FASES_ATIVAS as readonly string[]).includes(f) ? f : null
}

/** Mês/ano no fuso de Brasília (a data gravada é UTC) */
function anoMes(data: string | null | undefined): { ano: string; mes: string } | null {
  if (!data) return null
  const d = new Date(data)
  if (Number.isNaN(d.getTime())) return null
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(d)
  return {
    ano: partes.find((p) => p.type === 'year')?.value || '',
    mes: partes.find((p) => p.type === 'month')?.value || '',
  }
}

export function noPeriodo(data: string | null | undefined, p: PeriodoMovimentacao): boolean {
  const am = anoMes(data)
  if (!am) return false
  if (p.anos.length > 0 && !p.anos.includes(am.ano)) return false
  if (p.meses.length > 0 && !p.meses.includes(am.mes)) return false
  return true
}

/** Sem ano/mês escolhido no filtro, a visão usa o mês atual */
export function periodoOuMesAtual(p: PeriodoMovimentacao, agora = new Date()): PeriodoMovimentacao {
  if (p.anos.length > 0 || p.meses.length > 0) return p
  const am = anoMes(agora.toISOString())!
  return { anos: [am.ano], meses: [am.mes] }
}

export function calcularFunilMovimentacao(
  terrenos: Terreno[],
  historicos: HistoricoFase[],
  periodo: PeriodoMovimentacao,
  /** Primeira etapa do funil (ex.: 'Pré-Qualificação'): entradas antes dela não contam */
  aPartirDe?: string,
): ResultadoMovimentacao {
  const porId = new Map(terrenos.map((t) => [t.id, t]))
  const ordem = new Map(ETAPAS_MOVIMENTACAO.map((e, i) => [e, i]))
  const inicio = aPartirDe ? (ordem.get(aPartirDe) ?? 0) : 0
  const indice = (etapa: string | null) => (etapa ? (ordem.get(etapa) ?? -1) : -1)
  // etapa conta se estiver a partir da inicial; descarte conta se saiu de uma etapa contada
  const contaEntrada = (de: string | null, para: string) =>
    para === ETAPA_DESCARTADOS ? !aPartirDe || indice(de) >= inicio : indice(para) >= inicio
  const etapasDoFunil = ETAPAS_MOVIMENTACAO.filter(
    (e) => e === ETAPA_DESCARTADOS || indice(e) >= inicio,
  )
  const ehNovo = (t: Terreno) => noPeriodo(dataCadastroDoTerreno(t), periodo)

  // última entrada de cada terreno em cada etapa dentro do período
  const entradas = new Map<string, Map<string, ItemMovimentacao>>()
  const registrar = (item: ItemMovimentacao) => {
    const porTerreno = entradas.get(item.para) || new Map<string, ItemMovimentacao>()
    const anterior = porTerreno.get(item.terreno.id)
    if (!anterior || anterior.data < item.data) porTerreno.set(item.terreno.id, item)
    entradas.set(item.para, porTerreno)
  }

  const comHistoricoNoPeriodo = new Set<string>()
  let movimentacoesNoPeriodo = 0

  for (const h of historicos) {
    const t = porId.get(h.terreno)
    if (!t || !noPeriodo(h.created, periodo)) continue
    const para = etapaDaFase(h.fase_nova)
    if (!para) continue
    const de = etapaDaFase(h.fase_anterior)
    if (de === para || !contaEntrada(de, para)) continue
    movimentacoesNoPeriodo++
    comHistoricoNoPeriodo.add(t.id)

    let tipo: TipoMovimentacao
    if (ehNovo(t)) tipo = 'novo'
    else if (!de) tipo = 'avancou'
    else if (para === ETAPA_DESCARTADOS)
      tipo = 'avancou' // saiu da esteira (contado em Descartados)
    else if (de === ETAPA_DESCARTADOS || (ordem.get(de) ?? 0) > (ordem.get(para) ?? 0))
      tipo = 'retornou'
    else tipo = 'avancou'

    registrar({ terreno: t, tipo, de: de || 'Cadastro', para, data: h.created })
  }

  // Cadastrados no período sem registro de movimentação (histórico anterior à migração):
  // não se sabe por onde passaram, então entram como novos na porta de entrada (Recebimento)
  let novosSemHistorico = 0
  const comAlgumHistorico = new Set(historicos.map((h) => h.terreno))
  for (const t of terrenos) {
    if (comHistoricoNoPeriodo.has(t.id) || !ehNovo(t)) continue
    if (!comAlgumHistorico.has(t.id)) novosSemHistorico++
    if (inicio > 0) continue // funil começa depois de Recebimento: sem histórico, não há o que contar
    registrar({
      terreno: t,
      tipo: 'novo',
      de: 'Cadastro',
      para: FASES_ATIVAS[0],
      data: dataCadastroDoTerreno(t),
    })
  }

  const etapas = etapasDoFunil.map((etapa) => {
    const itens = [...(entradas.get(etapa)?.values() || [])].sort((a, b) =>
      b.data.localeCompare(a.data),
    )
    return {
      etapa,
      itens,
      novos: itens.filter((i) => i.tipo === 'novo').length,
      avancaram: itens.filter((i) => i.tipo === 'avancou').length,
      retornaram: itens.filter((i) => i.tipo === 'retornou').length,
      total: itens.length,
    }
  })

  const novosIds = new Set<string>()
  const avancaramIds = new Set<string>()
  const retornaramIds = new Set<string>()
  for (const e of etapas) {
    if (e.etapa === ETAPA_DESCARTADOS) continue
    for (const i of e.itens) {
      if (i.tipo === 'novo') novosIds.add(i.terreno.id)
      else if (i.tipo === 'avancou') avancaramIds.add(i.terreno.id)
      else retornaramIds.add(i.terreno.id)
    }
  }
  // um terreno novo que também andou conta só como novo
  for (const id of novosIds) {
    avancaramIds.delete(id)
    retornaramIds.delete(id)
  }

  return {
    etapas,
    totalNovos: new Set(
      etapas.flatMap((e) => e.itens.filter((i) => i.tipo === 'novo').map((i) => i.terreno.id)),
    ).size,
    totalAvancaram: avancaramIds.size,
    totalRetornaram: retornaramIds.size,
    totalDescartados: etapas.find((e) => e.etapa === ETAPA_DESCARTADOS)?.total || 0,
    movimentacoesNoPeriodo,
    novosSemHistorico,
  }
}
