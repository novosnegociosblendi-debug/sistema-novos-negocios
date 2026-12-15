import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Globe,
  ExternalLink,
  MapPin,
  Maximize2,
  DollarSign,
  Search,
  Sparkles,
  Inbox,
  RefreshCw,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Filter,
  Building,
  TrendingUp,
  BarChart3,
  SlidersHorizontal,
  AlertTriangle,
  Edit2,
  Info,
  Plus,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { RelatorioProspeccaoWeb } from '@/components/RelatorioProspeccaoWeb'
import { FunilProspeccaoCidade } from '@/components/FunilProspeccaoCidade'
import { cn, formatCurrencyBRL } from '@/lib/utils'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import {
  listarTerrenosProspectados,
  descartarTerrenoProspectado,
  reciclarTerrenoProspectado,
  reativarTerrenoProspectado,
  executarProspeccaoWeb,
  promoverTerrenoParaPipeline,
  observarTerrenosProspeccao,
  atualizarLinkAnuncioProspectado,
  isLinkAnuncioSuspeito,
  type TerrenoProspectado,
} from '@/services/prospeccao'
import { CadastroManualDialog } from '@/components/CadastroManualDialog'
import pb from '@/lib/pocketbase/client'
import { useToast } from '@/hooks/use-toast'

export type { TerrenoProspectado }

export function TerrenoCardProspectado({
  terreno,
  onPromover,
  promovendo,
  onDescartar,
  onReciclar,
  onReativar,
  onEditarLink,
  processandoAcao,
}: {
  terreno: TerrenoProspectado
  onPromover?: (terreno: TerrenoProspectado) => void
  promovendo?: boolean
  onDescartar?: (terreno: TerrenoProspectado) => void
  onReciclar?: (terreno: TerrenoProspectado) => void
  onReativar?: (terreno: TerrenoProspectado) => void
  onEditarLink?: (terreno: TerrenoProspectado) => void
  processandoAcao?: boolean
}) {
  const isPromovido = terreno.status === 'promovido' || Boolean(terreno.promovido_terreno_id)
  const isDescartado = terreno.status === 'descartado'
  const isSuspeito = isLinkAnuncioSuspeito(terreno)

  return (
    <Card
      className={`flex flex-col overflow-hidden border-slate-200 bg-white shadow-xs transition-all hover:shadow-md ${
        isDescartado
          ? 'border-rose-200 bg-rose-50/20 opacity-90'
          : isPromovido
            ? 'border-emerald-300 ring-1 ring-emerald-100 bg-slate-50/40'
            : isSuspeito
              ? 'border-amber-200 hover:border-amber-300'
              : 'hover:border-emerald-300'
      }`}
    >
      <CardHeader className="p-4 pb-2">
        <div className="flex items-start justify-between gap-2">
          <Badge
            variant="outline"
            className="border-emerald-200 bg-emerald-50 text-emerald-800 text-[10px] font-semibold max-w-[130px] truncate"
            title={terreno.fonte || 'Web'}
          >
            {terreno.fonte || 'Web'}
          </Badge>
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {isSuspeito && (
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge
                      variant="outline"
                      className="border-amber-300 bg-amber-50 text-amber-800 text-[10px] px-1.5 py-0.5 gap-1 font-medium cursor-help"
                    >
                      <AlertTriangle className="size-3 text-amber-600 shrink-0" />
                      <span>Link pode estar desatualizado</span>
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-xs text-xs bg-slate-900 text-white">
                    <p>
                      {terreno.link_motivo_suspeito ||
                        'A URL capturada parece ser de busca/listagem genérica ou pode estar expirada no portal de origem.'}
                    </p>
                    <p className="mt-1 text-amber-300 text-[10px]">
                      Você pode clicar em "Editar Link" para salvar a URL exata do imóvel.
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}

            {isDescartado ? (
              <Badge className="bg-rose-100 text-rose-800 hover:bg-rose-100 border border-rose-200 text-[10px] px-1.5 py-0.5">
                Descartado
              </Badge>
            ) : isPromovido ? (
              <Badge className="bg-emerald-600 text-white hover:bg-emerald-600 text-[10px] px-1.5 py-0.5 gap-1">
                <CheckCircle2 className="size-3" />
                Pipeline
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="border-emerald-300 text-emerald-800 bg-emerald-50/60 text-[10px] px-1.5 py-0.5"
              >
                Disponível
              </Badge>
            )}
            {terreno.data_captura && (
              <span className="text-[11px] text-slate-400">
                {new Date(terreno.data_captura).toLocaleDateString('pt-BR')}
              </span>
            )}
          </div>
        </div>
        <h3
          className="mt-2 line-clamp-2 text-base font-semibold text-slate-900 group-hover:text-emerald-700"
          title={terreno.titulo}
        >
          {terreno.titulo}
        </h3>
      </CardHeader>

      <CardContent className="flex-1 px-4 py-2 space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <MapPin className="size-3.5 shrink-0 text-emerald-600" />
          <span className="truncate font-medium">
            {terreno.cidade}
            {terreno.estado ? ` - ${terreno.estado}` : ''}
          </span>
          <span className="text-slate-300">•</span>
          <span className="text-slate-500">
            {terreno.cidade?.toLowerCase().includes('maring')
              ? 'Critério Maringá ≥ 3.500 m²'
              : 'Critério Londrina ≥ 5.000 m²'}
          </span>
        </div>

        {terreno.bairro && (
          <p className="text-xs text-slate-600 truncate" title={terreno.bairro}>
            <span className="font-medium text-slate-500">Bairro:</span> {terreno.bairro}
          </p>
        )}

        {terreno.observacoes && (
          <p
            className="text-[11px] text-slate-500 line-clamp-2 rounded-lg bg-slate-50 border border-slate-100 p-2"
            title={terreno.observacoes}
          >
            {terreno.observacoes}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
            <span className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
              <DollarSign className="size-3 text-emerald-600" />
              Preço
            </span>
            <p className="mt-0.5 text-sm font-bold text-slate-900">
              {terreno.preco != null && terreno.preco > 0
                ? formatCurrencyBRL(terreno.preco)
                : 'Sob consulta'}
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
            <span className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
              <Maximize2 className="size-3 text-emerald-600" />
              Área
            </span>
            <p className="mt-0.5 text-sm font-bold text-slate-900">
              {terreno.area_m2 != null
                ? `${Number(terreno.area_m2).toLocaleString('pt-BR')} m²`
                : 'Não informada'}
            </p>
          </div>
        </div>

        {/* Motivo de descarte quando descartado */}
        {isDescartado && terreno.motivo_descarte && (
          <div className="rounded-lg bg-rose-50 p-2 border border-rose-100 text-[11px] text-rose-800">
            <span className="font-semibold block">Motivo do descarte:</span>
            <p className="mt-0.5 text-slate-700 line-clamp-2">{terreno.motivo_descarte}</p>
          </div>
        )}
      </CardContent>

      <CardFooter className="border-t border-slate-100 p-3 bg-slate-50/60 flex flex-col gap-2">
        <div className="flex w-full items-center gap-2">
          <Button
            variant={isSuspeito ? 'outline' : 'outline'}
            size="sm"
            className={`flex-1 text-xs font-medium gap-1.5 h-8 ${
              isSuspeito
                ? 'border-amber-300 bg-amber-50/50 text-amber-900 hover:bg-amber-100/70'
                : 'border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
            asChild
          >
            <a
              href={terreno.link_anuncio}
              target="_blank"
              rel="noopener noreferrer"
              title={
                isSuspeito
                  ? 'Atenção: Este link pode apontar para página de busca ou anúncio expirado'
                  : 'Abrir anúncio original'
              }
            >
              {isSuspeito && <AlertTriangle className="size-3.5 text-amber-600 shrink-0" />}
              <span>Ver anúncio</span>
              <ExternalLink className="size-3.5" />
            </a>
          </Button>

          {onEditarLink && (
            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onEditarLink?.(terreno)}
                    className="h-8 w-8 p-0 border-slate-200 text-slate-600 hover:text-emerald-700 hover:bg-slate-100 shrink-0"
                    title="Editar link do anúncio"
                  >
                    <Edit2 className="size-3.5" />
                    <span className="sr-only">Editar link</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs">
                  Editar URL do anúncio
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}

          {isDescartado ? (
            <div className="flex items-center gap-1.5">
              {!terreno.reciclado && onReciclar && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={processandoAcao}
                  onClick={() => onReciclar?.(terreno)}
                  className="text-xs font-semibold border-emerald-400 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100 gap-1 h-8"
                >
                  <RefreshCw className="size-3 text-emerald-700" />
                  <span>Reciclar</span>
                </Button>
              )}
              {terreno.reciclado && (
                <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[10px] h-7 px-2">
                  Na Reciclagem
                </Badge>
              )}
              <Button
                variant="outline"
                size="sm"
                disabled={processandoAcao}
                onClick={() => onReativar?.(terreno)}
                className="text-xs font-semibold border-slate-300 text-slate-700 hover:bg-slate-50 gap-1.5 h-8"
              >
                <span>Reativar</span>
              </Button>
            </div>
          ) : !isPromovido ? (
            <Button
              variant="outline"
              size="sm"
              disabled={processandoAcao}
              onClick={() => onDescartar?.(terreno)}
              className="text-xs font-medium border-rose-200 text-rose-700 hover:bg-rose-50 gap-1.5 h-8"
            >
              <span>Descartar</span>
            </Button>
          ) : null}
        </div>

        {!isDescartado && (
          <Button
            size="sm"
            disabled={isPromovido || promovendo || processandoAcao}
            onClick={() => onPromover?.(terreno)}
            className={`w-full text-xs font-medium gap-1.5 transition-all h-8 ${
              isPromovido
                ? 'bg-slate-200 text-slate-600 hover:bg-slate-200 cursor-default'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
            }`}
          >
            {promovendo ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Promovendo...</span>
              </>
            ) : isPromovido ? (
              <>
                <CheckCircle2 className="size-3.5 text-emerald-700" />
                <span>Promovido ao Pipeline (Qualificação)</span>
              </>
            ) : (
              <>
                <ArrowRight className="size-3.5" />
                <span>Promover para Pipeline</span>
              </>
            )}
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}

export default function ProspeccaoWeb() {
  const location = useLocation()
  const params = new URLSearchParams(location.search)

  const [terrenosProspectados, setTerrenosProspectados] = useState<TerrenoProspectado[]>([])
  const [carregando, setCarregando] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [executandoScraping, setExecutandoScraping] = useState(false)
  const [promovendoId, setPromovendoId] = useState<string | null>(null)
  const [highlightId, setHighlightId] = useState<string | null>(params.get('destaque'))
  const [busca, setBusca] = useState('')
  const [filtroCidade, setFiltroCidade] = useState<string>('todas')
  const [filtroStatus, setFiltroStatus] = useState<string>('disponivel')
  const [abaAtiva, setAbaAtiva] = useState<'cards' | 'relatorio' | 'funil_cidade'>('cards')
  const [falhasVarredura, setFalhasVarredura] = useState<
    Array<{ site: string; cidade?: string; status: string; message?: string }>
  >([])
  const [terrenoParaDescartar, setTerrenoParaDescartar] = useState<TerrenoProspectado | null>(null)
  const [motivoDescarte, setMotivoDescarte] = useState('')
  const [descartando, setDescartando] = useState(false)
  const [reciclandoModal, setReciclandoModal] = useState(false)
  const [reativandoId, setReativandoId] = useState<string | null>(null)
  const [cadastroManualOpen, setCadastroManualOpen] = useState(false)

  // Estado para Edição Manual do Link
  const [terrenoParaEditarLink, setTerrenoParaEditarLink] = useState<TerrenoProspectado | null>(
    null,
  )
  const [novoLinkInput, setNovoLinkInput] = useState('')
  const [salvandoLink, setSalvandoLink] = useState(false)

  const { toast } = useToast()

  const carregarDados = useCallback(
    async (isInitial = false) => {
      if (isInitial) setCarregando(true)
      try {
        const lista = await listarTerrenosProspectados()
        setTerrenosProspectados(lista)
        setLoadError(null)
      } catch (err) {
        console.error('Erro ao carregar prospecções:', err)
        if (isInitial) {
          setLoadError('Não foi possível carregar os terrenos prospectados no momento.')
        }
        toast({
          title: 'Aviso',
          description: 'Não foi possível carregar os terrenos prospectados.',
          variant: 'destructive',
        })
      } finally {
        if (isInitial) setCarregando(false)
      }
    },
    [toast],
  )

  // Busca inicial independente do realtime + disparo da auditoria real de links se pendente
  useEffect(() => {
    carregarDados(true)
    const auditada = sessionStorage.getItem('auditoria_real_links_v1')
    if (!auditada) {
      sessionStorage.setItem('auditoria_real_links_v1', 'true')
      pb.send('/backend/v1/custom/executar-auditoria-links', { method: 'GET' })
        .then((res) => {
          console.log('[Auditoria Real Links]', res)
          carregarDados(false)
        })
        .catch((e) => console.warn('Auditoria inicial links:', e))
    }
  }, [carregarDados])

  // Assinatura realtime com retry e unmount
  useEffect(() => {
    const unsubscribe = observarTerrenosProspeccao(() => {
      carregarDados(false)
    })
    return () => {
      unsubscribe?.()
    }
  }, [carregarDados])

  // Fallback leve: re-fetch a cada 30 segundos
  useEffect(() => {
    const interval = setInterval(() => {
      carregarDados(false)
    }, 30000)
    return () => clearInterval(interval)
  }, [carregarDados])

  // Suporte a destaque via query params (ex: /prospeccao-web?destaque=xyz)
  useEffect(() => {
    const destaque = params.get('destaque')

    if (destaque) {
      setHighlightId(destaque)

      // Se o terreno for descartado ou promovido, ajusta o filtro de status para encontrá-lo
      if (terrenosProspectados.length > 0) {
        const achado = terrenosProspectados.find((t) => t.id === destaque)
        if (achado) {
          if (achado.status === 'descartado') {
            setFiltroStatus('descartado')
          } else if (achado.status === 'promovido' || achado.promovido_terreno_id) {
            setFiltroStatus('promovido')
          }
          setAbaAtiva('cards')
        }
      }

      const timerScroll = setTimeout(() => {
        const el = document.getElementById(`card-pw-${destaque}`)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      }, 350)

      const timerPulse = setTimeout(() => {
        setHighlightId(null)
      }, 5000)

      return () => {
        clearTimeout(timerScroll)
        clearTimeout(timerPulse)
      }
    }
  }, [location.search, terrenosProspectados])

  const handleExecutarVarredura = async () => {
    setExecutandoScraping(true)
    try {
      const res = await executarProspeccaoWeb()
      const falhas = (res.detalhes || []).filter((d) => d.status !== 'ok')
      setFalhasVarredura(falhas)

      toast({
        title: 'Varredura concluída com sucesso!',
        description: `${res.novos_capturados} novos terrenos capturados em ${res.total_portais_consultados || 62} portais consultados (${falhas.length} com bloqueio/timeout).`,
      })
      await carregarDados()
    } catch (err) {
      console.error('Erro ao executar prospecção web:', err)
      toast({
        title: 'Erro na varredura',
        description: 'Ocorreu uma falha ao rodar os scrapers locais.',
        variant: 'destructive',
      })
    } finally {
      setExecutandoScraping(false)
    }
  }

  const handlePromover = async (terreno: TerrenoProspectado) => {
    setPromovendoId(terreno.id)
    try {
      const res = await promoverTerrenoParaPipeline(terreno.id)
      toast({
        title: 'Terreno Promovido para Pipeline!',
        description:
          res.mensagem ||
          `"${terreno.titulo}" foi inserido no Pipeline principal na coluna 'Qualificação'.`,
      })
      setTerrenosProspectados((prev) =>
        prev.map((t) =>
          t.id === terreno.id
            ? {
                ...t,
                status: 'promovido',
                promovido_terreno_id: res.terreno_id,
                promovido_em: new Date().toISOString(),
              }
            : t,
        ),
      )
    } catch (err) {
      console.error('Erro ao promover terreno:', err)
      const errorMsg =
        (err as { message?: string })?.message ||
        'Não foi possível mover o imóvel para o pipeline principal.'
      toast({
        title: 'Falha na promoção',
        description: errorMsg,
        variant: 'destructive',
      })
    } finally {
      setPromovendoId(null)
    }
  }

  const handleAbrirDescarte = (terreno: TerrenoProspectado) => {
    setTerrenoParaDescartar(terreno)
    // Se o link for suspeito/desatualizado, sugere automaticamente "Link expirado"
    if (isLinkAnuncioSuspeito(terreno)) {
      setMotivoDescarte('Link expirado')
    } else {
      setMotivoDescarte('')
    }
  }

  const handleAbrirEdicaoLink = (terreno: TerrenoProspectado) => {
    setTerrenoParaEditarLink(terreno)
    setNovoLinkInput(terreno.link_anuncio || '')
  }

  const handleSalvarNovoLink = async () => {
    if (!terrenoParaEditarLink) return
    const linkTrim = novoLinkInput.trim()
    if (!linkTrim) {
      toast({
        title: 'URL obrigatória',
        description: 'Por favor, informe a URL do anúncio.',
        variant: 'destructive',
      })
      return
    }

    setSalvandoLink(true)
    try {
      const atualizado = await atualizarLinkAnuncioProspectado(terrenoParaEditarLink.id, linkTrim)
      setTerrenosProspectados((prev) =>
        prev.map((t) => (t.id === terrenoParaEditarLink.id ? atualizado : t)),
      )
      toast({
        title: 'Link atualizado com sucesso!',
        description: atualizado.link_suspeito
          ? 'O link foi salvo, mas ainda possui padrão de página genérica ou busca.'
          : 'O link foi atualizado e o selo de suspeito foi removido.',
      })
      setTerrenoParaEditarLink(null)
      setNovoLinkInput('')
    } catch (err) {
      console.error('Erro ao atualizar link:', err)
      toast({
        title: 'Erro ao salvar link',
        description: 'Não foi possível atualizar o link do anúncio.',
        variant: 'destructive',
      })
    } finally {
      setSalvandoLink(false)
    }
  }

  const handleConfirmarDescarte = async () => {
    if (!terrenoParaDescartar) return
    setDescartando(true)
    try {
      await descartarTerrenoProspectado(terrenoParaDescartar.id, motivoDescarte)
      setTerrenosProspectados((prev) =>
        prev.map((t) =>
          t.id === terrenoParaDescartar.id
            ? {
                ...t,
                status: 'descartado',
                motivo_descarte: motivoDescarte.trim() || undefined,
                descartado_em: new Date().toISOString(),
              }
            : t,
        ),
      )
      toast({
        title: 'Terreno descartado',
        description: `"${terrenoParaDescartar.titulo}" foi marcado como descartado.`,
      })
      setTerrenoParaDescartar(null)
      setMotivoDescarte('')
    } catch (err) {
      console.error('Erro ao descartar terreno:', err)
      toast({
        title: 'Erro ao descartar',
        description: 'Não foi possível registrar o descarte.',
        variant: 'destructive',
      })
    } finally {
      setDescartando(false)
    }
  }

  const handleConfirmarReciclagem = async () => {
    if (!terrenoParaDescartar) return
    setReciclandoModal(true)
    try {
      await reciclarTerrenoProspectado(terrenoParaDescartar.id, motivoDescarte)
      setTerrenosProspectados((prev) =>
        prev.map((t) =>
          t.id === terrenoParaDescartar.id
            ? {
                ...t,
                status: 'descartado',
                motivo_descarte: motivoDescarte.trim() || 'Enviado para Reciclagem',
                descartado_em: new Date().toISOString(),
                reciclado: true,
                reciclado_em: new Date().toISOString(),
              }
            : t,
        ),
      )
      toast({
        title: 'Terreno enviado para Reciclagem!',
        description: `"${terrenoParaDescartar.titulo}" agora está listado na aba Reciclagem.`,
      })
      setTerrenoParaDescartar(null)
      setMotivoDescarte('')
    } catch (err) {
      console.error('Erro ao reciclar terreno:', err)
      toast({
        title: 'Erro ao reciclar',
        description: 'Não foi possível enviar o terreno para reciclagem.',
        variant: 'destructive',
      })
    } finally {
      setReciclandoModal(false)
    }
  }

  const handleReciclarCardDireto = async (terreno: TerrenoProspectado) => {
    setReativandoId(terreno.id)
    try {
      await reciclarTerrenoProspectado(
        terreno.id,
        terreno.motivo_descarte || 'Enviado para Reciclagem via Prospecção Web',
      )
      setTerrenosProspectados((prev) =>
        prev.map((t) =>
          t.id === terreno.id
            ? {
                ...t,
                reciclado: true,
                reciclado_em: new Date().toISOString(),
              }
            : t,
        ),
      )
      toast({
        title: 'Terreno enviado para Reciclagem!',
        description: `"${terreno.titulo}" agora está na aba Reciclagem.`,
      })
    } catch {
      toast({
        title: 'Erro ao reciclar',
        description: 'Não foi possível enviar para reciclagem.',
        variant: 'destructive',
      })
    } finally {
      setReativandoId(null)
    }
  }

  const handleReativar = async (terreno: TerrenoProspectado) => {
    setReativandoId(terreno.id)
    try {
      await reativarTerrenoProspectado(terreno.id)
      setTerrenosProspectados((prev) =>
        prev.map((t) =>
          t.id === terreno.id
            ? {
                ...t,
                status: 'disponivel',
                motivo_descarte: undefined,
                descartado_em: undefined,
              }
            : t,
        ),
      )
      toast({
        title: 'Terreno reativado',
        description: `"${terreno.titulo}" voltou para a lista de disponíveis.`,
      })
    } catch (err) {
      console.error('Erro ao reativar terreno:', err)
      toast({
        title: 'Erro ao reativar',
        description: 'Não foi possível reativar o terreno.',
        variant: 'destructive',
      })
    } finally {
      setReativandoId(null)
    }
  }

  // Filtragem
  const terrenosFiltrados = terrenosProspectados.filter((item) => {
    const textoMatch = `${item.titulo} ${item.cidade} ${item.fonte}`
      .toLowerCase()
      .includes(busca.toLowerCase())

    // Normaliza acentos para que "maringa" case com "Maringá", "araucaria" com "Araucária" etc.
    const normalizarTextoCidade = (v: string) =>
      v
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')

    const cidadeMatch =
      filtroCidade === 'todas' ||
      normalizarTextoCidade(item.cidade).includes(normalizarTextoCidade(filtroCidade))

    const isPromovido = item.status === 'promovido' || Boolean(item.promovido_terreno_id)
    const isDescartado = item.status === 'descartado'

    const statusMatch =
      filtroStatus === 'todos' ||
      (filtroStatus === 'promovido' && isPromovido) ||
      (filtroStatus === 'descartado' && isDescartado) ||
      (filtroStatus === 'disponivel' && !isPromovido && !isDescartado)

    return textoMatch && cidadeMatch && statusMatch
  })

  const navigate = useNavigate()

  const totalMapeados = terrenosProspectados.length
  const totalDescartados = terrenosProspectados.filter((t) => t.status === 'descartado').length
  const promovidosItens = terrenosProspectados.filter(
    (t) => t.status === 'promovido' || Boolean(t.promovido_terreno_id),
  )
  const totalPromovidos = promovidosItens.length
  const totalDisponiveis = terrenosProspectados.filter(
    (t) => t.status !== 'descartado' && t.status !== 'promovido' && !t.promovido_terreno_id,
  ).length

  const handleNavegarParaPromovidos = () => {
    const idsValidos = Array.from(
      new Set(
        promovidosItens
          .map((t) => t.promovido_terreno_id)
          .filter((id): id is string => Boolean(id && typeof id === 'string')),
      ),
    )

    navigate('/', {
      state: {
        destacarOrigem: 'Prospecção Web',
        terrenoIds: idsValidos,
        terrenoId: idsValidos.length === 1 ? idsValidos[0] : undefined,
      },
    })
  }

  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)]">
      {/* Faixa superior verde claro com filtros e abas */}
      <div className="border-b border-[#D8ECCE] bg-[#F1F8EC] px-4 py-4 md:px-8 shrink-0">
        <div className="mx-auto max-w-7xl space-y-4">
          {/* Mensagem de Erro com Botão Tentar Novamente */}
          {loadError && !carregando && (
            <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              <div className="flex items-center gap-2">
                <span className="font-semibold">{loadError}</span>
                <span className="text-rose-600">Verifique sua conexão ou tente recarregar.</span>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="h-7 border-rose-300 bg-white text-rose-800 hover:bg-rose-100 text-xs font-semibold gap-1.5"
                onClick={() => carregarDados(true)}
              >
                <RefreshCw className="size-3" />
                Tentar novamente
              </Button>
            </div>
          )}

          {/* Cabeçalho */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-slate-950">Prospecção Web</h1>
                <Badge className="border-[#CBE9B6] bg-white text-[#2E5E1D] font-semibold hover:bg-white">
                  <Sparkles className="mr-1 size-3 text-[#5DB334]" />
                  Rotina Diária Ativa
                </Badge>
              </div>
              <p className="mt-1 text-sm text-slate-600 max-w-2xl">
                Monitoramento diário automático nos 62 portais imobiliários locais. Premissas de
                área mínima por cidade:
                <strong> Londrina ≥ 5.000 m²</strong> e <strong>Maringá ≥ 3.500 m²</strong> (sem
                preço mínimo em ambas).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCadastroManualOpen(true)}
                className="border-[#5DB334] text-[#2E5E1D] hover:bg-[#EAF6E2] font-medium gap-1.5 h-9 bg-white"
              >
                <Plus className="size-3.5" />
                <span>Cadastrar Terreno</span>
              </Button>

              <Button
                variant="default"
                size="sm"
                onClick={handleExecutarVarredura}
                disabled={executandoScraping}
                className="bg-[#5DB334] hover:bg-[#4E9D2A] text-white font-medium shadow-xs gap-1.5 h-9"
              >
                <RefreshCw className={`size-3.5 ${executandoScraping ? 'animate-spin' : ''}`} />
                <span>{executandoScraping ? 'Varrendo sites...' : 'Executar Varredura Agora'}</span>
              </Button>

              <Badge
                variant="outline"
                className="text-xs text-slate-700 bg-white border-[#D8ECCE] py-1.5 px-3 shadow-2xs"
              >
                {terrenosProspectados.length}{' '}
                {terrenosProspectados.length === 1 ? 'capturado' : 'capturados'}
              </Badge>
            </div>
          </div>

          {/* Seletor de Visão: Vitrine de Terrenos vs Relatório Analítico vs Funil por Cidade */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#D8ECCE]/70 pt-3">
            <Tabs
              value={abaAtiva}
              onValueChange={(v) => setAbaAtiva(v as 'cards' | 'relatorio' | 'funil_cidade')}
              className="w-full sm:w-auto"
            >
              <TabsList className="bg-white border border-[#D8ECCE] p-1 h-10 shadow-2xs">
                <TabsTrigger
                  value="cards"
                  className="text-xs sm:text-sm font-semibold px-3.5 data-[state=active]:bg-emerald-800 data-[state=active]:text-white"
                >
                  <Building className="size-4 mr-1.5" />
                  Vitrine de Terrenos ({terrenosProspectados.length})
                </TabsTrigger>
                <TabsTrigger
                  value="relatorio"
                  className="text-xs sm:text-sm font-semibold px-3.5 data-[state=active]:bg-emerald-800 data-[state=active]:text-white"
                >
                  <BarChart3 className="size-4 mr-1.5" />
                  Relatório & Funil Analítico
                </TabsTrigger>
                <TabsTrigger
                  value="funil_cidade"
                  className="text-xs sm:text-sm font-semibold px-3.5 data-[state=active]:bg-emerald-800 data-[state=active]:text-white"
                >
                  <MapPin className="size-4 mr-1.5" />
                  Funil por Cidade (Londrina & Maringá)
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <span className="hidden sm:inline-block text-xs text-slate-600">
              Monitoramento em 62 portais imobiliários (Londrina e Maringá)
            </span>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-7xl p-5 md:p-8 space-y-6 flex-1">
        {abaAtiva === 'funil_cidade' ? (
          <FunilProspeccaoCidade
            terrenos={terrenosProspectados}
            onPromover={handlePromover}
            promovendoId={promovendoId}
          />
        ) : abaAtiva === 'relatorio' ? (
          <RelatorioProspeccaoWeb
            terrenos={terrenosProspectados}
            onAtualizar={carregarDados}
            loading={carregando}
            onPromover={handlePromover}
            promovendoId={promovendoId}
            falhasUltimaVarredura={falhasVarredura}
          />
        ) : (
          <>
            {/* Cards de Métricas Rápidas */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="p-4 border-slate-200 bg-white flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-slate-500">Total Mapeado</span>
                  <p className="text-2xl font-bold text-slate-900 mt-0.5">{totalMapeados}</p>
                  <span className="text-[11px] text-slate-400">
                    Londrina ≥ 5.000 m² | Maringá ≥ 3.500 m²
                  </span>
                </div>
                <div className="size-10 rounded-xl bg-slate-100 grid place-items-center text-slate-600">
                  <Building className="size-5" />
                </div>
              </Card>

              <Card className="p-4 border-slate-200 bg-white flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-slate-500">Disponíveis</span>
                  <p className="text-2xl font-bold text-emerald-700 mt-0.5">{totalDisponiveis}</p>
                  <span className="text-[11px] text-slate-400">Aguardando promoção</span>
                </div>
                <div className="size-10 rounded-xl bg-emerald-50 grid place-items-center text-emerald-600">
                  <Inbox className="size-5" />
                </div>
              </Card>

              <Card
                onClick={handleNavegarParaPromovidos}
                className="p-4 border-slate-200 bg-white flex items-center justify-between cursor-pointer transition-all hover:border-blue-300 hover:shadow-md hover:-translate-y-0.5"
              >
                <div>
                  <span className="text-xs font-medium text-slate-500">Promovidos (Pipeline)</span>
                  <p className="text-2xl font-bold text-blue-700 mt-0.5">{totalPromovidos}</p>
                  <span className="text-[11px] text-slate-400">Fase Qualificação</span>
                </div>
                <div className="size-10 rounded-xl bg-blue-50 grid place-items-center text-blue-600">
                  <TrendingUp className="size-5" />
                </div>
              </Card>

              <Card className="p-4 border-slate-200 bg-white flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-slate-500">Descartados</span>
                  <p className="text-2xl font-bold text-rose-700 mt-0.5">{totalDescartados}</p>
                  <span className="text-[11px] text-slate-400">
                    {totalMapeados > 0
                      ? `${((totalDescartados / totalMapeados) * 100).toFixed(1)}% do total`
                      : '0%'}
                  </span>
                </div>
                <div className="size-10 rounded-xl bg-rose-50 grid place-items-center text-rose-600">
                  <Filter className="size-5" />
                </div>
              </Card>
            </div>

            {/* Barra de Filtros / Busca */}
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="relative w-full sm:max-w-md">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar por título, cidade ou imobiliária..."
                  className="h-10 bg-white pl-9 text-sm border-slate-200"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Select value={filtroCidade} onValueChange={setFiltroCidade}>
                  <SelectTrigger className="h-10 w-full sm:w-40 bg-white text-xs border-slate-200">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="size-3.5 text-slate-400" />
                      <SelectValue placeholder="Cidade" />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todas as cidades</SelectItem>
                    <SelectItem value="londrina">Londrina</SelectItem>
                    <SelectItem value="maringa">Maringá</SelectItem>
                    <SelectItem value="araucaria">Araucária</SelectItem>
                    <SelectItem value="rolandia">Rolândia</SelectItem>
                    <SelectItem value="marialva">Marialva</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={filtroStatus} onValueChange={setFiltroStatus}>
                  <SelectTrigger className="h-10 w-full sm:w-40 bg-white text-xs border-slate-200">
                    <div className="flex items-center gap-1.5">
                      <Filter className="size-3.5 text-slate-400" />
                      <SelectValue placeholder="Status" />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="disponivel">Disponíveis</SelectItem>
                    <SelectItem value="promovido">Promovidos</SelectItem>
                    <SelectItem value="descartado">Descartados</SelectItem>
                    <SelectItem value="todos">Todos status</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Lista ou Estado Vazio */}
            {carregando ? (
              <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
                <Loader2 className="size-8 animate-spin text-emerald-600" />
                <p className="text-sm">Carregando terrenos da prospecção web...</p>
              </div>
            ) : terrenosFiltrados.length === 0 ? (
              <Card className="border-dashed border-2 border-slate-200 bg-white/70 py-16 px-6 text-center shadow-xs">
                <div className="mx-auto flex max-w-md flex-col items-center">
                  <div className="grid size-16 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 ring-8 ring-emerald-50/50">
                    <Globe className="size-8" />
                  </div>

                  <h2 className="mt-5 text-lg font-semibold text-slate-900">
                    Nenhum terreno encontrado com os filtros atuais
                  </h2>

                  <p className="mt-2 text-sm text-slate-500 leading-relaxed">
                    Verifique sua busca ou execute uma nova varredura nos sites locais de Londrina e
                    Maringá para capturar novas ofertas.
                  </p>

                  <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setBusca('')
                        setFiltroCidade('todas')
                        setFiltroStatus('todos')
                      }}
                      className="text-xs"
                    >
                      Limpar filtros
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleExecutarVarredura}
                      disabled={executandoScraping}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                    >
                      Executar Varredura
                    </Button>
                  </div>
                </div>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {terrenosFiltrados.map((terreno) => (
                  <div
                    id={`card-pw-${terreno.id}`}
                    key={terreno.id}
                    className={cn(
                      'rounded-xl transition-all duration-500',
                      highlightId === terreno.id &&
                        'ring-4 ring-emerald-500 ring-offset-2 shadow-xl animate-pulse scale-[1.02]',
                    )}
                  >
                    <TerrenoCardProspectado
                      terreno={terreno}
                      onPromover={handlePromover}
                      promovendo={promovendoId === terreno.id}
                      onDescartar={handleAbrirDescarte}
                      onReciclar={handleReciclarCardDireto}
                      onReativar={handleReativar}
                      onEditarLink={handleAbrirEdicaoLink}
                      processandoAcao={reativandoId === terreno.id}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Modal de confirmação de descarte com motivo opcional */}
            <Dialog
              open={Boolean(terrenoParaDescartar)}
              onOpenChange={(open) => {
                if (!open) {
                  setTerrenoParaDescartar(null)
                  setMotivoDescarte('')
                }
              }}
            >
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle className="text-base font-semibold text-slate-900">
                    Descartar Terreno Prospectado
                  </DialogTitle>
                  <DialogDescription className="text-xs text-slate-500">
                    O terreno sairá da vitrine padrão de disponíveis, mas poderá ser consultado no
                    filtro de descartados ou reativado futuramente.
                  </DialogDescription>
                </DialogHeader>

                {terrenoParaDescartar && (
                  <div className="space-y-3 py-2">
                    <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
                      <p className="text-xs font-semibold text-slate-800 line-clamp-1">
                        {terrenoParaDescartar.titulo}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {terrenoParaDescartar.cidade} • {terrenoParaDescartar.fonte} •{' '}
                        {terrenoParaDescartar.area_m2
                          ? `${Number(terrenoParaDescartar.area_m2).toLocaleString('pt-BR')} m²`
                          : 'Área não informada'}
                      </p>
                    </div>

                    {isLinkAnuncioSuspeito(terrenoParaDescartar) && (
                      <div className="flex items-start gap-2 p-2.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 text-xs">
                        <AlertTriangle className="size-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold block">
                            Link de anúncio suspeito/expirado
                          </span>
                          <p className="text-[11px] text-amber-800 mt-0.5">
                            O motivo <strong>"Link expirado"</strong> foi sugerido automaticamente
                            porque a URL capturada aponta para busca/listagem ou página não
                            encontrada.
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-slate-700">
                          Motivo do descarte{' '}
                          <span className="text-slate-400 font-normal">(opcional)</span>
                        </label>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setMotivoDescarte('Link expirado')}
                            className="h-5 px-1.5 text-[10px] text-amber-700 hover:bg-amber-100/60"
                          >
                            + Link expirado
                          </Button>
                        </div>
                      </div>
                      <Textarea
                        placeholder="Ex.: Link expirado, preço m² fora do padrão, área menor que o divulgado..."
                        value={motivoDescarte}
                        onChange={(e) => setMotivoDescarte(e.target.value)}
                        className="text-xs min-h-[80px]"
                      />
                    </div>
                  </div>
                )}

                <DialogFooter className="flex-col sm:flex-row sm:justify-between gap-2 border-t pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setTerrenoParaDescartar(null)
                      setMotivoDescarte('')
                    }}
                    disabled={descartando || reciclandoModal}
                    className="text-xs"
                  >
                    Cancelar
                  </Button>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleConfirmarReciclagem}
                      disabled={descartando || reciclandoModal}
                      className="text-xs gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-medium"
                    >
                      {reciclandoModal ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" />
                          <span>Enviando...</span>
                        </>
                      ) : (
                        <>
                          <RefreshCw className="size-3.5" />
                          <span>Reciclar (Aba Reciclagem)</span>
                        </>
                      )}
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleConfirmarDescarte}
                      disabled={descartando || reciclandoModal}
                      className="text-xs gap-1.5 border-rose-300 text-rose-700 hover:bg-rose-50"
                    >
                      {descartando ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" />
                          <span>Descartando...</span>
                        </>
                      ) : (
                        <span>Apenas Descartar</span>
                      )}
                    </Button>
                  </div>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* Diálogo de Edição Manual da URL do Anúncio */}
            <Dialog
              open={Boolean(terrenoParaEditarLink)}
              onOpenChange={(open) => {
                if (!open) {
                  setTerrenoParaEditarLink(null)
                  setNovoLinkInput('')
                }
              }}
            >
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle className="text-base font-semibold text-slate-900 flex items-center gap-2">
                    <Edit2 className="size-4 text-emerald-600" />
                    Editar Link do Anúncio
                  </DialogTitle>
                  <DialogDescription className="text-xs text-slate-500">
                    Atualize a URL original do anúncio quando o portal tiver mudado o link,
                    redirecionado ou expirado a página.
                  </DialogDescription>
                </DialogHeader>

                {terrenoParaEditarLink && (
                  <div className="space-y-3 py-2">
                    <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
                      <p className="text-xs font-semibold text-slate-800 line-clamp-1">
                        {terrenoParaEditarLink.titulo}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {terrenoParaEditarLink.cidade} • Portal: {terrenoParaEditarLink.fonte}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-700">
                        URL Específica do Imóvel <span className="text-rose-500">*</span>
                      </label>
                      <Input
                        type="url"
                        placeholder="https://exemplo.com.br/imovel/terreno-12345"
                        value={novoLinkInput}
                        onChange={(e) => setNovoLinkInput(e.target.value)}
                        className="text-xs h-9"
                      />
                      <p className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Info className="size-3 text-slate-400 shrink-0" />
                        Cole a URL direta da página do imóvel (não a página de busca/listagem).
                      </p>
                    </div>

                    {novoLinkInput && isLinkAnuncioSuspeito(novoLinkInput) && (
                      <div className="flex items-start gap-2 p-2.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 text-xs">
                        <AlertTriangle className="size-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold block">Atenção ao formato do link</span>
                          <p className="text-[11px] text-amber-800 mt-0.5">
                            Essa URL ainda se parece com uma página de busca ou listagem agregada. O
                            sistema salvará a alteração, mas manterá o selo de aviso caso permaneça
                            genérica.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <DialogFooter className="flex-col sm:flex-row sm:justify-end gap-2 border-t pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setTerrenoParaEditarLink(null)
                      setNovoLinkInput('')
                    }}
                    disabled={salvandoLink}
                    className="text-xs"
                  >
                    Cancelar
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    onClick={handleSalvarNovoLink}
                    disabled={salvandoLink || !novoLinkInput.trim()}
                    className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium gap-1.5"
                  >
                    {salvandoLink ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" />
                        <span>Salvando...</span>
                      </>
                    ) : (
                      <span>Salvar Link</span>
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* Diálogo de Cadastro Manual de Terreno */}
            <CadastroManualDialog
              open={cadastroManualOpen}
              onOpenChange={setCadastroManualOpen}
              onCadastrado={(criado) => {
                setHighlightId(criado.id)
                setFiltroStatus('disponivel')
                setFiltroCidade('todas')
                setBusca('')
                setAbaAtiva('cards')
                setTimeout(() => {
                  const el = document.getElementById(`card-pw-${criado.id}`)
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
                }, 400)
                setTimeout(() => setHighlightId(null), 5000)
              }}
            />
          </>
        )}
      </div>
    </div>
  )
}
