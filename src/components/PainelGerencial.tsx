import { useMemo, useState } from 'react'
import {
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  Legend,
} from 'recharts'
import { Calendar, Filter, TrendingUp, CheckCircle2, ChevronDown } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Checkbox } from '@/components/ui/checkbox'
import { cn, formatCurrencyBRL } from '@/lib/utils'
import { FASES_ATIVAS, type HistoricoFase, type Terreno } from '@/types/terreno'
import {
  matchPipelinePhaseCards,
  terrenoPertenceAoPeriodo,
  extrairAnosDisponiveis,
  calcularEvolucaoMultiAno,
} from '@/lib/pipelineRelatorio'
import { FunilTerrenosHorizontal } from '@/components/FunilTerrenosHorizontal'

const MESES = [
  { value: 'all', label: 'Todos os meses' },
  { value: '01', label: 'Janeiro' },
  { value: '02', label: 'Fevereiro' },
  { value: '03', label: 'Março' },
  { value: '04', label: 'Abril' },
  { value: '05', label: 'Maio' },
  { value: '06', label: 'Junho' },
  { value: '07', label: 'Julho' },
  { value: '08', label: 'Agosto' },
  { value: '09', label: 'Setembro' },
  { value: '10', label: 'Outubro' },
  { value: '11', label: 'Novembro' },
  { value: '12', label: 'Dezembro' },
]

// Cores temáticas para cada card/coluna do Pipeline (mesma ordem do Kanban)
const CORES_FASES_PIPELINE: Record<
  string,
  { bg: string; border: string; text: string; hex: string }
> = {
  Recebimento: {
    bg: 'bg-emerald-50',
    border: 'border-emerald-300',
    text: 'text-emerald-800',
    hex: '#047857',
  },
  'Pré-Qualificação': {
    bg: 'bg-teal-50',
    border: 'border-teal-300',
    text: 'text-teal-800',
    hex: '#0d9488',
  },
  Qualificação: {
    bg: 'bg-cyan-50',
    border: 'border-cyan-300',
    text: 'text-cyan-800',
    hex: '#0891b2',
  },
  'Estudo de Implantação': {
    bg: 'bg-sky-50',
    border: 'border-sky-300',
    text: 'text-sky-800',
    hex: '#0284c7',
  },
  'Estudo de Massa': {
    bg: 'bg-blue-50',
    border: 'border-blue-300',
    text: 'text-blue-800',
    hex: '#2563eb',
  },
  Proposta: {
    bg: 'bg-indigo-50',
    border: 'border-indigo-300',
    text: 'text-indigo-800',
    hex: '#4f46e5',
  },
  Contrato: {
    bg: 'bg-violet-50',
    border: 'border-violet-300',
    text: 'text-violet-800',
    hex: '#7c3aed',
  },
  'Negócio Fechado': {
    bg: 'bg-emerald-100',
    border: 'border-emerald-500',
    text: 'text-emerald-900',
    hex: '#059669',
  },
}

export interface PainelGerencialProps {
  terrenos: Terreno[]
  historicos: HistoricoFase[]
  selectedAno: string
  setSelectedAno: (ano: string) => void
  selectedMes: string
  setSelectedMes: (mes: string) => void
  onSelectTerreno?: (terreno: Terreno) => void
  extraFilterControl?: React.ReactNode
}

export function PainelGerencial({
  terrenos,
  historicos,
  selectedAno,
  setSelectedAno,
  selectedMes,
  setSelectedMes,
  onSelectTerreno,
  extraFilterControl,
}: PainelGerencialProps) {
  const [fasePipelineDetalhe, setFasePipelineDetalhe] = useState<string | null>(null)

  // 1. Extração dinâmica de anos disponíveis a partir dos dados (inclui created, ano_fechamento e data_descarte)
  const anosDisponiveis = useMemo(() => {
    return extrairAnosDisponiveis(terrenos)
  }, [terrenos])

  // Anos selecionados para o comparativo de evolução temporal
  // Padrão ao carregar: os dois anos mais recentes com dados (ex.: 2025 e 2026)
  const [anosComparativo, setAnosComparativo] = useState<string[]>(() => {
    if (anosDisponiveis.length >= 2) {
      return [anosDisponiveis[1], anosDisponiveis[0]] // Ex: ['2025', '2026'] (ordem cronológica crescente)
    }
    if (anosDisponiveis.length === 1) {
      return [anosDisponiveis[0]]
    }
    const currentYear = new Date().getFullYear().toString()
    return [(Number(currentYear) - 1).toString(), currentYear]
  })

  // Sincroniza o default se a lista de anos for carregada/atualizada posteriormente e não houver seleção válida
  useMemo(() => {
    if (anosDisponiveis.length > 0) {
      const validos = anosComparativo.filter((a) => anosDisponiveis.includes(a))
      if (validos.length === 0) {
        if (anosDisponiveis.length >= 2) {
          setAnosComparativo([anosDisponiveis[1], anosDisponiveis[0]])
        } else {
          setAnosComparativo([anosDisponiveis[0]])
        }
      }
    }
  }, [anosDisponiveis, anosComparativo])

  // 2. Terrenos filtrados pelo período (mês e ano selecionados)
  // Respeita created para a maioria dos terrenos e ano_fechamento para Negócio Fechado
  const terrenosNoPeriodo = useMemo(() => {
    return terrenos.filter((t) => terrenoPertenceAoPeriodo(t, selectedAno, selectedMes))
  }, [terrenos, selectedAno, selectedMes])

  // 3. Distribuição por todas as fases do funil do Pipeline (mesma nomenclatura e ordem do Kanban)
  const pipelineFasesData = useMemo(() => {
    return FASES_ATIVAS.map((fase) => {
      const cards = matchPipelinePhaseCards(fase, terrenosNoPeriodo)
      const valorTotal = cards.reduce((sum, t) => sum + Number(t.preco || 0), 0)
      const areaTotal = cards.reduce((sum, t) => sum + Number(t.area_m2 || 0), 0)
      const visual = CORES_FASES_PIPELINE[fase] || {
        bg: 'bg-slate-50',
        border: 'border-slate-300',
        text: 'text-slate-800',
        hex: '#059669',
      }
      return {
        fase,
        qtd: cards.length,
        valorTotal,
        areaTotal,
        cards,
        visual,
      }
    })
  }, [terrenosNoPeriodo])

  // Terrenos da fase do Pipeline selecionada para detalhamento
  const terrenosFaseDetalhe = useMemo(() => {
    if (!fasePipelineDetalhe) return []
    const faseObj = pipelineFasesData.find((f) => f.fase === fasePipelineDetalhe)
    return faseObj ? faseObj.cards : []
  }, [fasePipelineDetalhe, pipelineFasesData])

  // 4. Comparativo Temporal Multi-Ano (Entradas e Fechamentos)
  // Anos selecionados ordenados de forma crescente para exibição coerente (ex: 2025, 2026)
  const anosComparativoOrdenados = useMemo(() => {
    return [...anosComparativo].sort((a, b) => Number(a) - Number(b))
  }, [anosComparativo])

  // Alterna a seleção de um ano específico
  const toggleAnoComparativo = (ano: string) => {
    setAnosComparativo((prev) => {
      if (prev.includes(ano)) {
        // Não permite desselecionar todos; mantém ao menos 1 ano selecionado
        if (prev.length <= 1) return prev
        return prev.filter((a) => a !== ano)
      }
      return [...prev, ano]
    })
  }

  // Título dinâmico do gráfico de evolução:
  // Ex: "Comparativo de Entradas e Fechamentos (2025 × 2026)" ou "(2026)" se um único ano
  const tituloGraficoEvolucao = useMemo(() => {
    if (anosComparativoOrdenados.length === 0) {
      return 'Evolução de Entradas e Fechamentos'
    }
    if (anosComparativoOrdenados.length === 1) {
      return `Evolução de Entradas e Fechamentos (${anosComparativoOrdenados[0]})`
    }
    return `Comparativo de Entradas e Fechamentos (${anosComparativoOrdenados.join(' × ')})`
  }, [anosComparativoOrdenados])

  // Dados agregados mês a mês (Jan-Dez) para as séries dos anos selecionados
  const evolucaoMultiAnoData = useMemo(() => {
    return calcularEvolucaoMultiAno(terrenos, anosComparativoOrdenados)
  }, [terrenos, anosComparativoOrdenados])

  // Paleta de estilos e cores por índice/posição do ano selecionado:
  // - Entradas: tons de verde / esmeralda (do mais escuro ao mais vibrante)
  // - Fechamentos: tons de âmbar / laranja / ouro (com variação de intensidade e traçado)
  const estilosSeriesPorAno = useMemo(() => {
    // Paleta de verdes para Entradas
    const coresEntradas = ['#047857', '#059669', '#10B981', '#34D399', '#064E3B']
    // Paleta de âmbar/laranja para Fechamentos
    const coresFechados = ['#D97706', '#EA580C', '#F59E0B', '#B45309', '#C2410C']
    // Traçados para diferenciar caso haja múltiplos anos
    const dashArrays = [undefined, '4 3', '2 2', '6 3']

    return anosComparativoOrdenados.map((ano, index) => {
      const entradaCor = coresEntradas[index % coresEntradas.length]
      const fechadoCor = coresFechados[index % coresFechados.length]
      const dash = dashArrays[index % dashArrays.length]

      return {
        ano,
        entradaKey: `entradas_${ano}`,
        fechadoKey: `fechados_${ano}`,
        entradaLabel: `Entradas ${ano}`,
        fechadoLabel: `Fechados ${ano}`,
        entradaCor,
        fechadoCor,
        strokeDasharray: dash,
      }
    })
  }, [anosComparativoOrdenados])

  const mesLabel =
    selectedMes === 'all'
      ? 'Todo o ano'
      : MESES.find((m) => m.value === selectedMes)?.label || selectedMes

  // Rótulo compacto para o botão de anos selecionados
  const rotuloAnosSelecionados = useMemo(() => {
    if (anosComparativoOrdenados.length === 0) {
      return 'Selecionar anos'
    }
    if (anosComparativoOrdenados.length <= 2) {
      return anosComparativoOrdenados.join(', ')
    }
    return `${anosComparativoOrdenados.length} anos selecionados`
  }, [anosComparativoOrdenados])

  return (
    <div className="space-y-6">
      {/* 1. DISTRIBUIÇÃO DO PIPELINE POR FASES + CONTROLE "FILTRAR PERÍODO" NO TOPO */}
      <Card className="border-emerald-200 bg-gradient-to-b from-white via-emerald-50/20 to-white shadow-sm overflow-hidden">
        {/* BARRA SUPERIOR DE FILTRO DO PERÍODO */}
        <div className="border-b border-emerald-100/80 bg-white/90 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 p-1.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900 px-2">
              <Filter className="size-3.5 text-emerald-700" />
              <span>Filtrar Período:</span>
            </div>

            {/* Select Mês */}
            <Select value={selectedMes} onValueChange={setSelectedMes}>
              <SelectTrigger className="h-8 w-[140px] bg-white text-xs border-emerald-300 font-medium text-slate-800 focus:ring-emerald-500">
                <Calendar className="mr-1.5 size-3 text-emerald-700" />
                <SelectValue placeholder="Mês" />
              </SelectTrigger>
              <SelectContent>
                {MESES.map((m) => (
                  <SelectItem key={m.value} value={m.value} className="text-xs">
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Select Ano */}
            <Select value={selectedAno} onValueChange={setSelectedAno}>
              <SelectTrigger className="h-8 w-[105px] bg-white text-xs border-emerald-300 font-medium text-slate-800 focus:ring-emerald-500">
                <SelectValue placeholder="Ano" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="text-xs">
                  Todos os anos
                </SelectItem>
                {anosDisponiveis.map((ano) => (
                  <SelectItem key={ano} value={ano} className="text-xs">
                    {ano}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {(selectedMes !== 'all' || selectedAno !== 'all') && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedMes('all')
                  setSelectedAno('all')
                }}
                className="h-8 px-2 text-xs text-emerald-800 hover:text-emerald-950 hover:bg-emerald-100"
              >
                Limpar
              </Button>
            )}

            {extraFilterControl}
          </div>
        </div>

        <CardContent className="p-4 md:p-6 space-y-6">
          {/* SEÇÃO: VISÃO DO PIPELINE ATUAL (DISTRIBUIÇÃO DO PIPELINE POR FASES) */}
          <section className="space-y-6">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <span className="size-2 rounded-full bg-emerald-700" />
                    Distribuição do Pipeline por Fases (Funil Completo)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Cards ordenados exatamente conforme as colunas ativas do Kanban. Clique em um
                    card para listar os terrenos daquela fase.
                  </p>
                </div>
                {fasePipelineDetalhe && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setFasePipelineDetalhe(null)}
                    className="text-xs text-slate-500 hover:text-slate-800 h-7"
                  >
                    Limpar seleção
                  </Button>
                )}
              </div>

              {/* GRID DE CARDS DO PIPELINE (SEGUINDO A ORDEM E NOMENCLATURA DAS COLUNAS DO KANBAN) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
                {pipelineFasesData.map((faseItem, idx) => {
                  const isSelected = fasePipelineDetalhe === faseItem.fase
                  return (
                    <div
                      key={faseItem.fase}
                      onClick={() => setFasePipelineDetalhe(isSelected ? null : faseItem.fase)}
                      className={cn(
                        'cursor-pointer rounded-xl border p-3 transition-all flex flex-col justify-between select-none relative group',
                        faseItem.visual.bg,
                        isSelected
                          ? 'border-emerald-600 ring-2 ring-emerald-500 shadow-sm'
                          : `${faseItem.visual.border} hover:shadow-xs hover:border-emerald-400`,
                      )}
                    >
                      <div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                          <span className="font-bold text-slate-400">#{idx + 1}</span>
                        </div>
                        <h4
                          className={cn(
                            'font-bold text-xs mt-1.5 line-clamp-2 leading-tight',
                            faseItem.visual.text,
                          )}
                          title={faseItem.fase}
                        >
                          {faseItem.fase}
                        </h4>
                      </div>

                      <div className="mt-3 pt-2 border-t border-slate-200/60">
                        <div className="text-xl font-black text-slate-900">{faseItem.qtd}</div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* LISTAGEM DOS TERRENOS DA FASE SELECIONADA NO PIPELINE */}
            {fasePipelineDetalhe && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50/30 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-sm text-emerald-950 flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-emerald-700" />
                      Terrenos na fase: {fasePipelineDetalhe} ({terrenosFaseDetalhe.length}{' '}
                      oportunidades)
                    </h4>
                    <p className="text-xs text-slate-600">
                      {mesLabel} {selectedAno !== 'all' ? `de ${selectedAno}` : ''} • Volume total:{' '}
                      <strong>
                        {formatCurrencyBRL(
                          terrenosFaseDetalhe.reduce((s, t) => s + Number(t.preco || 0), 0),
                        )}
                      </strong>
                    </p>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setFasePipelineDetalhe(null)}
                    className="text-xs text-slate-500 hover:text-slate-800"
                  >
                    Fechar
                  </Button>
                </div>

                {terrenosFaseDetalhe.length > 0 ? (
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {terrenosFaseDetalhe.map((t) => (
                      <div
                        key={t.id}
                        onClick={() => onSelectTerreno?.(t)}
                        className="group cursor-pointer rounded-lg border border-emerald-100 bg-white p-3 shadow-2xs hover:border-emerald-400 hover:shadow-xs transition-all"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h5 className="font-semibold text-xs text-slate-900 line-clamp-1 group-hover:text-emerald-800">
                            {t.titulo}
                          </h5>
                          <Badge
                            variant="outline"
                            className="text-[9px] shrink-0 border-emerald-200 text-emerald-800 bg-emerald-50"
                          >
                            {t.fase}
                          </Badge>
                        </div>
                        <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between">
                          <span>
                            {t.cidade || 'PR'} •{' '}
                            {t.area_m2 ? `${Number(t.area_m2).toLocaleString('pt-BR')} m²` : '—'}
                          </span>
                          <span className="font-bold text-slate-800">
                            {t.preco ? formatCurrencyBRL(t.preco) : '—'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 py-3 text-center">
                    Nenhum terreno encontrado nesta fase no período selecionado.
                  </p>
                )}
              </div>
            )}
          </section>
        </CardContent>
      </Card>

      {/* 2. CARD "FUNIL DE TERRENOS" (HORIZONTAL COM 8 DEGRAUS, RÉPLICA DA IMAGEM DE REFERÊNCIA) */}
      <FunilTerrenosHorizontal terrenos={terrenos} onSelectTerreno={onSelectTerreno} />

      {/* 3. GRÁFICO "COMPARATIVO DE ENTRADAS E FECHAMENTOS" */}
      <Card className="border-emerald-200 bg-gradient-to-b from-white via-emerald-50/20 to-white shadow-sm overflow-hidden">
        <CardContent className="p-4 md:p-6 space-y-4">
          <section className="space-y-4">
            {/* Comparativo de Evolução Temporal Multi-Ano (Entradas e Fechamentos) */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <TrendingUp className="size-4 text-emerald-700" />
                    {tituloGraficoEvolucao}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Comparativo mensal entre anos do volume de novos terrenos cadastrados e negócios
                    fechados
                  </p>
                </div>

                {/* Seletor MÚLTIPLO compacto em caixa de rolagem para o Comparativo de Anos */}
                <div className="flex items-center gap-2">
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 px-3 text-xs font-medium border-emerald-300 bg-white text-slate-800 hover:bg-emerald-50/50 hover:text-emerald-950 focus:ring-emerald-500 shadow-2xs gap-1.5 justify-between min-w-[155px]"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <Calendar className="size-3.5 text-emerald-700 shrink-0" />
                          <span className="font-semibold text-emerald-950">
                            {rotuloAnosSelecionados}
                          </span>
                        </span>
                        <ChevronDown className="size-3.5 text-slate-500 shrink-0 opacity-70" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="end" className="w-56 p-0 shadow-lg border-emerald-200">
                      <div className="p-2 border-b border-slate-100 bg-emerald-50/40 flex items-center justify-between">
                        <span className="text-[11px] font-bold text-emerald-950 uppercase tracking-wider">
                          Anos para Comparar
                        </span>
                        <Badge
                          variant="secondary"
                          className="text-[10px] bg-white border-emerald-200 text-emerald-800 font-semibold px-1.5 py-0"
                        >
                          {anosComparativoOrdenados.length} selecionado
                          {anosComparativoOrdenados.length > 1 ? 's' : ''}
                        </Badge>
                      </div>

                      <ScrollArea className="max-h-56 p-1.5">
                        <div className="space-y-0.5">
                          {anosDisponiveis.map((ano) => {
                            const isChecked = anosComparativo.includes(ano)
                            const isOnlyOne = isChecked && anosComparativo.length <= 1
                            return (
                              <div
                                key={ano}
                                onClick={() => toggleAnoComparativo(ano)}
                                className={cn(
                                  'flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs cursor-pointer select-none transition-colors',
                                  isChecked
                                    ? 'bg-emerald-50 text-emerald-950 font-medium'
                                    : 'text-slate-700 hover:bg-slate-100/80',
                                  isOnlyOne && 'cursor-default opacity-80',
                                )}
                              >
                                <div className="flex items-center gap-2">
                                  <Checkbox
                                    checked={isChecked}
                                    disabled={isOnlyOne}
                                    className="data-[state=checked]:bg-emerald-700 data-[state=checked]:border-emerald-700 size-4 pointer-events-none"
                                  />
                                  <span>{ano}</span>
                                </div>
                                {isChecked && (
                                  <span className="text-[10px] text-emerald-700 font-bold">
                                    Ativo
                                  </span>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      </ScrollArea>

                      <div className="p-2 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between text-[11px] text-slate-500">
                        <span className="text-[10px]">Mínimo de 1 ano</span>
                        {anosComparativo.length < anosDisponiveis.length && (
                          <button
                            type="button"
                            onClick={() => setAnosComparativo([...anosDisponiveis])}
                            className="text-[10px] font-semibold text-emerald-700 hover:text-emerald-900 hover:underline"
                          >
                            Marcar todos
                          </button>
                        )}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              <div className="min-h-[260px] h-[280px] w-full bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={evolucaoMultiAnoData}
                    margin={{ top: 12, right: 24, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                    <XAxis dataKey="mes" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload || !payload.length) return null
                        return (
                          <div className="rounded-lg border border-slate-700 bg-slate-900/95 p-3 text-white shadow-xl backdrop-blur-xs text-xs space-y-2">
                            <div className="font-bold border-b border-slate-700 pb-1 text-slate-200">
                              Mês de {label}
                            </div>
                            <div className="space-y-1.5">
                              {anosComparativoOrdenados.map((ano) => {
                                const entradaVal =
                                  payload.find((p) => p.dataKey === `entradas_${ano}`)?.value ?? 0
                                const fechadoVal =
                                  payload.find((p) => p.dataKey === `fechados_${ano}`)?.value ?? 0
                                return (
                                  <div
                                    key={ano}
                                    className="flex items-center justify-between gap-4 py-0.5 border-b border-slate-800 last:border-0"
                                  >
                                    <span className="font-semibold text-slate-300">{ano}:</span>
                                    <div className="flex items-center gap-3 text-[11px]">
                                      <span className="flex items-center gap-1 text-emerald-400 font-medium">
                                        <span className="size-2 rounded-full bg-emerald-400 inline-block" />
                                        Entradas:{' '}
                                        <strong className="text-white">{Number(entradaVal)}</strong>
                                      </span>
                                      <span className="flex items-center gap-1 text-amber-400 font-medium">
                                        <span className="size-2 rounded-full bg-amber-400 inline-block" />
                                        Fechados:{' '}
                                        <strong className="text-white">{Number(fechadoVal)}</strong>
                                      </span>
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        )
                      }}
                    />
                    <Legend
                      verticalAlign="top"
                      height={36}
                      iconType="plainline"
                      wrapperStyle={{ fontSize: '11px', paddingTop: '0px' }}
                    />
                    {/* Séries dinâmicas por ano selecionado: Entradas e Fechamentos */}
                    {estilosSeriesPorAno.map((item) => (
                      <Line
                        key={item.entradaKey}
                        type="monotone"
                        dataKey={item.entradaKey}
                        name={item.entradaLabel}
                        stroke={item.entradaCor}
                        strokeWidth={2.5}
                        strokeDasharray={item.strokeDasharray}
                        dot={{ r: 3.5, fill: item.entradaCor }}
                        activeDot={{ r: 5.5 }}
                      />
                    ))}
                    {estilosSeriesPorAno.map((item) => (
                      <Line
                        key={item.fechadoKey}
                        type="monotone"
                        dataKey={item.fechadoKey}
                        name={item.fechadoLabel}
                        stroke={item.fechadoCor}
                        strokeWidth={2}
                        strokeDasharray={item.strokeDasharray}
                        dot={{ r: 3.5, fill: item.fechadoCor }}
                        activeDot={{ r: 5.5 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>
        </CardContent>
      </Card>
    </div>
  )
}
