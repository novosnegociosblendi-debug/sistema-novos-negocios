import { useMemo, useState, useRef, useEffect } from 'react'
import {
  X,
  Search,
  FilterX,
  ChevronDown,
  Building2,
  Calendar,
  CheckCircle2,
  Check,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn, formatCurrencyBRL } from '@/lib/utils'
import { isFaseDescarte, type Terreno } from '@/types/terreno'
import { FiltroAnoMesMultiplo } from '@/components/FiltroAnoMesMultiplo'
import {
  calcularFunilHorizontal,
  recalcularPercentuaisEtapaAnterior,
  dataCadastroDoTerreno,
  type DegrauFunilHorizontal,
  type EtapaFunilHorizontalKey,
} from '@/lib/pipelineRelatorio'

const MESES_OPCOES = [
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

const ETAPAS_OPCOES: Array<{ id: EtapaFunilHorizontalKey; label: string }> = [
  { id: 'recebimento', label: 'Recebimento' },
  { id: 'pre_qualificacao', label: 'Pré-qualificação' },
  { id: 'qualificacao', label: 'Qualificação' },
  { id: 'visita_terreno', label: 'Visita ao terreno' },
  { id: 'proposta', label: 'Proposta' },
  { id: 'estudo_implantacao', label: 'Estudo de implantação' },
  { id: 'contrato', label: 'Contrato' },
  { id: 'negocio_fechado', label: 'Negócio fechado' },
]

export interface FunilTerrenosHorizontalProps {
  terrenos: Terreno[]
  onSelectTerreno?: (terreno: Terreno) => void
}

export function FunilTerrenosHorizontal({
  terrenos,
  onSelectTerreno,
}: FunilTerrenosHorizontalProps) {
  // 1. Filtros próprios da seção
  const [filtroCidade, setFiltroCidade] = useState<string>('all')
  const [buscaCorretor, setBuscaCorretor] = useState<string>('')
  const [filtroMesCadastro, setFiltroMesCadastro] = useState<string>('all')
  const [anosSelecionados, setAnosSelecionados] = useState<string[]>([])
  const [mesesSelecionados, setMesesSelecionados] = useState<string[]>([])
  const [etapasSelecionadas, setEtapasSelecionadas] = useState<EtapaFunilHorizontalKey[]>([])
  const [dropdownEtapasAberto, setDropdownEtapasAberto] = useState(false)
  const dropdownEtapasRef = useRef<HTMLDivElement>(null)

  // Fecha dropdown ao clicar fora
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownEtapasRef.current && !dropdownEtapasRef.current.contains(event.target as Node)) {
        setDropdownEtapasAberto(false)
      }
    }
    if (dropdownEtapasAberto) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [dropdownEtapasAberto])

  const toggleEtapa = (id: EtapaFunilHorizontalKey) => {
    setEtapasSelecionadas((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  // Estado para abrir a listagem de terrenos em andamento ao clicar no card de métrica
  const [visaoEmAndamentoAberta, setVisaoEmAndamentoAberta] = useState(false)

  // Etapa selecionada para ver a lista de terrenos
  const [etapaSelecionadaId, setEtapaSelecionadaId] = useState<EtapaFunilHorizontalKey | null>(null)

  // Extração única de cidades
  const cidadesDisponiveis = useMemo(() => {
    const setCidades = new Set<string>()
    terrenos.forEach((t) => {
      const c = (t.cidade || '').trim()
      if (c) setCidades.add(c)
    })
    return Array.from(setCidades).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [terrenos])

  // Anos disponíveis para o filtro de período, extraídos da data de cadastro (data_cadastro, fallback created)
  const anosDisponiveisCadastro = useMemo(() => {
    const anos = new Set<string>()
    terrenos.forEach((t) => {
      const dataCadastro = dataCadastroDoTerreno(t)
      if (!dataCadastro) return
      const d = new Date(dataCadastro)
      if (isNaN(d.getTime())) return
      anos.add(d.getFullYear().toString())
    })
    return Array.from(anos).sort((a, b) => Number(b) - Number(a))
  }, [terrenos])

  // Limpar todos os filtros próprios
  const limparFiltros = () => {
    setFiltroCidade('all')
    setBuscaCorretor('')
    setFiltroMesCadastro('all')
    setAnosSelecionados([])
    setMesesSelecionados([])
    setEtapasSelecionadas([])
    setEtapaSelecionadaId(null)
    setVisaoEmAndamentoAberta(false)
  }

  const temFiltroAtivo =
    filtroCidade !== 'all' ||
    buscaCorretor.trim() !== '' ||
    filtroMesCadastro !== 'all' ||
    anosSelecionados.length > 0 ||
    mesesSelecionados.length > 0 ||
    etapasSelecionadas.length > 0

  // Filtragem dos terrenos com base nos filtros da seção
  const terrenosFiltrados = useMemo(() => {
    const buscaNorm = buscaCorretor.trim().toLowerCase()

    return terrenos.filter((t) => {
      // 1. Filtro Cidade
      if (filtroCidade !== 'all') {
        const c = (t.cidade || '').trim().toLowerCase()
        if (c !== filtroCidade.toLowerCase()) return false
      }

      // 2. Filtro Corretor digitável
      if (buscaNorm) {
        const cNome = (t.corretor_nome || '').toLowerCase()
        const cEmp = (t.corretor_empresa || '').toLowerCase()
        if (!cNome.includes(buscaNorm) && !cEmp.includes(buscaNorm)) {
          return false
        }
      }

      // Base temporal: data de cadastro (data_cadastro, fallback created)
      const dataCadastro = dataCadastroDoTerreno(t)
      const dataRef = dataCadastro ? new Date(dataCadastro) : null
      const dataValida = dataRef && !isNaN(dataRef.getTime())

      // 3. Filtro Mês de cadastro
      if (filtroMesCadastro !== 'all') {
        if (!dataValida) return false
        const mesNum = (dataRef.getMonth() + 1).toString().padStart(2, '0')
        if (mesNum !== filtroMesCadastro) return false
      }

      // 4. Período por mês/ano de cadastro (mesmo comportamento do filtro do Pipeline:
      //    múltipla seleção de anos e meses; lista vazia = sem restrição naquela dimensão)
      if (anosSelecionados.length > 0 || mesesSelecionados.length > 0) {
        if (!dataValida) return false
        const anoRef = dataRef.getFullYear().toString()
        const mesRef = (dataRef.getMonth() + 1).toString().padStart(2, '0')
        if (anosSelecionados.length > 0 && !anosSelecionados.includes(anoRef)) return false
        if (mesesSelecionados.length > 0 && !mesesSelecionados.includes(mesRef)) return false
      }

      return true
    })
  }, [
    terrenos,
    filtroCidade,
    buscaCorretor,
    filtroMesCadastro,
    anosSelecionados,
    mesesSelecionados,
  ])

  // Cálculo das métricas e dos 8 degraus horizontais
  const resultado = useMemo(() => {
    return calcularFunilHorizontal(terrenosFiltrados)
  }, [terrenosFiltrados])

  // Degraus visíveis no funil: quando há filtro de etapas selecionadas, exibe apenas os degraus selecionados
  // e recalcula o "% da etapa anterior" para referenciar a etapa imediatamente anterior DENTRO da seleção visível
  const degrausVisiveis = useMemo(() => {
    if (etapasSelecionadas.length === 0) {
      return resultado.degraus
    }
    const set = new Set(etapasSelecionadas)
    const filtrados = resultado.degraus.filter((d) => set.has(d.id))
    return recalcularPercentuaisEtapaAnterior(filtrados)
  }, [resultado.degraus, etapasSelecionadas])

  // Degrau atualmente aberto para exibição dos terrenos
  const degrauSelecionado = useMemo(() => {
    if (!etapaSelecionadaId) return null
    // Se a etapa selecionada não estiver mais entre as visíveis, fecha a lista
    if (etapasSelecionadas.length > 0 && !etapasSelecionadas.includes(etapaSelecionadaId)) {
      return null
    }
    return resultado.degraus.find((d) => d.id === etapaSelecionadaId) || null
  }, [etapaSelecionadaId, resultado, etapasSelecionadas])

  // Encontra o valor máximo entre os degraus para escalar a largura da barra
  const maxTotalDegrau = useMemo(() => {
    if (resultado.degraus.length === 0) return 1
    return Math.max(...resultado.degraus.map((d) => d.total), 1)
  }, [resultado])

  const formatarPercentual = (val: number) => {
    return val.toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })
  }

  return (
    <div className="space-y-5 rounded-2xl bg-[#f5f7f5] p-5 sm:p-7 border border-[#e1e7e1] text-slate-900 shadow-2xs">
      {/* 1. CABEÇALHO DA SEÇÃO */}
      <div className="space-y-1">
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#16271c]">
          Funil de terrenos
        </h2>
        <p className="text-xs sm:text-sm text-[#4b5b4e]">
          {resultado.totalCadastrados.toLocaleString('pt-BR')} terrenos cadastrados entre{' '}
          {resultado.periodoMinimoStr} e {resultado.periodoMaximoStr}, divididos por etapa, cidade,
          corretor e mês de cadastro.
        </p>
      </div>

      {/* 2. FILTROS PRÓPRIOS DA SEÇÃO */}
      <div className="flex flex-wrap items-end gap-3 pt-1">
        {/* Cidade */}
        <div className="space-y-1 min-w-[170px] flex-1 sm:flex-initial">
          <label className="text-[11px] font-medium text-[#5f6f62]">Cidade</label>
          <Select value={filtroCidade} onValueChange={setFiltroCidade}>
            <SelectTrigger className="h-9 bg-white border-[#d2dbd3] text-xs font-medium text-slate-800 shadow-2xs focus:ring-[#1d5c38]">
              <SelectValue placeholder="Todas as cidades" />
            </SelectTrigger>
            <SelectContent className="max-h-64">
              <SelectItem value="all" className="text-xs">
                Todas as cidades
              </SelectItem>
              {cidadesDisponiveis.map((cid) => (
                <SelectItem key={cid} value={cid} className="text-xs">
                  {cid}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Corretor (campo com busca digitável) */}
        <div className="space-y-1 min-w-[190px] flex-1 sm:flex-initial">
          <label className="text-[11px] font-medium text-[#5f6f62]">Corretor</label>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
            <Input
              value={buscaCorretor}
              onChange={(e) => setBuscaCorretor(e.target.value)}
              placeholder="Digite para buscar"
              className="h-9 pl-8 pr-7 bg-white border-[#d2dbd3] text-xs text-slate-800 shadow-2xs focus-visible:ring-[#1d5c38]"
            />
            {buscaCorretor && (
              <button
                type="button"
                onClick={() => setBuscaCorretor('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Mês de cadastro */}
        <div className="space-y-1 min-w-[155px] flex-1 sm:flex-initial">
          <label className="text-[11px] font-medium text-[#5f6f62]">Mês de cadastro</label>
          <Select value={filtroMesCadastro} onValueChange={setFiltroMesCadastro}>
            <SelectTrigger className="h-9 bg-white border-[#d2dbd3] text-xs font-medium text-slate-800 shadow-2xs focus:ring-[#1d5c38]">
              <SelectValue placeholder="Todos os meses" />
            </SelectTrigger>
            <SelectContent>
              {MESES_OPCOES.map((m) => (
                <SelectItem key={m.value} value={m.value} className="text-xs">
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Etapa do funil (Multi-select) */}
        <div
          className="space-y-1 min-w-[185px] flex-1 sm:flex-initial relative"
          ref={dropdownEtapasRef}
        >
          <label className="text-[11px] font-medium text-[#5f6f62]">Etapa do funil</label>
          <button
            type="button"
            onClick={() => setDropdownEtapasAberto((prev) => !prev)}
            className="flex h-9 w-full items-center justify-between rounded-md border border-[#d2dbd3] bg-white px-3 py-2 text-xs font-medium text-slate-800 shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#1d5c38]"
          >
            <span className="truncate pr-1 text-left">
              {etapasSelecionadas.length === 0
                ? 'Todas as etapas'
                : etapasSelecionadas.length === 1
                  ? ETAPAS_OPCOES.find((e) => e.id === etapasSelecionadas[0])?.label
                  : `${etapasSelecionadas.length} etapas selecionadas`}
            </span>
            <ChevronDown
              className={cn(
                'size-4 shrink-0 opacity-50 transition-transform duration-200',
                dropdownEtapasAberto && 'rotate-180',
              )}
            />
          </button>

          {dropdownEtapasAberto && (
            <div className="absolute left-0 top-[calc(100%+4px)] z-50 w-64 rounded-md border border-slate-200 bg-white p-1 text-slate-950 shadow-md">
              <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-100 mb-1">
                <span className="text-[11px] font-semibold text-slate-600">
                  {etapasSelecionadas.length === 0
                    ? 'Nenhuma selecionada'
                    : `${etapasSelecionadas.length} selecionada(s)`}
                </span>
                {etapasSelecionadas.length > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setEtapasSelecionadas([])
                    }}
                    className="text-[11px] text-[#1d5c38] font-medium hover:underline"
                  >
                    Limpar
                  </button>
                )}
              </div>

              <div className="max-h-60 overflow-y-auto space-y-0.5">
                {ETAPAS_OPCOES.map((opcao) => {
                  const isChecked = etapasSelecionadas.includes(opcao.id)
                  return (
                    <button
                      key={opcao.id}
                      type="button"
                      onClick={() => toggleEtapa(opcao.id)}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-sm px-2 py-1.5 text-xs text-left cursor-pointer transition-colors hover:bg-slate-100',
                        isChecked && 'font-semibold text-[#113a23] bg-[#eef5ef]/60',
                      )}
                    >
                      <div
                        className={cn(
                          'flex size-4 shrink-0 items-center justify-center rounded-[3px] border transition-colors',
                          isChecked
                            ? 'border-[#1b5c39] bg-[#1b5c39] text-white'
                            : 'border-slate-300 bg-white',
                        )}
                      >
                        {isChecked && <Check className="size-3 stroke-[3]" />}
                      </div>
                      <span className="truncate">{opcao.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* Período de cadastro por mês/ano (mesmo componente do filtro do Pipeline) */}
        <FiltroAnoMesMultiplo
          className="p-0 border-0 bg-transparent shadow-none"
          titulo="Cadastro:"
          tituloAno="Ano de Cadastro"
          tituloMes="Mês de Cadastro"
          anosDisponiveis={anosDisponiveisCadastro}
          selectedAnos={anosSelecionados}
          onAnosChange={setAnosSelecionados}
          selectedMeses={mesesSelecionados}
          onMesesChange={setMesesSelecionados}
        />

        {/* Botão Limpar filtros */}
        {temFiltroAtivo && (
          <Button
            variant="ghost"
            size="sm"
            onClick={limparFiltros}
            className="h-9 px-3 text-xs font-semibold text-[#1d5c38] hover:text-[#113a23] hover:bg-[#e4ede5] self-end"
          >
            <FilterX className="mr-1.5 size-3.5" />
            Limpar filtros
          </Button>
        )}
      </div>

      {/* 3. CARDS DE MÉTRICAS (4 CARDS) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Card 1: Terrenos cadastrados */}
        <div className="rounded-xl bg-white p-4 border border-[#d9e2da] shadow-2xs">
          <span className="text-xs font-medium text-[#5f6f62] block">Terrenos cadastrados</span>
          <div className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#16271c] tracking-tight">
            {resultado.totalCadastrados.toLocaleString('pt-BR')}
          </div>
          <span className="mt-1 text-[11px] text-[#78887b] block">no filtro atual</span>
        </div>

        {/* Card 2: Em andamento */}
        <div
          onClick={() => {
            setVisaoEmAndamentoAberta((prev) => !prev)
            if (!visaoEmAndamentoAberta) {
              setEtapaSelecionadaId(null)
            }
          }}
          className={cn(
            'rounded-xl p-4 transition-all cursor-pointer select-none border',
            visaoEmAndamentoAberta
              ? 'border-[#1b5c39] bg-[#eef5ef] ring-2 ring-[#1b5c39]/30 shadow-xs'
              : 'border-[#d9e2da] bg-white shadow-2xs hover:border-[#1b5c39] hover:bg-[#fbfcfb]',
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5f6f62] block">Em andamento</span>
            <span
              className={cn(
                'text-[10px] font-semibold px-1.5 py-0.5 rounded transition-colors',
                visaoEmAndamentoAberta ? 'bg-[#1b5c39] text-white' : 'text-[#1b5c39] bg-[#eef5ef]',
              )}
            >
              {visaoEmAndamentoAberta ? 'Fechar lista' : 'Ver terrenos'}
            </span>
          </div>
          <div className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#16271c] tracking-tight">
            {resultado.totalEmAndamento.toLocaleString('pt-BR')}
          </div>
          <span className="mt-1 text-[11px] text-[#78887b] block">
            {formatarPercentual(resultado.pctEmAndamento)}% dos cadastrados
          </span>
        </div>

        {/* Card 3: Negócios fechados */}
        <div className="rounded-xl bg-white p-4 border border-[#d9e2da] shadow-2xs">
          <span className="text-xs font-medium text-[#5f6f62] block">Negócios fechados</span>
          <div className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#16271c] tracking-tight">
            {resultado.totalFechados.toLocaleString('pt-BR')}
          </div>
          <span className="mt-1 text-[11px] text-[#78887b] block">
            {formatarPercentual(resultado.pctFechados)}% dos cadastrados
          </span>
        </div>

        {/* Card 4: Descartados */}
        <div className="rounded-xl bg-white p-4 border border-[#d9e2da] shadow-2xs">
          <span className="text-xs font-medium text-[#5f6f62] block">Descartados</span>
          <div className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#16271c] tracking-tight">
            {resultado.totalDescartados.toLocaleString('pt-BR')}
          </div>
          <span className="mt-1 text-[11px] text-[#78887b] block">
            {formatarPercentual(resultado.pctDescartados)}% dos cadastrados
          </span>
        </div>
      </div>

      {/* LISTAGEM DOS TERRENOS EM ANDAMENTO (ABERTA AO CLICAR NO CARD "EM ANDAMENTO") */}
      {visaoEmAndamentoAberta && (
        <div className="rounded-xl border border-[#1b5c39]/40 bg-[#f4f8f5] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#d8e4db] pb-3">
            <div>
              <h4 className="font-bold text-sm sm:text-base text-[#113a23] flex items-center gap-2">
                <CheckCircle2 className="size-4 text-[#1b5c39]" />
                Terrenos em andamento ({resultado.totalEmAndamento} áreas)
              </h4>
              <p className="text-xs text-[#526355] mt-0.5">
                Oportunidades ativas no funil no filtro atual • Volume total:{' '}
                <strong>
                  {formatCurrencyBRL(
                    resultado.terrenosEmAndamento.reduce((s, t) => s + Number(t.preco || 0), 0),
                  )}
                </strong>
              </p>
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation()
                setVisaoEmAndamentoAberta(false)
              }}
              className="text-xs text-slate-500 hover:text-slate-800 self-start sm:self-auto h-7 px-2"
            >
              Fechar lista
            </Button>
          </div>

          {resultado.terrenosEmAndamento.length > 0 ? (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 max-h-[380px] overflow-y-auto pr-1">
              {resultado.terrenosEmAndamento.map((t) => {
                const isDesc =
                  isFaseDescarte(t.fase) || t.qualificacao_resultado === 'Desqualificado'
                const isFech =
                  (t.fase || '').toLowerCase().includes('fechado') ||
                  Boolean(t.ano_fechamento && Number(t.ano_fechamento) > 0)

                return (
                  <div
                    key={t.id}
                    onClick={(e) => {
                      e.stopPropagation()
                      onSelectTerreno?.(t)
                    }}
                    className="group cursor-pointer rounded-lg border border-[#d9e2da] bg-white p-3 shadow-2xs hover:border-[#1b5c39] hover:shadow-xs transition-all"
                  >
                    <h5
                      className="font-semibold text-xs text-slate-900 line-clamp-2 group-hover:text-[#1b5c39]"
                      title={t.titulo}
                    >
                      {t.titulo}
                    </h5>
                    <div className="mt-1.5">
                      <Badge
                        variant="outline"
                        className={cn(
                          'text-[9px] font-semibold',
                          isFech
                            ? 'border-amber-300 bg-amber-50 text-amber-900'
                            : isDesc
                              ? 'border-slate-300 bg-slate-100 text-slate-700'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-800',
                        )}
                      >
                        {isFech
                          ? `Fechado (${t.ano_fechamento || 'OK'})`
                          : isDesc
                            ? `Desc. (${t.fase_origem_descarte || 'Etapa'})`
                            : t.fase}
                      </Badge>
                    </div>
                    <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between">
                      <span className="truncate pr-1">
                        {t.cidade || 'PR'} • {t.corretor_nome ? t.corretor_nome.split(' ')[0] : '—'}
                      </span>
                      <span className="font-bold text-slate-800 shrink-0">
                        {t.preco ? formatCurrencyBRL(t.preco) : '—'}
                      </span>
                    </div>
                    {t.observacao && (
                      <p
                        className="mt-2 line-clamp-2 rounded-md bg-slate-50 px-2 py-1 text-[10px] leading-4 text-slate-500"
                        title={t.observacao}
                      >
                        {t.observacao}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-500 py-3 text-center">
              Nenhum terreno em andamento encontrado no filtro atual.
            </p>
          )}
        </div>
      )}

      {/* 4. CARD "FUNIL POR ETAPA" */}
      <Card className="rounded-2xl border border-[#d9e2da] bg-white shadow-2xs overflow-hidden">
        <CardContent className="p-5 sm:p-7 space-y-6">
          {/* Título e Texto explicativo do funil */}
          <div className="space-y-1.5">
            <h3 className="text-base sm:text-lg font-bold text-[#16271c]">Funil por etapa</h3>
            <p className="text-xs sm:text-[13px] text-[#5f6f62] leading-relaxed">
              Cada etapa conta os terrenos que chegaram até ela, inclusive os descartados ali. A
              barra mostra para onde eles foram. Clique em Proposta, Contrato ou Negócio fechado
              para ver os terrenos.
            </p>
          </div>

          {/* Legenda colorida */}
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#445447] pt-1 border-t border-[#edf2ed]">
            <div className="flex items-center gap-1.5">
              <span className="size-3 rounded-xs bg-[#124b33]" />
              <span>Avançaram</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="size-3 rounded-xs bg-[#40b190]" />
              <span>Em andamento na etapa</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="size-3 rounded-xs bg-[#d79717]" />
              <span>Fechados</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="size-3 rounded-xs bg-[#8da096]" />
              <span>Descartados na etapa</span>
            </div>
          </div>

          {/* DEGRAUS DO FUNIL (LINHAS FILTRADAS OU AS 8 ORIGINAIS) */}
          <div className="space-y-5 pt-2">
            {degrausVisiveis.length === 0 ? (
              <p className="text-xs text-[#697a6d] py-6 text-center">
                Nenhuma etapa selecionada para exibição.
              </p>
            ) : (
              degrausVisiveis.map((degrau) => {
                const isSelected = etapaSelecionadaId === degrau.id

                // Largura da barra proporcional ao total da etapa em relação ao maior degrau
                const larguraRelativaPct =
                  maxTotalDegrau > 0 ? Math.max(3, (degrau.total / maxTotalDegrau) * 100) : 0

                return (
                  <div
                    key={degrau.id}
                    onClick={() => {
                      setEtapaSelecionadaId(isSelected ? null : degrau.id)
                      if (!isSelected) {
                        setVisaoEmAndamentoAberta(false)
                      }
                    }}
                    className={cn(
                      'group cursor-pointer rounded-xl p-2.5 sm:p-3 transition-all select-none border',
                      isSelected
                        ? 'border-[#1b5c39] bg-[#eef5ef] ring-2 ring-[#1b5c39]/30'
                        : 'border-transparent hover:border-[#d9e2da] hover:bg-[#fbfcfb]',
                    )}
                  >
                    <div className="grid grid-cols-12 gap-3 sm:gap-4 items-center">
                      {/* Nome da etapa */}
                      <div className="col-span-12 sm:col-span-3">
                        <span className="text-xs sm:text-sm font-semibold text-[#192b1f] block leading-tight group-hover:text-[#124b33]">
                          {degrau.nome}
                        </span>
                      </div>

                      {/* Barra horizontal segmentada + detalhe textual */}
                      <div className="col-span-9 sm:col-span-7 space-y-1.5">
                        {/* Trilho cinza claro de fundo */}
                        <div className="h-6 w-full rounded-md bg-[#eaf0eb] p-0.5 overflow-hidden flex items-center">
                          {/* Barra proporcional ao maior degrau */}
                          <div
                            style={{ width: `${larguraRelativaPct}%` }}
                            className="h-full rounded-[4px] overflow-hidden flex transition-all duration-300"
                          >
                            {degrau.ordem === 7 ? (
                              // Negócio Fechado: barra cor amarelo/laranja (#d79717)
                              <div
                                style={{ width: '100%' }}
                                className="h-full bg-[#d79717]"
                                title={`${degrau.fechados} fechados`}
                              />
                            ) : (
                              // Demais etapas: segmentos coloridos proporcionais
                              <>
                                {degrau.avancaram > 0 && (
                                  <div
                                    style={{ width: `${degrau.pctAvancaram}%` }}
                                    className="h-full bg-[#124b33] transition-all"
                                    title={`${degrau.avancaram} avançaram (${formatarPercentual(degrau.pctAvancaram)}%)`}
                                  />
                                )}
                                {degrau.emAndamento > 0 && (
                                  <div
                                    style={{ width: `${degrau.pctEmAndamento}%` }}
                                    className="h-full bg-[#40b190] transition-all"
                                    title={`${degrau.emAndamento} em andamento (${formatarPercentual(degrau.pctEmAndamento)}%)`}
                                  />
                                )}
                                {degrau.fechados > 0 && (
                                  <div
                                    style={{ width: `${degrau.pctFechados}%` }}
                                    className="h-full bg-[#d79717] transition-all"
                                    title={`${degrau.fechados} fechados (${formatarPercentual(degrau.pctFechados)}%)`}
                                  />
                                )}
                                {degrau.descartados > 0 && (
                                  <div
                                    style={{ width: `${degrau.pctDescartados}%` }}
                                    className="h-full bg-[#8da096] transition-all"
                                    title={`${degrau.descartados} descartados (${formatarPercentual(degrau.pctDescartados)}%)`}
                                  />
                                )}
                              </>
                            )}
                          </div>
                        </div>

                        {/* Detalhe textual abaixo da barra */}
                        <div className="text-[11px] text-[#697a6d]">{degrau.textoDetalhe}</div>
                      </div>

                      {/* Total grande à direita e percentuais */}
                      <div className="col-span-3 sm:col-span-2 text-right">
                        <div className="text-xl sm:text-2xl font-black text-[#16271c] leading-none tracking-tight">
                          {degrau.total.toLocaleString('pt-BR')}
                        </div>
                        <div className="text-[10px] text-[#718274] mt-0.5">
                          {formatarPercentual(degrau.pctTotalGeral)}% do total
                        </div>
                        {degrau.pctEtapaAnterior !== null && (
                          <div className="text-[10px] text-[#718274]">
                            {formatarPercentual(degrau.pctEtapaAnterior)}% da etapa anterior
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {/* LISTAGEM DOS TERRENOS DA ETAPA SELECIONADA */}
          {degrauSelecionado && (
            <div className="mt-4 rounded-xl border border-[#1b5c39]/40 bg-[#f4f8f5] p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#d8e4db] pb-3">
                <div>
                  <h4 className="font-bold text-sm sm:text-base text-[#113a23] flex items-center gap-2">
                    <CheckCircle2 className="size-4 text-[#1b5c39]" />
                    Terrenos em: {degrauSelecionado.nome} ({degrauSelecionado.total} áreas)
                  </h4>
                  <p className="text-xs text-[#526355] mt-0.5">
                    {degrauSelecionado.textoDetalhe} • Volume total:{' '}
                    <strong>
                      {formatCurrencyBRL(
                        degrauSelecionado.terrenos.reduce((s, t) => s + Number(t.preco || 0), 0),
                      )}
                    </strong>
                  </p>
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation()
                    setEtapaSelecionadaId(null)
                  }}
                  className="text-xs text-slate-500 hover:text-slate-800 self-start sm:self-auto h-7 px-2"
                >
                  Fechar lista
                </Button>
              </div>

              {degrauSelecionado.terrenos.length > 0 ? (
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 max-h-[380px] overflow-y-auto pr-1">
                  {degrauSelecionado.terrenos.map((t) => {
                    const isDesc =
                      isFaseDescarte(t.fase) || t.qualificacao_resultado === 'Desqualificado'
                    const isFech =
                      (t.fase || '').toLowerCase().includes('fechado') ||
                      Boolean(t.ano_fechamento && Number(t.ano_fechamento) > 0)

                    return (
                      <div
                        key={t.id}
                        onClick={(e) => {
                          e.stopPropagation()
                          onSelectTerreno?.(t)
                        }}
                        className="group cursor-pointer rounded-lg border border-[#d9e2da] bg-white p-3 shadow-2xs hover:border-[#1b5c39] hover:shadow-xs transition-all"
                      >
                        <h5
                          className="font-semibold text-xs text-slate-900 line-clamp-2 group-hover:text-[#1b5c39]"
                          title={t.titulo}
                        >
                          {t.titulo}
                        </h5>
                        <div className="mt-1.5">
                          <Badge
                            variant="outline"
                            className={cn(
                              'text-[9px] font-semibold',
                              isFech
                                ? 'border-amber-300 bg-amber-50 text-amber-900'
                                : isDesc
                                  ? 'border-slate-300 bg-slate-100 text-slate-700'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-800',
                            )}
                          >
                            {isFech
                              ? `Fechado (${t.ano_fechamento || 'OK'})`
                              : isDesc
                                ? `Desc. (${t.fase_origem_descarte || 'Etapa'})`
                                : t.fase}
                          </Badge>
                        </div>
                        <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between">
                          <span className="truncate pr-1">
                            {t.cidade || 'PR'} •{' '}
                            {t.corretor_nome ? t.corretor_nome.split(' ')[0] : '—'}
                          </span>
                          <span className="font-bold text-slate-800 shrink-0">
                            {t.preco ? formatCurrencyBRL(t.preco) : '—'}
                          </span>
                        </div>
                        {t.observacao && (
                          <p
                            className="mt-2 line-clamp-2 rounded-md bg-slate-50 px-2 py-1 text-[10px] leading-4 text-slate-500"
                            title={t.observacao}
                          >
                            {t.observacao}
                          </p>
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500 py-3 text-center">
                  Nenhum terreno encontrado nesta etapa no filtro atual.
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
