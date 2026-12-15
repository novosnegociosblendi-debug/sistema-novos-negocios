import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { useLocation } from 'react-router-dom'
import {
  Building2,
  CalendarDays,
  CircleDollarSign,
  FileSpreadsheet,
  GripVertical,
  LayoutGrid,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Ruler,
  Search,
  TrendingUp,
  AlertOctagon,
  Paperclip,
  Trash2,
  Upload,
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
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { cn, formatarDataBR, converterBRparaISO } from '@/lib/utils'
import ImportadorProspeccaoAtiva from '@/components/ImportadorProspeccaoAtiva'
import TerrenoProspeccaoDialog from '@/components/TerrenoProspeccaoDialog'
import {
  listarTerrenosProspeccaoAtiva,
  criarTerrenoProspeccaoAtiva,
  moverFaseProspeccaoAtiva,
  excluirTerrenoProspeccaoAtiva,
  observarTerrenosProspeccaoAtiva,
  reciclarTerrenoProspeccaoAtiva,
  anexarDocumentosProspeccaoAtiva,
  atualizarTerrenoProspeccaoAtiva,
  podeMoverFase,
} from '@/services/prospeccao-ativa'
import {
  FASES_PROSPECCAO_ATIVA,
  MOTIVOS_DESCARTE_PROSPECCAO_ATIVA,
  TIPOS_DOCUMENTO_PROSPECCAO,
  type FaseProspeccaoAtiva,
  type MotivoDescarteProspeccaoAtiva,
  type TerrenoProspeccaoAtiva,
  type NovoTerrenoProspeccaoAtivaInput,
  type TipoDocumentoProspeccao,
} from '@/types/prospeccao-ativa'

const numberFormat = new Intl.NumberFormat('pt-BR')

// Cores para as badges de etiquetas no card
const ETIQUETAS_CORES: Record<string, string> = {
  'PROSPECÇÃO ATIVA': 'bg-blue-100 text-blue-800 border-blue-200',
  ZEIS: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Prioridade Alta': 'bg-rose-100 text-rose-800 border-rose-200',
  'Média Prioridade': 'bg-amber-100 text-amber-800 border-amber-200',
  'NOVO PARCEIRO': 'bg-purple-100 text-purple-800 border-purple-200',
  'Terreno Vendido': 'bg-slate-200 text-slate-800 border-slate-300',
}

// Cores e metadados visuais das 6 colunas do Kanban atualizadas
const columnMeta: Record<
  FaseProspeccaoAtiva,
  { dot: string; soft: string; line: string; badge: string; bg: string }
> = {
  'Terreno Mapeado': {
    dot: 'bg-sky-500',
    soft: 'bg-sky-50 text-sky-700',
    line: 'bg-sky-500',
    badge: 'bg-sky-100 text-sky-800',
    bg: 'border-sky-200 bg-sky-50/20',
  },
  'Enviado - Parceiro': {
    dot: 'bg-amber-500',
    soft: 'bg-amber-50 text-amber-700',
    line: 'bg-amber-500',
    badge: 'bg-amber-100 text-amber-800',
    bg: 'border-amber-200 bg-amber-50/20',
  },
  'Enviado - Parceiro 2': {
    dot: 'bg-purple-500',
    soft: 'bg-purple-50 text-purple-700',
    line: 'bg-purple-500',
    badge: 'bg-purple-100 text-purple-800',
    bg: 'border-purple-200 bg-purple-50/20',
  },
  Qualificação: {
    dot: 'bg-blue-600',
    soft: 'bg-blue-50 text-blue-700',
    line: 'bg-blue-600',
    badge: 'bg-blue-100 text-blue-800',
    bg: 'border-blue-200 bg-blue-50/30',
  },
  Qualificado: {
    dot: 'bg-emerald-600',
    soft: 'bg-emerald-50 text-emerald-700',
    line: 'bg-emerald-600',
    badge: 'bg-emerald-100 text-emerald-800',
    bg: 'border-emerald-200 bg-emerald-50/30',
  },
  Descartado: {
    dot: 'bg-rose-500',
    soft: 'bg-rose-50 text-rose-700',
    line: 'bg-rose-500',
    badge: 'bg-rose-100 text-rose-800',
    bg: 'border-rose-200 bg-rose-50/20',
  },
}

function aplicarMascaraTelefone(val: string): string {
  const digits = val.replace(/\D/g, '').slice(0, 11)
  if (digits.length <= 2) return digits.length ? `(${digits}` : ''
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`
}

export default function ProspeccaoAtiva() {
  const { toast } = useToast()
  const location = useLocation()
  const params = new URLSearchParams(location.search)

  const [terrenos, setTerrenos] = useState<TerrenoProspeccaoAtiva[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selected, setSelected] = useState<TerrenoProspeccaoAtiva | null>(null)
  const [highlightId, setHighlightId] = useState<string | null>(params.get('destaque'))
  const [search, setSearch] = useState('')
  const [filtroMunicipio, setFiltroMunicipio] = useState('todos')
  const [filtroArea, setFiltroArea] = useState('todas')

  const [dragging, setDragging] = useState<string | null>(null)
  const [overPhase, setOverPhase] = useState<string | null>(null)

  const [importOpen, setImportOpen] = useState(false)
  const [newOpen, setNewOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [recyclingId, setRecyclingId] = useState<string | null>(null)

  // Modal "Alterar data de cadastramento" (data_mapeamento)
  const [editDataTerreno, setEditDataTerreno] = useState<TerrenoProspeccaoAtiva | null>(null)
  const [editDataBR, setEditDataBR] = useState('')
  const [editDataSaving, setEditDataSaving] = useState(false)

  // Descarte modal quando arrasta para descartado
  const [descarteDragTerreno, setDescarteDragTerreno] = useState<TerrenoProspeccaoAtiva | null>(
    null,
  )
  const [motivoDescarteDrag, setMotivoDescarteDrag] = useState<MotivoDescarteProspeccaoAtiva | ''>(
    '',
  )
  const [motivoDetalheDrag, setMotivoDetalheDrag] = useState('')

  // Formulário de Novo Terreno
  const [newTitulo, setNewTitulo] = useState('')
  const [newEndereco, setNewEndereco] = useState('')
  const [newMunicipio, setNewMunicipio] = useState('Londrina')
  const [newBairro, setNewBairro] = useState('')
  const [newArea, setNewArea] = useState('')
  const [newDataMapeamentoBR, setNewDataMapeamentoBR] = useState('')

  // Anexos no modal de Novo Terreno
  const [novosAnexos, setNovosAnexos] = useState<
    Array<{
      file: File
      tipo: TipoDocumentoProspeccao
      outroDescricao: string
    }>
  >([])
  const [isDragOverNovoTerreno, setIsDragOverNovoTerreno] = useState(false)
  const novoFileInputRef = useRef<HTMLInputElement>(null)

  const load = useCallback(
    async (isInitial = false) => {
      try {
        if (isInitial) setLoading(true)
        const data = await listarTerrenosProspeccaoAtiva()
        setTerrenos(data)
        setLoadError(null)
      } catch (err: unknown) {
        console.error('Erro ao carregar Prospecção Ativa:', err)
        if (isInitial) {
          setLoadError('Não foi possível carregar os terrenos da Prospecção Ativa no momento.')
        }
        toast({
          variant: 'destructive',
          title: 'Não foi possível carregar a Prospecção Ativa',
        })
      } finally {
        if (isInitial) setLoading(false)
      }
    },
    [toast],
  )

  useEffect(() => {
    load(true)
  }, [load])

  useEffect(() => {
    const unsubscribe = observarTerrenosProspeccaoAtiva(() => {
      load(false)
    })
    return () => unsubscribe()
  }, [load])

  useEffect(() => {
    const interval = setInterval(() => {
      load(false)
    }, 30000)
    return () => clearInterval(interval)
  }, [load])

  useEffect(() => {
    const destaque = params.get('destaque')
    const abrirSheet = params.get('sheet') === '1'

    if (destaque) {
      setHighlightId(destaque)
      if (terrenos.length > 0) {
        const achado = terrenos.find((t) => t.id === destaque)
        if (achado && abrirSheet) {
          setSelected(achado)
        }
      }

      const timerScroll = setTimeout(() => {
        const el = document.getElementById(`card-pa-${destaque}`)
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
  }, [location.search, terrenos])

  const municipios = useMemo(() => {
    return Array.from(
      new Set(terrenos.map((t) => t.municipio?.trim()).filter(Boolean) as string[]),
    ).sort()
  }, [terrenos])

  const filtered = useMemo(() => {
    return terrenos.filter((item) => {
      const q = search.trim().toLowerCase()
      const searchable =
        `${item.titulo} ${item.endereco || ''} ${item.bairro || ''} ${item.municipio || ''} ${item.parceiro_1_nome || ''} ${item.parceiro_2_nome || ''}`.toLowerCase()

      const searchMatch = !q || searchable.includes(q)
      const munMatch = filtroMunicipio === 'todos' || item.municipio === filtroMunicipio

      const area = item.area_total_m2 || item.area_m2 || 0
      const areaMatch =
        filtroArea === 'todas' ||
        (filtroArea === 'ate5' && area <= 5000) ||
        (filtroArea === '5a15' && area > 5000 && area <= 15000) ||
        (filtroArea === 'mais15' && area > 15000)

      return searchMatch && munMatch && areaMatch
    })
  }, [terrenos, search, filtroMunicipio, filtroArea])

  const handleMoverFase = async (
    terreno: TerrenoProspeccaoAtiva,
    novaFase: FaseProspeccaoAtiva,
    extras?: {
      motivo_descarte?: string
      motivo_descarte_detalhe?: string
      terreno_qualificado?: 'Sim' | 'Não' | string
    },
  ) => {
    if (terreno.fase === novaFase && !extras) return

    // Validação de regra de fluxo
    const { permitido, motivo } = podeMoverFase(terreno.fase, novaFase, terreno)
    if (!permitido) {
      toast({
        variant: 'destructive',
        title: 'Transição não permitida',
        description: motivo,
      })
      return
    }

    if (
      novaFase === 'Qualificado' &&
      terreno.terreno_qualificado !== 'Sim' &&
      extras?.terreno_qualificado !== 'Sim'
    ) {
      toast({
        variant: 'destructive',
        title: 'Qualificação obrigatória',
        description:
          'O terreno precisa ter a opção "Terreno está qualificado?" marcada como "Sim" no formulário.',
      })
      return
    }

    const prevFase = terreno.fase
    // Otimista
    setTerrenos((prev) => prev.map((t) => (t.id === terreno.id ? { ...t, fase: novaFase } : t)))
    if (selected?.id === terreno.id) {
      setSelected({ ...selected, fase: novaFase })
    }

    try {
      const atualizado = await moverFaseProspeccaoAtiva(terreno, novaFase, extras)
      setTerrenos((prev) => prev.map((t) => (t.id === terreno.id ? atualizado : t)))
      if (selected?.id === terreno.id) setSelected(atualizado)

      if (novaFase === 'Qualificado') {
        toast({
          title: 'Terreno Qualificado com Sucesso!',
          description: `"${terreno.titulo}" foi qualificado e promovido DIRETO para a fase Qualificado no Pipeline principal.`,
        })
      } else {
        toast({
          title: `Movido para ${novaFase}`,
          description: `Card atualizado com sucesso.`,
        })
      }
    } catch {
      setTerrenos((prev) => prev.map((t) => (t.id === terreno.id ? { ...t, fase: prevFase } : t)))
      toast({
        variant: 'destructive',
        title: 'Não foi possível mover o card',
      })
    }
  }

  const drop = async (event: DragEvent, phase: FaseProspeccaoAtiva) => {
    event.preventDefault()
    const id = event.dataTransfer.getData('text/plain') || dragging
    setDragging(null)
    setOverPhase(null)
    if (!id) return

    const current = terrenos.find((item) => item.id === id)
    if (!current || current.fase === phase) return

    if (phase === 'Descartado') {
      setDescarteDragTerreno(current)
      setMotivoDescarteDrag('')
      setMotivoDetalheDrag('')
      return
    }

    handleMoverFase(current, phase)
  }

  const handleConfirmarDescarteDrag = async () => {
    if (!descarteDragTerreno) return
    if (!motivoDescarteDrag) {
      toast({
        variant: 'destructive',
        title: 'Selecione o motivo de descarte',
      })
      return
    }
    if (motivoDescarteDrag === 'Outros' && !motivoDetalheDrag.trim()) {
      toast({
        variant: 'destructive',
        title: 'Justificativa obrigatória',
        description: 'Forneça detalhes para o motivo Outros.',
      })
      return
    }

    const t = descarteDragTerreno
    setDescarteDragTerreno(null)
    await handleMoverFase(t, 'Descartado', {
      motivo_descarte: motivoDescarteDrag,
      motivo_descarte_detalhe: motivoDetalheDrag.trim(),
    })
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreating(true)
    try {
      const areaNum = newArea ? Number(newArea) : null
      let created = await criarTerrenoProspeccaoAtiva({
        titulo: newTitulo || newEndereco || `Terreno em ${newMunicipio}`,
        fase: 'Terreno Mapeado',
        endereco: newEndereco,
        municipio: newMunicipio,
        bairro: newBairro,
        area_total_m2: areaNum,
        area_m2: areaNum,
        data_mapeamento: converterBRparaISO(newDataMapeamentoBR),
      })

      // Se o usuário adicionou arquivos no cadastro, anexar imediatamente
      if (novosAnexos.length > 0) {
        try {
          created = await anexarDocumentosProspeccaoAtiva(created.id, novosAnexos)
        } catch (errAnexo) {
          console.warn('Erro ao anexar arquivos no cadastro inicial:', errAnexo)
        }
      }

      setTerrenos((prev) => [created, ...prev])
      setNewOpen(false)
      setNewTitulo('')
      setNewEndereco('')
      setNewMunicipio('Londrina')
      setNewBairro('')
      setNewArea('')
      setNewDataMapeamentoBR('')
      setNovosAnexos([])

      toast({
        title: 'Terreno cadastrado na fase Mapeado!',
        description:
          novosAnexos.length > 0 ? `${novosAnexos.length} documento(s) anexado(s).` : undefined,
      })
    } catch {
      toast({
        variant: 'destructive',
        title: 'Erro ao cadastrar terreno',
      })
    } finally {
      setCreating(false)
    }
  }

  // Abre o modal "Alterar data de cadastramento" já preenchido com a data atual
  const abrirAlterarData = (terreno: TerrenoProspeccaoAtiva) => {
    setEditDataTerreno(terreno)
    setEditDataBR(terreno.data_mapeamento ? formatarDataBR(terreno.data_mapeamento) : '')
  }

  // Grava a nova data de cadastramento (data_mapeamento) via update na coleção
  const handleConfirmarAlterarData = async () => {
    if (!editDataTerreno) return

    const novaDataISO = converterBRparaISO(editDataBR)
    if (!novaDataISO) {
      toast({
        variant: 'destructive',
        title: 'Data inválida',
        description: 'Informe a data no formato DD/MM/AAAA.',
      })
      return
    }

    const dataAnterior = editDataTerreno.data_mapeamento || ''
    const dataAnteriorBR = dataAnterior ? formatarDataBR(dataAnterior) : ''
    const dataNovaBR = formatarDataBR(novaDataISO)

    if (dataAnterior === novaDataISO) {
      setEditDataTerreno(null)
      return
    }

    setEditDataSaving(true)
    try {
      const atualizado = await atualizarTerrenoProspeccaoAtiva(editDataTerreno.id, {
        data_mapeamento: novaDataISO,
      })

      // Reflexo imediato no card
      setTerrenos((prev) => prev.map((t) => (t.id === atualizado.id ? atualizado : t)))
      if (selected?.id === atualizado.id) setSelected(atualizado)

      setEditDataTerreno(null)
      toast({
        title: `Data alterada para ${dataNovaBR}`,
        description: `O terreno "${atualizado.titulo}" agora reflete no relatório do mês/ano da nova data.`,
      })
    } catch (err: unknown) {
      console.error('Erro ao alterar data de cadastramento:', err)
      // Mantém a data antiga no campo
      setEditDataBR(dataAnteriorBR)
      toast({
        variant: 'destructive',
        title: 'Não foi possível alterar a data',
        description: 'Tente novamente em instantes.',
      })
    } finally {
      setEditDataSaving(false)
    }
  }

  const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024 // 50MB

  const processarArquivosNovoTerreno = (files: File[]) => {
    const listaValidos: Array<{
      file: File
      tipo: TipoDocumentoProspeccao
      outroDescricao: string
    }> = []

    for (const file of files) {
      if (file.size > MAX_FILE_SIZE_BYTES) {
        toast({
          variant: 'destructive',
          title: `Arquivo excede 50MB: ${file.name}`,
          description: 'O arquivo foi desconsiderado.',
        })
        continue
      }

      const nameLower = file.name.toLowerCase()
      let tipoSugerido: TipoDocumentoProspeccao = 'Outro'
      if (nameLower.endsWith('.kmz') || nameLower.endsWith('.kml')) {
        tipoSugerido = 'KMZ'
      } else if (nameLower.includes('matricula') || nameLower.includes('matrícula')) {
        tipoSugerido = 'Matrícula'
      } else if (
        nameLower.includes('ficha') ||
        nameLower.includes('tecnica') ||
        nameLower.includes('técnica')
      ) {
        tipoSugerido = 'Ficha Técnica'
      }

      listaValidos.push({
        file,
        tipo: tipoSugerido,
        outroDescricao: '',
      })
    }

    if (listaValidos.length > 0) {
      setNovosAnexos((prev) => [...prev, ...listaValidos])
      toast({
        title: `${listaValidos.length} arquivo(s) adicionado(s)`,
        description: 'Serão salvos automaticamente junto com o cadastro do terreno.',
      })
    }
  }

  const handleSelecionarNovosAnexos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || !files.length) return
    processarArquivosNovoTerreno(Array.from(files))
    if (novoFileInputRef.current) {
      novoFileInputRef.current.value = ''
    }
  }

  const handleDropNovoTerreno = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOverNovoTerreno(false)
    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      processarArquivosNovoTerreno(Array.from(files))
    }
  }

  const handleExcluir = async (id: string) => {
    if (!confirm('Deseja realmente excluir este card de Prospecção Ativa?')) return
    try {
      await excluirTerrenoProspeccaoAtiva(id)
      setTerrenos((prev) => prev.filter((t) => t.id !== id))
      setSelected(null)
      toast({ title: 'Card removido com sucesso' })
    } catch {
      toast({ variant: 'destructive', title: 'Erro ao excluir' })
    }
  }

  return (
    <div className="flex h-[calc(100vh-80px)] flex-col overflow-hidden bg-white">
      {loadError && !loading && (
        <div className="mx-4 mt-3 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 md:mx-7 shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold">{loadError}</span>
            <span className="text-rose-600">Verifique sua conexão.</span>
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
      <div className="border-b border-[#D8ECCE] bg-[#F1F8EC] px-4 py-3.5 md:px-7 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-xl bg-white border border-[#D8ECCE] text-emerald-800 shadow-2xs">
              <TrendingUp className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-slate-900 md:text-lg">Prospecção Ativa</h1>
                <Badge
                  variant="outline"
                  className="border-[#CBE9B6] bg-white text-[#2E5E1D] text-[11px] font-semibold"
                >
                  {terrenos.length} {terrenos.length === 1 ? 'terreno' : 'terrenos'}
                </Badge>
              </div>
              <p className="text-xs text-slate-600">
                Fluxo Pipefy: Mapeado → Enviado Parceiro 1/2 → Qualificação → Qualificado (Pipeline)
                / Descartado.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 md:max-w-xs">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar endereço, bairro, parceiro..."
                className="h-9 bg-white pl-9 text-xs"
              />
            </div>

            <Select value={filtroMunicipio} onValueChange={setFiltroMunicipio}>
              <SelectTrigger className="h-9 w-[150px] bg-white text-xs">
                <MapPin className="mr-1.5 size-3.5 text-slate-400" />
                <SelectValue placeholder="Município" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos municípios</SelectItem>
                {municipios.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={filtroArea} onValueChange={setFiltroArea}>
              <SelectTrigger className="h-9 w-[130px] bg-white text-xs">
                <Ruler className="mr-1.5 size-3.5 text-slate-400" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas as áreas</SelectItem>
                <SelectItem value="ate5">Até 5.000 m²</SelectItem>
                <SelectItem value="5a15">5.000–15.000 m²</SelectItem>
                <SelectItem value="mais15">Acima de 15.000 m²</SelectItem>
              </SelectContent>
            </Select>

            {/* BOTÃO IMPORTAR (Excel / CSV) */}
            <Button
              variant="outline"
              size="sm"
              className="h-9 bg-white border-[#CBE9B6] text-[#2E5E1D] hover:bg-[#F2F9ED] text-xs font-semibold gap-1.5"
              onClick={() => setImportOpen(true)}
            >
              <FileSpreadsheet className="size-4 text-[#5DB334]" />
              <span>Importar Planilha</span>
            </Button>

            <Button
              className="h-9 bg-[#5DB334] hover:bg-[#4E9D2A] text-white text-xs font-semibold shadow-xs gap-1.5"
              onClick={() => setNewOpen(true)}
            >
              <Plus className="size-4" />
              <span>Novo terreno</span>
            </Button>
          </div>
        </div>

        {/* Resumo executivo */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#D8ECCE]/70 pt-2.5 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5">
              <LayoutGrid className="size-3.5 text-[#5DB334]" />
              <span>
                Exibindo: <strong>{filtered.length}</strong> de {terrenos.length}{' '}
                {terrenos.length === 1 ? 'terreno' : 'terrenos'}
              </span>
            </div>
          </div>
          <span className="text-[11px] text-slate-600 hidden sm:inline-block">
            Arraste os cards para avançar ou clique para abrir o formulário completo do Pipefy.
          </span>
        </div>
      </div>

      {/* Kanban Board das 6 Colunas */}
      <div className="scrollbar-thin flex-1 overflow-x-auto overflow-y-hidden p-4 md:p-6">
        <div className="grid min-h-full grid-flow-col auto-cols-[300px] gap-4">
          {FASES_PROSPECCAO_ATIVA.map((fase) => {
            const cards = filtered.filter((t) => t.fase === fase)
            const meta = columnMeta[fase]

            return (
              <section
                key={fase}
                onDragOver={(e) => {
                  e.preventDefault()
                  setOverPhase(fase)
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) setOverPhase(null)
                }}
                onDrop={(e) => drop(e, fase)}
                className={cn(
                  'flex h-[calc(100vh-210px)] flex-col rounded-xl border transition-all',
                  meta.bg,
                  overPhase === fase &&
                    dragging &&
                    'border-[#5DB334] bg-[#F2F9ED] ring-2 ring-[#CBE9B6]',
                )}
              >
                {/* Cabeçalho da coluna */}
                <div className="relative rounded-t-xl border-b bg-white px-4 pb-3 pt-4 shrink-0">
                  <span className={cn('absolute inset-x-0 top-0 h-1 rounded-t-xl', meta.line)} />
                  <div className="flex items-center gap-2">
                    <span className={cn('size-2.5 rounded-full', meta.dot)} />
                    <h2 className="truncate text-sm font-semibold text-slate-900" title={fase}>
                      {fase}
                    </h2>
                    <Badge
                      variant="secondary"
                      className={cn('ml-auto h-5 min-w-5 px-1.5 text-[10px] font-bold', meta.badge)}
                    >
                      {cards.length}
                    </Badge>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                    <span>
                      {cards.length} {cards.length === 1 ? 'card' : 'cards'}
                    </span>
                    {fase === 'Qualificado' && (
                      <span className="text-[10px] font-bold text-emerald-700">
                        → Vai ao Pipeline
                      </span>
                    )}
                  </div>
                </div>

                {/* Lista de cards */}
                <div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto p-3">
                  {loading ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-center gap-2 py-4 text-xs text-slate-500">
                        <Loader2 className="size-4 animate-spin text-emerald-600" />
                        <span>Carregando terrenos...</span>
                      </div>
                      {[1, 2].map((i) => (
                        <Skeleton key={i} className="h-32 rounded-xl" />
                      ))}
                    </div>
                  ) : cards.length > 0 ? (
                    cards.map((item) => {
                      const areaCard = item.area_total_m2 || item.area_m2 || 0
                      const parceiroAtivo = (() => {
                        if (
                          fase === 'Qualificação' ||
                          fase === 'Qualificado' ||
                          fase === 'Descartado'
                        ) {
                          if (item.parceiro_que_retornou === 'parceiro_2') {
                            return (
                              item.parceiro_2_nome || item.parceiro_1_nome || item.nome_completo
                            )
                          }
                          return item.parceiro_1_nome || item.nome_completo
                        }
                        if (fase === 'Enviado - Parceiro 2') {
                          return item.parceiro_2_nome || item.parceiro_1_nome
                        }
                        if (fase === 'Enviado - Parceiro') {
                          return item.parceiro_1_nome || item.nome_completo
                        }
                        return null
                      })()

                      return (
                        <article
                          key={item.id}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', item.id)
                            e.dataTransfer.effectAllowed = 'move'
                            setDragging(item.id)
                          }}
                          onDragEnd={() => {
                            setDragging(null)
                            setOverPhase(null)
                          }}
                          onClick={() => setSelected(item)}
                          id={`card-pa-${item.id}`}
                          className={cn(
                            'group cursor-pointer rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md',
                            dragging === item.id && 'scale-95 opacity-40',
                            item.promovido_pipeline_id && 'border-emerald-300 bg-emerald-50/20',
                            highlightId === item.id &&
                              'ring-4 ring-emerald-500 ring-offset-2 border-emerald-500 shadow-xl animate-pulse scale-[1.02] transition-transform duration-500',
                          )}
                        >
                          <div className="flex items-start gap-2">
                            <GripVertical className="-ml-2 mt-0.5 size-4 shrink-0 text-slate-300 opacity-0 transition-opacity group-hover:opacity-100" />
                            <div className="min-w-0 flex-1">
                              <div className="mb-1.5 flex items-center gap-1.5 flex-wrap">
                                {item.promovido_pipeline_id && (
                                  <Badge className="h-4 border-0 bg-emerald-600 px-1 text-[8px] font-semibold text-white">
                                    No Pipeline
                                  </Badge>
                                )}
                                {item.terreno_qualificado === 'Sim' && (
                                  <Badge className="h-4 border-0 bg-emerald-100 px-1 text-[8px] font-semibold text-emerald-800">
                                    Qualificado ✓
                                  </Badge>
                                )}
                                <span className="ml-auto text-[9px] font-medium text-slate-300">
                                  #{item.id.slice(0, 5).toUpperCase()}
                                </span>
                              </div>

                              <h3
                                className="line-clamp-2 text-sm font-semibold leading-5 text-slate-900 group-hover:text-emerald-700"
                                title={item.endereco || item.titulo}
                              >
                                {item.endereco || item.titulo}
                              </h3>

                              {/* Badges de Etiquetas */}
                              {Array.isArray(item.etiquetas) && item.etiquetas.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-1">
                                  {item.etiquetas.map((etq) => {
                                    const cor =
                                      ETIQUETAS_CORES[etq] ||
                                      'bg-slate-100 text-slate-700 border-slate-200'
                                    return (
                                      <Badge
                                        key={etq}
                                        variant="outline"
                                        className={cn(
                                          'h-4.5 px-1.5 py-0 text-[9px] font-medium border leading-none',
                                          cor,
                                        )}
                                      >
                                        {etq}
                                      </Badge>
                                    )
                                  })}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Município, Bairro e Área */}
                          <div className="mt-3 space-y-1.5 text-[11px] text-slate-600">
                            <p className="flex items-center gap-1.5">
                              <MapPin className="size-3 shrink-0 text-slate-400" />
                              <span className="truncate">
                                {item.municipio || 'Londrina'} (PR)
                                {item.bairro ? ` • ${item.bairro}` : ''}
                              </span>
                            </p>

                            <div className="flex items-center justify-between pt-1">
                              {areaCard > 0 && (
                                <p className="flex items-center gap-1 text-slate-600 font-semibold">
                                  <Ruler className="size-3 text-slate-400" />
                                  {numberFormat.format(areaCard)} m²
                                </p>
                              )}
                              <button
                                type="button"
                                title="Alterar data de cadastramento"
                                className={cn(
                                  'flex items-center gap-1 rounded px-1 py-0.5 text-[10px] transition-colors hover:bg-sky-50 hover:text-sky-700',
                                  item.data_mapeamento ? 'text-slate-400' : 'text-slate-300',
                                )}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  abrirAlterarData(item)
                                }}
                              >
                                <CalendarDays className="size-3" />
                                {item.data_mapeamento
                                  ? formatarDataBR(item.data_mapeamento)
                                  : 'Definir data'}
                              </button>
                            </div>

                            {/* Indicador de Documentos / Anexos no Card */}
                            {Array.isArray(item.anexos) && item.anexos.length > 0 && (
                              <div className="flex items-center gap-1.5 pt-1 text-[10px] text-emerald-800 font-medium">
                                <Paperclip className="size-3 text-emerald-600" />
                                <span>
                                  {item.anexos.length}{' '}
                                  {item.anexos.length === 1
                                    ? 'documento anexado'
                                    : 'documentos anexados'}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Observação do terreno */}
                          {item.observacoes && (
                            <p
                              className="mt-2.5 line-clamp-2 rounded-md bg-slate-50 px-2 py-1 text-[10px] leading-4 text-slate-500"
                              title={item.observacoes}
                            >
                              {item.observacoes}
                            </p>
                          )}

                          {/* Parceiro */}
                          {parceiroAtivo && (
                            <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center gap-1.5 text-[11px] text-slate-700">
                              <div className="grid size-4 place-items-center rounded-full bg-slate-100 text-[8px] font-bold text-slate-600">
                                {parceiroAtivo.slice(0, 1).toUpperCase()}
                              </div>
                              <span className="truncate">{parceiroAtivo}</span>
                            </div>
                          )}

                          {/* Motivo de descarte se estiver descartado */}
                          {fase === 'Descartado' && item.motivo_descarte && (
                            <div className="mt-2.5 pt-2 border-t border-rose-100 text-[10px] text-rose-700 font-medium">
                              Descarte: {item.motivo_descarte}
                            </div>
                          )}
                        </article>
                      )
                    })
                  ) : (
                    <div className="flex h-36 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-center p-3">
                      <Building2 className="size-5 text-slate-300" />
                      <p className="mt-1.5 text-xs text-slate-400">Nenhum terreno nesta fase</p>
                    </div>
                  )}

                  {fase === 'Terreno Mapeado' && (
                    <Button
                      variant="ghost"
                      className="h-8 w-full border border-dashed border-slate-300 text-xs text-slate-500 hover:border-emerald-300 hover:bg-white hover:text-emerald-700"
                      onClick={() => setNewOpen(true)}
                    >
                      <Plus className="mr-1 size-3.5" /> Adicionar terreno mapeado
                    </Button>
                  )}
                </div>
              </section>
            )
          })}
        </div>
      </div>

      {/* Dialog de Detalhes do Card */}
      <TerrenoProspeccaoDialog
        terreno={selected}
        open={Boolean(selected)}
        onOpenChange={(v) => {
          if (!v) setSelected(null)
        }}
        onMoverFase={handleMoverFase}
        onExcluir={handleExcluir}
        onSalvarEdicao={(atualizado) => {
          setTerrenos((prev) => prev.map((t) => (t.id === atualizado.id ? atualizado : t)))
          setSelected(atualizado)
        }}
      />

      {/* Modal Importador Excel / CSV */}
      <ImportadorProspeccaoAtiva
        open={importOpen}
        onOpenChange={setImportOpen}
        onImportSuccess={() => {
          load()
        }}
      />

      {/* Dialog Novo Terreno Manual com Anexos */}
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Novo Terreno — Mapeamento Inicial</DialogTitle>
            <DialogDescription>
              Cadastre um novo terreno na fase inicial "Terreno Mapeado" e já anexe arquivos (KMZ,
              ficha técnica, matrícula, etc.).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="grid gap-3 pt-2">
            <div>
              <Label className="text-xs font-semibold text-slate-700">Endereço *</Label>
              <Input
                required
                className="mt-1 h-9 text-xs"
                placeholder="Ex.: Av São João, 2689"
                value={newEndereco}
                onChange={(e) => {
                  setNewEndereco(e.target.value)
                  if (!newTitulo) setNewTitulo(e.target.value)
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <Label className="text-xs font-semibold text-slate-700">Município / Cidade</Label>
                <Input
                  className="mt-1 h-9 text-xs"
                  placeholder="Londrina"
                  value={newMunicipio}
                  onChange={(e) => setNewMunicipio(e.target.value)}
                />
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700">Bairro</Label>
                <Input
                  className="mt-1 h-9 text-xs"
                  placeholder="Antares"
                  value={newBairro}
                  onChange={(e) => setNewBairro(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <Label className="text-xs font-semibold text-slate-700">Área Total (m²)</Label>
                <Input
                  type="number"
                  min="0"
                  className="mt-1 h-9 text-xs"
                  placeholder="10000"
                  value={newArea}
                  onChange={(e) => setNewArea(e.target.value)}
                />
              </div>

              <div>
                <Label className="text-xs font-semibold text-slate-700">
                  Data Mapeamento (DD/MM/AAAA)
                </Label>
                <Input
                  className="mt-1 h-9 text-xs"
                  placeholder="DD/MM/AAAA"
                  value={newDataMapeamentoBR}
                  onChange={(e) => setNewDataMapeamentoBR(e.target.value)}
                />
              </div>
            </div>

            {/* Seção de Anexar Documentos no Cadastro Inicial com Drop e Seleção Rápida */}
            <div className="border-t pt-3 mt-1 space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Paperclip className="size-3.5 text-emerald-700" /> Documentos & Anexos (KMZ,
                  Matrícula, etc.)
                </Label>
                <span className="text-[10px] text-emerald-700 font-medium">
                  {novosAnexos.length > 0 ? `${novosAnexos.length} pronto(s)` : 'Opcional'}
                </span>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  setIsDragOverNovoTerreno(true)
                }}
                onDragLeave={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  setIsDragOverNovoTerreno(false)
                }}
                onDrop={handleDropNovoTerreno}
                onClick={() => novoFileInputRef.current?.click()}
                className={cn(
                  'flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-3 text-center transition-all',
                  isDragOverNovoTerreno
                    ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200'
                    : 'border-slate-300 bg-slate-50 hover:bg-emerald-50/40 hover:border-emerald-400',
                )}
              >
                <Upload className="size-4 text-emerald-700" />
                <p className="mt-1 text-xs font-semibold text-slate-700">
                  Arraste ou clique para selecionar arquivo(s)
                </p>
                <p className="text-[10px] text-slate-400">
                  KMZ, KML, PDF, Matrícula, Ficha Técnica, Imagens ou Planilhas (até 50MB)
                </p>
                <input
                  ref={novoFileInputRef}
                  type="file"
                  multiple
                  accept="image/*,.pdf,.kmz,.kml,.xlsx,.xls,.doc,.docx"
                  className="hidden"
                  onChange={handleSelecionarNovosAnexos}
                />
              </div>

              {/* Lista dos arquivos selecionados */}
              {novosAnexos.length > 0 && (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pt-1">
                  {novosAnexos.map((item, idx) => {
                    const dataHoje = new Date().toLocaleDateString('pt-BR')
                    return (
                      <div
                        key={`${item.file.name}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded border bg-white p-2 text-xs shadow-2xs"
                      >
                        <div className="min-w-0 flex-1 truncate">
                          <p className="truncate font-medium text-slate-800">{item.file.name}</p>
                          <p className="text-[10px] text-slate-400">
                            {dataHoje} • {(item.file.size / 1024).toFixed(1)} KB
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Select
                            value={item.tipo}
                            onValueChange={(val) =>
                              setNovosAnexos((prev) =>
                                prev.map((a, i) =>
                                  i === idx ? { ...a, tipo: val as TipoDocumentoProspeccao } : a,
                                ),
                              )
                            }
                          >
                            <SelectTrigger className="h-7 text-[11px] w-28 bg-slate-50 border-emerald-200">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {TIPOS_DOCUMENTO_PROSPECCAO.map((t) => (
                                <SelectItem key={t} value={t} className="text-xs">
                                  {t}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>

                          {item.tipo === 'Outro' && (
                            <Input
                              placeholder="Descrição..."
                              className="h-7 text-xs w-24"
                              value={item.outroDescricao}
                              onChange={(e) =>
                                setNovosAnexos((prev) =>
                                  prev.map((a, i) =>
                                    i === idx ? { ...a, outroDescricao: e.target.value } : a,
                                  ),
                                )
                              }
                            />
                          )}

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-6 text-slate-400 hover:text-rose-600"
                            onClick={() =>
                              setNovosAnexos((prev) => prev.filter((_, i) => i !== idx))
                            }
                            title="Remover"
                          >
                            <Trash2 className="size-3" />
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t">
              <Button type="button" variant="outline" size="sm" onClick={() => setNewOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                size="sm"
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-semibold"
                disabled={creating}
              >
                {creating ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
                Salvar Terreno
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal "Alterar data de cadastramento" */}
      <Dialog
        open={Boolean(editDataTerreno)}
        onOpenChange={(v) => {
          if (!v) setEditDataTerreno(null)
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CalendarDays className="size-5 text-[#5DB334]" /> Alterar data de cadastramento
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              A data de cadastramento controla em que mês o terreno aparece no Relatório de
              Prospecção Ativa.
            </DialogDescription>
          </DialogHeader>

          <div className="py-2">
            <Label className="text-xs font-semibold text-slate-700">Data (DD/MM/AAAA)</Label>
            <Input
              className="mt-1 h-9 text-xs"
              placeholder="DD/MM/AAAA"
              inputMode="numeric"
              value={editDataBR}
              onChange={(e) => setEditDataBR(e.target.value)}
            />
            {editDataTerreno?.data_mapeamento ? (
              <p className="mt-1.5 text-[11px] text-slate-400">
                Data atual: {formatarDataBR(editDataTerreno.data_mapeamento)}
              </p>
            ) : (
              <p className="mt-1.5 text-[11px] text-slate-400">
                Este terreno ainda não tem data de cadastramento.
              </p>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditDataTerreno(null)}
              disabled={editDataSaving}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              className="bg-[#5DB334] hover:bg-[#4E9D2A] text-white font-semibold"
              onClick={handleConfirmarAlterarData}
              disabled={editDataSaving}
            >
              {editDataSaving ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de confirmação de descarte ao arrastar para Descartado */}
      <Dialog
        open={Boolean(descarteDragTerreno)}
        onOpenChange={(v) => {
          if (!v) setDescarteDragTerreno(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-rose-700 flex items-center gap-2">
              <AlertOctagon className="size-5" /> Motivo do Descarte Obrigatório
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Selecione o motivo de descarte para "{descarteDragTerreno?.titulo}".
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div>
              <Label className="text-xs font-semibold text-slate-700">Motivo</Label>
              <Select
                value={motivoDescarteDrag}
                onValueChange={(val) => setMotivoDescarteDrag(val as MotivoDescarteProspeccaoAtiva)}
              >
                <SelectTrigger className="mt-1 h-9 text-xs bg-white">
                  <SelectValue placeholder="Escolha uma opção..." />
                </SelectTrigger>
                <SelectContent>
                  {MOTIVOS_DESCARTE_PROSPECCAO_ATIVA.map((m) => (
                    <SelectItem key={m} value={m} className="text-xs">
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {motivoDescarteDrag === 'Outros' && (
              <div>
                <Label className="text-xs font-semibold text-slate-700">
                  Justificativa detalhada *
                </Label>
                <Textarea
                  rows={3}
                  className="mt-1 text-xs"
                  placeholder="Descreva o motivo..."
                  value={motivoDetalheDrag}
                  onChange={(e) => setMotivoDetalheDrag(e.target.value)}
                />
              </div>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDescarteDragTerreno(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              className="bg-rose-700 hover:bg-rose-800 text-white font-semibold"
              onClick={handleConfirmarDescarteDrag}
            >
              Confirmar Descarte
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
