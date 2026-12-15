import {
  MapPin,
  UserRound,
  Trash2,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  Loader2,
  AlertOctagon,
  FileText,
  Paperclip,
  CheckCircle2,
  Upload,
  Download,
  FileSpreadsheet,
  FileCode,
  FileCheck2,
  Image as ImageIcon,
  AlertTriangle,
  Plus,
} from 'lucide-react'
import { useState, useEffect, useRef } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { cn, formatarDataBR, converterBRparaISO, obterHojeBR } from '@/lib/utils'
import {
  FASES_PROSPECCAO_ATIVA,
  MOTIVOS_DESCARTE_PROSPECCAO_ATIVA,
  TIPOS_DOCUMENTO_PROSPECCAO,
  type FaseProspeccaoAtiva,
  type ItemAnexoMetadata,
  type MotivoDescarteProspeccaoAtiva,
  type TerrenoProspeccaoAtiva,
  type TipoDocumentoProspeccao,
} from '@/types/prospeccao-ativa'
import {
  podeMoverFase,
  atualizarTerrenoProspeccaoAtiva,
  anexarDocumentosProspeccaoAtiva,
  atualizarTipoAnexoProspeccaoAtiva,
  excluirAnexoProspeccaoAtiva,
  urlAnexoProspeccaoAtiva,
} from '@/services/prospeccao-ativa'
import { useToast } from '@/hooks/use-toast'
import CampoCelularParceiro, { BadgePreenchidoCRM } from '@/components/CampoCelularParceiro'

interface TerrenoProspeccaoDialogProps {
  terreno: TerrenoProspeccaoAtiva | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onMoverFase: (
    terreno: TerrenoProspeccaoAtiva,
    novaFase: FaseProspeccaoAtiva,
    extras?: {
      motivo_descarte?: string
      motivo_descarte_detalhe?: string
      terreno_qualificado?: 'Sim' | 'Não' | string
    },
  ) => Promise<void>
  onExcluir: (id: string) => Promise<void>
  onReciclar?: (terreno: TerrenoProspeccaoAtiva) => Promise<void>
  onSalvarEdicao?: (terrenoAtualizado: TerrenoProspeccaoAtiva) => void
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

export default function TerrenoProspeccaoDialog({
  terreno,
  open,
  onOpenChange,
  onMoverFase,
  onExcluir,
  onReciclar,
  onSalvarEdicao,
}: TerrenoProspeccaoDialogProps) {
  const { toast } = useToast()
  const [salvando, setSalvando] = useState(false)
  const [reciclando, setReciclando] = useState(false)

  // Modal de motivo de descarte
  const [modalDescarteAberto, setModalDescarteAberto] = useState(false)
  const [motivoDescarte, setMotivoDescarte] = useState<MotivoDescarteProspeccaoAtiva | ''>('')
  const [motivoDetalhe, setMotivoDetalhe] = useState('')

  // Formulário editável dos campos da fase
  const [form, setForm] = useState<Partial<TerrenoProspeccaoAtiva>>({})

  // Datas em formato BR para exibição e edição
  const [dataMapeamentoBR, setDataMapeamentoBR] = useState('')
  const [parceiro1EnvioBR, setParceiro1EnvioBR] = useState('')
  const [parceiro1LimiteBR, setParceiro1LimiteBR] = useState('')
  const [parceiro1RetornoBR, setParceiro1RetornoBR] = useState('')
  const [parceiro2EnvioBR, setParceiro2EnvioBR] = useState('')
  const [parceiro2LimiteBR, setParceiro2LimiteBR] = useState('')
  const [parceiro2RetornoBR, setParceiro2RetornoBR] = useState('')

  // Parceiro que deu retorno ('parceiro_1' | 'parceiro_2' | '')
  const [parceiroQueRetornou, setParceiroQueRetornou] = useState<'parceiro_1' | 'parceiro_2' | ''>(
    '',
  )

  // Rastreia nomes preenchidos via CRM para exibição de badge/destaque verde
  const [parceiro1CrmNome, setParceiro1CrmNome] = useState<string | null>(null)
  const [parceiro2CrmNome, setParceiro2CrmNome] = useState<string | null>(null)

  // Estado para Anexos de Documentos
  const [terrenoAtual, setTerrenoAtual] = useState<TerrenoProspeccaoAtiva | null>(terreno)
  // Progresso individual de upload por arquivo
  const [uploadsEmAndamento, setUploadsEmAndamento] = useState<
    Array<{
      id: string
      nomeOriginal: string
      tamanhoBytes: number
      tipo: TipoDocumentoProspeccao
      status: 'enviando' | 'sucesso' | 'erro'
      progresso: number
      erroMensagem?: string
    }>
  >([])
  const [isDragOver, setIsDragOver] = useState(false)
  const [editandoTipoAnexo, setEditandoTipoAnexo] = useState<string | null>(null)
  const [novoOutroDescricao, setNovoOutroDescricao] = useState('')
  const [confirmarExclusaoAnexo, setConfirmarExclusaoAnexo] = useState<{
    open: boolean
    nomePb: string
    nomeDisplay: string
  }>({
    open: false,
    nomePb: '',
    nomeDisplay: '',
  })
  const [excluindoAnexo, setExcluindoAnexo] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (terreno) {
      setTerrenoAtual(terreno)
      setForm({ ...terreno })
      setMotivoDescarte((terreno.motivo_descarte as MotivoDescarteProspeccaoAtiva) || '')
      setMotivoDetalhe(terreno.motivo_descarte_detalhe || '')

      setDataMapeamentoBR(terreno.data_mapeamento ? formatarDataBR(terreno.data_mapeamento) : '')
      setParceiro1EnvioBR(
        terreno.parceiro_1_data_envio ? formatarDataBR(terreno.parceiro_1_data_envio) : '',
      )
      setParceiro1LimiteBR(
        terreno.parceiro_1_data_limite_retorno
          ? formatarDataBR(terreno.parceiro_1_data_limite_retorno)
          : '',
      )
      setParceiro1RetornoBR(
        terreno.parceiro_1_data_retorno ? formatarDataBR(terreno.parceiro_1_data_retorno) : '',
      )
      setParceiro2EnvioBR(
        terreno.parceiro_2_data_envio ? formatarDataBR(terreno.parceiro_2_data_envio) : '',
      )
      setParceiro2LimiteBR(
        terreno.parceiro_2_data_limite_retorno
          ? formatarDataBR(terreno.parceiro_2_data_limite_retorno)
          : '',
      )
      setParceiro2RetornoBR(
        terreno.parceiro_2_data_retorno ? formatarDataBR(terreno.parceiro_2_data_retorno) : '',
      )
      setParceiroQueRetornou(
        terreno.parceiro_que_retornou === 'parceiro_1' ||
          terreno.parceiro_que_retornou === 'parceiro_2'
          ? terreno.parceiro_que_retornou
          : '',
      )
    }
  }, [terreno])

  if (!terreno) return null

  const handleSalvarEdicoes = async () => {
    setSalvando(true)
    try {
      const payload: Partial<TerrenoProspeccaoAtiva> = {
        ...form,
        parceiro_que_retornou: parceiroQueRetornou,
        data_mapeamento: converterBRparaISO(dataMapeamentoBR),
        parceiro_1_data_envio: converterBRparaISO(parceiro1EnvioBR),
        parceiro_1_data_limite_retorno: converterBRparaISO(parceiro1LimiteBR),
        parceiro_1_data_retorno: converterBRparaISO(parceiro1RetornoBR),
        parceiro_2_data_envio: converterBRparaISO(parceiro2EnvioBR),
        parceiro_2_data_limite_retorno: converterBRparaISO(parceiro2LimiteBR),
        parceiro_2_data_retorno: converterBRparaISO(parceiro2RetornoBR),
      }

      const atualizado = await atualizarTerrenoProspeccaoAtiva(terreno.id, payload)
      setTerrenoAtual(atualizado)
      if (onSalvarEdicao) onSalvarEdicao(atualizado)
      toast({
        title: 'Alterações salvas com sucesso',
      })
    } catch {
      toast({
        variant: 'destructive',
        title: 'Erro ao salvar alterações',
      })
    } finally {
      setSalvando(false)
    }
  }

  const tentarMoverFase = async (novaFase: FaseProspeccaoAtiva) => {
    if (novaFase === 'Descartado') {
      setModalDescarteAberto(true)
      return
    }

    const { permitido, motivo } = podeMoverFase(terreno.fase, novaFase, {
      ...terreno,
      ...form,
    } as TerrenoProspeccaoAtiva)

    if (!permitido) {
      toast({
        variant: 'destructive',
        title: 'Movimentação não permitida',
        description: motivo,
      })
      return
    }

    // Se estiver se movendo para Qualificado, checar se terreno_qualificado = Sim
    if (novaFase === 'Qualificado') {
      if (form.terreno_qualificado !== 'Sim') {
        toast({
          variant: 'destructive',
          title: 'Terreno não qualificado',
          description:
            'Para mover para Qualificado, o campo "Terreno está qualificado?" deve estar preenchido como "Sim".',
        })
        return
      }
    }

    // Salvar campos pendentes primeiro e mover
    try {
      await onMoverFase(
        {
          ...terreno,
          ...form,
          parceiro_que_retornou: parceiroQueRetornou,
          data_mapeamento: converterBRparaISO(dataMapeamentoBR),
          parceiro_1_data_envio: converterBRparaISO(parceiro1EnvioBR),
          parceiro_1_data_limite_retorno: converterBRparaISO(parceiro1LimiteBR),
          parceiro_1_data_retorno: converterBRparaISO(parceiro1RetornoBR),
          parceiro_2_data_envio: converterBRparaISO(parceiro2EnvioBR),
          parceiro_2_data_limite_retorno: converterBRparaISO(parceiro2LimiteBR),
          parceiro_2_data_retorno: converterBRparaISO(parceiro2RetornoBR),
        } as TerrenoProspeccaoAtiva,
        novaFase,
        {
          terreno_qualificado: form.terreno_qualificado,
        },
      )
    } catch {
      // toast tratado no parent
    }
  }

  const confirmarDescarte = async () => {
    if (!motivoDescarte) {
      toast({
        variant: 'destructive',
        title: 'Motivo obrigatório',
        description: 'Selecione o motivo do descarte para continuar.',
      })
      return
    }

    if (motivoDescarte === 'Outros' && !motivoDetalhe.trim()) {
      toast({
        variant: 'destructive',
        title: 'Detalhe obrigatório',
        description: 'Ao escolher o motivo "Outros", forneça uma justificativa textual.',
      })
      return
    }

    setModalDescarteAberto(false)
    await onMoverFase(terreno, 'Descartado', {
      motivo_descarte: motivoDescarte,
      motivo_descarte_detalhe: motivoDetalhe.trim(),
    })
  }

  const passarParaNovoParceiro = async () => {
    // Copia parceiro 1 para parceiro 2 e move para Enviado - Parceiro 2
    const novoP2Nome = form.parceiro_2_nome || form.parceiro_1_nome || ''
    const novoP2Cel = form.parceiro_2_celular || form.parceiro_1_celular || ''

    setForm((prev) => ({
      ...prev,
      parceiro_2_nome: novoP2Nome,
      parceiro_2_celular: novoP2Cel,
    }))

    await onMoverFase(terreno, 'Enviado - Parceiro 2')
  }

  // Ações de marcação de retorno do parceiro
  const handleMarcarRetorno = (qual: 'parceiro_1' | 'parceiro_2') => {
    const hojeBR = obterHojeBR()
    setParceiroQueRetornou(qual)
    if (qual === 'parceiro_1') {
      setForm((prev) => ({
        ...prev,
        parceiro_que_retornou: 'parceiro_1',
        parceiro_1_retornou: 'Sim',
      }))
      setParceiro1RetornoBR(hojeBR)
      toast({
        title: 'Parceiro 1 marcado com retorno',
        description: 'Campo Retornou preenchido como "Sim" e Data do Retorno com a data de hoje.',
      })
    } else {
      setForm((prev) => ({
        ...prev,
        parceiro_que_retornou: 'parceiro_2',
        parceiro_2_retornou: 'Sim',
      }))
      setParceiro2RetornoBR(hojeBR)
      toast({
        title: 'Parceiro 2 marcado com retorno',
        description: 'Campo Retornou preenchido como "Sim" e Data do Retorno com a data de hoje.',
      })
    }
  }

  const handleRemoverRetorno = () => {
    setParceiroQueRetornou('')
    setForm((prev) => ({
      ...prev,
      parceiro_que_retornou: '',
    }))
    toast({
      title: 'Marcação de retorno removida',
      description: 'Nenhum parceiro está marcado como o que retornou.',
    })
  }

  // --- Funções de Anexos com Upload Instantâneo ---
  const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024 // 50MB por arquivo conforme migration 0039

  const iniciarUploadAutomatico = async (files: File[]) => {
    if (!terrenoAtual || !files.length) return

    // Limite de 30 arquivos no total do PocketBase
    const totalExistentes = Array.isArray(terrenoAtual.anexos)
      ? terrenoAtual.anexos.length
      : terrenoAtual.anexos
        ? 1
        : 0

    if (totalExistentes + files.length > 30) {
      toast({
        variant: 'destructive',
        title: 'Limite de arquivos atingido',
        description: `Este terreno já possui ${totalExistentes} arquivos. O limite máximo da coleção é de 30 arquivos.`,
      })
      return
    }

    // Cria itens na lista de progresso
    const novosUploads = files.map((file) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
      const nameLower = file.name.toLowerCase()
      // Rótulo padrão: KMZ/KML -> KMZ; demais -> Outro (ou Ficha Técnica / Matrícula se identificado)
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

      return {
        id,
        file,
        nomeOriginal: file.name,
        tamanhoBytes: file.size,
        tipo: tipoSugerido,
        status: 'enviando' as const,
        progresso: 15,
      }
    })

    setUploadsEmAndamento((prev) => [
      ...prev,
      ...novosUploads.map(({ id, nomeOriginal, tamanhoBytes, tipo, status, progresso }) => ({
        id,
        nomeOriginal,
        tamanhoBytes,
        tipo,
        status,
        progresso,
      })),
    ])

    // Processamento sequencial/em lote com mesclagem sem sobrescrever
    for (const item of novosUploads) {
      // Validação de tamanho individual (até 50MB)
      if (item.file.size > MAX_FILE_SIZE_BYTES) {
        setUploadsEmAndamento((prev) =>
          prev.map((u) =>
            u.id === item.id
              ? {
                  ...u,
                  status: 'erro',
                  progresso: 100,
                  erroMensagem: 'Arquivo excede o tamanho máximo permitido de 50MB.',
                }
              : u,
          ),
        )
        toast({
          variant: 'destructive',
          title: `Erro ao enviar ${item.nomeOriginal}`,
          description: 'Arquivo maior que 50MB. O arquivo foi ignorado.',
        })
        continue
      }

      // Animação de progresso simulado até retorno do servidor
      const interval = setInterval(() => {
        setUploadsEmAndamento((prev) =>
          prev.map((u) => {
            if (u.id === item.id && u.status === 'enviando' && u.progresso < 85) {
              return { ...u, progresso: u.progresso + 15 }
            }
            return u
          }),
        )
      }, 150)

      try {
        const atualizado = await anexarDocumentosProspeccaoAtiva(terrenoAtual.id, [
          {
            file: item.file,
            tipo: item.tipo,
            outroDescricao: '',
          },
        ])

        clearInterval(interval)

        setUploadsEmAndamento((prev) =>
          prev.map((u) => (u.id === item.id ? { ...u, status: 'sucesso', progresso: 100 } : u)),
        )

        // Atualiza estado do terreno imediatamente com o anexo salvo
        setTerrenoAtual(atualizado)
        setForm((prev) => ({
          ...prev,
          anexos: atualizado.anexos,
          anexos_metadata: atualizado.anexos_metadata,
        }))
        if (onSalvarEdicao) onSalvarEdicao(atualizado)

        toast({
          title: 'Arquivo salvo com sucesso',
          description: `${item.nomeOriginal} foi salvo no terreno.`,
        })

        // Remove item da lista de uploads recentes após 3 segundos
        setTimeout(() => {
          setUploadsEmAndamento((prev) => prev.filter((u) => u.id !== item.id))
        }, 3000)
      } catch (err) {
        clearInterval(interval)
        console.error('Erro no upload de arquivo:', err)
        setUploadsEmAndamento((prev) =>
          prev.map((u) =>
            u.id === item.id
              ? {
                  ...u,
                  status: 'erro',
                  progresso: 100,
                  erroMensagem: 'Falha no upload do arquivo. Tente novamente.',
                }
              : u,
          ),
        )
        toast({
          variant: 'destructive',
          title: `Falha ao salvar ${item.nomeOriginal}`,
          description: 'Ocorreu um erro no servidor ao salvar este arquivo.',
        })
      }
    }
  }

  const handleSelecionarArquivos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || !files.length) return
    const lista = Array.from(files)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
    iniciarUploadAutomatico(lista)
  }

  const handleDragOverArea = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!isDragOver) setIsDragOver(true)
  }

  const handleDragLeaveArea = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)
  }

  const handleDropArea = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)
    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      iniciarUploadAutomatico(Array.from(files))
    }
  }

  const handleAlterarTipoAnexo = async (
    nomePb: string,
    novoTipo: TipoDocumentoProspeccao,
    novaDescricao?: string,
  ) => {
    if (!terrenoAtual) return
    try {
      const atualizado = await atualizarTipoAnexoProspeccaoAtiva(
        terrenoAtual.id,
        nomePb,
        novoTipo,
        novaDescricao,
      )
      setTerrenoAtual(atualizado)
      setForm((prev) => ({
        ...prev,
        anexos: atualizado.anexos,
        anexos_metadata: atualizado.anexos_metadata,
      }))
      if (onSalvarEdicao) onSalvarEdicao(atualizado)
      setEditandoTipoAnexo(null)
      toast({
        title: 'Rótulo atualizado',
        description: `Tipo alterado para "${novoTipo}" com sucesso.`,
      })
    } catch (err) {
      console.error(err)
      toast({
        variant: 'destructive',
        title: 'Erro ao alterar rótulo do documento',
      })
    }
  }

  const handleConfirmarExcluirAnexo = async () => {
    if (!terrenoAtual || !confirmarExclusaoAnexo.nomePb) return
    setExcluindoAnexo(true)
    try {
      const atualizado = await excluirAnexoProspeccaoAtiva(
        terrenoAtual.id,
        confirmarExclusaoAnexo.nomePb,
      )
      setTerrenoAtual(atualizado)
      setForm((prev) => ({
        ...prev,
        anexos: atualizado.anexos,
        anexos_metadata: atualizado.anexos_metadata,
      }))
      if (onSalvarEdicao) onSalvarEdicao(atualizado)
      toast({
        title: 'Documento excluído com sucesso',
      })
      setConfirmarExclusaoAnexo({ open: false, nomePb: '', nomeDisplay: '' })
    } catch (err) {
      console.error(err)
      toast({
        variant: 'destructive',
        title: 'Erro ao excluir documento',
      })
    } finally {
      setExcluindoAnexo(false)
    }
  }

  // Lista consolidada de anexos existentes
  const listaAnexosExistentes: string[] = Array.isArray(terrenoAtual?.anexos)
    ? terrenoAtual.anexos
    : terrenoAtual?.anexos
      ? [terrenoAtual.anexos]
      : []

  const metadataExistente: ItemAnexoMetadata[] = Array.isArray(terrenoAtual?.anexos_metadata)
    ? terrenoAtual.anexos_metadata
    : []

  const formatarTamanho = (bytes?: number) => {
    if (!bytes || bytes <= 0) return ''
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const obterIconeDocumento = (nomeOuExt: string) => {
    const ext = nomeOuExt.toLowerCase()
    if (ext.includes('.kmz') || ext.includes('.kml')) {
      return <FileCode className="size-4 text-emerald-600" />
    }
    if (ext.includes('.pdf')) {
      return <FileText className="size-4 text-rose-600" />
    }
    if (ext.includes('.xls') || ext.includes('.xlsx') || ext.includes('.csv')) {
      return <FileSpreadsheet className="size-4 text-green-700" />
    }
    if (ext.includes('.doc') || ext.includes('.docx')) {
      return <FileText className="size-4 text-blue-600" />
    }
    if (
      ext.includes('.png') ||
      ext.includes('.jpg') ||
      ext.includes('.jpeg') ||
      ext.includes('.webp')
    ) {
      return <ImageIcon className="size-4 text-sky-600" />
    }
    return <Paperclip className="size-4 text-slate-600" />
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto p-0 flex flex-col gap-0 bg-slate-50">
          {/* Header estilo Pipefy */}
          <div className="bg-white border-b px-6 py-4 sticky top-0 z-20">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Badge className="bg-purple-600 text-white font-bold text-[10px] tracking-wide uppercase px-2 py-0.5">
                  PROSPECÇÃO ATIVA
                </Badge>
                <span className="text-xs text-slate-400">
                  #{terreno.id.slice(0, 6).toUpperCase()}
                </span>
                {terreno.promovido_pipeline_id && (
                  <Badge className="bg-emerald-600 text-white gap-1 text-[10px]">
                    <CheckCircle2 className="size-3" /> Promovido ao Pipeline
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs gap-1.5"
                  onClick={handleSalvarEdicoes}
                  disabled={salvando}
                >
                  {salvando && <Loader2 className="size-3 animate-spin" />}
                  Salvar alterações
                </Button>
              </div>
            </div>

            <div className="mt-2">
              <h2 className="text-xl font-bold text-slate-900 leading-tight">
                {form.endereco || form.titulo || terreno.titulo}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {form.municipio || terreno.municipio || 'Londrina'} (PR)
                {form.bairro ? ` • Bairro: ${form.bairro}` : ''}
                {terreno.data_mapeamento
                  ? ` • Mapeado em: ${formatarDataBR(terreno.data_mapeamento)}`
                  : ''}
              </p>
            </div>
          </div>

          {/* Corpo em duas colunas estilo Pipefy: Formulário / Lateral com Mover Card */}
          <div className="grid grid-cols-1 md:grid-cols-12 flex-1 p-6 gap-6">
            {/* Coluna Principal: Formulários da Fase Atual e Anteriores */}
            <div className="md:col-span-8 space-y-6">
              {/* Box da Fase Atual */}
              <div className="bg-white rounded-xl border p-5 shadow-2xs space-y-4">
                {(() => {
                  const fase = terreno.fase
                  // Visibilidade conforme regras:
                  // - Terreno Mapeado: nenhum parceiro visível (apenas Dados Base)
                  // - Enviado - Parceiro: Parceiro 1 visível
                  // - Enviado - Parceiro 2: Parceiro 1 e Parceiro 2 visíveis
                  // - Qualificação / Qualificado / Descartado: APENAS o parceiro que deu retorno.
                  //   Se nenhum parceiro estiver marcado: mostrar Parceiro 1 por padrão e permitir marcar ali mesmo.
                  const parceiroQueRetornouEfetivo =
                    parceiroQueRetornou || form.parceiro_que_retornou || ''

                  const fasesQualificacaoOuHistorico =
                    fase === 'Qualificação' || fase === 'Qualificado' || fase === 'Descartado'

                  let mostrarParceiro1 = false
                  let mostrarParceiro2 = false

                  if (fase === 'Terreno Mapeado') {
                    mostrarParceiro1 = false
                    mostrarParceiro2 = false
                  } else if (fase === 'Enviado - Parceiro') {
                    mostrarParceiro1 = true
                    mostrarParceiro2 = false
                  } else if (fase === 'Enviado - Parceiro 2') {
                    mostrarParceiro1 = true
                    mostrarParceiro2 = true
                  } else if (fasesQualificacaoOuHistorico) {
                    if (parceiroQueRetornouEfetivo === 'parceiro_2') {
                      mostrarParceiro1 = false
                      mostrarParceiro2 = true
                    } else {
                      // parceiro_1 ou não preenchido (padrão Parceiro 1)
                      mostrarParceiro1 = true
                      mostrarParceiro2 = false
                    }
                  }

                  return (
                    <>
                      <div className="flex items-center justify-between border-b pb-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-500">Fase atual:</span>
                          <Badge
                            className={`text-xs font-bold ${
                              terreno.fase === 'Qualificado'
                                ? 'bg-emerald-100 text-emerald-800'
                                : terreno.fase === 'Descartado'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {terreno.fase}
                          </Badge>
                        </div>
                        {terreno.fase === 'Descartado' && terreno.motivo_descarte && (
                          <Badge
                            variant="outline"
                            className="border-rose-300 text-rose-800 text-[11px]"
                          >
                            Motivo: {terreno.motivo_descarte}
                          </Badge>
                        )}
                      </div>

                      {/* Se estiver na fase Qualificação ou Qualificado, exibir formulário de Qualificação do Pipefy */}
                      {(terreno.fase === 'Qualificação' || terreno.fase === 'Qualificado') && (
                        <div className="space-y-4 pt-1">
                          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2 text-emerald-900">
                            <FileText className="size-4 text-emerald-700" /> Formulário de
                            Qualificação (Pipefy)
                          </h3>

                          {/* Quantidade de Unidades */}
                          <div>
                            <Label className="text-xs font-bold text-slate-800">
                              Quantidade de Unidades
                            </Label>
                            <div className="mt-1 text-[11px] text-slate-500 space-y-1 bg-slate-50 p-2.5 rounded border border-slate-200">
                              <p className="font-semibold text-slate-700">
                                Dividir área líquida do terreno pela densidade padrão:
                              </p>
                              <p>
                                • <strong>4 Pavimentos/4 por andar:</strong> 57 m² de terreno/AP
                                (utilizar esse índice quando o terreno tiver declividade somente
                                acentuada (+8%) em duas direções).
                              </p>
                              <p>
                                • <strong>4 Pavimentos/8 por andar:</strong> 56 m² de terreno/AP
                                (declividade somente acentuada em uma direção).
                              </p>
                              <p>
                                • <strong>6 a 8 Pavimentos:</strong> 44 m² de terreno/AP.
                              </p>
                              <p className="text-amber-700 font-semibold">
                                • Sempre arredondar para menos.
                              </p>
                              <p className="text-emerald-800 font-medium">
                                • Mínimo de unidades: 160 MCMV / 96 STDe
                              </p>
                            </div>
                            <Input
                              className="mt-1.5 h-9 text-xs"
                              placeholder="Digite aqui a quantidade calculada ou observações..."
                              value={form.quantidade_unidades || ''}
                              onChange={(e) =>
                                setForm({ ...form, quantidade_unidades: e.target.value })
                              }
                            />
                          </div>

                          {/* Entorno do Terreno */}
                          <div>
                            <Label className="text-xs font-bold text-slate-800 uppercase">
                              Entorno do Terreno
                            </Label>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Utilizar Street View do Google para analisar vizinhança do terreno,
                              possíveis "favelas" ou problemas que inviabilizem o acesso por
                              determinadas ruas.
                            </p>
                            <Textarea
                              rows={3}
                              className="mt-1.5 text-xs"
                              placeholder="Digite aqui a análise do entorno..."
                              value={form.entorno_terreno || ''}
                              onChange={(e) =>
                                setForm({ ...form, entorno_terreno: e.target.value })
                              }
                            />
                          </div>

                          {/* Documentação Completa */}
                          <div>
                            <Label className="text-xs font-bold text-slate-800 uppercase">
                              Documentação está completa?
                            </Label>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Matrícula completa foi encaminhada (obrigatório)? Terreno possui algum
                              embaraço? Terreno está liberado para comercialização? Possui problemas
                              com herdeiros, usocapião, etc? Possui servidão de passagem averbada?
                            </p>
                            <RadioGroup
                              value={form.documentacao_completa || 'Sim'}
                              onValueChange={(val) =>
                                setForm({ ...form, documentacao_completa: val })
                              }
                              className="flex items-center gap-6 mt-2"
                            >
                              <div className="flex items-center space-x-2">
                                <RadioGroupItem value="Sim" id="doc-sim" />
                                <Label
                                  htmlFor="doc-sim"
                                  className="text-xs font-semibold cursor-pointer"
                                >
                                  SIM
                                </Label>
                              </div>
                              <div className="flex items-center space-x-2">
                                <RadioGroupItem value="Não" id="doc-nao" />
                                <Label
                                  htmlFor="doc-nao"
                                  className="text-xs font-semibold cursor-pointer"
                                >
                                  NÃO
                                </Label>
                              </div>
                            </RadioGroup>
                          </div>

                          {/* Documentação Observações */}
                          <div>
                            <Label className="text-xs font-bold text-slate-800 uppercase">
                              Documentação - Observações
                            </Label>
                            <Textarea
                              rows={2}
                              className="mt-1 text-xs"
                              placeholder="Digite aqui observações da documentação..."
                              value={form.documentacao_observacoes || ''}
                              onChange={(e) =>
                                setForm({ ...form, documentacao_observacoes: e.target.value })
                              }
                            />
                          </div>

                          {/* Viabilidade */}
                          <div>
                            <Label className="text-xs font-bold text-slate-800 uppercase">
                              Viabilidade
                            </Label>
                            <p className="text-[11px] text-slate-500 mt-0.5 font-medium">
                              PREENCHER: Tipologia; TKT Médio; MG líquida.
                            </p>
                            <Textarea
                              rows={3}
                              className="mt-1 text-xs"
                              placeholder="Ex.: Tipologia: 2Q com sacada; TKT Médio: R$ 220.000; MG líquida: 14%."
                              value={form.viabilidade || ''}
                              onChange={(e) => setForm({ ...form, viabilidade: e.target.value })}
                            />
                          </div>

                          {/* Terreno está Qualificado? (Obrigatório para avançar para Qualificado) */}
                          <div className="p-3.5 bg-emerald-50/60 rounded-lg border border-emerald-200">
                            <Label className="text-xs font-bold text-emerald-950 uppercase flex items-center gap-1.5">
                              * Terreno está qualificado?
                            </Label>
                            <p className="text-[11px] text-emerald-800 mt-0.5">
                              Indicação mandatória para aprovação e promoção automática para o
                              Pipeline.
                            </p>
                            <RadioGroup
                              value={form.terreno_qualificado || 'Não'}
                              onValueChange={(val) =>
                                setForm({ ...form, terreno_qualificado: val })
                              }
                              className="flex items-center gap-6 mt-2"
                            >
                              <div className="flex items-center space-x-2">
                                <RadioGroupItem value="Sim" id="t-qual-sim" />
                                <Label
                                  htmlFor="t-qual-sim"
                                  className="text-xs font-bold text-emerald-900 cursor-pointer"
                                >
                                  Sim
                                </Label>
                              </div>
                              <div className="flex items-center space-x-2">
                                <RadioGroupItem value="Não" id="t-qual-nao" />
                                <Label
                                  htmlFor="t-qual-nao"
                                  className="text-xs font-semibold text-slate-700 cursor-pointer"
                                >
                                  Não
                                </Label>
                              </div>
                            </RadioGroup>
                          </div>

                          {/* Observações sobre o Terreno */}
                          <div>
                            <Label className="text-xs font-bold text-slate-800 uppercase">
                              Observações sobre o Terreno
                            </Label>
                            <Textarea
                              rows={2}
                              className="mt-1 text-xs"
                              placeholder="Digite aqui..."
                              value={form.observacoes_terreno || ''}
                              onChange={(e) =>
                                setForm({ ...form, observacoes_terreno: e.target.value })
                              }
                            />
                          </div>
                        </div>
                      )}

                      {/* Formulário Enviado - Parceiro 1 */}
                      {mostrarParceiro1 && (
                        <div
                          className={cn(
                            'border-t pt-4 space-y-3 rounded-lg transition-all p-3 -mx-3',
                            parceiroQueRetornouEfetivo === 'parceiro_1'
                              ? 'border-2 border-emerald-500 bg-emerald-50/30'
                              : '',
                          )}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                                <UserRound className="size-3.5 text-amber-600" /> Parceiro 1
                              </h4>
                              {parceiroQueRetornouEfetivo === 'parceiro_1' && (
                                <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[10px] px-2 py-0.5 gap-1">
                                  ✓ Deu retorno
                                </Badge>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              {parceiroQueRetornouEfetivo === 'parceiro_1' ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 text-[11px] text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                                  onClick={handleRemoverRetorno}
                                >
                                  Remover retorno
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-7 text-[11px] border-emerald-500 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 hover:text-emerald-950 font-medium"
                                  onClick={() => handleMarcarRetorno('parceiro_1')}
                                >
                                  Este parceiro deu retorno
                                </Button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div>
                              <div className="flex items-center justify-between gap-1">
                                <Label className="text-[11px] text-slate-600">
                                  Nome do Parceiro 1
                                </Label>
                                <BadgePreenchidoCRM nomeParceiro={parceiro1CrmNome || undefined} />
                              </div>
                              <Input
                                className={`mt-1 h-8 text-xs transition-colors ${
                                  parceiro1CrmNome
                                    ? 'border-emerald-500 bg-emerald-50/40 text-emerald-950 ring-1 ring-emerald-400'
                                    : ''
                                }`}
                                placeholder="Ex.: Imobiliária GT Real State"
                                value={form.parceiro_1_nome || ''}
                                onChange={(e) => {
                                  setParceiro1CrmNome(null)
                                  setForm({ ...form, parceiro_1_nome: e.target.value })
                                }}
                              />
                            </div>

                            <div>
                              <Label className="text-[11px] text-slate-600">
                                Celular Parceiro 1 (máscara)
                              </Label>
                              <CampoCelularParceiro
                                className="mt-1"
                                inputClassName="h-8 text-xs"
                                placeholder="(99) 99999-9999"
                                value={form.parceiro_1_celular || ''}
                                currentValues={{
                                  nome: form.parceiro_1_nome || '',
                                  empresa: form.empresa || '',
                                  email: form.email || '',
                                }}
                                onChange={(celularFormatado) =>
                                  setForm((prev) => ({
                                    ...prev,
                                    parceiro_1_celular: celularFormatado,
                                  }))
                                }
                                onParceiroEncontrado={(dados) => {
                                  setParceiro1CrmNome(dados.nome)
                                  setForm((prev) => ({
                                    ...prev,
                                    parceiro_1_nome: dados.nome,
                                    parceiro_1_celular: dados.telefone || prev.parceiro_1_celular,
                                    empresa: dados.empresa || prev.empresa,
                                    email: dados.email || prev.email,
                                  }))
                                }}
                              />
                            </div>

                            <div>
                              <Label className="text-[11px] text-slate-600">
                                Data de Envio (DD/MM/AAAA)
                              </Label>
                              <Input
                                className="mt-1 h-8 text-xs"
                                placeholder="DD/MM/AAAA"
                                value={parceiro1EnvioBR}
                                onChange={(e) => setParceiro1EnvioBR(e.target.value)}
                              />
                            </div>

                            <div>
                              <Label className="text-[11px] text-slate-600">
                                Data Limite Retorno (DD/MM/AAAA)
                              </Label>
                              <Input
                                className="mt-1 h-8 text-xs"
                                placeholder="DD/MM/AAAA"
                                value={parceiro1LimiteBR}
                                onChange={(e) => setParceiro1LimiteBR(e.target.value)}
                              />
                            </div>

                            <div>
                              <Label className="text-[11px] text-slate-600">Retornou?</Label>
                              <Select
                                value={form.parceiro_1_retornou || 'Não'}
                                onValueChange={(val) =>
                                  setForm({ ...form, parceiro_1_retornou: val })
                                }
                              >
                                <SelectTrigger className="mt-1 h-8 text-xs bg-white">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="Sim">Sim</SelectItem>
                                  <SelectItem value="Não">Não</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>

                            <div>
                              <Label className="text-[11px] text-slate-600">
                                Data do Retorno (DD/MM/AAAA)
                              </Label>
                              <Input
                                className="mt-1 h-8 text-xs"
                                placeholder="DD/MM/AAAA"
                                value={parceiro1RetornoBR}
                                onChange={(e) => setParceiro1RetornoBR(e.target.value)}
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Formulário Enviado - Parceiro 2 */}
                      {mostrarParceiro2 && (
                        <div
                          className={cn(
                            'border-t pt-4 space-y-3 rounded-lg transition-all p-3 -mx-3',
                            parceiroQueRetornouEfetivo === 'parceiro_2'
                              ? 'border-2 border-emerald-500 bg-emerald-50/30'
                              : '',
                          )}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                                <UserRound className="size-3.5 text-purple-600" /> Parceiro 2
                              </h4>
                              {parceiroQueRetornouEfetivo === 'parceiro_2' && (
                                <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[10px] px-2 py-0.5 gap-1">
                                  ✓ Deu retorno
                                </Badge>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              {parceiroQueRetornouEfetivo === 'parceiro_2' ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 text-[11px] text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                                  onClick={handleRemoverRetorno}
                                >
                                  Remover retorno
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-7 text-[11px] border-emerald-500 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 hover:text-emerald-950 font-medium"
                                  onClick={() => handleMarcarRetorno('parceiro_2')}
                                >
                                  Este parceiro deu retorno
                                </Button>
                              )}

                              {terreno.fase === 'Enviado - Parceiro' && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-7 text-[11px] border-purple-300 text-purple-800 hover:bg-purple-50"
                                  onClick={passarParaNovoParceiro}
                                >
                                  Passar para Novo Parceiro (Parceiro 2)
                                </Button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div>
                              <div className="flex items-center justify-between gap-1">
                                <Label className="text-[11px] text-slate-600">
                                  Nome do Parceiro 2
                                </Label>
                                <BadgePreenchidoCRM nomeParceiro={parceiro2CrmNome || undefined} />
                              </div>
                              <Input
                                className={`mt-1 h-8 text-xs transition-colors ${
                                  parceiro2CrmNome
                                    ? 'border-emerald-500 bg-emerald-50/40 text-emerald-950 ring-1 ring-emerald-400'
                                    : ''
                                }`}
                                placeholder="Ex.: Francisco Silva"
                                value={form.parceiro_2_nome || ''}
                                onChange={(e) => {
                                  setParceiro2CrmNome(null)
                                  setForm({ ...form, parceiro_2_nome: e.target.value })
                                }}
                              />
                            </div>

                            <div>
                              <Label className="text-[11px] text-slate-600">
                                Celular Parceiro 2
                              </Label>
                              <CampoCelularParceiro
                                className="mt-1"
                                inputClassName="h-8 text-xs"
                                placeholder="(99) 99999-9999"
                                value={form.parceiro_2_celular || ''}
                                currentValues={{
                                  nome: form.parceiro_2_nome || '',
                                  empresa: form.empresa || '',
                                  email: form.email || '',
                                }}
                                onChange={(celularFormatado) =>
                                  setForm((prev) => ({
                                    ...prev,
                                    parceiro_2_celular: celularFormatado,
                                  }))
                                }
                                onParceiroEncontrado={(dados) => {
                                  setParceiro2CrmNome(dados.nome)
                                  setForm((prev) => ({
                                    ...prev,
                                    parceiro_2_nome: dados.nome,
                                    parceiro_2_celular: dados.telefone || prev.parceiro_2_celular,
                                    empresa: dados.empresa || prev.empresa,
                                    email: dados.email || prev.email,
                                  }))
                                }}
                              />
                            </div>

                            <div>
                              <Label className="text-[11px] text-slate-600">
                                Data de Envio (DD/MM/AAAA)
                              </Label>
                              <Input
                                className="mt-1 h-8 text-xs"
                                placeholder="DD/MM/AAAA"
                                value={parceiro2EnvioBR}
                                onChange={(e) => setParceiro2EnvioBR(e.target.value)}
                              />
                            </div>

                            <div>
                              <Label className="text-[11px] text-slate-600">
                                Data Limite Retorno (DD/MM/AAAA)
                              </Label>
                              <Input
                                className="mt-1 h-8 text-xs"
                                placeholder="DD/MM/AAAA"
                                value={parceiro2LimiteBR}
                                onChange={(e) => setParceiro2LimiteBR(e.target.value)}
                              />
                            </div>

                            <div>
                              <Label className="text-[11px] text-slate-600">Retornou?</Label>
                              <Select
                                value={form.parceiro_2_retornou || 'Não'}
                                onValueChange={(val) =>
                                  setForm({ ...form, parceiro_2_retornou: val })
                                }
                              >
                                <SelectTrigger className="mt-1 h-8 text-xs bg-white">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="Sim">Sim</SelectItem>
                                  <SelectItem value="Não">Não</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>

                            <div>
                              <Label className="text-[11px] text-slate-600">
                                Data do Retorno (DD/MM/AAAA)
                              </Label>
                              <Input
                                className="mt-1 h-8 text-xs"
                                placeholder="DD/MM/AAAA"
                                value={parceiro2RetornoBR}
                                onChange={(e) => setParceiro2RetornoBR(e.target.value)}
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Aviso quando em Qualificação e nenhum parceiro foi marcado previamente */}
                      {fasesQualificacaoOuHistorico && !parceiroQueRetornouEfetivo && (
                        <div className="border border-amber-200 bg-amber-50/70 rounded-lg p-3 text-xs text-amber-900 flex items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold">
                              Nenhum parceiro foi marcado como o que retornou
                            </p>
                            <p className="text-[11px] text-amber-800">
                              Exibindo Parceiro 1 como padrão. Caso o retorno tenha vindo do
                              Parceiro 2, você pode alternar:
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 text-[11px] border-amber-400 text-amber-900 bg-white hover:bg-amber-100 shrink-0 font-medium"
                            onClick={() => handleMarcarRetorno('parceiro_2')}
                          >
                            Trocar para Parceiro 2
                          </Button>
                        </div>
                      )}

                      {/* Alternância rápida quando em Qualificação/Qualificado/Descartado para trocar de parceiro se necessário */}
                      {fasesQualificacaoOuHistorico && parceiroQueRetornouEfetivo && (
                        <div className="flex items-center justify-between text-[11px] text-slate-500 bg-slate-50 border rounded-lg px-3 py-1.5">
                          <span>
                            Exibindo somente o parceiro que retornou (
                            <strong>
                              {parceiroQueRetornouEfetivo === 'parceiro_2'
                                ? form.parceiro_2_nome || 'Parceiro 2'
                                : form.parceiro_1_nome || 'Parceiro 1'}
                            </strong>
                            ).
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-6 text-[11px] text-slate-600 hover:text-slate-900 p-0"
                            onClick={() =>
                              handleMarcarRetorno(
                                parceiroQueRetornouEfetivo === 'parceiro_1'
                                  ? 'parceiro_2'
                                  : 'parceiro_1',
                              )
                            }
                          >
                            Trocar para{' '}
                            {parceiroQueRetornouEfetivo === 'parceiro_1'
                              ? 'Parceiro 2'
                              : 'Parceiro 1'}
                          </Button>
                        </div>
                      )}

                      {/* Dados de Mapeamento Inicial */}
                      <div className="border-t pt-4 space-y-3">
                        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                          <MapPin className="size-3.5 text-sky-600" /> Terreno Mapeado (Dados Base)
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div className="sm:col-span-2">
                            <Label className="text-[11px] text-slate-600">Endereço</Label>
                            <Input
                              className="mt-1 h-8 text-xs"
                              placeholder="Ex.: Av São João, 2689"
                              value={form.endereco || ''}
                              onChange={(e) => setForm({ ...form, endereco: e.target.value })}
                            />
                          </div>

                          <div>
                            <Label className="text-[11px] text-slate-600">Município / Cidade</Label>
                            <Input
                              className="mt-1 h-8 text-xs"
                              placeholder="Londrina"
                              value={form.municipio || ''}
                              onChange={(e) => setForm({ ...form, municipio: e.target.value })}
                            />
                          </div>

                          <div>
                            <Label className="text-[11px] text-slate-600">Bairro</Label>
                            <Input
                              className="mt-1 h-8 text-xs"
                              placeholder="Antares"
                              value={form.bairro || ''}
                              onChange={(e) => setForm({ ...form, bairro: e.target.value })}
                            />
                          </div>

                          <div>
                            <Label className="text-[11px] text-slate-600">Área Total (m²)</Label>
                            <Input
                              type="number"
                              className="mt-1 h-8 text-xs"
                              placeholder="Ex.: 15000"
                              value={form.area_total_m2 || form.area_m2 || ''}
                              onChange={(e) => {
                                const val = e.target.value ? Number(e.target.value) : null
                                setForm({ ...form, area_total_m2: val, area_m2: val })
                              }}
                            />
                          </div>

                          <div>
                            <Label className="text-[11px] text-slate-600">
                              Data de Mapeamento (DD/MM/AAAA)
                            </Label>
                            <Input
                              className="mt-1 h-8 text-xs"
                              placeholder="DD/MM/AAAA"
                              value={dataMapeamentoBR}
                              onChange={(e) => setDataMapeamentoBR(e.target.value)}
                            />
                          </div>
                        </div>
                      </div>
                    </>
                  )
                })()}
              </div>

              {/* SEÇÃO DOCUMENTOS E ANEXOS (Visível em TODAS as fases) */}
              <div className="bg-white rounded-xl border p-5 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b pb-3">
                  <div className="flex items-center gap-2">
                    <div className="grid size-8 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
                      <Paperclip className="size-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        Documentos & Anexos
                        <Badge variant="secondary" className="text-[10px] h-5 px-1.5 font-bold">
                          {listaAnexosExistentes.length}
                        </Badge>
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        KMZ/KML, Ficha Técnica, Matrícula, Imagens, Word e Excel
                      </p>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs border-emerald-300 text-emerald-800 hover:bg-emerald-50 gap-1.5"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Plus className="size-3.5" /> Anexar arquivo(s)
                  </Button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*,.pdf,.kmz,.kml,.xlsx,.xls,.doc,.docx"
                  className="hidden"
                  onChange={handleSelecionarArquivos}
                />

                {/* Área de Drop / Clique com Upload Instantâneo */}
                <div
                  onDragOver={handleDragOverArea}
                  onDragLeave={handleDragLeaveArea}
                  onDrop={handleDropArea}
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    'flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center transition-all',
                    isDragOver
                      ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200'
                      : 'border-slate-300 bg-slate-50/60 hover:border-emerald-400 hover:bg-emerald-50/40',
                  )}
                >
                  <div className="grid size-10 place-items-center rounded-full bg-emerald-100/80 text-emerald-700">
                    <Upload className="size-5" />
                  </div>
                  <p className="mt-2 text-xs font-semibold text-slate-800">
                    Arraste ou clique para selecionar arquivo(s)
                  </p>
                  <p className="mt-0.5 text-[11px] text-emerald-700 font-medium">
                    Upload automático imediato — sem necessidade de clicar em salvar
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Aceita KMZ/KML, PDF, Matrícula, Ficha Técnica, Imagens, Excel e Word (até 50MB
                    por arquivo)
                  </p>
                </div>

                {/* Lista de Uploads em Andamento / Progresso */}
                {uploadsEmAndamento.length > 0 && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                        <Loader2 className="size-3.5 animate-spin text-emerald-700" />
                        Enviando arquivos automaticamente ({uploadsEmAndamento.length})
                      </p>
                    </div>

                    <div className="space-y-2">
                      {uploadsEmAndamento.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-lg border bg-white p-2.5 shadow-2xs text-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              {obterIconeDocumento(item.nomeOriginal)}
                              <span className="truncate font-semibold text-slate-800">
                                {item.nomeOriginal}
                              </span>
                              <Badge
                                variant="outline"
                                className="h-4 text-[9px] px-1 font-semibold border-slate-300 shrink-0"
                              >
                                {item.tipo}
                              </Badge>
                            </div>

                            <span className="text-[10px] font-semibold text-slate-500 shrink-0">
                              {item.status === 'enviando' && `${item.progresso}%`}
                              {item.status === 'sucesso' && (
                                <span className="text-emerald-700 flex items-center gap-1">
                                  <CheckCircle2 className="size-3" /> Salvo
                                </span>
                              )}
                              {item.status === 'erro' && (
                                <span className="text-rose-600 flex items-center gap-1">
                                  <AlertTriangle className="size-3" /> Erro
                                </span>
                              )}
                            </span>
                          </div>

                          {/* Barra de progresso */}
                          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={cn(
                                'h-full transition-all duration-300 rounded-full',
                                item.status === 'erro'
                                  ? 'bg-rose-500'
                                  : item.status === 'sucesso'
                                    ? 'bg-emerald-600'
                                    : 'bg-emerald-500',
                              )}
                              style={{ width: `${item.progresso}%` }}
                            />
                          </div>

                          {item.erroMensagem && (
                            <p className="text-[10px] text-rose-600">{item.erroMensagem}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Lista de Arquivos já Anexados */}
                <div className="space-y-2 pt-1">
                  <p className="text-xs font-semibold text-slate-700">
                    Documentos cadastrados ({listaAnexosExistentes.length})
                  </p>

                  {listaAnexosExistentes.length > 0 ? (
                    <div className="space-y-2">
                      {listaAnexosExistentes.map((nomePb) => {
                        // Procurar metadados associados
                        const meta = metadataExistente.find(
                          (m) =>
                            m.nomeArquivoPocketbase === nomePb ||
                            m.nomeOriginal === nomePb ||
                            nomePb.includes(m.nomeOriginal),
                        )

                        const nomeExibicao = meta?.nomeOriginal || nomePb
                        const rotuloTipo =
                          meta?.tipo ||
                          (nomePb.toLowerCase().includes('.kmz') ? 'KMZ' : 'Documento')
                        const detalheRotulo =
                          meta?.tipo === 'Outro' && meta.outroDescricao
                            ? ` • ${meta.outroDescricao}`
                            : ''
                        const dataUpload = meta?.criadoEm
                          ? formatarDataBR(meta.criadoEm)
                          : formatarDataBR(terrenoAtual?.updated || terrenoAtual?.created || '')
                        const tamanhoStr = formatarTamanho(meta?.tamanhoBytes)
                        const downloadUrl = terrenoAtual
                          ? urlAnexoProspeccaoAtiva(terrenoAtual, nomePb)
                          : '#'

                        return (
                          <div
                            key={nomePb}
                            className="flex items-center justify-between gap-3 rounded-lg border bg-white p-3 hover:border-emerald-300 transition-colors shadow-2xs"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100">
                                {obterIconeDocumento(nomeExibicao)}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <p
                                    className="truncate text-xs font-semibold text-slate-800"
                                    title={nomeExibicao}
                                  >
                                    {nomeExibicao}
                                  </p>
                                  {editandoTipoAnexo === nomePb ? (
                                    <div
                                      className="flex items-center gap-1 shrink-0"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <Select
                                        value={rotuloTipo as TipoDocumentoProspeccao}
                                        onValueChange={(val) =>
                                          handleAlterarTipoAnexo(
                                            nomePb,
                                            val as TipoDocumentoProspeccao,
                                            novoOutroDescricao,
                                          )
                                        }
                                      >
                                        <SelectTrigger className="h-6 text-[10px] w-28 bg-white border-emerald-400">
                                          <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                          {TIPOS_DOCUMENTO_PROSPECCAO.map((tipo) => (
                                            <SelectItem
                                              key={tipo}
                                              value={tipo}
                                              className="text-[11px]"
                                            >
                                              {tipo}
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 px-1.5 text-[10px] text-slate-500 hover:text-slate-800"
                                        onClick={() => setEditandoTipoAnexo(null)}
                                      >
                                        Concluir
                                      </Button>
                                    </div>
                                  ) : (
                                    <Badge
                                      variant="outline"
                                      onClick={() => {
                                        setEditandoTipoAnexo(nomePb)
                                        setNovoOutroDescricao(meta?.outroDescricao || '')
                                      }}
                                      title="Clique para alterar o rótulo do documento"
                                      className="h-4 text-[9px] px-1 font-semibold border-emerald-300 text-emerald-800 bg-emerald-50/50 shrink-0 cursor-pointer hover:bg-emerald-100 transition-colors"
                                    >
                                      {rotuloTipo}
                                      {detalheRotulo}
                                      <span className="ml-1 opacity-50 text-[8px]">✎</span>
                                    </Badge>
                                  )}
                                </div>
                                <p className="mt-0.5 text-[10px] text-slate-400">
                                  {dataUpload ? `Enviado em ${dataUpload}` : ''}
                                  {tamanhoStr ? ` • ${tamanhoStr}` : ''}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <Button
                                asChild
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs gap-1 border-slate-200 hover:border-emerald-300 hover:text-emerald-800"
                              >
                                <a
                                  href={downloadUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download
                                >
                                  <Download className="size-3.5" />
                                  <span className="hidden sm:inline">Baixar / Ver</span>
                                </a>
                              </Button>

                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 size-7 p-0 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                title="Excluir documento"
                                onClick={() =>
                                  setConfirmarExclusaoAnexo({
                                    open: true,
                                    nomePb,
                                    nomeDisplay: nomeExibicao,
                                  })
                                }
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center">
                      <Paperclip className="mx-auto size-5 text-slate-400" />
                      <p className="mt-1 text-xs text-slate-500">
                        Nenhum documento ou KMZ anexado a este terreno ainda.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Coluna Lateral: Mover card para fase (Pipefy Style) */}
            <div className="md:col-span-4 space-y-4">
              <div className="bg-white rounded-xl border p-4 shadow-2xs space-y-3 sticky top-24">
                <h3 className="text-sm font-bold text-slate-900 border-b pb-2">
                  Mover card para fase
                </h3>

                {/* Botão de Descarte em destaque vermelho (exatamente como no Pipefy) */}
                <Button
                  variant="outline"
                  className="w-full justify-between border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 hover:text-rose-800 font-semibold h-10 text-xs"
                  onClick={() => setModalDescarteAberto(true)}
                >
                  <span>Descartar Terreno</span>
                  <ArrowRight className="size-4" />
                </Button>

                <div className="space-y-1.5 pt-2 border-t">
                  {/* Fluxo conforme regra */}
                  {terreno.fase === 'Terreno Mapeado' && (
                    <Button
                      variant="outline"
                      className="w-full justify-between h-9 text-xs border-amber-200 bg-amber-50/50 hover:bg-amber-100 text-amber-900"
                      onClick={() => tentarMoverFase('Enviado - Parceiro')}
                    >
                      <span>→ Enviado - Parceiro</span>
                      <ArrowRight className="size-3.5" />
                    </Button>
                  )}

                  {terreno.fase === 'Enviado - Parceiro' && (
                    <>
                      <Button
                        variant="outline"
                        className="w-full justify-between h-9 text-xs border-purple-200 bg-purple-50/50 hover:bg-purple-100 text-purple-900"
                        onClick={passarParaNovoParceiro}
                      >
                        <span>← Passar para Novo Parceiro</span>
                        <ArrowRight className="size-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        className="w-full justify-between h-9 text-xs border-blue-200 bg-blue-50/50 hover:bg-blue-100 text-blue-900"
                        onClick={() => tentarMoverFase('Qualificação')}
                      >
                        <span>→ Avançar para Qualificação</span>
                        <ArrowRight className="size-3.5" />
                      </Button>
                    </>
                  )}

                  {terreno.fase === 'Enviado - Parceiro 2' && (
                    <Button
                      variant="outline"
                      className="w-full justify-between h-9 text-xs border-blue-200 bg-blue-50/50 hover:bg-blue-100 text-blue-900"
                      onClick={() => tentarMoverFase('Qualificação')}
                    >
                      <span>→ Avançar para Qualificação</span>
                      <ArrowRight className="size-3.5" />
                    </Button>
                  )}

                  {terreno.fase === 'Qualificação' && (
                    <>
                      <Button
                        className="w-full justify-between h-10 text-xs bg-emerald-700 hover:bg-emerald-800 text-white font-bold shadow"
                        onClick={() => tentarMoverFase('Qualificado')}
                      >
                        <span>✓ Mover para Qualificado (Pipeline)</span>
                        <ArrowRight className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        className="w-full justify-between h-8 text-xs text-slate-500 hover:text-slate-800"
                        onClick={() => tentarMoverFase('Enviado - Parceiro')}
                      >
                        <span>← Voltar para Enviado - Parceiro</span>
                        <ArrowLeft className="size-3.5" />
                      </Button>
                    </>
                  )}

                  {terreno.fase === 'Descartado' && (
                    <Button
                      variant="outline"
                      className="w-full justify-between h-9 text-xs border-slate-300 hover:bg-slate-100"
                      onClick={() =>
                        tentarMoverFase(
                          (terreno.fase_anterior as FaseProspeccaoAtiva) || 'Terreno Mapeado',
                        )
                      }
                    >
                      <span>Reativar Terreno</span>
                      <RefreshCw className="size-3.5 text-slate-600" />
                    </Button>
                  )}
                </div>

                {/* Excluir Card */}
                <div className="pt-3 border-t">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-red-600 hover:bg-red-50 hover:text-red-700 text-xs gap-1.5 h-8 justify-start"
                    onClick={() => onExcluir(terreno.id)}
                  >
                    <Trash2 className="size-3.5" /> Excluir permanentemente
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="bg-white border-t px-6 py-3 flex items-center justify-between">
            <span className="text-[11px] text-slate-400">
              Datas armazenadas em ISO e exibidas em DD/MM/AAAA.
            </span>
            <Button size="sm" variant="outline" onClick={() => onOpenChange(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Descarte com motivos exatos do Pipefy */}
      <Dialog open={modalDescarteAberto} onOpenChange={setModalDescarteAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2 text-rose-700">
              <AlertOctagon className="size-5 text-rose-600" />
              Descartar Terreno
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Selecione obrigatoriamente um motivo de descarte conforme padrão do Pipefy.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            <div>
              <Label className="text-xs font-semibold text-slate-700">Motivo do Descarte *</Label>
              <Select
                value={motivoDescarte}
                onValueChange={(val) => setMotivoDescarte(val as MotivoDescarteProspeccaoAtiva)}
              >
                <SelectTrigger className="mt-1 h-9 text-xs bg-white">
                  <SelectValue placeholder="Escolha uma opção..." />
                </SelectTrigger>
                <SelectContent>
                  {MOTIVOS_DESCARTE_PROSPECCAO_ATIVA.map((motivo) => (
                    <SelectItem key={motivo} value={motivo} className="text-xs">
                      {motivo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {motivoDescarte === 'Outros' && (
              <div>
                <Label className="text-xs font-semibold text-slate-700">
                  Justificativa detalhada * (obrigatório para "Outros")
                </Label>
                <Textarea
                  rows={3}
                  className="mt-1 text-xs"
                  placeholder="Explique o motivo do descarte..."
                  value={motivoDetalhe}
                  onChange={(e) => setMotivoDetalhe(e.target.value)}
                />
              </div>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setModalDescarteAberto(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              className="bg-rose-700 hover:bg-rose-800 text-white font-semibold"
              onClick={confirmarDescarte}
            >
              Confirmar Descarte
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmação de Exclusão de Anexo */}
      <AlertDialog
        open={confirmarExclusaoAnexo.open}
        onOpenChange={(v) => setConfirmarExclusaoAnexo((prev) => ({ ...prev, open: v }))}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-rose-700">
              <AlertTriangle className="size-5" />
              Excluir Documento Anexo
            </AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir o arquivo{' '}
              <strong>"{confirmarExclusaoAnexo.nomeDisplay}"</strong>? Esta ação não pode ser
              desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={excluindoAnexo}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-rose-600 hover:bg-rose-700 text-white font-semibold"
              onClick={handleConfirmarExcluirAnexo}
              disabled={excluindoAnexo}
            >
              {excluindoAnexo ? (
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
              ) : (
                <Trash2 className="mr-1.5 size-3.5" />
              )}
              Excluir Arquivo
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
