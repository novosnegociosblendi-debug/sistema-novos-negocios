import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  CircleDollarSign,
  ExternalLink,
  Flame,
  Globe,
  GripVertical,
  Layers,
  LayoutGrid,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Ruler,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { cn, formatCurrencyBRL } from '@/lib/utils'
import TerrenoSheet from '@/components/TerrenoSheet'
import {
  atualizarTerreno,
  descartarDefinitivoTerrenoPipeline,
  listarTerrenos,
  qualificarTerrenoPipeline,
  reativarTerrenoPipeline,
} from '@/services/terrenos'
import {
  atualizarTerrenoProspeccaoAtiva,
  descartarDefinitivoProspeccaoAtiva,
  listarTerrenosProspeccaoAtiva,
  qualificarTerrenoProspeccaoAtiva,
  reativarTerrenoProspeccaoAtiva,
} from '@/services/prospeccao-ativa'
import {
  descartarDefinitivoTerrenoProspectado,
  listarTerrenosProspectados,
  qualificarTerrenoProspectado,
  reativarTerrenoProspectado,
} from '@/services/prospeccao'
import type { Terreno } from '@/types/terreno'
import type { TerrenoProspeccaoAtiva } from '@/types/prospeccao-ativa'
import type { TerrenoProspectado } from '@/services/prospeccao'

export interface ItemReciclagem {
  id: string
  origemTipo: 'prospeccao_ativa' | 'pipeline'
  subOrigem?: string // ex: "Prospecção Web", "Prospecção Ativa", "Pipeline Direto"
  titulo: string
  cidade: string
  estado?: string
  preco: number
  area_m2: number
  motivo_descarte: string
  data_descarte?: string
  data_reciclagem?: string
  fase_anterior?: string
  corretor_ou_contato?: string
  empresa?: string
  link_anuncio?: string
  ciclo_reciclagem?: number
  passou_reciclagem?: boolean
  // Referência original para ações
  rawPipeline?: Terreno
  rawProspeccaoAtiva?: TerrenoProspeccaoAtiva
  rawProspeccaoWeb?: TerrenoProspectado
  destinoQualificadoNome: string
}

export default function Reciclagem() {
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [terrenosPipeline, setTerrenosPipeline] = useState<Terreno[]>([])
  const [terrenosAtiva, setTerrenosAtiva] = useState<TerrenoProspeccaoAtiva[]>([])
  const [terrenosWeb, setTerrenosWeb] = useState<TerrenoProspectado[]>([])

  const [search, setSearch] = useState('')
  const [filtroOrigem, setFiltroOrigem] = useState<'todas' | 'ativa' | 'pipeline'>('todas')
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null)

  // Terreno selecionado para Sheet de detalhes (quando for do pipeline)
  const [selectedPipeline, setSelectedPipeline] = useState<Terreno | null>(null)

  // Confirmação de descarte definitivo
  const [itemParaDescarteDefinitivo, setItemParaDescarteDefinitivo] =
    useState<ItemReciclagem | null>(null)

  // Confirmação de Qualificar
  const [itemParaQualificar, setItemParaQualificar] = useState<ItemReciclagem | null>(null)

  const loadDados = useCallback(
    async (isInitial = false) => {
      if (isInitial) setLoading(true)
      try {
        const [pip, ativa, web] = await Promise.all([
          listarTerrenos(),
          listarTerrenosProspeccaoAtiva(),
          listarTerrenosProspectados(),
        ])
        setTerrenosPipeline(pip)
        setTerrenosAtiva(ativa)
        setTerrenosWeb(web)
        setLoadError(null)
      } catch (err) {
        console.error('Erro ao carregar terrenos na reciclagem:', err)
        if (isInitial) {
          setLoadError('Não foi possível carregar os dados da Reciclagem no momento.')
        }
        toast({
          variant: 'destructive',
          title: 'Falha no carregamento',
          description: 'Não foi possível carregar os terrenos para reciclagem.',
        })
      } finally {
        if (isInitial) setLoading(false)
      }
    },
    [toast],
  )

  useEffect(() => {
    loadDados(true)
  }, [loadDados])

  // Polling a cada 30 segundos para manter tudo sincronizado
  useEffect(() => {
    const interval = setInterval(() => {
      loadDados(false)
    }, 30000)
    return () => clearInterval(interval)
  }, [loadDados])

  // Mapear e normalizar itens de Reciclagem
  const itensReciclados = useMemo<ItemReciclagem[]>(() => {
    const itens: ItemReciclagem[] = []

    // 1. Terrenos da Prospecção Ativa marcados com reciclado=true e não descartados definitivamente
    terrenosAtiva
      .filter((t) => t.reciclado && !t.descartado_definitivo)
      .forEach((t) => {
        itens.push({
          id: `pa_${t.id}`,
          origemTipo: 'prospeccao_ativa',
          subOrigem: 'Prospecção Ativa',
          titulo: t.titulo,
          cidade: t.municipio || 'Curitiba',
          estado: 'PR',
          preco: t.valor_terreno || 0,
          area_m2: t.area_m2 || 0,
          motivo_descarte: t.motivo_descarte || t.observacoes || 'Descartado na Prospecção Ativa',
          data_descarte: t.descartado_em || t.updated,
          data_reciclagem: t.reciclado_em || t.updated,
          fase_anterior: t.fase_anterior || 'Terreno Mapeado',
          corretor_ou_contato: t.nome_completo,
          empresa: t.empresa,
          link_anuncio: t.link_anuncio,
          ciclo_reciclagem: t.ciclo_reciclagem,
          passou_reciclagem: t.passou_reciclagem,
          rawProspeccaoAtiva: t,
          destinoQualificadoNome: 'Qualificado (Kanban da Prospecção Ativa)',
        })
      })

    // 2. Terrenos da Prospecção Web marcados com reciclado=true e não descartados definitivamente
    // Como a Prospecção Web é uma frente de prospecção de portais/ativa, separamos na seção de Prospecção
    terrenosWeb
      .filter((t) => t.reciclado && !t.descartado_definitivo)
      .forEach((t) => {
        itens.push({
          id: `pw_${t.id}`,
          origemTipo: 'prospeccao_ativa',
          subOrigem: `Prospecção Web (${t.fonte || 'Web'})`,
          titulo: t.titulo,
          cidade: t.cidade || 'Londrina',
          estado: 'PR',
          preco: t.preco || 0,
          area_m2: Number(t.area_m2 || 0),
          motivo_descarte: t.motivo_descarte || 'Descartado na Prospecção Web',
          data_descarte: t.descartado_em || t.updated,
          data_reciclagem: t.reciclado_em || t.updated,
          fase_anterior: 'Vitrine Web Disponível',
          corretor_ou_contato: t.fonte || 'Web',
          empresa: t.fonte,
          link_anuncio: t.link_anuncio,
          ciclo_reciclagem: t.ciclo_reciclagem,
          passou_reciclagem: t.passou_reciclagem,
          rawProspeccaoWeb: t,
          destinoQualificadoNome: 'Qualificação (Pipeline Principal)',
        })
      })

    // 3. Terrenos do Pipeline marcados com reciclado=true e não descartados definitivamente
    terrenosPipeline
      .filter((t) => t.reciclado && !t.descartado_definitivo)
      .forEach((t) => {
        itens.push({
          id: `pip_${t.id}`,
          origemTipo: 'pipeline',
          subOrigem:
            t.origem_lead === 'Prospecção Ativa'
              ? 'Pipeline (Origem: Prospecção Ativa)'
              : t.origem_lead
                ? `Pipeline (${t.origem_lead})`
                : 'Pipeline Principal',
          titulo: t.titulo,
          cidade: t.cidade || 'Curitiba',
          estado: t.estado || 'PR',
          preco: t.preco || 0,
          area_m2: t.area_m2 || 0,
          motivo_descarte:
            t.motivo_descarte ||
            t.motivo_descarte_qualificacao ||
            t.motivo_descarte_estudo ||
            t.motivo_descarte_proposta ||
            t.motivo_descarte_contrato ||
            'Descartado no Pipeline',
          data_descarte: t.data_descarte || t.descartado_em || t.updated,
          data_reciclagem: t.reciclado_em || t.updated,
          fase_anterior: t.fase_origem_descarte || 'Qualificação',
          corretor_ou_contato: t.corretor_nome,
          empresa: t.corretor_empresa,
          ciclo_reciclagem: t.ciclo_reciclagem,
          passou_reciclagem: t.passou_reciclagem,
          rawPipeline: t,
          destinoQualificadoNome: 'Qualificação (Pipeline Principal)',
        })
      })

    return itens
  }, [terrenosAtiva, terrenosPipeline, terrenosWeb])

  // Filtragem
  const itensFiltrados = useMemo(() => {
    return itensReciclados.filter((item) => {
      const q = search.trim().toLowerCase()
      const searchMatch =
        !q ||
        item.titulo.toLowerCase().includes(q) ||
        item.cidade.toLowerCase().includes(q) ||
        item.motivo_descarte.toLowerCase().includes(q) ||
        (item.subOrigem && item.subOrigem.toLowerCase().includes(q)) ||
        (item.corretor_ou_contato && item.corretor_ou_contato.toLowerCase().includes(q))

      const origemMatch =
        filtroOrigem === 'todas' ||
        (filtroOrigem === 'ativa' && item.origemTipo === 'prospeccao_ativa') ||
        (filtroOrigem === 'pipeline' && item.origemTipo === 'pipeline')

      return searchMatch && origemMatch
    })
  }, [itensReciclados, search, filtroOrigem])

  // Divisão em duas colunas/seções distintas solicitadas:
  // 1. "Descartados da Prospecção Ativa" (inclui Ativa e Web)
  // 2. "Descartados do Pipeline"
  const descartadosProspeccao = useMemo(() => {
    return itensFiltrados.filter((item) => item.origemTipo === 'prospeccao_ativa')
  }, [itensFiltrados])

  const descartadosPipeline = useMemo(() => {
    return itensFiltrados.filter((item) => item.origemTipo === 'pipeline')
  }, [itensFiltrados])

  // Ação: Reativar (devolve para a etapa/coluna de origem de onde veio)
  const handleReativar = async (item: ItemReciclagem) => {
    setActionLoadingId(item.id)
    try {
      if (item.rawPipeline) {
        const dest = item.fase_anterior || 'Qualificação'
        const atualizado = await reativarTerrenoPipeline(
          item.rawPipeline.id,
          dest,
          item.rawPipeline,
        )
        setTerrenosPipeline((prev) => prev.map((t) => (t.id === atualizado.id ? atualizado : t)))
        toast({
          title: 'Terreno reativado com sucesso!',
          description: `"${item.titulo}" voltou para o Pipeline na fase "${dest}".`,
        })
      } else if (item.rawProspeccaoAtiva) {
        const dest = item.fase_anterior || 'Terreno Mapeado'
        const atualizado = await reativarTerrenoProspeccaoAtiva(
          item.rawProspeccaoAtiva,
          dest as any,
        )
        setTerrenosAtiva((prev) => prev.map((t) => (t.id === atualizado.id ? atualizado : t)))
        toast({
          title: 'Terreno reativado com sucesso!',
          description: `"${item.titulo}" voltou para a Prospecção Ativa na coluna "${dest}".`,
        })
      } else if (item.rawProspeccaoWeb) {
        const atualizado = await reativarTerrenoProspectado(
          item.rawProspeccaoWeb.id,
          item.rawProspeccaoWeb,
        )
        setTerrenosWeb((prev) => prev.map((t) => (t.id === atualizado.id ? atualizado : t)))
        toast({
          title: 'Terreno reativado com sucesso!',
          description: `"${item.titulo}" voltou para a vitrine disponível da Prospecção Web.`,
        })
      }
    } catch (err) {
      console.error('Erro ao reativar terreno:', err)
      toast({
        variant: 'destructive',
        title: 'Erro ao reativar',
        description: 'Não foi possível devolver o terreno para a origem.',
      })
    } finally {
      setActionLoadingId(null)
    }
  }

  // Ação: Qualificar com Modal de Confirmação e Regra Sem Duplicidade
  const handleConfirmarQualificar = async () => {
    if (!itemParaQualificar) return
    const item = itemParaQualificar
    setActionLoadingId(item.id)
    try {
      if (item.rawPipeline) {
        const atualizado = await qualificarTerrenoPipeline(item.rawPipeline.id, item.rawPipeline)
        setTerrenosPipeline((prev) => prev.map((t) => (t.id === atualizado.id ? atualizado : t)))
        toast({
          title: 'Terreno qualificado com sucesso!',
          description: `"${item.titulo}" foi movido diretamente para a etapa "Qualificação" do Pipeline, mantendo histórico permanente.`,
        })
      } else if (item.rawProspeccaoAtiva) {
        const atualizado = await qualificarTerrenoProspeccaoAtiva(item.rawProspeccaoAtiva)
        setTerrenosAtiva((prev) => prev.map((t) => (t.id === atualizado.id ? atualizado : t)))
        // Recarregar pipeline para refletir o terreno vinculado atualizado sem duplicação
        listarTerrenos()
          .then(setTerrenosPipeline)
          .catch(() => {})
        toast({
          title: 'Terreno qualificado com sucesso!',
          description: `"${item.titulo}" foi movido para a etapa "Qualificado" da Prospecção Ativa e sincronizado com o Pipeline sem duplicações.`,
        })
      } else if (item.rawProspeccaoWeb) {
        const res = await qualificarTerrenoProspectado(item.rawProspeccaoWeb)
        setTerrenosWeb((prev) => prev.map((t) => (t.id === res.prospeccao.id ? res.prospeccao : t)))
        listarTerrenos()
          .then(setTerrenosPipeline)
          .catch(() => {})
        toast({
          title: 'Terreno qualificado com sucesso!',
          description: `"${item.titulo}" foi qualificado e movido para a coluna "Qualificação" do Pipeline sem duplicidade.`,
        })
      }
      setItemParaQualificar(null)
    } catch (err) {
      console.error('Erro ao qualificar terreno da reciclagem:', err)
      toast({
        variant: 'destructive',
        title: 'Erro ao qualificar',
        description: 'Não foi possível mover o terreno para a coluna Qualificado.',
      })
    } finally {
      setActionLoadingId(null)
    }
  }

  // Ação: Descartar Definitivamente (remove da Reciclagem e impede duplicação/retorno acidental)
  const handleConfirmarDescarteDefinitivo = async () => {
    if (!itemParaDescarteDefinitivo) return
    const item = itemParaDescarteDefinitivo
    setActionLoadingId(item.id)
    try {
      if (item.rawPipeline) {
        const atualizado = await descartarDefinitivoTerrenoPipeline(item.rawPipeline.id)
        setTerrenosPipeline((prev) => prev.map((t) => (t.id === atualizado.id ? atualizado : t)))
      } else if (item.rawProspeccaoAtiva) {
        const atualizado = await descartarDefinitivoProspeccaoAtiva(item.rawProspeccaoAtiva.id)
        setTerrenosAtiva((prev) => prev.map((t) => (t.id === atualizado.id ? atualizado : t)))
      } else if (item.rawProspeccaoWeb) {
        const atualizado = await descartarDefinitivoTerrenoProspectado(item.rawProspeccaoWeb.id)
        setTerrenosWeb((prev) => prev.map((t) => (t.id === atualizado.id ? atualizado : t)))
      }

      toast({
        title: 'Descarte definitivo registrado',
        description: `"${item.titulo}" foi arquivado e removido da esteira de Reciclagem.`,
      })
      setItemParaDescarteDefinitivo(null)
    } catch (err) {
      console.error('Erro ao descartar definitivamente:', err)
      toast({
        variant: 'destructive',
        title: 'Erro ao descartar definitivamente',
        description: 'Não foi possível concluir o descarte definitivo.',
      })
    } finally {
      setActionLoadingId(null)
    }
  }

  const totalReciclados = itensReciclados.length
  const totalVolume = itensFiltrados.reduce((acc, it) => acc + (it.preco || 0), 0)

  return (
    <div className="flex h-[calc(100vh-80px)] flex-col overflow-hidden bg-white">
      {/* Alerta de erro de conexão com botão Tentar novamente */}
      {loadError && !loading && (
        <div className="mx-4 mt-3 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 md:mx-7 shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold">{loadError}</span>
            <span className="text-rose-600">
              Verifique sua conexão ou tente recarregar os dados.
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-7 border-rose-300 bg-white text-rose-800 hover:bg-rose-100 text-xs font-semibold gap-1.5"
            onClick={() => loadDados(true)}
          >
            <RefreshCw className="size-3" />
            Tentar novamente
          </Button>
        </div>
      )}

      {/* Top Filter Bar */}
      <div className="border-b border-[#D8ECCE] bg-[#F1F8EC] px-4 py-3.5 md:px-7 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-xl bg-white border border-[#D8ECCE] text-emerald-800 shadow-2xs">
              <RefreshCw className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-slate-900 md:text-lg">
                  Reciclagem de Terrenos
                </h1>
                <Badge
                  variant="outline"
                  className="border-[#CBE9B6] bg-white text-[#2E5E1D] text-[11px] font-semibold"
                >
                  {totalReciclados}{' '}
                  {totalReciclados === 1 ? 'terreno na reciclagem' : 'terrenos na reciclagem'}
                </Badge>{' '}
              </div>
              <p className="text-xs text-slate-600">
                Oportunidades descartadas em análise para reativação ou descarte definitivo,
                separadas por origem.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1 md:max-w-xs">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nome, cidade, motivo..."
                className="h-9 bg-white pl-9 text-xs"
              />
            </div>

            <div className="flex items-center rounded-lg border border-[#D8ECCE] bg-white p-0.5 shadow-2xs">
              <Button
                size="sm"
                variant={filtroOrigem === 'todas' ? 'default' : 'ghost'}
                className={cn(
                  'h-7 px-2.5 text-xs font-medium',
                  filtroOrigem === 'todas'
                    ? 'bg-[#5DB334] text-white hover:bg-[#4E9D2A]'
                    : 'text-slate-600 hover:text-slate-900',
                )}
                onClick={() => setFiltroOrigem('todas')}
              >
                Todas ({itensReciclados.length})
              </Button>
              <Button
                size="sm"
                variant={filtroOrigem === 'ativa' ? 'default' : 'ghost'}
                className={cn(
                  'h-7 px-2.5 text-xs font-medium',
                  filtroOrigem === 'ativa'
                    ? 'bg-emerald-800 text-white hover:bg-emerald-800'
                    : 'text-slate-600 hover:text-slate-900',
                )}
                onClick={() => setFiltroOrigem('ativa')}
              >
                Prospecção ({descartadosProspeccao.length})
              </Button>
              <Button
                size="sm"
                variant={filtroOrigem === 'pipeline' ? 'default' : 'ghost'}
                className={cn(
                  'h-7 px-2.5 text-xs font-medium',
                  filtroOrigem === 'pipeline'
                    ? 'bg-emerald-800 text-white hover:bg-emerald-800'
                    : 'text-slate-600 hover:text-slate-900',
                )}
                onClick={() => setFiltroOrigem('pipeline')}
              >
                Pipeline ({descartadosPipeline.length})
              </Button>
            </div>

            <Button
              size="sm"
              variant="outline"
              className="h-9 bg-white border-[#CBE9B6] text-[#2E5E1D] hover:bg-[#F2F9ED] text-xs font-semibold gap-1.5"
              onClick={() => loadDados(true)}
            >
              <RefreshCw className="size-3.5 text-slate-500" />
              <span>Atualizar</span>
            </Button>
          </div>
        </div>

        {/* Resumo executivo */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#D8ECCE]/70 pt-2.5 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5">
              <LayoutGrid className="size-3.5 text-[#5DB334]" />
              <span>
                Exibindo: <strong>{itensFiltrados.length}</strong> de {totalReciclados}{' '}
                {totalReciclados === 1 ? 'terreno' : 'terrenos'}
              </span>
            </div>
            {totalVolume > 0 && (
              <div className="flex items-center gap-1.5">
                <CircleDollarSign className="size-3.5 text-[#5DB334]" />
                <span>
                  Volume financeiro total: <strong>{formatCurrencyBRL(totalVolume)}</strong>
                </span>
              </div>
            )}
          </div>
          <span className="text-[11px] text-slate-600 hidden sm:inline-block">
            Use <strong>Reativar</strong> para restaurar à etapa anterior ou{' '}
            <strong>Descartar definitivamente</strong> para arquivar.
          </span>
        </div>
      </div>

      {/* Kanban Board das 2 Seções / Colunas de Origem */}
      <div className="scrollbar-thin flex-1 overflow-x-auto overflow-y-hidden p-4 md:p-6">
        <div className="grid min-h-full grid-cols-1 md:grid-cols-2 gap-5 max-w-7xl mx-auto">
          {/* COLUNA 1: Descartados da Prospecção Ativa (inclui Web) */}
          {(filtroOrigem === 'todas' || filtroOrigem === 'ativa') && (
            <ReciclagemColuna
              titulo="Descartados da Prospecção Ativa"
              subtitulo="Terrenos descartados no funil de prospecção ativa e varredura web"
              badgeCount={descartadosProspeccao.length}
              corHeader="border-amber-300 bg-amber-50/20"
              linhaCor="bg-amber-500"
              dotCor="bg-amber-500"
              badgeCor="bg-amber-100 text-amber-900 border-amber-200"
              itens={descartadosProspeccao}
              loading={loading}
              actionLoadingId={actionLoadingId}
              onReativar={handleReativar}
              onQualificar={(it) => setItemParaQualificar(it)}
              onDescartarDefinitivo={(it) => setItemParaDescarteDefinitivo(it)}
              onCardClick={(it) => {
                if (it.rawPipeline) setSelectedPipeline(it.rawPipeline)
              }}
            />
          )}

          {/* COLUNA 2: Descartados do Pipeline */}
          {(filtroOrigem === 'todas' || filtroOrigem === 'pipeline') && (
            <ReciclagemColuna
              titulo="Descartados do Pipeline"
              subtitulo="Oportunidades descartadas nas etapas de Qualificação, Estudo, Proposta ou Contrato"
              badgeCount={descartadosPipeline.length}
              corHeader="border-violet-300 bg-violet-50/20"
              linhaCor="bg-violet-600"
              dotCor="bg-violet-600"
              badgeCor="bg-violet-100 text-violet-900 border-violet-200"
              itens={descartadosPipeline}
              loading={loading}
              actionLoadingId={actionLoadingId}
              onReativar={handleReativar}
              onQualificar={(it) => setItemParaQualificar(it)}
              onDescartarDefinitivo={(it) => setItemParaDescarteDefinitivo(it)}
              onCardClick={(it) => {
                if (it.rawPipeline) setSelectedPipeline(it.rawPipeline)
              }}
            />
          )}
        </div>
      </div>

      {/* Slide-over de detalhes (quando for terreno do Pipeline) */}
      <TerrenoSheet
        terreno={selectedPipeline}
        open={Boolean(selectedPipeline)}
        onOpenChange={(v) => {
          if (!v) setSelectedPipeline(null)
        }}
        onUpdated={(updated) => {
          setSelectedPipeline(updated)
          setTerrenosPipeline((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
        }}
      />

      {/* Modal de confirmação: Ação Qualificar */}
      <Dialog
        open={Boolean(itemParaQualificar)}
        onOpenChange={(open) => {
          if (!open) setItemParaQualificar(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2 text-emerald-800">
              <CheckCircle2 className="size-5 text-emerald-600" />
              <DialogTitle className="text-base font-bold text-slate-900">
                Qualificar Terreno da Reciclagem?
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-slate-500 pt-1">
              Esta ação enviará o terreno diretamente para a etapa <strong>Qualificado</strong> do
              seu local de origem, sem criar duplicidades de registro.
            </DialogDescription>
          </DialogHeader>

          {itemParaQualificar && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5 text-xs">
              <div>
                <p className="font-bold text-slate-900">{itemParaQualificar.titulo}</p>
                <div className="flex flex-wrap gap-2 text-[11px] text-slate-500 mt-0.5">
                  <span>{itemParaQualificar.cidade}</span>
                  <span>•</span>
                  <span>{itemParaQualificar.subOrigem}</span>
                  {itemParaQualificar.preco > 0 && (
                    <>
                      <span>•</span>
                      <span className="font-medium text-slate-700">
                        {formatCurrencyBRL(itemParaQualificar.preco)}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 text-emerald-950 space-y-1.5 text-[11px]">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
                  <ArrowRight className="size-3.5 text-emerald-700 shrink-0" />
                  <span>Destino: {itemParaQualificar.destinoQualificadoNome}</span>
                </div>
                <p className="text-emerald-800/90 leading-relaxed">
                  ✓ O mesmo registro (ID #
                  {itemParaQualificar.id.replace(/^(pa_|pw_|pip_)/, '').slice(0, 5)}) será mantido.
                </p>
                <p className="text-emerald-800/90 leading-relaxed">
                  ✓ Receberá lastro permanente: selo <strong>"Passou pela Reciclagem"</strong> e
                  contador de ciclos atualizado.
                </p>
                {itemParaQualificar.origemTipo === 'prospeccao_ativa' && (
                  <p className="text-emerald-900 font-medium">
                    ✓ Não criará novos cards repetidos no Pipeline (reutiliza o vínculo já
                    existente).
                  </p>
                )}
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setItemParaQualificar(null)}
              disabled={Boolean(actionLoadingId)}
              className="text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleConfirmarQualificar}
              disabled={Boolean(actionLoadingId)}
              className="bg-[#5DB334] hover:bg-[#4E9D2A] text-white text-xs font-semibold gap-1.5 shadow-xs"
            >
              {actionLoadingId ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>Qualificando...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-3.5" />
                  <span>Confirmar Qualificação</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de confirmação: Descarte Definitivo */}
      <Dialog
        open={Boolean(itemParaDescarteDefinitivo)}
        onOpenChange={(open) => {
          if (!open) setItemParaDescarteDefinitivo(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2 text-rose-600">
              <AlertTriangle className="size-5" />
              <DialogTitle className="text-base font-bold text-slate-900">
                Descartar Definitivamente?
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-slate-500 pt-1">
              Esta ação encerra o ciclo de reciclagem deste terreno. Ele deixará a aba Reciclagem e
              não voltará aos Kanbans ativos.
            </DialogDescription>
          </DialogHeader>

          {itemParaDescarteDefinitivo && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2 text-xs">
              <p className="font-semibold text-slate-900">{itemParaDescarteDefinitivo.titulo}</p>
              <div className="flex flex-wrap gap-2 text-[11px] text-slate-500">
                <span>{itemParaDescarteDefinitivo.cidade}</span>
                <span>•</span>
                <span>{itemParaDescarteDefinitivo.subOrigem}</span>
                {itemParaDescarteDefinitivo.preco > 0 && (
                  <>
                    <span>•</span>
                    <span className="font-medium text-slate-700">
                      {formatCurrencyBRL(itemParaDescarteDefinitivo.preco)}
                    </span>
                  </>
                )}
              </div>
              <div className="rounded-md border border-rose-200 bg-rose-50/70 p-2 text-rose-900 text-[11px]">
                <strong className="font-semibold">Motivo registrado:</strong>{' '}
                {itemParaDescarteDefinitivo.motivo_descarte}
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setItemParaDescarteDefinitivo(null)}
              disabled={Boolean(actionLoadingId)}
              className="text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={handleConfirmarDescarteDefinitivo}
              disabled={Boolean(actionLoadingId)}
              className="bg-rose-600 hover:bg-rose-700 text-xs font-semibold gap-1.5"
            >
              {actionLoadingId ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>Descartando...</span>
                </>
              ) : (
                <>
                  <Trash2 className="size-3.5" />
                  <span>Confirmar Descarte Definitivo</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

interface ReciclagemColunaProps {
  titulo: string
  subtitulo: string
  badgeCount: number
  corHeader: string
  linhaCor: string
  dotCor: string
  badgeCor: string
  itens: ItemReciclagem[]
  loading: boolean
  actionLoadingId: string | null
  onReativar: (item: ItemReciclagem) => Promise<void>
  onQualificar: (item: ItemReciclagem) => void
  onDescartarDefinitivo: (item: ItemReciclagem) => void
  onCardClick: (item: ItemReciclagem) => void
}

function ReciclagemColuna({
  titulo,
  subtitulo,
  badgeCount,
  corHeader,
  linhaCor,
  dotCor,
  badgeCor,
  itens,
  loading,
  actionLoadingId,
  onReativar,
  onQualificar,
  onDescartarDefinitivo,
  onCardClick,
}: ReciclagemColunaProps) {
  const totalVolume = itens.reduce((acc, it) => acc + (it.preco || 0), 0)

  return (
    <section
      className={cn(
        'flex h-[calc(100vh-210px)] flex-col rounded-xl border bg-white/70 shadow-xs transition-all',
        corHeader,
      )}
    >
      {/* Cabeçalho da Seção / Coluna */}
      <div className="relative rounded-t-xl border-b bg-white px-4 pb-3.5 pt-4 shrink-0 shadow-xs">
        <span className={cn('absolute inset-x-0 top-0 h-1.5 rounded-t-xl', linhaCor)} />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={cn('size-3 rounded-full', dotCor)} />
            <h2 className="text-sm font-bold text-slate-900 md:text-base">{titulo}</h2>
          </div>
          <Badge variant="outline" className={cn('h-5 px-2 text-xs font-bold border', badgeCor)}>
            {badgeCount}
          </Badge>
        </div>
        <p className="mt-1 text-xs text-slate-500 line-clamp-1">{subtitulo}</p>
        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 border-t pt-1.5">
          <span>{totalVolume > 0 ? formatCurrencyBRL(totalVolume) : 'Volume não calculado'}</span>
          <span className="text-[10px] font-medium text-slate-500">
            {itens.length} {itens.length === 1 ? 'terreno' : 'terrenos'}
          </span>
        </div>
      </div>

      {/* Lista de Cards */}
      <div className="scrollbar-thin flex-1 space-y-3.5 overflow-y-auto p-3.5">
        {loading ? (
          <div className="space-y-3">
            <div className="flex items-center justify-center gap-2 py-4 text-xs text-slate-500">
              <Loader2 className="size-4 animate-spin text-emerald-600" />
              <span>Carregando terrenos reciclados...</span>
            </div>
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-40 rounded-xl" />
            ))}
          </div>
        ) : itens.length > 0 ? (
          itens.map((item) => {
            const isLoading = actionLoadingId === item.id

            return (
              <article
                key={item.id}
                onClick={() => onCardClick(item)}
                className={cn(
                  'group rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:border-emerald-300 hover:shadow-md',
                  item.rawPipeline && 'cursor-pointer',
                )}
              >
                {/* Cabeçalho do Card */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {/* Etiqueta de Origem */}
                    <Badge
                      className={cn(
                        'h-5 border-0 px-2 text-[9px] uppercase tracking-wide font-semibold',
                        item.origemTipo === 'pipeline'
                          ? 'bg-violet-100 text-violet-800'
                          : 'bg-amber-100 text-amber-800',
                      )}
                    >
                      {item.subOrigem ||
                        (item.origemTipo === 'pipeline' ? 'Pipeline' : 'Prospecção Ativa')}
                    </Badge>

                    {item.fase_anterior && (
                      <Badge
                        variant="outline"
                        className="h-5 border-slate-200 text-slate-500 text-[9px] px-1.5"
                      >
                        Volta para: {item.fase_anterior}
                      </Badge>
                    )}

                    {(item.ciclo_reciclagem || 0) > 0 && (
                      <Badge
                        variant="outline"
                        className="h-5 border-emerald-300 bg-emerald-50 text-emerald-800 text-[9px] px-1.5 font-semibold"
                      >
                        {item.ciclo_reciclagem}º ciclo
                      </Badge>
                    )}
                  </div>

                  <span className="text-[10px] text-slate-400">
                    #
                    {item.id
                      .replace(/^(pa_|pw_|pip_)/, '')
                      .slice(0, 5)
                      .toUpperCase()}
                  </span>
                </div>

                {/* Título */}
                <h3 className="mt-2 line-clamp-2 text-sm font-bold text-slate-900 group-hover:text-emerald-700">
                  {item.titulo}
                </h3>

                {/* Informações: Preço, Área, Cidade */}
                <div className="mt-2.5 space-y-1.5 text-[11px] text-slate-600">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="size-3.5 text-slate-400 shrink-0" />
                    <span>
                      {item.cidade} {item.estado ? `(${item.estado})` : ''}
                    </span>
                  </p>

                  <div className="flex items-center justify-between pt-0.5">
                    <p className="flex items-center gap-1.5 font-bold text-slate-900">
                      <CircleDollarSign className="size-3.5 text-emerald-600" />
                      {item.preco > 0 ? formatCurrencyBRL(item.preco) : 'Sob consulta'}
                    </p>
                    {item.area_m2 > 0 && (
                      <p className="flex items-center gap-1 text-slate-500 font-medium">
                        <Ruler className="size-3.5 text-slate-400" />
                        {item.area_m2.toLocaleString('pt-BR')} m²
                      </p>
                    )}
                  </div>
                </div>

                {/* Motivo do Descarte em Destaque */}
                <div className="mt-3 rounded-lg border border-red-200 bg-red-50/70 p-2.5 text-xs">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-red-800 uppercase tracking-wide">
                    <span>Motivo do descarte:</span>
                    {item.data_descarte && (
                      <span className="font-normal text-red-600">
                        {new Date(item.data_descarte).toLocaleDateString('pt-BR')}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 font-medium text-red-950 text-[11px] leading-relaxed line-clamp-2">
                    {item.motivo_descarte}
                  </p>
                </div>

                {/* Link do anúncio ou Contato se disponível */}
                {item.link_anuncio && (
                  <div className="mt-2.5 pt-1">
                    <a
                      href={item.link_anuncio}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 hover:text-emerald-800 hover:underline"
                    >
                      <ExternalLink className="size-3" />
                      <span className="truncate">Ver anúncio / fonte original</span>
                    </a>
                  </div>
                )}

                {/* Botões de Ação Solicitados: Qualificar (novo), Reativar e Descartar Definitivamente */}
                <div
                  className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Botão Qualificar */}
                  <Button
                    size="sm"
                    disabled={isLoading}
                    onClick={() => onQualificar(item)}
                    className="flex-1 min-w-[110px] h-8 text-xs font-semibold bg-[#5DB334] hover:bg-[#4E9D2A] text-white gap-1.5 shadow-2xs"
                    title="Enviar diretamente para a etapa Qualificado"
                  >
                    <CheckCircle2 className="size-3.5" />
                    <span>Qualificar</span>
                  </Button>

                  {/* Botão Reativar */}
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isLoading}
                    onClick={() => onReativar(item)}
                    className="h-8 text-xs font-semibold border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 gap-1.5 shadow-2xs"
                    title={`Restaurar para a etapa de origem: ${item.fase_anterior || 'Origem'}`}
                  >
                    {isLoading ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="size-3.5 text-emerald-700" />
                    )}
                    <span>Reativar</span>
                  </Button>

                  {/* Botão Descarte Definitivo */}
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isLoading}
                    onClick={() => onDescartarDefinitivo(item)}
                    className="h-8 px-2 text-xs font-semibold border-rose-200 text-rose-700 hover:bg-rose-50 gap-1"
                    title="Descartar definitivamente"
                  >
                    <Trash2 className="size-3.5" />
                    <span className="hidden xl:inline">Descartar def.</span>
                  </Button>
                </div>
              </article>
            )
          })
        ) : (
          <div className="flex h-44 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-center p-4 bg-white/40">
            <RefreshCw className="size-6 text-slate-300 mb-2" />
            <p className="text-xs font-semibold text-slate-600">
              Nenhum terreno na Reciclagem nesta seção
            </p>
            <p className="mt-1 text-[11px] text-slate-400 max-w-xs">
              Quando descartar terrenos com a opção "Reciclar" nos Kanbans, eles aparecerão aqui.
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
