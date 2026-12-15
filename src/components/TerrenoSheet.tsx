import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Building2,
  Check,
  Clock3,
  Download,
  FileText,
  Loader2,
  MapPin,
  MessageSquare,
  MoreVertical,
  Paperclip,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/use-toast'
import { BadgePreenchidoCRM } from '@/components/CampoCelularParceiro'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import pb from '@/lib/pocketbase/client'
import { isCurrentUserAdmin } from '@/services/usuarios'
import {
  criarMotivoDescarte,
  listarMotivosDescarte,
  MOTIVOS_DESCARTE_PADRAO,
} from '@/services/motivosDescarte'
import {
  adicionarComentario,
  atualizarTerreno,
  descartarOportunidade,
  enviarDocumentos,
  excluirTerreno,
  listarComentarios,
  listarDocumentos,
  listarHistorico,
  urlDocumento,
} from '@/services/terrenos'
import {
  CONDICOES_NEGOCIACAO,
  FASES_ATIVAS,
  FORMATOS_GARANTIA_CAIXA,
  FORMATOS_PAGAMENTO_PROPOSTA,
  isFaseDescarte,
  type Comentario,
  type Documento,
  type HistoricoFase,
  type Terreno,
} from '@/types/terreno'

const AUTOSAVE_DEBOUNCE_MS = 1200

type AutosaveStatus = 'idle' | 'saving' | 'saved' | 'error'

// Campos nunca enviados pelo salvamento automático: a fase só é gravada pela
// troca explícita no select (handleMudarFase), garantindo UMA única transição
// no histórico de fases por troca; os demais são campos de sistema.
const CAMPOS_EXCLUIDOS_AUTOSAVE = ['id', 'fase', 'created', 'updated', 'expand']

const FASES_OPCOES_DESCARTE = [
  'Descarte – Pré-qualificação',
  'Descarte – Qualificação',
  'Descarte – Estudo de Implantação',
  'Descarte – Proposta',
  'Descarte – Contrato',
  'Descarte',
] as const

const formatarHoraAgora = () =>
  new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

const normalizarListaSimples = (valor: unknown): string[] => {
  if (Array.isArray(valor)) return valor.map((v) => String(v))
  if (typeof valor === 'string' && valor.trim()) {
    return valor
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  }
  return []
}

/** Payload do autosave: todos os campos do rascunho, exceto fase e campos de sistema. */
const montarPayloadAutosave = (dados: Terreno): Record<string, unknown> => {
  const payload = { ...dados } as Record<string, unknown>
  for (const campo of CAMPOS_EXCLUIDOS_AUTOSAVE) delete payload[campo]
  payload.condicao_negociacao = normalizarListaSimples(payload.condicao_negociacao)
  payload.formato_pagamento = normalizarListaSimples(payload.formato_pagamento)
  payload.formato_garantia_caixa = normalizarListaSimples(payload.formato_garantia_caixa)
  return payload
}

const valorData = (valor: string | undefined): string => (valor ? String(valor).slice(0, 10) : '')

const valorNumero = (valor: number | undefined): string =>
  typeof valor === 'number' && !isNaN(valor) ? String(valor) : ''

interface Props {
  terreno: Terreno | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdated: (terreno: Terreno) => void
  /** Chamado após a exclusão definitiva do terreno (remove o card do Kanban) */
  onDeleted?: (id: string) => void
}

function IndicadorAutosave({ status, horario }: { status: AutosaveStatus; horario: string }) {
  if (status === 'idle') return null
  return (
    <span
      className="hidden items-center gap-1.5 text-xs text-slate-500 lg:flex"
      aria-live="polite"
      role="status"
    >
      {status === 'saving' && (
        <>
          <Loader2 className="size-3.5 animate-spin" /> Salvando…
        </>
      )}
      {status === 'saved' && (
        <>
          <Check className="size-3.5 text-emerald-600" /> Salvo {horario && `às ${horario}`}
        </>
      )}
      {status === 'error' && (
        <>
          <XCircle className="size-3.5 text-red-600" /> Falha ao salvar
        </>
      )}
    </span>
  )
}

function Secao({
  titulo,
  icone,
  children,
}: {
  titulo: string
  icone?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
        {icone}
        {titulo}
      </h3>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  )
}

function Campo({
  label,
  id,
  children,
  className,
  extra,
}: {
  label: string
  id: string
  children: React.ReactNode
  className?: string
  extra?: React.ReactNode
}) {
  return (
    <div className={className}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <Label htmlFor={id} className="text-xs font-medium text-slate-600">
          {label}
        </Label>
        {extra}
      </div>
      {children}
    </div>
  )
}

function ListaCheckbox({
  id,
  legenda,
  opcoes,
  selecionados,
  onToggle,
}: {
  id: string
  legenda: string
  opcoes: readonly string[]
  selecionados: string[]
  onToggle: (valor: string) => void
}) {
  return (
    <div className="sm:col-span-2">
      <Label className="text-xs font-medium text-slate-600">{legenda}</Label>
      <div
        id={id}
        className="mt-1.5 grid gap-1.5 rounded-lg border border-slate-200 p-3 sm:grid-cols-2"
      >
        {opcoes.map((opcao) => (
          <label
            key={opcao}
            className="flex cursor-pointer items-center gap-2 text-sm text-slate-700"
          >
            <Checkbox
              checked={selecionados.includes(opcao)}
              onCheckedChange={() => onToggle(opcao)}
              aria-label={opcao}
            />
            {opcao}
          </label>
        ))}
      </div>
    </div>
  )
}

export default function TerrenoSheet({ terreno, open, onOpenChange, onUpdated, onDeleted }: Props) {
  const { toast } = useToast()
  const [draft, setDraft] = useState<Terreno | null>(terreno)
  const [saving, setSaving] = useState(false)
  const [comments, setComments] = useState<Comentario[]>([])
  const [documents, setDocuments] = useState<Documento[]>([])
  const [history, setHistory] = useState<HistoricoFase[]>([])
  const [comment, setComment] = useState('')
  const [commenting, setCommenting] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [confirmExcluirId, setConfirmExcluirId] = useState<string | null>(null)
  const [deletingAnexo, setDeletingAnexo] = useState(false)
  const [autosaveStatus, setAutosaveStatus] = useState<AutosaveStatus>('idle')
  const [autosaveHorario, setAutosaveHorario] = useState('')
  const [confirmExcluir, setConfirmExcluir] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [crmEncontradoNome, setCrmEncontradoNome] = useState<string | null>(null)
  const podeExcluir = isCurrentUserAdmin()

  // Motivos de descarte: carregados da coleção `motivos_descarte` (lista
  // editável). Enquanto carrega, usa a lista fixa padrão.
  const [motivosDescarte, setMotivosDescarte] = useState<string[]>(MOTIVOS_DESCARTE_PADRAO)
  const [novoMotivoOpen, setNovoMotivoOpen] = useState(false)
  const [novoMotivoTexto, setNovoMotivoTexto] = useState('')
  const [novoMotivoSaving, setNovoMotivoSaving] = useState(false)

  // Dialog de descarte: aberto ao mover o terreno para uma fase de descarte
  const [descarteDialog, setDescarteDialog] = useState<{
    open: boolean
    faseOrigem: string
    faseDestino: string
    motivo: string
  }>({ open: false, faseOrigem: '', faseDestino: '', motivo: '' })
  const [discarding, setDiscarding] = useState(false)

  useEffect(() => {
    if (!open) return
    let cancelado = false
    listarMotivosDescarte()
      .then((itens) => {
        if (cancelado) return
        if (itens.length > 0) {
          setMotivosDescarte(itens.map((m) => m.nome))
        }
      })
      .catch(() => undefined)
    return () => {
      cancelado = true
    }
  }, [open])

  const handleCriarNovoMotivo = async () => {
    const texto = novoMotivoTexto.trim()
    if (!texto) return
    const duplicado = motivosDescarte.find(
      (m) => m.trim().toLocaleLowerCase('pt-BR') === texto.toLocaleLowerCase('pt-BR'),
    )
    if (duplicado) {
      toast({
        variant: 'destructive',
        title: 'Motivo já existe',
        description: `O motivo "${duplicado}" já está na lista — não foi cadastrado novamente.`,
      })
      return
    }
    setNovoMotivoSaving(true)
    try {
      const criado = await criarMotivoDescarte(texto, [])
      setMotivosDescarte((atual) => [...atual, criado.nome])
      set('motivo_descarte', criado.nome)
      setNovoMotivoOpen(false)
      setNovoMotivoTexto('')
      toast({
        title: 'Novo motivo cadastrado',
        description: `"${criado.nome}" já está disponível no seletor.`,
      })
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Não foi possível cadastrar o motivo',
        description: getErrorMessage(err),
      })
    } finally {
      setNovoMotivoSaving(false)
    }
  }

  // Espelho do rascunho em ref: o autosave sempre lê o valor mais recente,
  // mesmo que o painel esteja fechando ou que o componente re-renderize
  const draftRef = useRef<Terreno | null>(terreno)
  const dirtyRef = useRef(false)
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inFlightRef = useRef<Promise<Terreno | null> | null>(null)
  const lastLoadedIdRef = useRef<string | null>(null)
  const abertoAnteriormenteRef = useRef(open)

  const executarAutosave = async () => {
    const rascunho = draftRef.current
    if (!rascunho || !dirtyRef.current) return

    // Já existe uma gravação em andamento: reagenda para cobrir as edições mais recentes
    if (inFlightRef.current) {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current)
      autosaveTimerRef.current = setTimeout(() => {
        autosaveTimerRef.current = null
        void executarAutosave()
      }, 500)
      return
    }

    const payload = montarPayloadAutosave(rascunho)
    dirtyRef.current = false
    setAutosaveStatus('saving')
    const promessa: Promise<Terreno | null> = atualizarTerreno(
      rascunho.id,
      payload as Partial<Terreno>,
    )
      .then((updated) => {
        if (inFlightRef.current === promessa) inFlightRef.current = null
        // Só sobrescreve o rascunho com a resposta do servidor se o usuário
        // não tiver editado algo novo enquanto gravava
        if (!dirtyRef.current) {
          draftRef.current = updated
          setDraft((curr) => (curr && curr.id === updated.id ? updated : curr))
        }
        onUpdated(updated)
        setAutosaveStatus('saved')
        setAutosaveHorario(formatarHoraAgora())
        return updated
      })
      .catch(() => {
        if (inFlightRef.current === promessa) inFlightRef.current = null
        dirtyRef.current = true
        setAutosaveStatus('error')
        toast({
          variant: 'destructive',
          title: 'Salvamento automático falhou',
          description:
            'As alterações continuam pendentes. Use o botão Salvar para tentar novamente.',
        })
        return null
      })
    inFlightRef.current = promessa
    await promessa
  }

  const agendarAutosave = () => {
    if (!open || !draftRef.current) return
    dirtyRef.current = true
    setAutosaveStatus('saving')
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current)
    autosaveTimerRef.current = setTimeout(() => {
      autosaveTimerRef.current = null
      void executarAutosave()
    }, AUTOSAVE_DEBOUNCE_MS)
  }

  // Grava o que ficou pendente antes de fechar o painel (ou ao trocar de registro)
  const finalizarAutosavePendente = () => {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current)
      autosaveTimerRef.current = null
    }
    if (!dirtyRef.current || !draftRef.current) return
    const alvo = draftRef.current
    const payload = montarPayloadAutosave(alvo)
    const emAndamento = inFlightRef.current
    void (async () => {
      try {
        if (emAndamento) await emAndamento
        // A gravação em andamento pode já ter coberto as edições pendentes
        if (!dirtyRef.current) return
        const updated = await atualizarTerreno(alvo.id, payload as Partial<Terreno>)
        dirtyRef.current = false
        draftRef.current = updated
        onUpdated(updated)
        setAutosaveStatus('saved')
        setAutosaveHorario(formatarHoraAgora())
      } catch {
        dirtyRef.current = true
        setAutosaveStatus('error')
        toast({
          variant: 'destructive',
          title: 'Não foi possível salvar as alterações pendentes',
          description: 'Reabra o painel e use o botão Salvar para tentar novamente.',
        })
      }
    })()
  }

  // Ao fechar o painel (X, ESC, clique fora ou fechamento programático),
  // conclui a gravação pendente antes de encerrar
  useEffect(() => {
    if (abertoAnteriormenteRef.current && !open) {
      finalizarAutosavePendente()
    }
    if (open && !abertoAnteriormenteRef.current) {
      setAutosaveStatus('idle')
    }
    abertoAnteriormenteRef.current = open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    setCrmEncontradoNome(null)
    // Preserva o rascunho (com as edições ainda não salvas) se for o mesmo terreno
    const devePreservarRascunho = Boolean(
      dirtyRef.current && terreno && draftRef.current && draftRef.current.id === terreno.id,
    )
    if (!devePreservarRascunho) {
      setDraft(terreno)
      draftRef.current = terreno
    }
    if (open && terreno?.id && lastLoadedIdRef.current !== terreno.id) {
      lastLoadedIdRef.current = terreno.id
      dirtyRef.current = false
      setAutosaveStatus('idle')
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current)
        autosaveTimerRef.current = null
      }
    }
    if (!terreno?.id || !open) return
    Promise.all([
      listarComentarios(terreno.id),
      listarDocumentos(terreno.id),
      listarHistorico(terreno.id),
    ])
      .then(([newComments, newDocuments, newHistory]) => {
        setComments(newComments)
        setDocuments(newDocuments)
        setHistory(newHistory)
      })
      .catch(() => undefined)
  }, [open, terreno])

  const set = <K extends keyof Terreno>(field: K, value: Terreno[K]) => {
    if (draftRef.current) {
      const proximo = { ...draftRef.current, [field]: value }
      draftRef.current = proximo
      setDraft(proximo)
    } else {
      setDraft((current) => {
        if (!current) return current
        const proximo = { ...current, [field]: value }
        draftRef.current = proximo
        return proximo
      })
    }
    agendarAutosave()
  }

  const toggleLista = (
    field: 'condicao_negociacao' | 'formato_pagamento' | 'formato_garantia_caixa',
    valor: string,
  ) => {
    if (!draftRef.current) return
    const atual = normalizarListaSimples(draftRef.current[field])
    const proximo = atual.includes(valor) ? atual.filter((v) => v !== valor) : [...atual, valor]
    set(field, proximo)
  }

  const save = async (patch?: Partial<Terreno>) => {
    if (!draft) return

    setSaving(true)
    try {
      // Cancela o autosave pendente e aguarda eventual gravação em andamento,
      // para nunca gerar duas gravações concorrentes
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current)
        autosaveTimerRef.current = null
      }
      if (inFlightRef.current) {
        try {
          await inFlightRef.current
        } catch {
          // o autosave já trata o próprio erro
        }
      }
      const base = draftRef.current || draft
      const payload = patch
        ? (patch as Record<string, unknown>)
        : { ...montarPayloadAutosave(base), fase: base.fase }
      const haviaPendencias = dirtyRef.current
      const updated = await atualizarTerreno(draft.id, payload as Partial<Terreno>)
      if (patch) {
        // Gravação parcial (troca de fase): a resposta do servidor não cobre os
        // demais campos — preserva as edições pendentes do rascunho e deixa o
        // autosave gravá-las em seguida
        if (haviaPendencias) agendarAutosave()
      } else {
        dirtyRef.current = false
        draftRef.current = updated
        setDraft(updated)
      }
      onUpdated(updated)
      setAutosaveStatus('saved')
      setAutosaveHorario(formatarHoraAgora())
      toast({ title: 'Alterações salvas', description: 'Os dados do terreno foram atualizados.' })
    } catch {
      toast({
        variant: 'destructive',
        title: 'Não foi possível salvar',
        description: 'Revise os campos e tente novamente.',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleMudarFase = (novaFase: string) => {
    if (!draft) return
    if (draft.fase === novaFase) return

    if (isFaseDescarte(novaFase)) {
      // Descarte: abre o dialog que exige o motivo antes de gravar
      setDescarteDialog({
        open: true,
        faseOrigem: draft.fase,
        faseDestino: novaFase,
        motivo: draft.motivo_descarte || '',
      })
      return
    }

    // Grava a troca de fase imediatamente (uma única transição no histórico):
    // o save cancela o autosave agendado, evitando gravação duplicada
    set('fase', novaFase)
    void save({ fase: novaFase })
  }

  const handleDiscardAction = async () => {
    if (!draft) return
    const { faseOrigem, faseDestino, motivo } = descarteDialog
    if (!motivo) {
      toast({
        variant: 'destructive',
        title: 'Motivo obrigatório',
        description: 'Selecione um motivo de descarte antes de prosseguir.',
      })
      return
    }
    setDiscarding(true)
    try {
      const updated = await descartarOportunidade({
        terrenoId: draft.id,
        faseOrigem,
        faseDestino,
        motivo,
        dadosAtuais: draft,
      })
      draftRef.current = updated
      setDraft(updated)
      onUpdated(updated)
      setDescarteDialog((prev) => ({ ...prev, open: false }))
      toast({
        title: 'Terreno descartado com sucesso',
        description: `Movido para "${faseDestino}" com motivo: ${motivo}. Todos os dados e histórico foram preservados.`,
      })
    } catch {
      toast({
        variant: 'destructive',
        title: 'Erro na operação',
        description: 'Não foi possível registrar o descarte do terreno.',
      })
    } finally {
      setDiscarding(false)
    }
  }

  // Exclusão definitiva do terreno (somente admin): remove o registro da coleção
  // `terrenos` e os dependentes no backend; o realtime retira o card do Kanban
  const handleExcluirTerreno = async () => {
    if (!draft) return
    setDeleting(true)
    try {
      // Cancela autosave pendente: nada deve ser gravado depois da exclusão
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current)
        autosaveTimerRef.current = null
      }
      dirtyRef.current = false
      const idExcluido = draft.id
      await excluirTerreno(idExcluido)
      setConfirmExcluir(false)
      // Remove o card do Kanban imediatamente (sem recarregar a página)
      if (onDeleted) {
        onDeleted(idExcluido)
      } else {
        onOpenChange(false)
      }
      lastLoadedIdRef.current = null
      draftRef.current = null
      setDraft(null)
      toast({
        title: 'Terreno excluído',
        description: `"${terreno?.titulo || 'Terreno'}" foi removido do pipeline definitivamente.`,
      })
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Não foi possível excluir',
        description: getErrorMessage(err),
      })
    } finally {
      setDeleting(false)
    }
  }

  const handleExcluirAnexo = async (documentoId: string) => {
    setDeletingAnexo(true)
    try {
      await pb.collection('documentos').delete(documentoId)
      setDocuments((current) => current.filter((d) => d.id !== documentoId))
      setConfirmExcluirId(null)
      toast({ title: 'Anexo excluído' })
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Não foi possível excluir o anexo',
        description: getErrorMessage(err),
      })
    } finally {
      setDeletingAnexo(false)
    }
  }

  const handleReciclarCardDescartado = async () => {
    if (!draft) return
    setSaving(true)
    try {
      const agora = new Date().toISOString()
      const updated = await atualizarTerreno(draft.id, {
        reciclado: true,
        reciclado_em: agora,
        descartado_definitivo: false,
      })
      draftRef.current = updated
      setDraft(updated)
      onUpdated(updated)
      toast({
        title: 'Terreno enviado para Reciclagem!',
        description: `"${draft.titulo}" agora está disponível na aba Reciclagem.`,
      })
    } catch {
      toast({
        variant: 'destructive',
        title: 'Erro ao enviar para reciclagem',
      })
    } finally {
      setSaving(false)
    }
  }

  const reativarOportunidade = async (faseDestino: string = 'Recebimento') => {
    if (!draft) return
    setSaving(true)
    try {
      const updated = await atualizarTerreno(draft.id, {
        fase: faseDestino,
        qualificacao_resultado: 'Pré-Qualificado',
        terreno_qualificado: 'Sim',
        estudo_aprovado: 'Sim',
        proposta_aceita: 'Sim',
        contrato_assinado: 'Sim',
      })
      draftRef.current = updated
      setDraft(updated)
      onUpdated(updated)
      toast({
        title: 'Oportunidade reativada',
        description: `Terreno restaurado para a fase "${faseDestino}".`,
      })
    } catch {
      toast({
        variant: 'destructive',
        title: 'Não foi possível reativar o terreno',
      })
    } finally {
      setSaving(false)
    }
  }

  const submitComment = async () => {
    if (!draft || !comment.trim()) return
    setCommenting(true)
    try {
      const item = await adicionarComentario(draft.id, comment.trim())
      setComments((current) => [
        { ...item, expand: { user: { name: 'Novos Negócios' } } },
        ...current,
      ])
      setComment('')
    } catch {
      toast({ variant: 'destructive', title: 'Não foi possível publicar o comentário' })
    } finally {
      setCommenting(false)
    }
  }

  const upload = async (files: FileList | null) => {
    if (!draft || !files?.length) return
    setUploading(true)
    try {
      const item = await enviarDocumentos(draft.id, Array.from(files))
      if (item) setDocuments((current) => [item, ...current])
      toast({ title: 'Arquivos anexados com sucesso' })
    } catch {
      toast({
        variant: 'destructive',
        title: 'Falha no envio',
        description: 'Use imagens, PDF, KMZ ou KML de até 20 MB.',
      })
    } finally {
      setUploading(false)
    }
  }

  const daysInPipeline = useMemo(() => {
    if (!draft?.created) return 0
    return Math.max(1, Math.ceil((Date.now() - new Date(draft.created).getTime()) / 86400000))
  }, [draft?.created])

  if (!draft) return null

  const isDiscarded = isFaseDescarte(draft.fase)
  const condicoesNegociacao = normalizarListaSimples(draft.condicao_negociacao)
  const formatosPagamento = normalizarListaSimples(draft.formato_pagamento)
  const formatosGarantia = normalizarListaSimples(draft.formato_garantia_caixa)

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          className="w-full max-w-none overflow-hidden p-0 sm:max-w-[96vw] xl:max-w-[1480px]"
          side="right"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Detalhes de {draft.titulo}</SheetTitle>
            <SheetDescription>Informações completas e campos da fase do terreno</SheetDescription>
          </SheetHeader>
          <div className="flex h-full flex-col bg-white">
            {/* Top Bar Header */}
            <div className="flex min-h-20 items-center gap-4 border-b bg-white px-5 pr-14 md:px-8">
              <div
                className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                  isDiscarded ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {isDiscarded ? <XCircle className="size-5" /> : <Building2 className="size-5" />}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-lg font-semibold text-slate-950 md:text-xl">
                    {draft.titulo}
                  </p>
                  {isDiscarded && (
                    <Badge className="bg-red-100 text-red-700 hover:bg-red-100">Descartado</Badge>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <MapPin className="size-3" /> {draft.cidade}/{draft.estado}
                  </span>
                  <span>•</span>
                  <span>ID #{draft.id.slice(0, 7).toUpperCase()}</span>
                  {isDiscarded && (draft.data_descarte || draft.descartado_em) && (
                    <>
                      <span>•</span>
                      <span className="font-medium text-red-600">
                        Descartado em:{' '}
                        {new Date(draft.data_descarte || draft.descartado_em).toLocaleDateString(
                          'pt-BR',
                        )}
                      </span>
                    </>
                  )}
                </div>
              </div>
              <div className="ml-auto hidden items-center gap-2 md:flex">
                <span className="text-xs font-medium text-slate-500">Fase atual</span>
                <Select value={draft.fase} onValueChange={handleMudarFase}>
                  <SelectTrigger className="h-9 w-60 bg-white font-medium">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <div className="px-2 py-1 text-[10px] font-bold uppercase text-slate-400">
                      Fases Ativas
                    </div>
                    {FASES_ATIVAS.map((phase) => (
                      <SelectItem key={phase} value={phase}>
                        {phase}
                      </SelectItem>
                    ))}
                    <Separator className="my-1" />
                    <div className="px-2 py-1 text-[10px] font-bold uppercase text-red-500">
                      Fases de Descarte
                    </div>
                    {FASES_OPCOES_DESCARTE.map((fase) => (
                      <SelectItem key={fase} value={fase}>
                        {fase === 'Descarte' ? 'Descarte Geral' : fase}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <IndicadorAutosave status={autosaveStatus} horario={autosaveHorario} />
              <Button
                className="hidden bg-[#5DB334] text-white shadow-xs hover:bg-[#4E9D2A] sm:flex"
                onClick={() => save()}
                disabled={saving}
              >
                {saving ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : (
                  <Check className="mr-2 size-4" />
                )}{' '}
                Salvar
              </Button>
              {podeExcluir && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="icon"
                      className="border-slate-200 bg-white text-slate-500 shadow-xs hover:bg-slate-50 hover:text-slate-700"
                      aria-label="Mais opções do terreno"
                      disabled={deleting}
                    >
                      <MoreVertical className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem
                      className="text-red-600 focus:bg-red-50 focus:text-red-700"
                      onSelect={() => setConfirmExcluir(true)}
                    >
                      <Trash2 className="mr-2 size-4" /> Deletar
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>

            {/* Banner se o terreno estiver descartado */}
            {isDiscarded && (
              <div className="border-b bg-red-50/90 px-5 py-3 text-red-900 md:px-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-sm">
                    <AlertTriangle className="size-5 shrink-0 text-red-600" />
                    <div>
                      <p className="font-semibold text-red-950">
                        Oportunidade arquivada em {draft.fase}
                      </p>
                      <p className="text-xs text-red-800">
                        {draft.fase_origem_descarte && (
                          <span>
                            Origem: <strong>{draft.fase_origem_descarte}</strong> •{' '}
                          </span>
                        )}
                        <span>
                          Motivo:{' '}
                          <strong>
                            {draft.motivo_descarte ||
                              draft.motivo_descarte_qualificacao ||
                              draft.motivo_descarte_proposta ||
                              draft.motivo_descarte_estudo ||
                              draft.motivo_descarte_contrato ||
                              'Não especificado'}
                          </strong>
                        </span>
                        {(draft.data_descarte || draft.descartado_em) && (
                          <span>
                            {' '}
                            • Data:{' '}
                            {new Date(
                              draft.data_descarte || draft.descartado_em,
                            ).toLocaleDateString('pt-BR')}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!draft.reciclado && (
                      <Button
                        size="sm"
                        className="bg-[#5DB334] text-xs font-semibold text-white shadow-xs hover:bg-[#4E9D2A]"
                        onClick={handleReciclarCardDescartado}
                        disabled={saving}
                      >
                        <RefreshCw className="mr-1.5 size-3.5" /> Reciclar (Enviar para Reciclagem)
                      </Button>
                    )}
                    {draft.reciclado && (
                      <Badge className="border-emerald-300 bg-emerald-100 px-2.5 py-1 text-xs text-emerald-800">
                        Na aba Reciclagem
                      </Badge>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-red-300 bg-white text-xs font-semibold text-red-700 hover:bg-red-50"
                      onClick={() =>
                        reativarOportunidade(
                          draft.fase_origem_descarte && !isFaseDescarte(draft.fase_origem_descarte)
                            ? draft.fase_origem_descarte
                            : 'Qualificação',
                        )
                      }
                      disabled={saving}
                    >
                      <RotateCcw className="mr-1.5 size-3.5" /> Reativar Oportunidade
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Rolagem ÚNICA do painel: todo o conteúdo flui em uma página contínua. */}
            <div className="min-h-0 flex-1 overflow-y-auto">
              <div className="grid min-h-full items-stretch xl:grid-cols-[41%_38%_21%]">
                {/* COLUNA 1: FORMULÁRIO EDITÁVEL POR SEÇÕES */}
                <div className="border-r bg-white">
                  <div className="space-y-4 p-5 md:p-8">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Badge variant="secondary" className="bg-slate-100 text-slate-600">
                        <Clock3 className="mr-1 size-3" /> {daysInPipeline} dias no pipeline
                      </Badge>
                      <Badge
                        variant="outline"
                        className={
                          draft.prioridade === 'Alta'
                            ? 'border-red-200 text-red-600'
                            : draft.prioridade === 'Baixa'
                              ? 'border-slate-200 text-slate-600'
                              : 'border-emerald-200 text-emerald-700'
                        }
                      >
                        Prioridade {draft.prioridade || 'Média'}
                      </Badge>
                    </div>

                    <Secao
                      titulo="Localização"
                      icone={<MapPin className="size-4 text-emerald-600" />}
                    >
                      <Campo label="Cidade" id="campo-cidade">
                        <Input
                          id="campo-cidade"
                          value={draft.cidade || ''}
                          onChange={(e) => set('cidade', e.target.value)}
                          autoComplete="off"
                        />
                      </Campo>
                      <Campo label="Estado (UF)" id="campo-estado">
                        <Input
                          id="campo-estado"
                          value={draft.estado || ''}
                          onChange={(e) => set('estado', e.target.value)}
                          autoComplete="off"
                        />
                      </Campo>
                      <Campo label="Bairro" id="campo-bairro">
                        <Input
                          id="campo-bairro"
                          value={draft.endereco || ''}
                          onChange={(e) => set('endereco', e.target.value)}
                          autoComplete="off"
                          disabled
                        />
                      </Campo>
                      <Campo label="Zona / Zoneamento" id="campo-zoneamento">
                        <Input
                          id="campo-zoneamento"
                          value={draft.zoneamento || ''}
                          onChange={(e) => set('zoneamento', e.target.value)}
                          autoComplete="off"
                        />
                      </Campo>
                      <Campo label="Endereço" id="campo-endereco" className="sm:col-span-2">
                        <Input
                          id="campo-endereco"
                          value={draft.endereco || ''}
                          onChange={(e) => set('endereco', e.target.value)}
                          autoComplete="off"
                        />
                      </Campo>
                    </Secao>

                    <Secao titulo="Valores" icone={<Paperclip className="hidden" />}>
                      <Campo label="Preço pedido (R$)" id="campo-preco">
                        <Input
                          id="campo-preco"
                          type="number"
                          inputMode="decimal"
                          min={0}
                          value={valorNumero(draft.preco)}
                          onChange={(e) =>
                            set('preco', e.target.value === '' ? 0 : Number(e.target.value))
                          }
                        />
                      </Campo>
                      <Campo label="Valor médio da região (R$)" id="campo-valor-medio-regiao">
                        <Input
                          id="campo-valor-medio-regiao"
                          type="number"
                          inputMode="decimal"
                          min={0}
                          value={valorNumero(draft.valor_medio_regiao)}
                          onChange={(e) =>
                            set(
                              'valor_medio_regiao',
                              e.target.value === '' ? 0 : Number(e.target.value),
                            )
                          }
                        />
                      </Campo>
                      <Campo label="Área (m²)" id="campo-area">
                        <Input
                          id="campo-area"
                          type="number"
                          inputMode="decimal"
                          min={0}
                          value={valorNumero(draft.area_m2)}
                          onChange={(e) =>
                            set('area_m2', e.target.value === '' ? 0 : Number(e.target.value))
                          }
                        />
                      </Campo>
                      <ListaCheckbox
                        id="campo-condicao-negociacao"
                        legenda="Condições de negociação (permuta física/financeira e outras)"
                        opcoes={CONDICOES_NEGOCIACAO}
                        selecionados={condicoesNegociacao}
                        onToggle={(v) => toggleLista('condicao_negociacao', v)}
                      />
                    </Secao>

                    <Secao titulo="Corretor / Parceiro">
                      <Campo
                        label="Nome do corretor"
                        id="campo-corretor-nome"
                        className="sm:col-span-2"
                        extra={
                          crmEncontradoNome ? (
                            <BadgePreenchidoCRM nomeParceiro={crmEncontradoNome} />
                          ) : undefined
                        }
                      >
                        <Input
                          id="campo-corretor-nome"
                          value={draft.corretor_nome || ''}
                          onChange={(e) => {
                            setCrmEncontradoNome(null)
                            set('corretor_nome', e.target.value)
                          }}
                          autoComplete="off"
                        />
                      </Campo>
                      <Campo label="Empresa" id="campo-corretor-empresa">
                        <Input
                          id="campo-corretor-empresa"
                          value={draft.corretor_empresa || ''}
                          onChange={(e) => set('corretor_empresa', e.target.value)}
                          autoComplete="off"
                        />
                      </Campo>
                      <Campo label="E-mail" id="campo-corretor-email">
                        <Input
                          id="campo-corretor-email"
                          type="email"
                          value={draft.corretor_email || ''}
                          onChange={(e) => set('corretor_email', e.target.value)}
                          autoComplete="off"
                        />
                      </Campo>
                      <Campo label="Telefone" id="campo-telefone" className="sm:col-span-2">
                        <Input
                          id="campo-telefone"
                          type="tel"
                          value={draft.telefone || ''}
                          onChange={(e) => set('telefone', e.target.value)}
                          autoComplete="off"
                        />
                      </Campo>
                    </Secao>

                    <Secao titulo="Estudos">
                      <Campo label="Data de envio do estudo" id="campo-data-envio-estudo">
                        <Input
                          id="campo-data-envio-estudo"
                          type="date"
                          value={valorData(draft.data_envio_estudo)}
                          onChange={(e) => set('data_envio_estudo', e.target.value)}
                        />
                      </Campo>
                      <Campo label="Data de entrega do estudo" id="campo-data-entrega-estudo">
                        <Input
                          id="campo-data-entrega-estudo"
                          type="date"
                          value={valorData(draft.data_entrega_estudo)}
                          onChange={(e) => set('data_entrega_estudo', e.target.value)}
                        />
                      </Campo>
                      <Campo
                        label="Estudo aprovado?"
                        id="campo-estudo-aprovado"
                        className="sm:col-span-2"
                      >
                        <Select
                          value={draft.estudo_aprovado || ''}
                          onValueChange={(v) => set('estudo_aprovado', v)}
                        >
                          <SelectTrigger id="campo-estudo-aprovado" className="bg-white">
                            <SelectValue placeholder="Selecione" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Sim">Sim</SelectItem>
                            <SelectItem value="Não">Não</SelectItem>
                          </SelectContent>
                        </Select>
                      </Campo>
                    </Secao>

                    <Secao titulo="Proposta">
                      <Campo label="Data de envio da proposta" id="campo-data-envio-proposta">
                        <Input
                          id="campo-data-envio-proposta"
                          type="date"
                          value={valorData(draft.data_envio_proposta)}
                          onChange={(e) => set('data_envio_proposta', e.target.value)}
                        />
                      </Campo>
                      <Campo label="Valor da proposta (R$)" id="campo-valor-proposta">
                        <Input
                          id="campo-valor-proposta"
                          type="number"
                          inputMode="decimal"
                          min={0}
                          value={valorNumero(draft.valor_proposta)}
                          onChange={(e) =>
                            set(
                              'valor_proposta',
                              e.target.value === '' ? 0 : Number(e.target.value),
                            )
                          }
                        />
                      </Campo>
                      <Campo label="VGV do empreendimento (R$)" id="campo-vgv">
                        <Input
                          id="campo-vgv"
                          type="number"
                          inputMode="decimal"
                          min={0}
                          value={valorNumero(draft.vgv_empreendimento_blendi)}
                          onChange={(e) =>
                            set(
                              'vgv_empreendimento_blendi',
                              e.target.value === '' ? 0 : Number(e.target.value),
                            )
                          }
                        />
                      </Campo>
                      <Campo label="Margem líquida (%)" id="campo-margem">
                        <Input
                          id="campo-margem"
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          value={valorNumero(draft.margem_liquida_percentual)}
                          onChange={(e) =>
                            set(
                              'margem_liquida_percentual',
                              e.target.value === '' ? 0 : Number(e.target.value),
                            )
                          }
                        />
                      </Campo>
                      <ListaCheckbox
                        id="campo-formato-pagamento"
                        legenda="Formato de pagamento"
                        opcoes={FORMATOS_PAGAMENTO_PROPOSTA}
                        selecionados={formatosPagamento}
                        onToggle={(v) => toggleLista('formato_pagamento', v)}
                      />
                      <Campo
                        label="Proposta aceita?"
                        id="campo-proposta-aceita"
                        className="sm:col-span-2"
                      >
                        <Select
                          value={draft.proposta_aceita || ''}
                          onValueChange={(v) => set('proposta_aceita', v)}
                        >
                          <SelectTrigger id="campo-proposta-aceita" className="bg-white">
                            <SelectValue placeholder="Selecione" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Sim">Sim</SelectItem>
                            <SelectItem value="Não">Não</SelectItem>
                          </SelectContent>
                        </Select>
                      </Campo>
                    </Secao>

                    <Secao titulo="Contrato">
                      <Campo
                        label="Data de envio ao proprietário"
                        id="campo-data-envio-proprietario"
                      >
                        <Input
                          id="campo-data-envio-proprietario"
                          type="date"
                          value={valorData(draft.data_envio_proprietario)}
                          onChange={(e) => set('data_envio_proprietario', e.target.value)}
                        />
                      </Campo>
                      <Campo label="Data de assinatura do contrato" id="campo-data-assinatura">
                        <Input
                          id="campo-data-assinatura"
                          type="date"
                          value={valorData(draft.data_assinatura_contrato)}
                          onChange={(e) => set('data_assinatura_contrato', e.target.value)}
                        />
                      </Campo>
                      <ListaCheckbox
                        id="campo-formato-garantia"
                        legenda="Garantias (fiador, seguro garantia, carta fiança e outras)"
                        opcoes={FORMATOS_GARANTIA_CAIXA}
                        selecionados={formatosGarantia}
                        onToggle={(v) => toggleLista('formato_garantia_caixa', v)}
                      />
                      <Campo
                        label="Contrato assinado?"
                        id="campo-contrato-assinado"
                        className="sm:col-span-2"
                      >
                        <Select
                          value={draft.contrato_assinado || ''}
                          onValueChange={(v) => set('contrato_assinado', v)}
                        >
                          <SelectTrigger id="campo-contrato-assinado" className="bg-white">
                            <SelectValue placeholder="Selecione" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Sim">Sim</SelectItem>
                            <SelectItem value="Não">Não</SelectItem>
                          </SelectContent>
                        </Select>
                      </Campo>
                    </Secao>

                    <Secao titulo="Motivo do descarte">
                      <div id="campo-motivo-descarte" className="sm:col-span-2">
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <Label
                            htmlFor="select-motivo-descarte"
                            className="text-xs font-medium text-slate-600"
                          >
                            Motivo do descarte (por fase)
                          </Label>
                          {podeExcluir && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 gap-1 px-2 text-xs text-emerald-700 hover:bg-emerald-50"
                              onClick={() => setNovoMotivoOpen(true)}
                            >
                              <Plus className="size-3.5" /> Novo motivo
                            </Button>
                          )}
                        </div>
                        <Select
                          value={draft.motivo_descarte || ''}
                          onValueChange={(v) => set('motivo_descarte', v)}
                        >
                          <SelectTrigger id="select-motivo-descarte" className="bg-white">
                            <SelectValue placeholder="Selecione o motivo" />
                          </SelectTrigger>
                          <SelectContent>
                            {motivosDescarte.map((motivo) => (
                              <SelectItem key={motivo} value={motivo}>
                                {motivo}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="mt-1.5 text-xs text-slate-500">
                          Exigido ao mover o terreno para uma fase de descarte. A lista vem da
                          coleção <code>motivos_descarte</code>.
                        </p>
                      </div>
                    </Secao>

                    <Secao titulo="Observações">
                      <div className="sm:col-span-2">
                        <Label
                          htmlFor="campo-observacao"
                          className="text-xs font-medium text-slate-600"
                        >
                          Observações gerais
                        </Label>
                        <Textarea
                          id="campo-observacao"
                          className="mt-1.5 min-h-24"
                          value={draft.observacao || ''}
                          onChange={(e) => set('observacao', e.target.value)}
                        />
                      </div>
                    </Secao>
                  </div>
                </div>

                {/* COLUNA 2: COMENTÁRIOS */}
                <div className="border-r bg-slate-50/60">
                  <div className="flex h-full flex-col p-5 md:p-8">
                    <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
                      <MessageSquare className="size-4 text-emerald-600" />
                      Comentários ({comments.length})
                    </h3>
                    <div className="mb-4 flex gap-2">
                      <Textarea
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder="Escreva um comentário…"
                        aria-label="Novo comentário"
                        className="min-h-16"
                      />
                      <Button
                        size="icon"
                        className="mt-auto size-9 shrink-0 bg-[#5DB334] text-white hover:bg-[#4E9D2A]"
                        onClick={submitComment}
                        disabled={commenting || !comment.trim()}
                        aria-label="Publicar comentário"
                      >
                        {commenting ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Send className="size-4" />
                        )}
                      </Button>
                    </div>
                    <div className="space-y-3">
                      {comments.length === 0 && (
                        <p className="text-sm text-slate-500">Nenhum comentário ainda.</p>
                      )}
                      {comments.map((c) => (
                        <div
                          key={c.id}
                          className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs"
                        >
                          <div className="mb-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                            <span className="font-medium text-slate-700">
                              {c.expand?.user?.name || 'Usuário'}
                            </span>
                            <span>{new Date(c.created).toLocaleString('pt-BR')}</span>
                          </div>
                          <p className="whitespace-pre-wrap text-sm text-slate-700">{c.conteudo}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* COLUNA 3: ANEXOS + HISTÓRICO DE FASES */}
                <div className="bg-slate-50/60">
                  <div className="space-y-6 p-5 md:p-8">
                    <section>
                      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
                        <Paperclip className="size-4 text-emerald-600" />
                        Anexos
                      </h3>
                      <label className="mb-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white px-3 py-4 text-xs font-medium text-slate-500 hover:border-emerald-400 hover:text-emerald-700">
                        {uploading ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Paperclip className="size-4" />
                        )}
                        {uploading ? 'Enviando…' : 'Enviar arquivos (imagens, PDF, KMZ/KML)'}
                        <input
                          type="file"
                          multiple
                          className="sr-only"
                          onChange={(e) => {
                            void upload(e.target.files)
                            e.target.value = ''
                          }}
                        />
                      </label>
                      <div className="space-y-2">
                        {documents.length === 0 && (
                          <p className="text-sm text-slate-500">Nenhum anexo.</p>
                        )}
                        {documents.map((doc) => {
                          const arquivos = Array.isArray(doc.arquivo) ? doc.arquivo : [doc.arquivo]
                          return arquivos.filter(Boolean).map((arquivo) => (
                            <div
                              key={`${doc.id}-${arquivo}`}
                              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-xs"
                            >
                              <FileText className="size-4 shrink-0 text-slate-400" />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-medium text-slate-700">
                                  {arquivo}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  {new Date(doc.created).toLocaleDateString('pt-BR')}
                                </p>
                              </div>
                              <a
                                href={urlDocumento(doc, arquivo)}
                                target="_blank"
                                rel="noreferrer"
                                download
                                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                                aria-label={`Baixar ${arquivo}`}
                              >
                                <Download className="size-4" />
                              </a>
                              {podeExcluir && (
                                <button
                                  type="button"
                                  className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                  onClick={() => setConfirmExcluirId(doc.id)}
                                  aria-label={`Excluir ${arquivo}`}
                                  disabled={deletingAnexo}
                                >
                                  <Trash2 className="size-4" />
                                </button>
                              )}
                            </div>
                          ))
                        })}
                      </div>
                    </section>

                    <Separator />

                    <section>
                      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
                        <Clock3 className="size-4 text-emerald-600" />
                        Histórico de fases
                      </h3>
                      <ol className="space-y-3">
                        {history.length === 0 && (
                          <p className="text-sm text-slate-500">Nenhuma movimentação registrada.</p>
                        )}
                        {history.map((h) => (
                          <li key={h.id} className="flex gap-3">
                            <div className="mt-1.5 size-2 shrink-0 rounded-full bg-emerald-500" />
                            <div>
                              <p className="text-xs text-slate-700">
                                <span className="font-medium">{h.fase_anterior || '—'}</span>
                                <span className="mx-1.5 text-slate-400">→</span>
                                <span className="font-medium text-emerald-700">{h.fase_nova}</span>
                              </p>
                              <p className="text-[10px] text-slate-400">
                                {new Date(h.created).toLocaleString('pt-BR')}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ol>
                    </section>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Dialog: motivo do descarte obrigatório ao mover para fase de descarte */}
      <Dialog
        open={descarteDialog.open}
        onOpenChange={(o) => setDescarteDialog((prev) => ({ ...prev, open: o }))}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Descartar terreno</DialogTitle>
            <DialogDescription>
              Mover de <strong>{descarteDialog.faseOrigem}</strong> para{' '}
              <strong>{descarteDialog.faseDestino}</strong>. O motivo do descarte é obrigatório.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 py-2">
            <Label htmlFor="select-motivo-descarte-dialog">Motivo do descarte</Label>
            <Select
              value={descarteDialog.motivo}
              onValueChange={(v) => setDescarteDialog((prev) => ({ ...prev, motivo: v }))}
            >
              <SelectTrigger id="select-motivo-descarte-dialog" className="bg-white">
                <SelectValue placeholder="Selecione o motivo" />
              </SelectTrigger>
              <SelectContent>
                {motivosDescarte.map((motivo) => (
                  <SelectItem key={motivo} value={motivo}>
                    {motivo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDescarteDialog((prev) => ({ ...prev, open: false }))}
            >
              Cancelar
            </Button>
            <Button
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={handleDiscardAction}
              disabled={discarding || !descarteDialog.motivo}
            >
              {discarding ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              Confirmar descarte
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: novo motivo de descarte (admin) */}
      <Dialog open={novoMotivoOpen} onOpenChange={setNovoMotivoOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Novo motivo de descarte</DialogTitle>
            <DialogDescription>
              O motivo será gravado na coleção <code>motivos_descarte</code> e fica disponível para
              todos.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 py-2">
            <Label htmlFor="input-novo-motivo">Nome do motivo</Label>
            <Input
              id="input-novo-motivo"
              value={novoMotivoTexto}
              onChange={(e) => setNovoMotivoTexto(e.target.value)}
              placeholder="Ex.: Documentação pendente"
              autoComplete="off"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNovoMotivoOpen(false)}>
              Cancelar
            </Button>
            <Button
              className="bg-[#5DB334] text-white hover:bg-[#4E9D2A]"
              onClick={handleCriarNovoMotivo}
              disabled={novoMotivoSaving || !novoMotivoTexto.trim()}
            >
              {novoMotivoSaving ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              Cadastrar motivo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AlertDialog: confirmação de exclusão do anexo (admin) */}
      <AlertDialog
        open={Boolean(confirmExcluirId)}
        onOpenChange={(o) => !o && setConfirmExcluirId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir anexo?</AlertDialogTitle>
            <AlertDialogDescription>
              O arquivo será removido definitivamente do terreno. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={() => confirmExcluirId && handleExcluirAnexo(confirmExcluirId)}
              disabled={deletingAnexo}
            >
              {deletingAnexo ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* AlertDialog: confirmação de exclusão do terreno (admin) */}
      <AlertDialog open={confirmExcluir} onOpenChange={setConfirmExcluir}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir terreno definitivamente?</AlertDialogTitle>
            <AlertDialogDescription>
              "{draft.titulo}" será removido do pipeline junto com comentários, anexos e histórico
              de fases. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={handleExcluirTerreno}
              disabled={deleting}
            >
              {deleting ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              Excluir definitivamente
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
