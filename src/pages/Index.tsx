import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Archive,
  ArrowUpRight,
  Building2,
  CalendarDays,
  ChevronDown,
  CircleDollarSign,
  Filter,
  Flame,
  GripVertical,
  Layers,
  Loader2,
  MapPin,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Ruler,
  Search,
  UserRound,
  X,
  XCircle,
} from 'lucide-react'
import TerrenoSheet from '@/components/TerrenoSheet'
import SelecaoAnexosNovoTerreno from '@/components/SelecaoAnexosNovoTerreno'
import { enviarDocumentos } from '@/services/terrenos'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import PipefyImporter from '@/components/PipefyImporter'
import { FileSpreadsheet, MapPinned } from 'lucide-react'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useToast } from '@/hooks/use-toast'
import { ToastAction } from '@/components/ui/toast'
import {
  atualizarTerreno,
  buscarTerrenosSemantica,
  criarTerreno,
  listarTerrenos,
  observarTerrenos,
} from '@/services/terrenos'
import CampoCelularParceiro, { BadgePreenchidoCRM } from '@/components/CampoCelularParceiro'
import { cn, formatCurrencyBRL } from '@/lib/utils'
import {
  CONDICOES_NEGOCIACAO,
  FASES,
  FASES_ATIVAS,
  FASES_DESCARTE,
  SUBCOLUNAS_DESCARTE,
  isFaseDescarte,
  type CondicaoNegociacao,
  type Fase,
  type Prioridade,
  type SubcolunaDescarte,
  type Terreno,
} from '@/types/terreno'

const money = {
  format: (val: number | string | null | undefined) => formatCurrencyBRL(val),
}
const number = new Intl.NumberFormat('pt-BR')

const phaseMeta: Record<string, { dot: string; soft: string; line: string; badge: string }> = {
  Recebimento: {
    dot: 'bg-sky-500',
    soft: 'bg-sky-50 text-sky-700',
    line: 'bg-sky-500',
    badge: 'bg-sky-100 text-sky-800',
  },
  'Pré-Qualificação': {
    dot: 'bg-amber-500',
    soft: 'bg-amber-50 text-amber-700',
    line: 'bg-amber-500',
    badge: 'bg-amber-100 text-amber-800',
  },
  Qualificação: {
    dot: 'bg-violet-500',
    soft: 'bg-violet-50 text-violet-700',
    line: 'bg-violet-500',
    badge: 'bg-violet-100 text-violet-800',
  },
  'Estudo de Implantação': {
    dot: 'bg-cyan-600',
    soft: 'bg-cyan-50 text-cyan-700',
    line: 'bg-cyan-600',
    badge: 'bg-cyan-100 text-cyan-800',
  },
  'Estudo de Massa': {
    dot: 'bg-cyan-600',
    soft: 'bg-cyan-50 text-cyan-700',
    line: 'bg-cyan-600',
    badge: 'bg-cyan-100 text-cyan-800',
  },
  Proposta: {
    dot: 'bg-orange-500',
    soft: 'bg-orange-50 text-orange-700',
    line: 'bg-orange-500',
    badge: 'bg-orange-100 text-orange-800',
  },
  Contrato: {
    dot: 'bg-indigo-600',
    soft: 'bg-indigo-50 text-indigo-700',
    line: 'bg-indigo-600',
    badge: 'bg-indigo-100 text-indigo-800',
  },
  'Negócio Fechado': {
    dot: 'bg-emerald-600',
    soft: 'bg-emerald-50 text-emerald-700',
    line: 'bg-emerald-600',
    badge: 'bg-emerald-100 text-emerald-800',
  },
  // Descarte fases
  // Descarte fases / subcolunas
  'Descarte Pré-Qualificação': {
    dot: 'bg-amber-600',
    soft: 'bg-amber-50 text-amber-800',
    line: 'bg-amber-600',
    badge: 'bg-amber-100 text-amber-900',
  },
  'Descarte Qualificação': {
    dot: 'bg-violet-600',
    soft: 'bg-violet-50 text-violet-800',
    line: 'bg-violet-600',
    badge: 'bg-violet-100 text-violet-900',
  },
  'Descarte em Proposta': {
    dot: 'bg-orange-600',
    soft: 'bg-orange-50 text-orange-800',
    line: 'bg-orange-600',
    badge: 'bg-orange-100 text-orange-900',
  },
  'Descarte Contrato': {
    dot: 'bg-purple-600',
    soft: 'bg-purple-50 text-purple-800',
    line: 'bg-purple-600',
    badge: 'bg-purple-100 text-purple-900',
  },
  'Descarte Estudo de Implantação': {
    dot: 'bg-rose-600',
    soft: 'bg-rose-50 text-rose-800',
    line: 'bg-rose-600',
    badge: 'bg-rose-100 text-rose-900',
  },
  'Descarte – Qualificação': {
    dot: 'bg-violet-600',
    soft: 'bg-violet-50 text-violet-800',
    line: 'bg-violet-600',
    badge: 'bg-violet-100 text-violet-900',
  },
  'Descarte – Estudo de Implantação': {
    dot: 'bg-rose-600',
    soft: 'bg-rose-50 text-rose-800',
    line: 'bg-rose-600',
    badge: 'bg-rose-100 text-rose-900',
  },
  'Descarte – Proposta': {
    dot: 'bg-orange-600',
    soft: 'bg-orange-50 text-orange-800',
    line: 'bg-orange-600',
    badge: 'bg-orange-100 text-orange-900',
  },
  'Descarte – Contrato': {
    dot: 'bg-purple-600',
    soft: 'bg-purple-50 text-purple-800',
    line: 'bg-purple-600',
    badge: 'bg-purple-100 text-purple-900',
  },
  Descarte: {
    dot: 'bg-red-500',
    soft: 'bg-red-50 text-red-700',
    line: 'bg-red-500',
    badge: 'bg-red-100 text-red-800',
  },
  'Descarte Estudo': {
    dot: 'bg-rose-600',
    soft: 'bg-rose-50 text-rose-800',
    line: 'bg-rose-600',
    badge: 'bg-rose-100 text-rose-900',
  },
  'Descarte Proposta': {
    dot: 'bg-orange-600',
    soft: 'bg-orange-50 text-orange-800',
    line: 'bg-orange-600',
    badge: 'bg-orange-100 text-orange-900',
  },
}

const emptyForm = {
  titulo: '',
  corretor_nome: '',
  corretor_empresa: '',
  corretor_email: '',
  telefone: '',
  cidade: '',
  estado: 'PR',
  endereco: '',
  area_m2: '',
  preco: '',
  condicao_negociacao: [] as string[],
  prioridade: 'Média' as Prioridade,
}

export default function Index() {
  const { toast } = useToast()
  const location = useLocation()
  const navigate = useNavigate()
  const params = new URLSearchParams(location.search)
  const externalQuery = params.get('busca') || ''

  const [terrenos, setTerrenos] = useState<Terreno[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Terreno | null>(null)
  const [recyclingId, setRecyclingId] = useState<string | null>(null)
  const [search, setSearch] = useState(externalQuery)
  const [broker, setBroker] = useState('todos')
  const [area, setArea] = useState('todas')
  const [period, setPeriod] = useState('todos')
  const [priorities, setPriorities] = useState<Prioridade[]>(['Alta', 'Média', 'Baixa'])
  const [activeTab, setActiveTab] = useState<'ativas' | 'descartadas' | 'todas'>('ativas')
  const [dragging, setDragging] = useState<string | null>(null)
  const [overPhase, setOverPhase] = useState<string | null>(null)
  const [semanticIds, setSemanticIds] = useState<string[] | null>(null)
  const [highlightId, setHighlightId] = useState<string | null>(params.get('destaque'))
  const [highlightIds, setHighlightIds] = useState<string[]>([])
  const [origemFiltroAtivo, setOrigemFiltroAtivo] = useState<string | null>(null)
  const [newOpen, setNewOpen] = useState(params.get('novo') === '1')
  const [newForm, setNewForm] = useState(emptyForm)
  const [newFormCondicaoError, setNewFormCondicaoError] = useState(false)
  const [newFormCrmNome, setNewFormCrmNome] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [novosAnexos, setNovosAnexos] = useState<File[]>([])
  const [importOpen, setImportOpen] = useState(false)

  const load = useCallback(
    async (isInitial = false) => {
      try {
        if (isInitial) setLoading(true)
        const data = await listarTerrenos()
        setTerrenos(data)
        setLoadError(null)
      } catch (err: unknown) {
        console.error('Erro ao carregar o pipeline:', err)
        if (isInitial) {
          setLoadError('Não foi possível carregar os terrenos do pipeline no momento.')
        }
        toast({
          variant: 'destructive',
          title: 'Não foi possível carregar o pipeline',
          description: 'Verifique sua conexão e tente novamente.',
        })
      } finally {
        if (isInitial) setLoading(false)
      }
    },
    [toast],
  )

  // Busca inicial independente de realtime
  useEffect(() => {
    load(true)
  }, [load])

  // Assinatura realtime pontual: atualiza apenas o registro modificado em memória (sem refetch completo em loop)
  useEffect(() => {
    const unsubscribe = observarTerrenos((event) => {
      if (!event || !event.record) return
      const { action, record } = event
      setTerrenos((prev) => {
        if (action === 'delete') {
          return prev.filter((t) => t.id !== record.id)
        }
        if (action === 'create') {
          if (prev.some((t) => t.id === record.id)) {
            return prev.map((t) => (t.id === record.id ? record : t))
          }
          return [record, ...prev]
        }
        if (action === 'update') {
          const index = prev.findIndex((t) => t.id === record.id)
          if (index === -1) {
            return [record, ...prev]
          }
          const next = [...prev]
          next[index] = record
          return next
        }
        return prev
      })
    })
    return () => {
      unsubscribe?.()
    }
  }, [])

  useEffect(() => {
    setSearch(externalQuery)
  }, [externalQuery])

  useEffect(() => {
    if (!externalQuery.trim()) {
      setSemanticIds(null)
      return
    }
    let active = true
    buscarTerrenosSemantica(externalQuery)
      .then((items) => {
        if (active) setSemanticIds(items.map((item) => item.id))
      })
      .catch(() => {
        if (active) setSemanticIds(null)
      })
    return () => {
      active = false
    }
  }, [externalQuery])

  // Processamento do location.state (ex: vindo do card "Promovidos" da Prospecção Web)
  useEffect(() => {
    const state = location.state as
      | {
          destacarOrigem?: string
          terrenoIds?: string[]
          terrenoId?: string
        }
      | null
      | undefined

    if (!state) return

    const { destacarOrigem, terrenoIds, terrenoId } = state

    if (destacarOrigem) {
      setOrigemFiltroAtivo(destacarOrigem)
    }

    if (Array.isArray(terrenoIds) && terrenoIds.length > 0) {
      setHighlightIds(terrenoIds)
      if (terrenoIds.length === 1) {
        setHighlightId(terrenoIds[0])
      }
    } else if (terrenoId) {
      setHighlightId(terrenoId)
      setHighlightIds([terrenoId])
    }

    // Se temos apenas 1 ID e a lista de terrenos já carregou, abre o sheet de detalhe direto
    const targetSingleId =
      terrenoId || (terrenoIds && terrenoIds.length === 1 ? terrenoIds[0] : null)
    if (targetSingleId && terrenos.length > 0) {
      const achado = terrenos.find((t) => t.id === targetSingleId)
      if (achado) {
        if (isFaseDescarte(achado.fase) && activeTab === 'ativas') {
          setActiveTab('descartadas')
        }
        setSelected(achado)
      }
    }

    // Rola suavemente até o primeiro card encontrado
    const firstId = targetSingleId || (terrenoIds && terrenoIds[0])
    if (firstId) {
      const timer = setTimeout(() => {
        const el = document.getElementById(`card-${firstId}`)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      }, 400)

      // Limpa os destaques animados após 6 segundos
      const timerPulse = setTimeout(() => {
        setHighlightId(null)
        setHighlightIds([])
      }, 6000)

      // Limpa o state da navegação com replace para não reaplicar em reload
      navigate(location.pathname + location.search, { replace: true, state: null })

      return () => {
        clearTimeout(timer)
        clearTimeout(timerPulse)
      }
    } else {
      // Limpa o state mesmo que não haja IDs específicos
      navigate(location.pathname + location.search, { replace: true, state: null })
    }
  }, [location.state, location.pathname, location.search, navigate, terrenos, activeTab])

  useEffect(() => {
    if (params.get('novo') === '1') setNewOpen(true)

    const destaque = params.get('destaque')
    const abrirSheet = params.get('sheet') === '1'

    if (destaque) {
      setHighlightId(destaque)

      // Se o terreno existir na lista carregada, abre o sheet se solicitado
      if (terrenos.length > 0) {
        const achado = terrenos.find((t) => t.id === destaque)
        if (achado) {
          // Se for descartado e a aba atual for 'ativas', muda automaticamente para 'todas' ou 'descartadas'
          if (isFaseDescarte(achado.fase) && activeTab === 'ativas') {
            setActiveTab('descartadas')
          }
          if (abrirSheet) {
            setSelected(achado)
          }
        }
      }

      // Rola até o card com animação suave
      const timerScroll = setTimeout(() => {
        const el = document.getElementById(`card-${destaque}`)
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      }, 350)

      // Remove o efeito de pulse após 5 segundos
      const timerPulse = setTimeout(() => {
        setHighlightId(null)
      }, 5000)

      return () => {
        clearTimeout(timerScroll)
        clearTimeout(timerPulse)
      }
    }
  }, [location.search, terrenos, activeTab])

  const brokers = useMemo(
    () => Array.from(new Set(terrenos.map((item) => item.corretor_nome).filter(Boolean))).sort(),
    [terrenos],
  )

  // Oportunidades Ativas vs Descartadas contagens
  const totalAtivas = useMemo(
    () => terrenos.filter((t) => !isFaseDescarte(t.fase)).length,
    [terrenos],
  )
  const totalDescartadas = useMemo(
    () => terrenos.filter((t) => isFaseDescarte(t.fase)).length,
    [terrenos],
  )

  const filtered = useMemo(
    () =>
      terrenos.filter((item) => {
        const query = search.trim().toLowerCase()
        const searchable =
          `${item.titulo} ${item.endereco} ${item.cidade} ${item.estado} ${item.descricao} ${item.topografia} ${item.motivo_descarte || ''} ${item.motivo_descarte_qualificacao || ''} ${item.motivo_descarte_proposta || ''}`.toLowerCase()
        const areaMatch =
          area === 'todas' ||
          (area === 'ate5' && item.area_m2 <= 5000) ||
          (area === '5a10' && item.area_m2 > 5000 && item.area_m2 <= 10000) ||
          (area === 'mais10' && item.area_m2 > 10000)
        const since = period === '7' ? 7 : period === '30' ? 30 : period === '90' ? 90 : 0
        const periodMatch =
          !since || Date.now() - new Date(item.created).getTime() <= since * 86400000
        const semanticMatch =
          !query ||
          (externalQuery && semanticIds
            ? semanticIds.includes(item.id)
            : searchable.includes(query))

        const tabMatch =
          activeTab === 'todas'
            ? true
            : activeTab === 'ativas'
              ? !isFaseDescarte(item.fase)
              : isFaseDescarte(item.fase)

        const origemMatch =
          !origemFiltroAtivo ||
          (item.origem_lead || '').trim().toLowerCase() === origemFiltroAtivo.trim().toLowerCase()

        return (
          tabMatch &&
          semanticMatch &&
          origemMatch &&
          (broker === 'todos' || item.corretor_nome === broker) &&
          areaMatch &&
          periodMatch &&
          priorities.includes((item.prioridade as Prioridade) || 'Média')
        )
      }),
    [
      activeTab,
      area,
      broker,
      externalQuery,
      origemFiltroAtivo,
      period,
      priorities,
      search,
      semanticIds,
      terrenos,
    ],
  )

  const activeFilters =
    (broker !== 'todos' ? 1 : 0) +
    (area !== 'todas' ? 1 : 0) +
    (period !== 'todos' ? 1 : 0) +
    (priorities.length < 3 ? 1 : 0) +
    (origemFiltroAtivo ? 1 : 0)

  // Colunas a exibir dependendo da aba ativa
  const displayedPhases: string[] = useMemo(() => {
    if (activeTab === 'ativas') {
      return [...FASES_ATIVAS]
    }
    if (activeTab === 'descartadas') {
      return [...SUBCOLUNAS_DESCARTE]
    }
    // Todas as Fases: ativas + subcolunas de descarte
    return [...FASES_ATIVAS, ...SUBCOLUNAS_DESCARTE]
  }, [activeTab])

  const drop = async (event: DragEvent, phase: string) => {
    event.preventDefault()
    const id = event.dataTransfer.getData('text/plain') || dragging
    setDragging(null)
    setOverPhase(null)
    if (!id) return
    const current = terrenos.find((item) => item.id === id)
    if (!current || current.fase === phase) return
    const previous = current.fase
    const isDiscard = isFaseDescarte(phase)

    // Bloqueio obrigatório: Na etapa Qualificação, o campo Origem do Lead deve estar preenchido para avançar
    if (previous === 'Qualificação' && !isDiscard) {
      if (!current.origem_lead?.trim()) {
        toast({
          variant: 'destructive',
          title: 'Origem do Lead Obrigatória',
          description:
            "Para avançar o terreno a partir da Qualificação, o campo 'Origem do Lead' deve ser obrigatoriamente preenchido no detalhe do card.",
        })
        setSelected(current)
        return
      }
    }

    // Se soltou numa subcoluna de descarte (ex: 'Descarte Qualificação'), mapeia fase_origem_descarte
    let faseOrigemNova: string | undefined = undefined
    if (isDiscard) {
      if (phase === 'Descarte Pré-Qualificação' || phase === 'Descarte – Pré-qualificação')
        faseOrigemNova = 'Pré-Qualificação'
      else if (phase === 'Descarte Qualificação' || phase === 'Descarte – Qualificação')
        faseOrigemNova = 'Qualificação'
      else if (phase === 'Descarte em Proposta' || phase === 'Descarte Proposta')
        faseOrigemNova = 'Proposta'
      else if (phase === 'Descarte Contrato') faseOrigemNova = 'Contrato'
      else if (phase === 'Descarte Estudo de Implantação') faseOrigemNova = 'Estudo de Implantação'
      else faseOrigemNova = current.fase_origem_descarte || previous || 'Qualificação'
    }

    // Motivo do descarte obrigatório: sem motivo, cancela o movimento e abre o painel
    if (isDiscard && !current.motivo_descarte?.trim()) {
      toast({
        variant: 'destructive',
        title: 'Motivo do descarte obrigatório',
        description:
          'Antes de descartar o terreno, informe o motivo no painel (campo "Motivo do Descarte") e tente novamente.',
      })
      setSelected(current)
      return
    }

    setTerrenos((items) =>
      items.map((item) =>
        item.id === id
          ? {
              ...item,
              fase: isDiscard ? 'Descarte' : phase,
              ...(isDiscard && faseOrigemNova ? { fase_origem_descarte: faseOrigemNova } : {}),
            }
          : item,
      ),
    )
    try {
      const updated = await atualizarTerreno(
        id,
        isDiscard
          ? {
              fase: 'Descarte',
              fase_origem_descarte: faseOrigemNova || current.fase_origem_descarte || previous,
              descartado_em: current.descartado_em || new Date().toISOString(),
              data_descarte: current.data_descarte || new Date().toISOString(),
              qualificacao_resultado: 'Desqualificado',
            }
          : {
              fase: phase,
              qualificacao_resultado:
                current.qualificacao_resultado === 'Desqualificado'
                  ? 'Pré-Qualificado'
                  : current.qualificacao_resultado,
            },
      )
      setTerrenos((items) => items.map((item) => (item.id === id ? updated : item)))
      toast({
        title: `Movido para ${phase}`,
        description: `${current.titulo} avançou no pipeline.`,
      })
    } catch {
      setTerrenos((items) =>
        items.map((item) => (item.id === id ? { ...item, fase: previous } : item)),
      )
      toast({ variant: 'destructive', title: 'Não foi possível mover o card' })
    }
  }

  // Criar e demarcar no mapa: depois de criar, abre o Blendi Terrenos no modo de demarcação
  const demarcarAposCriarRef = useRef(false)

  const create = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!newForm.condicao_negociacao || newForm.condicao_negociacao.length === 0) {
      setNewFormCondicaoError(true)
      toast({
        variant: 'destructive',
        title: 'Condição de Negociação Obrigatória',
        description: 'Selecione ao menos uma condição de negociação.',
      })
      return
    }
    setNewFormCondicaoError(false)
    setCreating(true)
    try {
      const created = await criarTerreno({
        ...newForm,
        area_m2: Number(newForm.area_m2),
        preco: Number(newForm.preco),
        area_parana: newForm.estado.toUpperCase() === 'PR',
        fase: 'Recebimento',
        descricao: '',
      })
      // Anexos opcionais: gravados só depois do terreno criado (mesmo mecanismo da aba Anexos).
      // Se a criação do terreno falhar, nada é enviado.
      let anexosOk = true
      if (novosAnexos.length > 0) {
        try {
          await enviarDocumentos(created.id, novosAnexos)
        } catch (errAnexo) {
          console.error('Erro ao anexar arquivos ao novo terreno:', errAnexo)
          anexosOk = false
        }
      }
      setTerrenos((items) => [created, ...items])
      setNewOpen(false)
      setNewForm(emptyForm)
      setNewFormCondicaoError(false)
      setNovosAnexos([])
      if (demarcarAposCriarRef.current)
        navigate(`/blendi-terrenos?demarcar=${encodeURIComponent(created.id)}`)
      else navigate('/', { replace: true })
      if (anexosOk) {
        toast({
          title: 'Terreno adicionado',
          description:
            novosAnexos.length > 0
              ? `O card entrou na fase Recebimento com ${novosAnexos.length} ${
                  novosAnexos.length === 1 ? 'anexo' : 'anexos'
                }.`
              : 'O card entrou na fase Recebimento.',
        })
      } else {
        toast({
          variant: 'destructive',
          title: 'Terreno criado, mas os anexos falharam',
          description:
            'O terreno foi criado. Reabra o painel dele e envie os arquivos na aba Anexos.',
        })
      }
    } catch {
      toast({
        variant: 'destructive',
        title: 'Não foi possível criar o terreno',
        description: 'Preencha os campos obrigatórios e tente novamente.',
      })
    } finally {
      setCreating(false)
      demarcarAposCriarRef.current = false
    }
  }

  // Remove uma etiqueta do card (prioridade ou origem do lead), com opção de desfazer
  const handleRemoverEtiqueta = async (
    e: React.MouseEvent,
    item: Terreno,
    campo: 'prioridade' | 'origem_lead',
  ) => {
    e.stopPropagation()
    e.preventDefault()
    const anterior = item[campo]
    const nome = campo === 'prioridade' ? 'Prioridade' : 'Origem'
    const aplicar = (valor: string) =>
      setTerrenos((prev) =>
        prev.map((t) => (t.id === item.id ? ({ ...t, [campo]: valor } as Terreno) : t)),
      )
    aplicar('')
    try {
      const updated = await atualizarTerreno(item.id, { [campo]: '' } as Partial<Terreno>)
      setTerrenos((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
      toast({
        title: `Etiqueta "${anterior}" removida`,
        description: `${nome} apagada de "${item.titulo}".`,
        action: (
          <ToastAction
            altText="Desfazer remoção da etiqueta"
            onClick={async () => {
              aplicar(anterior as string)
              try {
                const restaurado = await atualizarTerreno(item.id, {
                  [campo]: anterior,
                } as Partial<Terreno>)
                setTerrenos((prev) => prev.map((t) => (t.id === restaurado.id ? restaurado : t)))
              } catch {
                aplicar('')
                toast({ variant: 'destructive', title: 'Não foi possível desfazer' })
              }
            }}
          >
            Desfazer
          </ToastAction>
        ),
      })
    } catch {
      aplicar(anterior as string)
      toast({ variant: 'destructive', title: 'Não foi possível remover a etiqueta' })
    }
  }

  const handleReciclarPipelineCard = async (e: React.MouseEvent, item: Terreno) => {
    e.stopPropagation()
    setRecyclingId(item.id)
    try {
      const agora = new Date().toISOString()
      const updated = await atualizarTerreno(item.id, {
        reciclado: true,
        reciclado_em: agora,
        descartado_definitivo: false,
      })
      setTerrenos((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
      toast({
        title: 'Terreno enviado para Reciclagem',
        description: `"${item.titulo}" agora está disponível na aba Reciclagem.`,
      })
    } catch {
      toast({
        variant: 'destructive',
        title: 'Erro ao enviar para reciclagem',
      })
    } finally {
      setRecyclingId(null)
    }
  }

  // Normalização de fases e subcolunas para agrupamento Kanban
  const matchPhaseCards = (phase: string) => {
    const phaseNorm = (phase || '').trim().toLowerCase()

    // Subcolunas de Descarte
    if (isFaseDescarte(phase)) {
      return filtered.filter((item) => {
        const isDiscarded =
          isFaseDescarte(item.fase) || item.qualificacao_resultado === 'Desqualificado'
        if (!isDiscarded) return false

        // Origem do descarte a partir de fase_origem_descarte ou fallback da própria fase
        const origem = (item.fase_origem_descarte || '').trim().toLowerCase()
        const itemFase = (item.fase || '').trim().toLowerCase()

        if (phase === 'Descarte – Pré-qualificação' || phase === 'Descarte Pré-Qualificação') {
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
        if (phase === 'Descarte em Proposta') {
          return origem.includes('proposta') || itemFase.includes('proposta')
        }
        if (phase === 'Descarte Contrato') {
          return origem.includes('contrato') || itemFase.includes('contrato')
        }
        if (phase === 'Descarte Estudo de Implantação') {
          return (
            origem.includes('estudo') ||
            origem.includes('implantação') ||
            origem.includes('implantacao') ||
            itemFase.includes('estudo') ||
            itemFase.includes('implantação') ||
            itemFase.includes('implantacao')
          )
        }

        // Fallback genérico para a coluna "Descarte" pura (se usada)
        if (phase === 'Descarte') return true
        return false
      })
    }

    // Fases ativas regulares
    return filtered.filter((item) => {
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

  const extrairCondicoes = (item: Terreno): string[] => {
    if (Array.isArray(item.condicao_negociacao)) {
      return item.condicao_negociacao.map((c) => String(c).trim()).filter(Boolean)
    }
    if (typeof item.condicao_negociacao === 'string' && item.condicao_negociacao.trim()) {
      return item.condicao_negociacao
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)
    }
    return []
  }

  return (
    <div className="flex h-[calc(100vh-80px)] flex-col overflow-hidden bg-white">
      {/* Alerta de erro com botão Tentar novamente */}
      {loadError && !loading && (
        <div className="mx-4 mt-3 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 md:mx-7 shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold">{loadError}</span>
            <span className="text-rose-600">Verifique sua conexão ou tente recarregar.</span>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-7 border-rose-300 bg-white text-rose-800 hover:bg-rose-100 text-xs font-semibold gap-1.5"
            onClick={() => load(true)}
          >
            <RefreshCw className="size-3" />
            Tentar novamente
          </Button>
        </div>
      )}

      {/* Top Filter Bar */}
      <div className="border-b border-[#D8ECCE] bg-[#F1F8EC] px-4 py-3.5 md:px-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Abas Oportunidades Ativas vs Descartadas */}
          <Tabs
            value={activeTab}
            onValueChange={(val) => setActiveTab(val as 'ativas' | 'descartadas' | 'todas')}
            className="w-auto"
          >
            <TabsList className="h-9 bg-slate-100 p-1">
              <TabsTrigger
                value="ativas"
                className="gap-1.5 text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-[#3A7822]"
              >
                <Flame className="size-3.5 text-[#5DB334]" />
                Oportunidades Ativas
                <Badge
                  variant="secondary"
                  className="ml-1 h-5 min-w-5 rounded-full px-1.5 text-[10px] bg-[#E4F4DA] text-[#2E5E1D]"
                >
                  {totalAtivas}
                </Badge>
              </TabsTrigger>
              <TabsTrigger
                value="descartadas"
                className="gap-1.5 text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-red-700"
              >
                <Archive className="size-3.5 text-red-500" />
                Descartados
                <Badge
                  variant="secondary"
                  className="ml-1 h-5 min-w-5 rounded-full bg-red-100 text-red-700 px-1.5 text-[10px]"
                >
                  {totalDescartadas}
                </Badge>
              </TabsTrigger>
              <TabsTrigger
                value="todas"
                className="gap-1.5 text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-slate-800"
              >
                <Layers className="size-3.5 text-slate-500" />
                Todas as Fases
                <Badge
                  variant="secondary"
                  className="ml-1 h-5 min-w-5 rounded-full px-1.5 text-[10px]"
                >
                  {terrenos.length}
                </Badge>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1 md:max-w-xs lg:hidden">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar no pipeline..."
                className="h-9 bg-slate-50 pl-9 text-xs"
              />
            </div>
            <Select value={broker} onValueChange={setBroker}>
              <SelectTrigger className="h-9 w-[150px] bg-white text-xs">
                <UserRound className="mr-1.5 size-3.5 text-slate-400" />
                <SelectValue placeholder="Corretor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os corretores</SelectItem>
                {brokers.map((name) => (
                  <SelectItem value={name} key={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger className="h-9 w-[135px] bg-white text-xs">
                <CalendarDays className="mr-1.5 size-3.5 text-slate-400" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todo período</SelectItem>
                <SelectItem value="7">Últimos 7 dias</SelectItem>
                <SelectItem value="30">Últimos 30 dias</SelectItem>
                <SelectItem value="90">Últimos 90 dias</SelectItem>
              </SelectContent>
            </Select>

            <Select value={area} onValueChange={setArea}>
              <SelectTrigger className="h-9 w-[140px] bg-white text-xs">
                <Ruler className="mr-1.5 size-3.5 text-slate-400" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas as áreas</SelectItem>
                <SelectItem value="ate5">Até 5.000 m²</SelectItem>
                <SelectItem value="5a10">5.000–10.000 m²</SelectItem>
                <SelectItem value="mais10">Acima de 10.000 m²</SelectItem>
              </SelectContent>
            </Select>

            {origemFiltroAtivo && (
              <Badge
                variant="outline"
                className="h-9 gap-1.5 border-[#CBE9B6] bg-[#F1F8EC] px-2.5 text-xs font-semibold text-[#2E5E1D]"
              >
                <span>Origem: {origemFiltroAtivo}</span>
                <button
                  type="button"
                  onClick={() => setOrigemFiltroAtivo(null)}
                  className="ml-1 rounded-full p-0.5 hover:bg-[#D8ECCE] text-[#2E5E1D]"
                  title="Remover filtro de origem"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-9 bg-white text-xs">
                  <Filter className="mr-1.5 size-3.5" /> Prioridade
                  {activeFilters > 0 && (
                    <Badge className="ml-1.5 h-5 min-w-5 bg-[#5DB334] text-white px-1 text-[10px]">
                      {activeFilters}
                    </Badge>
                  )}
                  <ChevronDown className="ml-1.5 size-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Prioridades visíveis</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {(['Alta', 'Média', 'Baixa'] as Prioridade[]).map((priority) => (
                  <DropdownMenuCheckboxItem
                    key={priority}
                    checked={priorities.includes(priority)}
                    onCheckedChange={(checked) =>
                      setPriorities((items) =>
                        checked ? [...items, priority] : items.filter((item) => item !== priority),
                      )
                    }
                  >
                    {priority}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              variant="outline"
              size="sm"
              className="h-9 bg-white text-xs border-[#CBE9B6] text-[#2E5E1D] hover:bg-[#F2F9ED]"
              onClick={() => setImportOpen(true)}
            >
              <FileSpreadsheet className="mr-1.5 size-3.5 text-[#5DB334]" /> Importar Pipefy
            </Button>

            <Button
              className="h-9 bg-[#5DB334] hover:bg-[#4E9D2A] text-white text-xs font-semibold shadow-xs"
              onClick={() => setNewOpen(true)}
            >
              <Plus className="mr-1.5 size-4" /> Novo terreno
            </Button>
          </div>
        </div>
      </div>

      {/* Kanban Board */}
      <div className="scrollbar-thin flex-1 overflow-auto p-4 pt-4 md:p-6 md:pt-4">
        <div
          className="kanban-grid grid min-h-full gap-4"
          style={{ '--kanban-cols': displayedPhases.length } as React.CSSProperties}
        >
          {displayedPhases.map((phase) => {
            const cards = matchPhaseCards(phase)
            const phaseTotal = cards.reduce((sum, item) => sum + Number(item.preco || 0), 0)
            const meta = phaseMeta[phase] || {
              dot: 'bg-slate-500',
              soft: 'bg-slate-50 text-slate-700',
              line: 'bg-slate-500',
              badge: 'bg-slate-100 text-slate-800',
            }
            const isDiscardCol = isFaseDescarte(phase)

            return (
              <section
                key={phase}
                onDragOver={(event) => {
                  event.preventDefault()
                  setOverPhase(phase)
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node)) setOverPhase(null)
                }}
                onDrop={(event) => drop(event, phase)}
                className={cn(
                  'flex min-h-[550px] flex-col rounded-xl border transition-all shadow-xs',
                  isDiscardCol
                    ? 'border-red-200 bg-red-50/20'
                    : 'border-slate-200/80 bg-slate-50/70',
                  overPhase === phase &&
                    dragging &&
                    (isDiscardCol
                      ? 'border-red-400 bg-red-100/60 ring-2 ring-red-200'
                      : 'border-[#5DB334] bg-[#F2F9ED] ring-2 ring-[#CBE9B6]'),
                )}
              >
                {/* Cabeçalho da coluna */}
                <div className="relative rounded-t-xl border-b bg-white px-4 pb-3 pt-4">
                  <span className={cn('absolute inset-x-0 top-0 h-1 rounded-t-xl', meta.line)} />
                  <div className="flex items-center gap-2">
                    <span className={cn('size-2.5 rounded-full', meta.dot)} />
                    <h2
                      className={cn(
                        'truncate text-sm font-semibold',
                        isDiscardCol ? 'text-red-950' : 'text-slate-800',
                      )}
                      title={phase}
                    >
                      {phase}
                    </h2>
                    <Badge
                      variant="secondary"
                      className={cn('ml-auto h-5 min-w-5 px-1.5 text-[10px] font-bold', meta.badge)}
                    >
                      {cards.length}
                    </Badge>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                    <span>{phaseTotal ? money.format(phaseTotal) : 'Sem valor na fase'}</span>
                    {isDiscardCol && (
                      <span className="text-[10px] uppercase font-bold text-red-600">Descarte</span>
                    )}
                  </div>
                </div>

                {/* Lista de Cards da coluna */}
                <div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto p-3">
                  {loading ? (
                    [1, 2].map((item) => <Skeleton key={item} className="h-44 rounded-xl" />)
                  ) : cards.length ? (
                    cards.map((item) => {
                      const motivoItem =
                        item.motivo_descarte ||
                        item.motivo_descarte_qualificacao ||
                        item.motivo_descarte_proposta ||
                        item.motivo_descarte_estudo ||
                        item.motivo_descarte_contrato

                      return (
                        <article
                          id={`card-${item.id}`}
                          key={item.id}
                          draggable
                          onDragStart={(event) => {
                            event.dataTransfer.setData('text/plain', item.id)
                            event.dataTransfer.effectAllowed = 'move'
                            setDragging(item.id)
                          }}
                          onDragEnd={() => {
                            setDragging(null)
                            setOverPhase(null)
                          }}
                          onClick={() => setSelected(item)}
                          className={cn(
                            'group cursor-pointer rounded-xl border bg-white p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md',
                            isDiscardCol
                              ? 'border-red-200 hover:border-red-400'
                              : 'border-slate-200 hover:border-[#8BC95B]',
                            dragging === item.id && 'scale-95 opacity-40',
                            (highlightId === item.id || highlightIds.includes(item.id)) &&
                              'ring-4 ring-[#5DB334] ring-offset-2 border-[#5DB334] shadow-xl animate-pulse scale-[1.02] transition-transform duration-500',
                          )}
                        >
                          <div className="flex items-start gap-2">
                            <GripVertical className="-ml-2 mt-0.5 size-4 shrink-0 text-slate-300 opacity-0 transition-opacity group-hover:opacity-100" />
                            <div className="min-w-0 flex-1">
                              <div className="mb-2 flex items-center gap-2">
                                {item.prioridade && (
                                  <Badge
                                    className={cn(
                                      'h-5 border-0 px-2 text-[9px] uppercase tracking-wide shadow-none',
                                      item.prioridade === 'Alta'
                                        ? 'bg-red-50 text-red-600 hover:bg-red-50'
                                        : item.prioridade === 'Baixa'
                                          ? 'bg-slate-100 text-slate-500 hover:bg-slate-100'
                                          : 'bg-amber-50 text-amber-700 hover:bg-amber-50',
                                    )}
                                  >
                                    {item.prioridade}
                                    <button
                                      type="button"
                                      draggable={false}
                                      onMouseDown={(e) => e.stopPropagation()}
                                      onClick={(e) => handleRemoverEtiqueta(e, item, 'prioridade')}
                                      className="-mr-0.5 ml-0.5 rounded-sm p-0.5 opacity-0 transition-opacity hover:bg-black/10 focus-visible:opacity-100 group-hover:opacity-100 max-sm:opacity-100"
                                      title="Apagar etiqueta"
                                      aria-label={`Apagar etiqueta de prioridade ${item.prioridade}`}
                                    >
                                      <X className="size-2.5" />
                                    </button>
                                  </Badge>
                                )}
                                {isDiscardCol && (
                                  <Badge className="h-5 border-0 bg-red-100 px-1.5 text-[9px] text-red-700 hover:bg-red-100 whitespace-nowrap">
                                    Descartado
                                  </Badge>
                                )}
                                {item.reciclado && (
                                  <Badge className="h-5 border-0 bg-emerald-100 px-1.5 text-[9px] font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap">
                                    Na Reciclagem
                                  </Badge>
                                )}
                                {item.passou_reciclagem && (
                                  <Badge
                                    className="h-5 border border-emerald-300 bg-emerald-50 px-1.5 text-[9px] font-bold text-emerald-800 hover:bg-emerald-100 shadow-2xs gap-1 whitespace-nowrap"
                                    title={`Terreno recuperado pela Reciclagem (${item.ciclo_reciclagem || 1}º ciclo)`}
                                  >
                                    <RefreshCw className="size-2.5 text-emerald-700" />
                                    <span>
                                      Reciclado
                                      {(item.ciclo_reciclagem || 1) > 1
                                        ? ` (${item.ciclo_reciclagem}x)`
                                        : ''}
                                    </span>
                                  </Badge>
                                )}
                                {item.origem_lead && (
                                  <Badge
                                    variant="outline"
                                    className="h-5 border-slate-200 bg-slate-50 px-1.5 text-[9px] font-medium text-slate-600 hover:bg-slate-100 whitespace-nowrap max-w-[130px]"
                                    title={item.origem_lead}
                                  >
                                    <span className="truncate">{item.origem_lead}</span>
                                    <button
                                      type="button"
                                      draggable={false}
                                      onMouseDown={(e) => e.stopPropagation()}
                                      onClick={(e) => handleRemoverEtiqueta(e, item, 'origem_lead')}
                                      className="-mr-0.5 ml-0.5 rounded-sm p-0.5 opacity-0 transition-opacity hover:bg-black/10 focus-visible:opacity-100 group-hover:opacity-100 max-sm:opacity-100"
                                      title="Apagar etiqueta"
                                      aria-label={`Apagar etiqueta de origem ${item.origem_lead}`}
                                    >
                                      <X className="size-2.5" />
                                    </button>
                                  </Badge>
                                )}
                                <span className="ml-auto text-[9px] font-medium text-slate-300 shrink-0">
                                  #{item.id.slice(0, 5).toUpperCase()}
                                </span>
                              </div>
                              <h3 className="line-clamp-2 text-sm font-semibold leading-5 text-slate-900">
                                {item.titulo}
                              </h3>{' '}
                            </div>
                          </div>

                          {/* Motivo do descarte em destaque se estiver descartado */}
                          {isDiscardCol && motivoItem && (
                            <div className="mt-2.5 rounded-lg border border-red-200 bg-red-50/70 p-2 text-xs">
                              <div className="flex items-center justify-between">
                                <p className="text-[10px] font-semibold text-red-800 uppercase tracking-wide">
                                  Motivo do descarte:
                                </p>
                              </div>
                              <p className="mt-0.5 font-medium text-red-950 line-clamp-2">
                                {motivoItem}
                              </p>
                            </div>
                          )}

                          {isDiscardCol && !item.reciclado && (
                            <div className="mt-2.5">
                              <Button
                                size="sm"
                                variant="outline"
                                className="w-full h-7 border-emerald-300 bg-emerald-50/60 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                                onClick={(e) => handleReciclarPipelineCard(e, item)}
                                disabled={recyclingId === item.id}
                              >
                                {recyclingId === item.id ? (
                                  <Loader2 className="mr-1.5 size-3 animate-spin" />
                                ) : (
                                  <RefreshCw className="mr-1.5 size-3" />
                                )}
                                Reciclar
                              </Button>
                            </div>
                          )}

                          <div className="mt-3 space-y-2 text-[11px] text-slate-500">
                            <p className="flex items-start gap-2">
                              <MapPin className="mt-0.5 size-3 shrink-0 text-slate-400" />
                              <span className="line-clamp-2">
                                {item.endereco}, {item.cidade}/{item.estado}
                              </span>
                            </p>
                            <p className="flex items-center gap-2">
                              <Ruler className="size-3 text-slate-400" />
                              {number.format(item.area_m2 || 0)} m²
                            </p>
                            <p className="flex items-center gap-2 font-semibold text-slate-700">
                              <CircleDollarSign className="size-3 text-emerald-600" />
                              {money.format(item.preco || 0)}
                            </p>

                            {/* Condição de Negociação (badges com tooltip) */}
                            {(() => {
                              const condicoes = extrairCondicoes(item)
                              if (!condicoes.length) return null
                              const maxVisiveis = 2
                              const visiveis = condicoes.slice(0, maxVisiveis)
                              const ocultos = condicoes.slice(maxVisiveis)

                              return (
                                <div className="pt-1">
                                  <div className="flex flex-wrap items-center gap-1">
                                    {visiveis.map((c) => (
                                      <Badge
                                        key={c}
                                        variant="outline"
                                        className="h-4.5 border-emerald-200 bg-emerald-50/70 px-1.5 text-[9px] font-medium text-emerald-800 hover:bg-emerald-100 max-w-[170px] truncate"
                                        title={c}
                                      >
                                        {c}
                                      </Badge>
                                    ))}
                                    {ocultos.length > 0 && (
                                      <TooltipProvider delayDuration={150}>
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <span
                                              onClick={(e) => e.stopPropagation()}
                                              className="inline-flex h-4.5 cursor-help items-center rounded-md border border-slate-200 bg-slate-100 px-1 text-[9px] font-semibold text-slate-600 hover:bg-slate-200"
                                            >
                                              +{ocultos.length}
                                            </span>
                                          </TooltipTrigger>
                                          <TooltipContent
                                            side="top"
                                            className="max-w-xs space-y-1 bg-slate-900 p-2 text-xs text-white shadow-lg"
                                          >
                                            <p className="font-semibold text-emerald-300">
                                              Condições de Negociação:
                                            </p>
                                            <ul className="list-disc pl-3 space-y-0.5">
                                              {condicoes.map((c) => (
                                                <li key={c}>{c}</li>
                                              ))}
                                            </ul>
                                          </TooltipContent>
                                        </Tooltip>
                                      </TooltipProvider>
                                    )}
                                  </div>
                                </div>
                              )
                            })()}
                          </div>

                          {item.observacao && (
                            <p
                              className="mt-2 line-clamp-3 rounded-md bg-slate-50 px-2 py-1.5 text-[10px] leading-4 text-slate-500"
                              title={item.observacao}
                            >
                              {item.observacao}
                            </p>
                          )}

                          <div className="mt-4 flex items-center border-t pt-3">
                            <div className="grid size-6 place-items-center rounded-full bg-emerald-50 text-[9px] font-bold text-emerald-700">
                              {item.corretor_nome
                                ?.split(' ')
                                .slice(0, 2)
                                .map((word) => word[0])
                                .join('') || 'CR'}
                            </div>
                            <span className="ml-2 max-w-28 truncate text-[10px] text-slate-500">
                              {item.corretor_nome}
                            </span>
                            <Badge
                              variant="outline"
                              className="ml-auto h-5 border-slate-200 px-1.5 text-[9px] text-slate-400"
                            >
                              {Math.max(
                                1,
                                Math.ceil(
                                  (Date.now() - new Date(item.created).getTime()) / 86400000,
                                ),
                              )}
                              d
                            </Badge>
                          </div>
                        </article>
                      )
                    })
                  ) : (
                    <div className="flex h-32 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-center">
                      <Building2 className="size-5 text-slate-300" />
                      <p className="mt-2 text-xs text-slate-400">Nenhum terreno</p>
                    </div>
                  )}

                  {!isDiscardCol && (
                    <Button
                      variant="ghost"
                      className="h-9 w-full border border-dashed border-slate-300 text-xs text-slate-500 hover:border-emerald-300 hover:bg-white hover:text-emerald-700"
                      onClick={() => setNewOpen(true)}
                    >
                      <Plus className="mr-1 size-3.5" /> Adicionar card
                    </Button>
                  )}
                </div>
              </section>
            )
          })}
        </div>
      </div>

      {/* Slide-over de detalhes */}
      <TerrenoSheet
        terreno={selected}
        open={Boolean(selected)}
        onOpenChange={(value) => {
          if (!value) setSelected(null)
        }}
        onUpdated={(updated) => {
          setSelected(updated)
          setTerrenos((items) => items.map((item) => (item.id === updated.id ? updated : item)))
        }}
        onDeleted={(id) => {
          setTerrenos((items) => items.filter((item) => item.id !== id))
          setSelected(null)
        }}
      />

      {/* Modal Importador Pipefy */}
      <PipefyImporter
        open={importOpen}
        onOpenChange={setImportOpen}
        onImportSuccess={() => {
          load()
        }}
      />

      {/* Dialog Novo Terreno */}
      <Dialog
        open={newOpen}
        onOpenChange={(open) => {
          setNewOpen(open)
          if (!open) navigate('/', { replace: true })
        }}
      >
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Novo terreno</DialogTitle>
            <DialogDescription>
              Cadastre uma oportunidade interna diretamente na fase Recebimento.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={create} className="grid gap-4 pt-3 sm:grid-cols-2">
            <NewField label="Nome do terreno" className="sm:col-span-2">
              <Input
                required
                value={newForm.titulo}
                onChange={(e) => setNewForm({ ...newForm, titulo: e.target.value })}
              />
            </NewField>
            <NewField
              label={
                <div className="flex items-center justify-between w-full">
                  <span>Nome do corretor</span>
                  <BadgePreenchidoCRM nomeParceiro={newFormCrmNome || undefined} />
                </div>
              }
            >
              <Input
                required
                className={
                  newFormCrmNome
                    ? 'border-emerald-500 bg-emerald-50/40 text-emerald-950 ring-1 ring-emerald-400'
                    : ''
                }
                value={newForm.corretor_nome}
                onChange={(e) => {
                  setNewFormCrmNome(null)
                  setNewForm({ ...newForm, corretor_nome: e.target.value })
                }}
              />
            </NewField>
            <NewField
              label={
                <div className="flex items-center justify-between w-full">
                  <span>Empresa</span>
                  {newFormCrmNome && newForm.corretor_empresa && (
                    <BadgePreenchidoCRM nomeParceiro={newFormCrmNome} />
                  )}
                </div>
              }
            >
              <Input
                className={
                  newFormCrmNome && newForm.corretor_empresa
                    ? 'border-emerald-500 bg-emerald-50/40 text-emerald-950 ring-1 ring-emerald-400'
                    : ''
                }
                value={newForm.corretor_empresa}
                onChange={(e) => setNewForm({ ...newForm, corretor_empresa: e.target.value })}
              />
            </NewField>
            <NewField
              label={
                <div className="flex items-center justify-between w-full">
                  <span>E-mail</span>
                  {newFormCrmNome && newForm.corretor_email && (
                    <BadgePreenchidoCRM nomeParceiro={newFormCrmNome} />
                  )}
                </div>
              }
            >
              <Input
                type="email"
                className={
                  newFormCrmNome && newForm.corretor_email
                    ? 'border-emerald-500 bg-emerald-50/40 text-emerald-950 ring-1 ring-emerald-400'
                    : ''
                }
                value={newForm.corretor_email}
                onChange={(e) => setNewForm({ ...newForm, corretor_email: e.target.value })}
              />
            </NewField>
            <NewField label="Telefone / Celular do corretor">
              <CampoCelularParceiro
                value={newForm.telefone}
                placeholder="(99) 99999-9999"
                currentValues={{
                  nome: newForm.corretor_nome,
                  empresa: newForm.corretor_empresa,
                  email: newForm.corretor_email,
                }}
                onChange={(telFormatado) =>
                  setNewForm((prev) => ({ ...prev, telefone: telFormatado }))
                }
                onParceiroEncontrado={(dados) => {
                  setNewFormCrmNome(dados.nome)
                  setNewForm((prev) => ({
                    ...prev,
                    corretor_nome: dados.nome,
                    corretor_empresa: dados.empresa || prev.corretor_empresa,
                    corretor_email: dados.email || prev.corretor_email,
                    telefone: dados.telefone || prev.telefone,
                    cidade: prev.cidade || dados.municipio || '',
                  }))
                }}
              />
            </NewField>
            <NewField label="Cidade">
              <Input
                value={newForm.cidade}
                onChange={(e) => setNewForm({ ...newForm, cidade: e.target.value })}
              />
            </NewField>
            <NewField label="Estado">
              <Input
                maxLength={2}
                value={newForm.estado}
                onChange={(e) => setNewForm({ ...newForm, estado: e.target.value.toUpperCase() })}
              />
            </NewField>
            <NewField label="Endereço completo" className="sm:col-span-2">
              <Input
                required
                value={newForm.endereco}
                onChange={(e) => setNewForm({ ...newForm, endereco: e.target.value })}
              />
            </NewField>
            <NewField label="Área total (m²)">
              <Input
                type="number"
                min="0"
                value={newForm.area_m2}
                onChange={(e) => setNewForm({ ...newForm, area_m2: e.target.value })}
              />
            </NewField>
            <NewField label="Valor do terreno (R$)">
              <Input
                type="number"
                min="0"
                value={newForm.preco}
                onChange={(e) => setNewForm({ ...newForm, preco: e.target.value })}
              />
            </NewField>
            <div
              className={cn(
                'rounded-lg border p-3.5 transition-colors sm:col-span-2',
                newFormCondicaoError
                  ? 'border-red-300 bg-red-50/40 ring-1 ring-red-400'
                  : 'border-slate-200 bg-slate-50/40',
              )}
            >
              <div className="flex items-center justify-between mb-2">
                <Label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                  <span>Condição de Negociação</span>
                  <span className="text-red-500 font-bold">*</span>
                </Label>
                {newFormCondicaoError && (
                  <span className="text-[11px] font-medium text-red-600">
                    Selecione ao menos uma condição de negociação
                  </span>
                )}
              </div>
              <p className="mb-3 text-[11px] text-slate-500">
                Selecione as condições aceitas para negociação desta área (obrigatório):
              </p>

              {/* Atalho Marcar todos */}
              <div className="mb-2 pb-2 border-b border-slate-200">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800 hover:text-slate-950">
                  <Checkbox
                    checked={CONDICOES_NEGOCIACAO.every((opt) =>
                      newForm.condicao_negociacao.includes(opt),
                    )}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setNewForm((prev) => ({
                          ...prev,
                          condicao_negociacao: [...CONDICOES_NEGOCIACAO],
                        }))
                        setNewFormCondicaoError(false)
                      } else {
                        setNewForm((prev) => ({
                          ...prev,
                          condicao_negociacao: [],
                        }))
                      }
                    }}
                  />
                  <span>Marcar todos</span>
                </label>
              </div>

              {/* Opções reais */}
              <div className="grid gap-2 sm:grid-cols-2">
                {CONDICOES_NEGOCIACAO.map((opt) => {
                  const isChecked = newForm.condicao_negociacao.includes(opt)
                  return (
                    <label
                      key={opt}
                      className="flex cursor-pointer items-center gap-2 text-xs font-normal text-slate-700 hover:text-slate-900"
                    >
                      <Checkbox
                        checked={isChecked}
                        onCheckedChange={(checked) => {
                          let next: string[]
                          if (checked) {
                            next = [...newForm.condicao_negociacao, opt]
                          } else {
                            next = newForm.condicao_negociacao.filter((c) => c !== opt)
                          }
                          setNewForm((prev) => ({
                            ...prev,
                            condicao_negociacao: next,
                          }))
                          if (next.length > 0) {
                            setNewFormCondicaoError(false)
                          }
                        }}
                      />
                      <span>{opt}</span>
                    </label>
                  )
                })}
              </div>
            </div>
            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                  <MapPinned className="size-4 text-emerald-700" /> Demarcar terreno no mapa
                </p>
                <p className="text-xs text-slate-500">
                  Cria o terreno e abre o Blendi Terrenos para você desenhar a área. A área fica
                  vinculada ao card.
                </p>
              </div>
              <Button
                type="submit"
                variant="outline"
                className="shrink-0 border-emerald-600 text-emerald-800 hover:bg-emerald-50"
                disabled={creating}
                onClick={() => {
                  demarcarAposCriarRef.current = true
                }}
              >
                <MapPinned className="mr-1.5 size-4" /> Criar e demarcar no mapa
              </Button>
            </div>
            <SelecaoAnexosNovoTerreno
              arquivos={novosAnexos}
              onChange={setNovosAnexos}
              disabled={creating}
            />
            <div className="flex justify-end gap-3 pt-2 sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => setNewOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                className="bg-emerald-700 hover:bg-emerald-800"
                disabled={creating}
              >
                {creating && <Loader2 className="mr-2 size-4 animate-spin" />} Criar terreno
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function NewField({
  label,
  className,
  children,
}: {
  label: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={className}>
      <Label className="mb-2 block text-xs font-semibold text-slate-600">{label}</Label>
      {children}
    </div>
  )
}
