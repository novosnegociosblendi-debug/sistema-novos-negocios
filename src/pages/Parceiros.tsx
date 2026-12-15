import { useEffect, useMemo, useState, useCallback } from 'react'
import {
  Users,
  Search,
  Building,
  Phone,
  CheckCircle2,
  ArrowUpDown,
  RefreshCw,
  MapPin,
  TrendingUp,
  Download,
  SendHorizontal,
  Compass,
  ArrowRight,
  User,
  ExternalLink,
  ChevronRight,
  Eye,
  Filter,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import {
  carregarParceirosAgregados,
  observarParceirosRealtime,
  type ParceiroItem,
  type DirecaoParceiroVisao,
} from '@/services/parceiros'
import { type FiltroDonoAgenda } from '@/types/crm-corretores'

type OrdenacaoCampo =
  | 'terrenos_desc'
  | 'terrenos_asc'
  | 'qualificados_desc'
  | 'taxa_desc'
  | 'taxa_asc'
  | 'nome_asc'
  | 'empresa_asc'

export default function Parceiros() {
  const [direcaoVisao, setDirecaoVisao] = useState<DirecaoParceiroVisao>('enviados_parceiro')
  const [filtroDono, setFiltroDonoState] = useState<FiltroDonoAgenda>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('crm_filtro_dono')
      if (stored === 'Lucas' || stored === 'Franco' || stored === 'Todas') {
        return stored
      }
    }
    return 'Todas'
  })

  const [parceiros, setParceiros] = useState<ParceiroItem[]>([])
  const [carregando, setCarregando] = useState(true)
  const [busca, setBusca] = useState('')
  const [qualificacaoFiltro, setQualificacaoFiltro] = useState<string>('todos')
  const [ordenacao, setOrdenacao] = useState<OrdenacaoCampo>('terrenos_desc')
  const [parceiroDetalhe, setParceiroDetalhe] = useState<ParceiroItem | null>(null)

  const setFiltroDono = (dono: FiltroDonoAgenda) => {
    setFiltroDonoState(dono)
    try {
      localStorage.setItem('crm_filtro_dono', dono)
    } catch {
      /* ignore */
    }
  }

  // Carrega dados de acordo com a direção e dono selecionados
  const carregarDados = useCallback(async () => {
    setCarregando(true)
    try {
      const lista = await carregarParceirosAgregados({
        direcao: direcaoVisao,
        donoAgenda: filtroDono,
      })
      setParceiros(lista)
    } catch (err) {
      console.error('Erro ao carregar parceiros:', err)
    } finally {
      setCarregando(false)
    }
  }, [direcaoVisao, filtroDono])

  useEffect(() => {
    carregarDados()
  }, [carregarDados])

  // Subscrição realtime em todas as coleções relevantes (item 3 da tarefa)
  useEffect(() => {
    const unsub = observarParceirosRealtime(() => {
      carregarParceirosAgregados({
        direcao: direcaoVisao,
        donoAgenda: filtroDono,
      })
        .then((lista) => {
          setParceiros(lista)
        })
        .catch((e) => console.warn('Erro ao atualizar parceiros via realtime:', e))
    })

    return () => {
      unsub()
    }
  }, [direcaoVisao, filtroDono])

  // Métricas agregadas da visão ativa
  const totalParceiros = parceiros.length
  const totalTerrenos = parceiros.reduce((acc, p) => acc + p.totalTerrenosCadastrados, 0)
  const totalQualificados = parceiros.reduce((acc, p) => acc + p.totalTerrenosQualificados, 0)
  const taxaQualificacaoGeral =
    totalTerrenos > 0 ? ((totalQualificados / totalTerrenos) * 100).toFixed(1) : '0.0'

  // Filtragem e ordenação da lista
  const parceirosFiltrados = useMemo(() => {
    return parceiros
      .filter((p) => {
        if (busca.trim()) {
          const q = busca.toLowerCase()
          const matchNome = p.nomeCompleto.toLowerCase().includes(q)
          const matchEmpresa = p.empresa.toLowerCase().includes(q)
          const matchTelefone = p.telefone.toLowerCase().includes(q)
          const matchEmail = (p.email || '').toLowerCase().includes(q)
          const matchCidades = p.cidades.some((c) => c.toLowerCase().includes(q))
          if (!matchNome && !matchEmpresa && !matchTelefone && !matchEmail && !matchCidades) {
            return false
          }
        }

        if (qualificacaoFiltro === 'com_qualificados' && p.totalTerrenosQualificados === 0) {
          return false
        }
        if (qualificacaoFiltro === 'sem_qualificados' && p.totalTerrenosQualificados > 0) {
          return false
        }

        // Filtro Dono da Agenda específico (se selecionado, prioriza quem teve interação ou mantém)
        if (filtroDono !== 'Todas') {
          // Mantém na lista, facilitando a identificação da agenda do dono
        }

        return true
      })
      .sort((a, b) => {
        if (ordenacao === 'terrenos_desc') {
          return b.totalTerrenosCadastrados - a.totalTerrenosCadastrados
        }
        if (ordenacao === 'terrenos_asc') {
          return a.totalTerrenosCadastrados - b.totalTerrenosCadastrados
        }
        if (ordenacao === 'qualificados_desc') {
          return b.totalTerrenosQualificados - a.totalTerrenosQualificados
        }
        if (ordenacao === 'taxa_desc') {
          return b.taxaConversao - a.taxaConversao
        }
        if (ordenacao === 'taxa_asc') {
          return a.taxaConversao - b.taxaConversao
        }
        if (ordenacao === 'nome_asc') {
          return a.nomeCompleto.localeCompare(b.nomeCompleto)
        }
        if (ordenacao === 'empresa_asc') {
          return a.empresa.localeCompare(b.empresa)
        }
        return 0
      })
  }, [parceiros, busca, qualificacaoFiltro, ordenacao, filtroDono])

  // Exportar para CSV
  const exportarCSV = () => {
    if (!parceirosFiltrados.length) return
    const cabecalho = [
      'Parceiro / Corretor',
      'Empresa',
      'Telefone',
      'E-mail',
      'Terrenos Cadastrados',
      'Terrenos Qualificados',
      'Taxa de Conversão (%)',
      'Cidades de Atuação',
      'Origens',
    ]

    const linhas = parceirosFiltrados.map((p) => {
      return [
        `"${p.nomeCompleto.replace(/"/g, '""')}"`,
        `"${p.empresa.replace(/"/g, '""')}"`,
        `"${p.telefone.replace(/"/g, '""')}"`,
        `"${(p.email || '').replace(/"/g, '""')}"`,
        p.totalTerrenosCadastrados,
        p.totalTerrenosQualificados,
        `"${p.taxaConversao}%"`,
        `"${p.cidades.join(', ').replace(/"/g, '""')}"`,
        `"${p.origens.join(', ').replace(/"/g, '""')}"`,
      ].join(';')
    })

    const conteudo = [cabecalho.join(';'), ...linhas].join('\n')
    const blob = new Blob(['\uFEFF' + conteudo], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute(
      'download',
      `conversao_parceiros_${direcaoVisao}_${new Date().toISOString().slice(0, 10)}.csv`,
    )
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="mx-auto max-w-7xl p-5 md:p-8 space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">Parceiros</h1>
            <Badge className="border-emerald-300 bg-emerald-100 text-emerald-900 font-semibold hover:bg-emerald-100">
              <Users className="mr-1 size-3 text-emerald-700" />
              Visão Geral de Conversão
            </Badge>
            <Badge
              variant="outline"
              className="border-emerald-200 bg-emerald-50/60 text-emerald-800 text-xs font-semibold"
            >
              Sem ranking · Linha completa por parceiro
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500 max-w-3xl">
            Acompanhe para cada parceiro a linha de conversão:{' '}
            <strong className="text-slate-800">
              Terrenos que ele trouxe → Quantos foram Qualificados → Taxa de conversão %
            </strong>
            . Contabilização automática via cadastro no Pipeline e Prospecção Web com atualização em
            tempo real.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Seletor Dono da Agenda */}
          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/90 p-1 shadow-2xs">
            <span className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <User className="size-3 text-slate-500" />
              <span>Dono:</span>
            </span>
            <button
              type="button"
              onClick={() => setFiltroDono('Todas')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                filtroDono === 'Todas'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => setFiltroDono('Lucas')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                filtroDono === 'Lucas'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Lucas
            </button>
            <button
              type="button"
              onClick={() => setFiltroDono('Franco')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
                filtroDono === 'Franco'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Franco
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={carregarDados}
            disabled={carregando}
            className="h-9 text-xs bg-white border-slate-200 text-slate-700 hover:bg-slate-50 gap-1.5"
          >
            <RefreshCw className={`size-3.5 ${carregando ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={exportarCSV}
            disabled={!parceirosFiltrados.length}
            className="h-9 text-xs bg-white border-slate-200 text-slate-700 hover:bg-slate-50 gap-1.5"
          >
            <Download className="size-3.5" />
            <span>Exportar CSV</span>
          </Button>
        </div>
      </div>

      {/* ALTERNADOR DE VISÃO / DIREÇÃO DO TERRENO */}
      <div className="rounded-xl border border-emerald-200/90 bg-white p-3 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <Tabs
            value={direcaoVisao}
            onValueChange={(v) => setDirecaoVisao(v as DirecaoParceiroVisao)}
            className="w-full sm:w-auto"
          >
            <TabsList className="bg-slate-100 p-1 h-11 w-full sm:w-auto grid grid-cols-2 sm:inline-flex">
              <TabsTrigger
                value="enviados_parceiro"
                className="text-xs sm:text-sm font-semibold px-4 data-[state=active]:bg-emerald-800 data-[state=active]:text-white gap-2 transition-all"
              >
                <SendHorizontal className="size-4" />
                <span>Enviados pelo Parceiro</span>
                <Badge
                  variant="secondary"
                  className="ml-1 px-1.5 py-0 text-[10px] font-bold bg-white/20 text-inherit"
                >
                  Principal
                </Badge>
              </TabsTrigger>

              <TabsTrigger
                value="prospeccao_ativa"
                className="text-xs sm:text-sm font-semibold px-4 data-[state=active]:bg-emerald-800 data-[state=active]:text-white gap-2 transition-all"
              >
                <Compass className="size-4" />
                <span>Prospecção Ativa</span>
                <Badge
                  variant="secondary"
                  className="ml-1 px-1.5 py-0 text-[10px] font-bold bg-white/20 text-inherit"
                >
                  Outbound
                </Badge>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="size-2 rounded-full bg-emerald-600 animate-pulse" />
            <span>
              {direcaoVisao === 'enviados_parceiro' ? (
                <>
                  Visão Principal:{' '}
                  <strong className="text-slate-800">
                    Apenas terrenos que o parceiro nos trouxe
                  </strong>{' '}
                  (exclui prospecção ativa).
                </>
              ) : (
                <>
                  Visão Separada:{' '}
                  <strong className="text-slate-800">Terrenos que nós enviamos ao corretor</strong>{' '}
                  (visões estanques, nunca somadas).
                </>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Cards de Métricas e KPIs (Paleta Emerald Oficial) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4 border-slate-200 bg-white flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500">Parceiros Ativos</span>
            <p className="text-2xl font-bold text-slate-950 mt-0.5">{totalParceiros}</p>
            <span className="text-[11px] text-slate-400">
              {direcaoVisao === 'enviados_parceiro'
                ? 'Corretores que enviaram áreas'
                : 'Corretores em prospecção ativa'}
            </span>
          </div>
          <div className="size-10 rounded-xl bg-slate-100 grid place-items-center text-slate-700">
            <Users className="size-5" />
          </div>
        </Card>

        <Card className="p-4 border-slate-200 bg-white flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500">Terrenos Trazidos</span>
            <p className="text-2xl font-bold text-emerald-800 mt-0.5">{totalTerrenos}</p>
            <span className="text-[11px] text-slate-400">
              {direcaoVisao === 'enviados_parceiro'
                ? 'Cadastrados no Pipeline e Web'
                : 'Mapeados na Prospecção Ativa'}
            </span>
          </div>
          <div className="size-10 rounded-xl bg-emerald-50 grid place-items-center text-emerald-700">
            <Building className="size-5" />
          </div>
        </Card>

        <Card className="p-4 border-slate-200 bg-white flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500">Terrenos Qualificados</span>
            <p className="text-2xl font-bold text-emerald-900 mt-0.5">{totalQualificados}</p>
            <span className="text-[11px] text-slate-400">Aprovados para avanço</span>
          </div>
          <div className="size-10 rounded-xl bg-emerald-100 grid place-items-center text-emerald-800">
            <CheckCircle2 className="size-5" />
          </div>
        </Card>

        <Card className="p-4 border-emerald-200 bg-gradient-to-br from-white to-emerald-50/40 flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-emerald-900">Taxa de Conversão Geral</span>
            <p className="text-2xl font-black text-emerald-800 mt-0.5">{taxaQualificacaoGeral}%</p>
            <span className="text-[11px] text-emerald-700">
              {totalQualificados} de {totalTerrenos} convertidos
            </span>
          </div>
          <div className="size-10 rounded-xl bg-emerald-600 grid place-items-center text-white shadow-xs">
            <TrendingUp className="size-5" />
          </div>
        </Card>
      </div>

      {/* Barra de Filtros e Pesquisa */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por parceiro, empresa, telefone ou cidade..."
            className="h-10 bg-white pl-9 text-xs sm:text-sm border-slate-200"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Select value={qualificacaoFiltro} onValueChange={setQualificacaoFiltro}>
            <SelectTrigger className="h-10 w-full sm:w-44 bg-white text-xs border-slate-200">
              <div className="flex items-center gap-1.5 truncate">
                <Filter className="size-3.5 text-slate-400 shrink-0" />
                <SelectValue placeholder="Qualificação" />
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os Parceiros</SelectItem>
              <SelectItem value="com_qualificados">Com Qualificados ({'>'} 0)</SelectItem>
              <SelectItem value="sem_qualificados">Sem Qualificados (0)</SelectItem>
            </SelectContent>
          </Select>

          <Select value={ordenacao} onValueChange={(v) => setOrdenacao(v as OrdenacaoCampo)}>
            <SelectTrigger className="h-10 w-full sm:w-52 bg-white text-xs border-slate-200">
              <div className="flex items-center gap-1.5 truncate">
                <ArrowUpDown className="size-3.5 text-slate-400 shrink-0" />
                <SelectValue placeholder="Ordenação" />
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="terrenos_desc">Mais Terrenos Trazidos</SelectItem>
              <SelectItem value="terrenos_asc">Menos Terrenos Trazidos</SelectItem>
              <SelectItem value="qualificados_desc">Mais Terrenos Qualificados</SelectItem>
              <SelectItem value="taxa_desc">Maior Taxa de Conversão %</SelectItem>
              <SelectItem value="taxa_asc">Menor Taxa de Conversão %</SelectItem>
              <SelectItem value="nome_asc">Nome do Parceiro (A-Z)</SelectItem>
              <SelectItem value="empresa_asc">Empresa (A-Z)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Tabela de Visão Geral de Conversão por Parceiro (Sem ranking, sem medalhas) */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Parceiro / Contato</th>
                <th className="px-5 py-3.5">Empresa / Imobiliária</th>
                <th className="px-5 py-3.5">Telefone</th>
                <th className="px-5 py-3.5 text-center">
                  <span className="block text-slate-700">Terrenos Trazidos</span>
                  <span className="text-[9px] font-normal lowercase text-slate-400">
                    {direcaoVisao === 'enviados_parceiro' ? 'recebidos' : 'mapeados'}
                  </span>
                </th>
                <th className="px-5 py-3.5 text-center">
                  <span className="block text-slate-700">Qualificados</span>
                  <span className="text-[9px] font-normal lowercase text-slate-400">
                    passaram pelo funil
                  </span>
                </th>
                <th className="px-5 py-3.5 min-w-[200px]">
                  <span className="block text-slate-700">Taxa de Conversão %</span>
                  <span className="text-[9px] font-normal lowercase text-slate-400">
                    trazidos → qualificados
                  </span>
                </th>
                <th className="px-5 py-3.5">Cidades</th>
                <th className="px-5 py-3.5 text-right">Detalhes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {carregando ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-slate-500 text-xs">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <RefreshCw className="size-6 animate-spin text-emerald-600" />
                      <span>Atualizando conversão dos parceiros...</span>
                    </div>
                  </td>
                </tr>
              ) : parceirosFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-slate-400 text-xs">
                    <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
                      <Users className="size-8 text-slate-300" />
                      <span className="font-semibold text-slate-700">
                        Nenhum parceiro encontrado
                      </span>
                      <span className="text-slate-400 text-[11px]">
                        Tente ajustar os filtros de busca ou alternar para outra visão.
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                parceirosFiltrados.map((parceiro) => {
                  return (
                    <tr
                      key={parceiro.id}
                      className="hover:bg-emerald-50/30 transition-colors group"
                    >
                      {/* 1. Parceiro / Contato */}
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900 flex items-center gap-2.5">
                          <div className="size-8 rounded-lg bg-emerald-100 text-emerald-900 grid place-items-center font-bold text-xs shrink-0">
                            {parceiro.nomeCompleto.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <span className="text-slate-900">{parceiro.nomeCompleto}</span>
                            {parceiro.email && (
                              <span className="block text-[11px] text-slate-400 font-normal truncate max-w-xs">
                                {parceiro.email}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 2. Empresa / Imobiliária */}
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-1.5 text-slate-700 font-medium text-xs">
                          <Building className="size-3.5 text-slate-400 shrink-0" />
                          <span className="truncate max-w-xs">{parceiro.empresa}</span>
                        </div>
                      </td>

                      {/* 3. Telefone */}
                      <td className="px-5 py-3.5 text-slate-600 text-xs">
                        {parceiro.telefone && parceiro.telefone !== 'Não informado' ? (
                          <div className="flex items-center gap-1.5">
                            <Phone className="size-3.5 text-slate-400 shrink-0" />
                            <a
                              href={`tel:${parceiro.telefone.replace(/\D/g, '')}`}
                              className="hover:text-emerald-700 hover:underline"
                            >
                              {parceiro.telefone}
                            </a>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* 4. Terrenos que ele trouxe (cadastrados) */}
                      <td className="px-5 py-3.5 text-center">
                        <Badge
                          variant="outline"
                          className="bg-slate-50 border-slate-200 text-slate-800 font-bold px-2.5 py-0.5 text-xs shadow-2xs"
                        >
                          {parceiro.totalTerrenosCadastrados}
                        </Badge>
                      </td>

                      {/* 5. Desse total, quantos foram Qualificados */}
                      <td className="px-5 py-3.5 text-center">
                        <Badge
                          className={`font-bold px-2.5 py-0.5 text-xs shadow-2xs ${
                            parceiro.totalTerrenosQualificados > 0
                              ? 'bg-emerald-600 text-white hover:bg-emerald-600'
                              : 'bg-slate-100 text-slate-500 hover:bg-slate-100'
                          }`}
                        >
                          {parceiro.totalTerrenosQualificados}
                        </Badge>
                      </td>

                      {/* 6. Linha de Conversão % com Barra de Progresso Emerald */}
                      <td className="px-5 py-3.5">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500 font-medium">
                              {parceiro.totalTerrenosQualificados} de{' '}
                              {parceiro.totalTerrenosCadastrados}
                            </span>
                            <span
                              className={`font-bold text-xs ${
                                parceiro.taxaConversao > 0 ? 'text-emerald-800' : 'text-slate-400'
                              }`}
                            >
                              {parceiro.taxaConversao}%
                            </span>
                          </div>

                          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-emerald-600 transition-all duration-300 rounded-full"
                              style={{ width: `${Math.min(100, parceiro.taxaConversao)}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* 7. Cidades */}
                      <td className="px-5 py-3.5 text-xs text-slate-600 max-w-xs truncate">
                        {parceiro.cidades.length > 0 ? (
                          <div className="flex items-center gap-1">
                            <MapPin className="size-3 text-slate-400 shrink-0" />
                            <span className="truncate">{parceiro.cidades.join(', ')}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* 8. Botão Ver Terrenos */}
                      <td className="px-5 py-3.5 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setParceiroDetalhe(parceiro)}
                          className="h-8 text-xs text-emerald-800 hover:text-emerald-950 hover:bg-emerald-100/60 gap-1"
                        >
                          <span>Ver Áreas</span>
                          <ChevronRight className="size-3.5" />
                        </Button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL DE DETALHES DOS TERRENOS DO PARCEIRO */}
      <Dialog
        open={Boolean(parceiroDetalhe)}
        onOpenChange={(aberto) => !aberto && setParceiroDetalhe(null)}
      >
        <DialogContent className="sm:max-w-xl">
          {parceiroDetalhe && (
            <div>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <div className="size-8 rounded-lg bg-emerald-100 text-emerald-900 grid place-items-center font-bold text-xs shrink-0">
                    {parceiroDetalhe.nomeCompleto.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <span className="text-base font-bold text-slate-900">
                      {parceiroDetalhe.nomeCompleto}
                    </span>
                    <span className="block text-xs font-normal text-slate-500">
                      {parceiroDetalhe.empresa}
                    </span>
                  </div>
                </DialogTitle>
                <DialogDescription>
                  Linha de conversão e histórico de terrenos vinculados a este parceiro.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                {/* Resumo da Conversão */}
                <div className="grid grid-cols-3 gap-2 p-3 rounded-lg bg-emerald-50/60 border border-emerald-100 text-center">
                  <div>
                    <span className="text-[10px] text-slate-500 font-medium">Trazidos</span>
                    <p className="text-xl font-bold text-slate-900">
                      {parceiroDetalhe.totalTerrenosCadastrados}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 font-medium">Qualificados</span>
                    <p className="text-xl font-bold text-emerald-700">
                      {parceiroDetalhe.totalTerrenosQualificados}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 font-medium">Conversão</span>
                    <p className="text-xl font-bold text-emerald-900">
                      {parceiroDetalhe.taxaConversao}%
                    </p>
                  </div>
                </div>

                {/* Lista de Terrenos Vinculados */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Terrenos Vinculados ({parceiroDetalhe.terrenosDetalhes.length})
                  </h4>

                  <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                    {parceiroDetalhe.terrenosDetalhes.map((t) => (
                      <div
                        key={t.id}
                        className="p-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50/80 transition-colors flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{t.titulo}</p>
                          <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                            {t.cidade && <span>{t.cidade}</span>}
                            {t.area_m2 && <span>• {t.area_m2.toLocaleString('pt-BR')} m²</span>}
                            <span>• {t.origem}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Badge
                            className={`text-[10px] font-semibold ${
                              t.qualificado
                                ? 'bg-emerald-600 text-white hover:bg-emerald-600'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {t.qualificado ? 'Qualificado' : t.fase || 'Em análise'}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
