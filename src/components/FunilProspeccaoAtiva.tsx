import { useMemo, useState } from 'react'
import {
  Compass,
  Filter as FunnelIcon,
  Layers,
  MapPin,
  UserCheck,
  Calendar,
  X,
  Eye,
  TrendingDown,
  Sparkles,
  ChevronDown,
  Building2,
  Tag,
  AlertOctagon,
  RefreshCw,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn, formatCurrencyBRL } from '@/lib/utils'
import type { TerrenoProspeccaoAtiva } from '@/types/prospeccao-ativa'
import {
  calcularFunilProgressaoAtiva,
  DEGRAUS_PROGRESSAO_CONFIG,
  type DegrauProgressaoAtivaKey,
} from '@/lib/pipelineRelatorio'

const money = {
  format: (val: number | string | null | undefined) => formatCurrencyBRL(val),
}

export const MESES_OPCOES = [
  { value: 'all', label: 'Todos os meses' },
  { value: '01', label: '01 - Janeiro' },
  { value: '02', label: '02 - Fevereiro' },
  { value: '03', label: '03 - Março' },
  { value: '04', label: '04 - Abril' },
  { value: '05', label: '05 - Maio' },
  { value: '06', label: '06 - Junho' },
  { value: '07', label: '07 - Julho' },
  { value: '08', label: '08 - Agosto' },
  { value: '09', label: '09 - Setembro' },
  { value: '10', label: '10 - Outubro' },
  { value: '11', label: '11 - Novembro' },
  { value: '12', label: '12 - Dezembro' },
]

export interface DegrauProspeccaoDef {
  key: string
  nome: string
  ordem: number
  descricao: string
  corGradiente: string
  corBarra: string
  badgeCor: string
  isDescarte?: boolean
}

// Mantemos o array DEGRAUS_PROSPECCAO_ATIVA compatível com as 5 etapas da progressão (sem "Terreno Mapeado")
export const DEGRAUS_PROSPECCAO_ATIVA: DegrauProspeccaoDef[] = DEGRAUS_PROGRESSAO_CONFIG.map(
  (d) => ({
    key: d.key,
    nome: d.nome,
    ordem: d.ordem,
    descricao: d.descricao,
    corGradiente: d.corGradiente,
    corBarra: d.corBarra,
    badgeCor: d.badgeCor,
    isDescarte: d.isDescarte,
  }),
)

export interface FunilProspeccaoAtivaProps {
  terrenos: TerrenoProspeccaoAtiva[]
  onSelectTerreno?: (terreno: TerrenoProspeccaoAtiva) => void
}

export function FunilProspeccaoAtiva({ terrenos, onSelectTerreno }: FunilProspeccaoAtivaProps) {
  // Filtros próprios do card
  const [municipioFiltro, setMunicipioFiltro] = useState<string>('all')
  const [buscaCorretor, setBuscaCorretor] = useState<string>('')
  const [mesCadastro, setMesCadastro] = useState<string>('all')
  const [dataInicio, setDataInicio] = useState<string>('')
  const [dataFim, setDataFim] = useState<string>('')
  const [etapasSelecionadas, setEtapasSelecionadas] = useState<string[]>([])
  const [etapaSelecionadaKey, setEtapaSelecionadaKey] = useState<string | null>(null)

  // Extrair municípios únicos
  const municipiosDisponiveis = useMemo(() => {
    const set = new Set<string>()
    terrenos.forEach((t) => {
      const m = t.municipio?.trim()
      if (m) set.add(m)
    })
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [terrenos])

  // Helper para obter todos os parceiros/corretores associados a um terreno
  const extrairParceirosTerreno = (t: TerrenoProspeccaoAtiva): string[] => {
    const list: string[] = []
    if (t.parceiro_1_nome?.trim()) list.push(t.parceiro_1_nome.trim())
    if (t.parceiro_2_nome?.trim()) list.push(t.parceiro_2_nome.trim())
    if (t.nome_completo?.trim()) list.push(t.nome_completo.trim())
    if (t.empresa?.trim()) list.push(t.empresa.trim())
    return list
  }

  // Filtragem dos terrenos
  const terrenosFiltrados = useMemo(() => {
    return terrenos.filter((t) => {
      // 1. Município
      if (municipioFiltro !== 'all') {
        const m = (t.municipio || '').trim().toLowerCase()
        const alvo = municipioFiltro.trim().toLowerCase()
        if (m !== alvo) return false
      }

      // 2. Corretor / Parceiro (busca digitável)
      if (buscaCorretor.trim()) {
        const termo = buscaCorretor.trim().toLowerCase()
        const parceiros = extrairParceirosTerreno(t).map((p) => p.toLowerCase())
        const match = parceiros.some((p) => p.includes(termo))
        if (!match) return false
      }

      // 3. Data de criação preservada
      const dataCriacao = t.created ? new Date(t.created) : null
      if (dataCriacao && !isNaN(dataCriacao.getTime())) {
        // Mês de cadastro
        if (mesCadastro !== 'all') {
          const mesNum = (dataCriacao.getMonth() + 1).toString().padStart(2, '0')
          if (mesNum !== mesCadastro) return false
        }

        // Período "cadastrados de... até..."
        if (dataInicio) {
          const inicio = new Date(`${dataInicio}T00:00:00`)
          if (!isNaN(inicio.getTime()) && dataCriacao < inicio) return false
        }

        if (dataFim) {
          const fim = new Date(`${dataFim}T23:59:59.999`)
          if (!isNaN(fim.getTime()) && dataCriacao > fim) return false
        }
      }

      // 4. Etapa do funil (multi-select baseado nas novas etapas de progressão ou fase)
      if (etapasSelecionadas.length > 0) {
        const matches = etapasSelecionadas.some((etapaKey) => {
          const config = DEGRAUS_PROGRESSAO_CONFIG.find(
            (c) => c.key === etapaKey || c.nome === etapaKey,
          )
          if (config) {
            return config.pertence(t)
          }
          return t.fase === etapaKey
        })
        if (!matches) return false
      }

      return true
    })
  }, [
    terrenos,
    municipioFiltro,
    buscaCorretor,
    mesCadastro,
    dataInicio,
    dataFim,
    etapasSelecionadas,
  ])

  // Limpar filtros
  const temFiltrosAtivos =
    municipioFiltro !== 'all' ||
    buscaCorretor.trim() !== '' ||
    mesCadastro !== 'all' ||
    dataInicio !== '' ||
    dataFim !== '' ||
    etapasSelecionadas.length > 0

  const limparFiltros = () => {
    setMunicipioFiltro('all')
    setBuscaCorretor('')
    setMesCadastro('all')
    setDataInicio('')
    setDataFim('')
    setEtapasSelecionadas([])
    setEtapaSelecionadaKey(null)
  }

  // Toggle etapa no multi-select
  const toggleEtapa = (fase: string) => {
    setEtapasSelecionadas((prev) =>
      prev.includes(fase) ? prev.filter((f) => f !== fase) : [...prev, fase],
    )
  }

  // Cálculo do Funil de Progressão através da função compartilhada
  const funilProgressao = useMemo(() => {
    return calcularFunilProgressaoAtiva(terrenosFiltrados)
  }, [terrenosFiltrados])

  const totalCadastrados = funilProgressao.totalCadastrados
  const totalEmAndamento = funilProgressao.totalEmAndamento
  const totalDescartados = funilProgressao.totalDescartados
  const pctEmAndamento = funilProgressao.pctEmAndamento
  const pctDescartados = funilProgressao.pctDescartados
  const dadosFunil = funilProgressao.degraus

  // Volume máximo para dimensionar a barra proporcional (baseado nos cadastrados ou maior contagem)
  const maxVolume = useMemo(() => {
    const maior = Math.max(totalCadastrados, ...dadosFunil.map((d) => d.count), 1)
    return maior
  }, [totalCadastrados, dadosFunil])

  // Etapa selecionada para exibição detalhada
  const etapaSelecionada = dadosFunil.find((d) => d.key === etapaSelecionadaKey)

  return (
    <Card className="border-emerald-200/90 bg-gradient-to-b from-white via-emerald-50/15 to-slate-50/40 shadow-xs overflow-hidden">
      <CardHeader className="border-b border-emerald-100/70 pb-4 bg-white/90 space-y-4">
        {/* Bloco 1: Título e Identificação do Funil */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-emerald-800 text-white shadow-xs">
              <Compass className="size-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-xl font-bold text-emerald-950">
                  Funil Prospecção
                </CardTitle>
                <Badge className="bg-purple-100 text-purple-900 border-purple-300 font-semibold px-2 py-0.5 text-[11px]">
                  Prospecção Ativa
                </Badge>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-emerald-100 text-emerald-900 border-emerald-300 font-semibold px-2.5 py-1 text-xs hover:bg-emerald-100">
              {totalCadastrados} Terrenos em Prospecção
            </Badge>
            {temFiltrosAtivos && (
              <Button
                variant="outline"
                size="sm"
                onClick={limparFiltros}
                className="h-7 text-xs border-slate-200 hover:bg-slate-100 text-slate-700 gap-1 px-2"
              >
                <X className="size-3" />
                Limpar filtros
              </Button>
            )}
          </div>
        </div>

        {/* Bloco 2: Descrição */}
        <CardDescription className="text-xs text-slate-600 leading-relaxed max-w-4xl">
          Funil de progressão da Prospecção Ativa:{' '}
          <strong className="text-slate-800">
            Cadastrados → Enviado - Parceiro → Enviado - Parceiro 2 → Qualificado → Descartados
          </strong>
          . Degraus cumulativos mostrando o avanço dos terrenos pelo funil no período filtrado.
          Clique em qualquer degrau para listar os terrenos.
        </CardDescription>

        {/* Bloco 3: Barra de Filtros Próprios do Card */}
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <FunnelIcon className="size-3.5 text-emerald-700" />
              Filtros do Funil Prospecção:
            </span>
            {temFiltrosAtivos && (
              <span className="text-[11px] text-emerald-800 font-medium">
                Filtros ativos ({terrenosFiltrados.length} de {terrenos.length})
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 text-xs">
            {/* 1. Município */}
            <div className="lg:col-span-2">
              <label className="text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <MapPin className="size-3 text-slate-400" /> Município
              </label>
              <Select value={municipioFiltro} onValueChange={setMunicipioFiltro}>
                <SelectTrigger
                  aria-label="Filtrar por município"
                  className="h-8 bg-white border-slate-200 text-xs"
                >
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent className="text-xs">
                  <SelectItem value="all">Todos os municípios</SelectItem>
                  {municipiosDisponiveis.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* 2. Corretor / Parceiro (busca digitável) */}
            <div className="lg:col-span-3">
              <label className="text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <UserCheck className="size-3 text-slate-400" /> Corretor / Parceiro
              </label>
              <Input
                value={buscaCorretor}
                onChange={(e) => setBuscaCorretor(e.target.value)}
                placeholder="Buscar parceiro..."
                className="h-8 bg-white border-slate-200 text-xs"
              />
            </div>

            {/* 3. Mês de cadastro */}
            <div className="lg:col-span-2">
              <label className="text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <Calendar className="size-3 text-slate-400" /> Mês de cadastro
              </label>
              <Select value={mesCadastro} onValueChange={setMesCadastro}>
                <SelectTrigger
                  aria-label="Filtrar por mês de cadastro"
                  className="h-8 bg-white border-slate-200 text-xs"
                >
                  <SelectValue placeholder="Mês" />
                </SelectTrigger>
                <SelectContent className="text-xs">
                  {MESES_OPCOES.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* 4. Período "cadastrados de... até..." */}
            <div className="lg:col-span-3">
              <label className="text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <Calendar className="size-3 text-slate-400" /> Cadastrados de... até...
              </label>
              <div className="flex items-center gap-1.5">
                <Input
                  type="date"
                  value={dataInicio}
                  onChange={(e) => setDataInicio(e.target.value)}
                  className="h-8 bg-white border-slate-200 text-xs px-2 flex-1"
                  aria-label="Data inicial"
                />
                <span className="text-slate-400 text-xs">até</span>
                <Input
                  type="date"
                  value={dataFim}
                  onChange={(e) => setDataFim(e.target.value)}
                  className="h-8 bg-white border-slate-200 text-xs px-2 flex-1"
                  aria-label="Data final"
                />
              </div>
            </div>

            {/* 5. Etapa do funil (multi-select) */}
            <div className="lg:col-span-2">
              <label className="text-[11px] font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <Layers className="size-3 text-slate-400" /> Etapa do funil
              </label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="h-8 w-full justify-between bg-white border-slate-200 text-xs px-2.5 font-normal"
                  >
                    <span className="truncate">
                      {etapasSelecionadas.length === 0
                        ? 'Todas as etapas'
                        : `${etapasSelecionadas.length} selecionada(s)`}
                    </span>
                    <ChevronDown className="size-3.5 opacity-50 shrink-0 ml-1" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-56 p-2 text-xs space-y-1">
                  <div className="px-2 py-1 font-semibold text-[11px] text-slate-500 border-b">
                    Filtrar por etapa
                  </div>
                  {DEGRAUS_PROSPECCAO_ATIVA.map((degrau) => {
                    const checked = etapasSelecionadas.includes(degrau.key)
                    return (
                      <button
                        key={degrau.key}
                        type="button"
                        onClick={() => toggleEtapa(degrau.key)}
                        className={cn(
                          'w-full flex items-center justify-between px-2 py-1.5 rounded text-left transition-colors text-xs',
                          checked
                            ? 'bg-emerald-50 text-emerald-900 font-semibold'
                            : 'hover:bg-slate-50 text-slate-700',
                        )}
                      >
                        <span>{degrau.nome}</span>
                        {checked && <span className="text-emerald-700 font-bold">✓</span>}
                      </button>
                    )
                  })}
                  {etapasSelecionadas.length > 0 && (
                    <div className="pt-1 border-t">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEtapasSelecionadas([])}
                        className="w-full h-6 text-[11px] text-slate-500 hover:text-slate-800"
                      >
                        Limpar seleção de etapas
                      </Button>
                    </div>
                  )}
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>

        {/* Bloco 4: Cards de Métricas (estilo Funil Geral com % dos cadastrados) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100">
          {/* Card 1: Terrenos em prospecção */}
          <div className="rounded-lg bg-emerald-50/70 p-3 border border-emerald-100">
            <span className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wide flex items-center gap-1.5">
              <Compass className="size-3 text-emerald-700" />
              Terrenos em prospecção
            </span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-emerald-950">{totalCadastrados}</span>
              <span className="text-xs text-slate-500">total cadastrado</span>
            </div>
          </div>

          {/* Card 2: Em andamento */}
          <div className="rounded-lg bg-emerald-50/70 p-3 border border-emerald-100">
            <span className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wide flex items-center gap-1.5">
              <Sparkles className="size-3 text-emerald-700" />
              Em andamento
            </span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-emerald-950">{totalEmAndamento}</span>
              <span className="text-xs text-emerald-700 font-semibold">
                {pctEmAndamento}% dos cadastrados
              </span>
            </div>
          </div>

          {/* Card 3: Descartados */}
          <div className="rounded-lg bg-rose-50/80 p-3 border border-rose-100">
            <span className="text-[11px] font-semibold text-rose-800 uppercase tracking-wide flex items-center gap-1.5">
              <AlertOctagon className="size-3 text-rose-700" />
              Descartados
            </span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-rose-950">{totalDescartados}</span>
              <span className="text-xs text-rose-700 font-semibold">
                {pctDescartados}% dos cadastrados
              </span>
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4 md:p-6 space-y-6">
        {/* DESENHO DO FUNIL DE PROGRESSÃO */}
        <div className="space-y-3">
          {dadosFunil.map((degrau, index) => {
            const pctDoTotal = degrau.pctCadastrados

            // Largura visual da barra proporcional ao volume cadastrado (mínimo de 24% para legibilidade do texto)
            const larguraPercent =
              maxVolume > 0 ? Math.max(24, (degrau.count / maxVolume) * 100) : 24

            const isSelected = etapaSelecionadaKey === degrau.key
            const isEtapaDescarte = degrau.isDescarte

            return (
              <div key={degrau.key} className="group relative">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                  {/* Identificação do Degrau (Número, Nome e Descrição) */}
                  <div className="lg:col-span-3 flex items-center justify-between lg:justify-start gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={cn(
                          'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold border shadow-2xs',
                          isEtapaDescarte
                            ? 'bg-rose-100 text-rose-900 border-rose-200'
                            : 'bg-emerald-100 text-emerald-900 border-emerald-200',
                        )}
                      >
                        {degrau.ordem}
                      </span>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => setEtapaSelecionadaKey(isSelected ? null : degrau.key)}
                          className={cn(
                            'text-left font-bold text-sm transition-colors block truncate',
                            isEtapaDescarte
                              ? isSelected
                                ? 'text-rose-800 underline'
                                : 'text-slate-900 hover:text-rose-700'
                              : isSelected
                                ? 'text-emerald-800 underline'
                                : 'text-slate-900 hover:text-emerald-700',
                          )}
                        >
                          {degrau.nome}
                        </button>
                        <p className="text-[11px] text-slate-400 truncate hidden sm:block">
                          {degrau.descricao}
                        </p>
                      </div>
                    </div>

                    <Badge
                      variant="outline"
                      className={cn(
                        'lg:hidden shrink-0 font-bold bg-white',
                        isEtapaDescarte
                          ? 'text-rose-900 border-rose-300'
                          : 'text-emerald-900 border-emerald-300',
                      )}
                    >
                      {degrau.count} {degrau.count === 1 ? 'terreno' : 'terrenos'}
                    </Badge>
                  </div>

                  {/* Barra Central Afunilada (degrau do funil) */}
                  <div className="lg:col-span-6">
                    <div
                      onClick={() => setEtapaSelecionadaKey(isSelected ? null : degrau.key)}
                      className={cn(
                        'relative flex items-center justify-between h-13 rounded-xl px-4 text-white shadow-xs cursor-pointer transition-all duration-300',
                        'bg-gradient-to-r',
                        degrau.corGradiente,
                        isSelected
                          ? isEtapaDescarte
                            ? 'ring-2 ring-rose-500 ring-offset-2 scale-[1.01] shadow-md'
                            : 'ring-2 ring-emerald-500 ring-offset-2 scale-[1.01] shadow-md'
                          : 'hover:opacity-95 hover:shadow',
                      )}
                      style={{
                        width: `${larguraPercent}%`,
                        marginLeft: 'auto',
                        marginRight: 'auto',
                      }}
                    >
                      {/* Lado esquerdo da barra: Nome e badge informativo */}
                      <div className="flex items-center gap-2 min-w-0 z-10">
                        <span className="font-bold text-sm sm:text-base tracking-tight truncate drop-shadow-xs">
                          {degrau.nome}
                        </span>
                        {isEtapaDescarte ? (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/25 text-white font-semibold backdrop-blur-xs hidden sm:inline-block">
                            com motivo do descarte
                          </span>
                        ) : (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/20 text-white font-medium backdrop-blur-xs hidden sm:inline-block">
                            progressão
                          </span>
                        )}
                      </div>

                      {/* Lado direito da barra: Contagem e % do total cadastrado */}
                      <div className="flex items-center gap-2 shrink-0 z-10">
                        <span className="text-lg font-black tracking-tight drop-shadow-xs">
                          {degrau.count}
                        </span>
                        <span className="text-xs font-semibold opacity-90">({pctDoTotal}%)</span>
                      </div>
                    </div>
                  </div>

                  {/* Coluna Lateral de Métricas e Ação */}
                  <div className="lg:col-span-3 flex items-center justify-between lg:justify-end gap-2 text-xs">
                    <div className="flex flex-col text-right">
                      <span className="text-[11px] font-semibold text-slate-700">
                        {degrau.count} {degrau.count === 1 ? 'terreno' : 'terrenos'}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {pctDoTotal}% dos cadastrados
                      </span>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEtapaSelecionadaKey(isSelected ? null : degrau.key)}
                      className={cn(
                        'h-7 px-2 text-xs',
                        isSelected
                          ? isEtapaDescarte
                            ? 'bg-rose-100 text-rose-900 font-semibold'
                            : 'bg-emerald-100 text-emerald-900 font-semibold'
                          : isEtapaDescarte
                            ? 'text-slate-600 hover:text-rose-800'
                            : 'text-slate-600 hover:text-emerald-800',
                      )}
                    >
                      <Eye className="size-3 mr-1" />
                      {isSelected ? 'Ocultar' : 'Ver'}
                    </Button>
                  </div>
                </div>

                {/* Transição visual sutil entre degraus */}
                {index < dadosFunil.length - 1 && (
                  <div className="my-1.5 flex items-center justify-center">
                    <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 bg-white px-2.5 py-0.5 rounded-full border border-slate-200/60 shadow-2xs">
                      <TrendingDown className="size-3 text-slate-400" />
                      <span>{degrau.nome}</span>
                      <span>→</span>
                      <span>{dadosFunil[index + 1].nome}</span>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* LISTAGEM INTERATIVA DOS TERRENOS DA FASE SELECIONADA */}
        {etapaSelecionada && (
          <div
            className={cn(
              'mt-4 rounded-xl border p-4 animate-in fade-in-50 duration-200',
              etapaSelecionada.isDescarte
                ? 'border-rose-200 bg-rose-50/40'
                : 'border-emerald-200 bg-emerald-50/40',
            )}
          >
            <div
              className={cn(
                'flex flex-wrap items-center justify-between gap-2 border-b pb-3',
                etapaSelecionada.isDescarte ? 'border-rose-200/70' : 'border-emerald-200/70',
              )}
            >
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'flex size-7 items-center justify-center rounded-full text-white font-bold text-xs',
                    etapaSelecionada.isDescarte ? 'bg-rose-700' : 'bg-emerald-800',
                  )}
                >
                  {etapaSelecionada.ordem}
                </span>
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">
                    {etapaSelecionada.isDescarte
                      ? 'Terrenos descartados'
                      : `Terrenos na etapa: ${etapaSelecionada.nome}`}{' '}
                    ({etapaSelecionada.count})
                  </h4>
                  <p className="text-xs text-slate-500">{etapaSelecionada.descricao}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {etapaSelecionada.valorTotal > 0 && (
                  <Badge
                    className={
                      etapaSelecionada.isDescarte
                        ? 'bg-rose-700 text-white'
                        : 'bg-emerald-700 text-white'
                    }
                  >
                    Valor Total: {money.format(etapaSelecionada.valorTotal)}
                  </Badge>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setEtapaSelecionadaKey(null)}
                  className="h-7 text-xs text-slate-500 hover:text-slate-800"
                >
                  Fechar
                </Button>
              </div>
            </div>

            <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 max-h-80 overflow-y-auto pr-1">
              {etapaSelecionada.itens.length > 0 ? (
                etapaSelecionada.itens.map((item) => {
                  const parceiroDisplay =
                    item.parceiro_1_nome ||
                    item.parceiro_2_nome ||
                    item.nome_completo ||
                    item.empresa ||
                    'Não informado'

                  const valor =
                    Number(item.valor_terreno) > 0.01
                      ? money.format(item.valor_terreno)
                      : Number(item.valor_terreno) === 0.01
                        ? 'A definir'
                        : 'Não informado'

                  return (
                    <div
                      key={item.id}
                      onClick={() => onSelectTerreno && onSelectTerreno(item)}
                      className={cn(
                        'group rounded-lg border bg-white p-3 shadow-2xs transition-all cursor-pointer',
                        etapaSelecionada.isDescarte
                          ? 'border-rose-100 hover:border-rose-400 hover:shadow-xs'
                          : 'border-emerald-100 hover:border-emerald-400 hover:shadow-xs',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h5
                          className={cn(
                            'font-semibold text-xs text-slate-900 line-clamp-1',
                            etapaSelecionada.isDescarte
                              ? 'group-hover:text-rose-800'
                              : 'group-hover:text-emerald-800',
                          )}
                          title={item.endereco || item.titulo}
                        >
                          {item.endereco || item.titulo}
                        </h5>
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-[9px] border-0 shrink-0 font-semibold',
                            etapaSelecionada.isDescarte
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-50 text-emerald-800',
                          )}
                        >
                          {item.fase}
                        </Badge>
                      </div>

                      {/* Motivo do descarte em destaque se descartado */}
                      {etapaSelecionada.isDescarte && item.motivo_descarte && (
                        <div className="mt-1.5 p-1.5 rounded bg-rose-50 border border-rose-200/60 text-[10px] text-rose-800 font-medium">
                          <strong>Motivo:</strong> {item.motivo_descarte}
                          {item.motivo_descarte_detalhe && (
                            <span className="block text-[9px] text-rose-600 mt-0.5 truncate">
                              {item.motivo_descarte_detalhe}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Informações: Município, Parceiro, Valor */}
                      <div className="mt-2 text-[11px] text-slate-600 space-y-1">
                        <div className="flex items-center gap-1 text-slate-500 truncate">
                          <MapPin className="size-3 text-slate-400 shrink-0" />
                          <span className="truncate">
                            {item.municipio || 'Município não informado'}
                            {item.bairro ? ` • ${item.bairro}` : ''}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 text-slate-500 truncate">
                          <UserCheck className="size-3 text-slate-400 shrink-0" />
                          <span className="truncate" title={parceiroDisplay}>
                            Parceiro: <strong>{parceiroDisplay}</strong>
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs">
                          <span className="font-semibold text-slate-800">{valor}</span>
                          {item.area_total_m2 ? (
                            <span className="text-[10px] text-slate-500">
                              {Number(item.area_total_m2).toLocaleString('pt-BR')} m²
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {/* Etiquetas do card */}
                      {Array.isArray(item.etiquetas) && item.etiquetas.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1 pt-1">
                          {item.etiquetas.map((etq) => (
                            <Badge
                              key={etq}
                              variant="outline"
                              className="text-[9px] py-0 px-1.5 border-slate-200 bg-slate-50 text-slate-700 font-normal"
                            >
                              <Tag className="size-2.5 mr-0.5 text-slate-400" />
                              {etq}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })
              ) : (
                <div className="col-span-full py-6 text-center text-xs text-slate-400">
                  Nenhum terreno encontrado nesta fase com os filtros selecionados.
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
