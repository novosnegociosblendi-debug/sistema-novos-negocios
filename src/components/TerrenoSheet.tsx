import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  AlignLeft,
  AtSign,
  CircleDollarSign,
  ListChecks,
  Phone,
  Ruler,
  UserRound,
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
  X,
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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { cn } from '@/lib/utils'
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
import { getErrorMessage } from '@/lib/pocketbase/errors'
import pb from '@/lib/pocketbase/client'
import ComparativoViabilidades from '@/components/ComparativoViabilidades'
import MercadoDaCidade from '@/components/MercadoDaCidade'
import PropostasRealizadas, { FASES_COM_PROPOSTAS } from '@/components/PropostasRealizadas'
import { isCurrentUserAdmin } from '@/services/usuarios'
import {
  criarMotivoDescarte,
  listarMotivosDescarte,
  MOTIVOS_DESCARTE_PADRAO,
} from '@/services/motivosDescarte'
import {
  adicionarComentario,
  atualizarTerreno,
  baixarDocumento,
  descartarOportunidade,
  enviarDocumentos,
  excluirTerreno,
  listarComentarios,
  listarDocumentos,
  listarHistorico,
  urlDocumento,
} from '@/services/terrenos'
import { importarKmzDoTerreno } from '@/services/terrenos-geo'
import { ToastAction } from '@/components/ui/toast'
import {
  CONDICOES_NEGOCIACAO,
  FASES_ATIVAS,
  FORMATOS_GARANTIA_CAIXA,
  FORMATOS_PAGAMENTO_PROPOSTA,
  isFaseDescarte,
  type Comentario,
  type Documento,
  type HistoricoFase,
  type InfraQualificacao,
  type Terreno,
  type TipoDocumento,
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

/** Opções da TIPOLOGIA (Estudo de Implantação) — aguardando a lista do Pipefy */
const TIPOLOGIAS: string[] = []

/** Opções da Origem do Lead (Pré-Qualificação) */
const ORIGENS_LEAD: string[] = ['Reativo', 'Prospecção Ativa', 'Prospecção Ativa Web']

/** Tipos de anexo do Formulário Inicial (mesma ordem do Pipefy) */
const TIPOS_ANEXO: { tipo: TipoDocumento; rotulo: string; aceita?: string }[] = [
  { tipo: 'parametros_urbanisticos', rotulo: 'Parâmetros Urbanísticos' },
  { tipo: 'kmz', rotulo: 'Adicionar KMZ (Google Earth)', aceita: '.kmz,.kml' },
  { tipo: 'matricula', rotulo: 'Matrícula do Imóvel' },
  { tipo: 'fotos', rotulo: 'Fotos da Área', aceita: 'image/*' },
]

/** Linha do Formulário Inicial: ícone + rótulo, valor logo abaixo */
function CampoInicial({
  icone,
  rotulo,
  id,
  children,
}: {
  icone: React.ReactNode
  rotulo: string
  id?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 text-slate-400 [&>svg]:size-4">{icone}</span>
      <div className="min-w-0 flex-1">
        <Label htmlFor={id} className="block text-sm font-medium text-slate-800">
          {rotulo}
        </Label>
        {children}
      </div>
    </div>
  )
}

/** Campo de texto discreto: aparece como texto e ganha borda ao editar */
function EntradaInicial({
  id,
  value,
  onChange,
  type = 'text',
}: {
  id: string
  value: string
  onChange: (valor: string) => void
  type?: string
}) {
  return (
    <Input
      id={id}
      type={type}
      inputMode={type === 'number' ? 'decimal' : undefined}
      min={type === 'number' ? 0 : undefined}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Clique aqui para adicionar"
      autoComplete="off"
      className="h-8 border-transparent bg-transparent px-0 text-sm text-slate-700 shadow-none placeholder:text-emerald-700/70 placeholder:underline placeholder:decoration-dotted hover:border-slate-200 focus-visible:border-slate-300 focus-visible:px-3"
    />
  )
}

/** Anexos de um tipo: lista, envio e exclusão */
function AnexosPorTipo({
  rotulo,
  aceita,
  documentos,
  enviando,
  podeExcluir,
  excluindo,
  onEnviar,
  onExcluir,
  textoAdicionar = 'Clique aqui para adicionar',
  onLevarAoMapa,
  levandoAoMapa,
}: {
  rotulo: string
  /** KMZ/KML: botão para criar a área no Blendi Terrenos a partir do arquivo */
  onLevarAoMapa?: (doc: Documento, arquivo: string) => void
  levandoAoMapa?: string | null
  textoAdicionar?: string
  aceita?: string
  documentos: Documento[]
  enviando: boolean
  podeExcluir: boolean
  excluindo: boolean
  onEnviar: (files: FileList | null) => void
  onExcluir: (documentoId: string) => void
}) {
  const arquivos = documentos.flatMap((doc) =>
    (Array.isArray(doc.arquivo) ? doc.arquivo : [doc.arquivo])
      .filter(Boolean)
      .map((arquivo) => ({ doc, arquivo })),
  )
  return (
    <div className="flex gap-3">
      <Paperclip className="mt-0.5 size-4 shrink-0 text-slate-400" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="text-sm font-medium text-slate-800">{rotulo}</p>
        {arquivos.map(({ doc, arquivo }) => (
          <div
            key={`${doc.id}-${arquivo}`}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
          >
            <FileText className="size-4 shrink-0 text-red-500" />
            <a
              href={urlDocumento(doc, arquivo)}
              target="_blank"
              rel="noreferrer"
              className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700 hover:text-emerald-700 hover:underline"
              title={arquivo}
            >
              {arquivo}
            </a>
            {onLevarAoMapa && /\.(kmz|kml)$/i.test(arquivo) && (
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50"
                onClick={() => onLevarAoMapa(doc, arquivo)}
                disabled={levandoAoMapa === arquivo}
                aria-label={`Levar ${arquivo} ao Blendi Terrenos`}
                title="Criar a área no Blendi Terrenos a partir deste arquivo"
              >
                {levandoAoMapa === arquivo ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <MapPin className="size-3.5" />
                )}
                Levar ao mapa
              </button>
            )}
            <a
              href={urlDocumento(doc, arquivo)}
              target="_blank"
              rel="noreferrer"
              className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
              aria-label={`Baixar ${arquivo}`}
            >
              <Download className="size-3.5" />
            </a>
            {podeExcluir && (
              <button
                type="button"
                className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                onClick={() => onExcluir(doc.id)}
                aria-label={`Excluir ${arquivo}`}
                disabled={excluindo}
              >
                <Trash2 className="size-3.5" />
              </button>
            )}
          </div>
        ))}
        <label className="relative inline-flex cursor-pointer items-center gap-1.5 text-sm text-emerald-700/80 underline decoration-dotted hover:text-emerald-800">
          {enviando && <Loader2 className="size-3.5 animate-spin" />}
          {enviando ? 'Enviando…' : textoAdicionar}
          <input
            type="file"
            multiple
            accept={aceita}
            className="sr-only"
            disabled={enviando}
            onChange={(e) => {
              onEnviar(e.target.files)
              e.target.value = ''
            }}
          />
        </label>
      </div>
    </div>
  )
}

/** Rótulo dos campos da Pré-Qualificação (mesmo texto do formulário do Pipefy) */
function RotuloPQ({ htmlFor, children }: { htmlFor?: string; children: React.ReactNode }) {
  return (
    <Label htmlFor={htmlFor} className="block text-sm font-medium leading-snug text-slate-800">
      {children}
    </Label>
  )
}

function AjudaPQ({ children }: { children: React.ReactNode }) {
  return <p className="-mt-1 text-xs leading-snug text-slate-500">{children}</p>
}

/** Escolha única (Sim/Não etc.) com "Limpar opção selecionada" */
function EscolhaPQ({
  id,
  rotulo,
  ajuda,
  opcoes,
  valor,
  onChange,
  vertical = false,
  semLimpar = false,
  rotulos,
}: {
  id: string
  rotulo: string
  ajuda?: string
  opcoes: string[]
  valor?: string
  onChange: (valor: string) => void
  vertical?: boolean
  semLimpar?: boolean
  /** Texto exibido para cada opção (o valor gravado continua o da lista) */
  rotulos?: Record<string, string>
}) {
  return (
    <div className="space-y-2">
      {rotulo && <RotuloPQ>{rotulo}</RotuloPQ>}
      {ajuda && <AjudaPQ>{ajuda}</AjudaPQ>}
      <RadioGroup
        aria-label={rotulo.replace(/^\*\s*/, '') || id}
        value={valor || ''}
        onValueChange={onChange}
        className={vertical ? 'flex flex-col gap-2.5' : 'flex items-center gap-6'}
      >
        {opcoes.map((o) => (
          <div key={o} className="flex items-center gap-2">
            <RadioGroupItem value={o} id={`campo-pq-${id}-${o}`} />
            <Label
              htmlFor={`campo-pq-${id}-${o}`}
              className="cursor-pointer text-sm font-normal text-slate-700"
            >
              {rotulos?.[o] ?? o}
            </Label>
          </div>
        ))}
      </RadioGroup>
      {valor && !semLimpar && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="text-xs text-slate-500 hover:text-red-600 hover:underline"
        >
          Limpar opção selecionada
        </button>
      )}
    </div>
  )
}

/** Número com "Digite aqui ..." */
function NumeroPQ({
  id,
  rotulo,
  valor,
  onChange,
}: {
  id: string
  rotulo: string
  valor?: number
  onChange: (valor: number) => void
}) {
  return (
    <div className="space-y-2">
      <RotuloPQ htmlFor={`campo-pq-${id}`}>{rotulo}</RotuloPQ>
      <Input
        id={`campo-pq-${id}`}
        type="number"
        inputMode="decimal"
        placeholder="Digite aqui ..."
        value={valorNumero(valor)}
        onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
      />
    </div>
  )
}

/** Data (DD/MM/AAAA no navegador) */
function DataPQ({
  id,
  rotulo,
  valor,
  onChange,
}: {
  id: string
  rotulo: string
  valor?: string
  onChange: (valor: string) => void
}) {
  return (
    <div className="space-y-2">
      <RotuloPQ htmlFor={`campo-pq-${id}`}>{rotulo}</RotuloPQ>
      <Input
        id={`campo-pq-${id}`}
        type="date"
        value={valorData(valor)}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

/** Texto longo com "Digite aqui ..." */
function TextoPQ({
  id,
  rotulo,
  ajuda,
  valor,
  onChange,
}: {
  id: string
  rotulo: string
  ajuda?: string
  valor?: string
  onChange: (valor: string) => void
}) {
  return (
    <div className="space-y-2">
      <RotuloPQ htmlFor={`campo-pq-${id}`}>{rotulo}</RotuloPQ>
      {ajuda && <AjudaPQ>{ajuda}</AjudaPQ>}
      <Textarea
        id={`campo-pq-${id}`}
        placeholder="Digite aqui ..."
        rows={3}
        value={valor || ''}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

/** Número do bloco Infra com unidade (m ou R$) ao lado */
function NumeroInfra({
  id,
  rotulo,
  unidade,
  valor,
  onChange,
}: {
  id: string
  rotulo: string
  unidade: 'm' | 'R$'
  valor?: number | null
  onChange: (valor: number | null) => void
}) {
  return (
    <div className="space-y-2">
      <RotuloPQ htmlFor={`campo-infra-${id}`}>{rotulo}</RotuloPQ>
      <div className="relative">
        {unidade === 'R$' && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
            R$
          </span>
        )}
        <Input
          id={`campo-infra-${id}`}
          type="number"
          inputMode="decimal"
          placeholder="Digite aqui ..."
          className={unidade === 'R$' ? 'pl-10' : 'pr-9'}
          value={valor === null || valor === undefined ? '' : String(valor)}
          onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
        />
        {unidade === 'm' && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
            m
          </span>
        )}
      </div>
    </div>
  )
}

/** Campos que abrem quando a resposta é SIM */
function Condicional({ aberto, children }: { aberto: boolean; children: React.ReactNode }) {
  if (!aberto) return null
  return <div className="space-y-4 border-l-2 border-emerald-600/40 pl-4">{children}</div>
}

/** Bloco "Infra" da Qualificação */
function BlocoInfra({
  infra,
  onChange,
}: {
  infra: InfraQualificacao
  onChange: (proximo: InfraQualificacao) => void
}) {
  const setI = <K extends keyof InfraQualificacao>(campo: K, valor: InfraQualificacao[K]) =>
    onChange({ ...infra, [campo]: valor })
  const solicitacoes = infra.solicitacoes?.length ? infra.solicitacoes : ['']
  const setSolicitacao = (i: number, texto: string) =>
    setI(
      'solicitacoes',
      solicitacoes.map((t, j) => (j === i ? texto : t)),
    )
  const simNao = { opcoes: ['Sim', 'Não'], rotulos: { Sim: 'SIM', Não: 'NÃO' } }
  // Soma só os custos dos itens marcados com SIM (valores escondidos ficam fora)
  const n = (v?: number | null) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
  const custoTotal =
    (infra.sanepar_tem_extensao === 'Sim'
      ? n(infra.sanepar_custo_agua) + n(infra.sanepar_custo_esgoto)
      : 0) +
    (infra.copel_tem_extensao === 'Sim' ? n(infra.copel_custo) : 0) +
    (infra.drenagem_tem_extensao === 'Sim' ? n(infra.drenagem_custo) : 0) +
    (infra.diretriz_execucao === 'Sim' ? n(infra.diretriz_custo) : 0)

  return (
    <div className="space-y-5 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
      <p className="text-sm font-semibold text-slate-800">Infra</p>

      <DataPQ
        id="data-carta-copel"
        rotulo="Data que foi pedida carta de viabilidade da Copel"
        valor={infra.data_carta_copel}
        onChange={(v) => setI('data_carta_copel', v)}
      />
      <DataPQ
        id="data-carta-sanepar"
        rotulo="Data que foi pedida carta de viabilidade da Sanepar"
        valor={infra.data_carta_sanepar}
        onChange={(v) => setI('data_carta_sanepar', v)}
      />
      <DataPQ
        id="data-carta-drenagem"
        rotulo="Data que foi pedida carta de viabilidade de Drenagem"
        valor={infra.data_carta_drenagem}
        onChange={(v) => setI('data_carta_drenagem', v)}
      />

      <div className="space-y-2">
        <RotuloPQ>Outras solicitações</RotuloPQ>
        {solicitacoes.map((texto, i) => (
          <div key={i} className="flex items-start gap-2">
            <Textarea
              aria-label={`Solicitação ${i + 1}`}
              placeholder="Digite aqui ..."
              rows={2}
              value={texto}
              onChange={(e) => setSolicitacao(i, e.target.value)}
            />
            {solicitacoes.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remover solicitação ${i + 1}`}
                className="shrink-0 text-slate-400 hover:text-red-600"
                onClick={() =>
                  setI(
                    'solicitacoes',
                    solicitacoes.filter((_, j) => j !== i),
                  )
                }
              >
                <Trash2 className="size-4" />
              </Button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={() => setI('solicitacoes', [...solicitacoes, ''])}
          className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700 hover:underline"
        >
          <Plus className="size-4" />
          Adicionar outra solicitação
        </button>
      </div>

      <Separator />
      <p className="text-sm font-semibold text-slate-800">Sanepar</p>
      <EscolhaPQ
        id="sanepar-extensao"
        rotulo="Tem extensão?"
        {...simNao}
        valor={infra.sanepar_tem_extensao}
        onChange={(v) => setI('sanepar_tem_extensao', v)}
      />
      <Condicional aberto={infra.sanepar_tem_extensao === 'Sim'}>
        <NumeroInfra
          id="sanepar-tamanho-agua"
          rotulo="Tamanho extensão Água"
          unidade="m"
          valor={infra.sanepar_tamanho_agua}
          onChange={(v) => setI('sanepar_tamanho_agua', v)}
        />
        <NumeroInfra
          id="sanepar-custo-agua"
          rotulo="Custo da extensão Água"
          unidade="R$"
          valor={infra.sanepar_custo_agua}
          onChange={(v) => setI('sanepar_custo_agua', v)}
        />
        <NumeroInfra
          id="sanepar-tamanho-esgoto"
          rotulo="Tamanho extensão Esgoto"
          unidade="m"
          valor={infra.sanepar_tamanho_esgoto}
          onChange={(v) => setI('sanepar_tamanho_esgoto', v)}
        />
        <NumeroInfra
          id="sanepar-custo-esgoto"
          rotulo="Custo da extensão Esgoto"
          unidade="R$"
          valor={infra.sanepar_custo_esgoto}
          onChange={(v) => setI('sanepar_custo_esgoto', v)}
        />
      </Condicional>

      <Separator />
      <p className="text-sm font-semibold text-slate-800">Copel</p>
      <EscolhaPQ
        id="copel-extensao"
        rotulo="Tem extensão?"
        {...simNao}
        valor={infra.copel_tem_extensao}
        onChange={(v) => setI('copel_tem_extensao', v)}
      />
      <Condicional aberto={infra.copel_tem_extensao === 'Sim'}>
        <NumeroInfra
          id="copel-tamanho"
          rotulo="Tamanho extensão"
          unidade="m"
          valor={infra.copel_tamanho}
          onChange={(v) => setI('copel_tamanho', v)}
        />
        <NumeroInfra
          id="copel-custo"
          rotulo="Custo da extensão"
          unidade="R$"
          valor={infra.copel_custo}
          onChange={(v) => setI('copel_custo', v)}
        />
      </Condicional>

      <Separator />
      <p className="text-sm font-semibold text-slate-800">Drenagem</p>
      <EscolhaPQ
        id="drenagem-extensao"
        rotulo="Tem extensão?"
        {...simNao}
        valor={infra.drenagem_tem_extensao}
        onChange={(v) => setI('drenagem_tem_extensao', v)}
      />
      <Condicional aberto={infra.drenagem_tem_extensao === 'Sim'}>
        <NumeroInfra
          id="drenagem-tamanho"
          rotulo="Tamanho extensão"
          unidade="m"
          valor={infra.drenagem_tamanho}
          onChange={(v) => setI('drenagem_tamanho', v)}
        />
        <NumeroInfra
          id="drenagem-custo"
          rotulo="Custo da extensão"
          unidade="R$"
          valor={infra.drenagem_custo}
          onChange={(v) => setI('drenagem_custo', v)}
        />
      </Condicional>

      <Separator />
      <p className="text-sm font-semibold text-slate-800">Diretriz viária</p>
      <EscolhaPQ
        id="diretriz-solicitada"
        rotulo="Foi solicitada viabilidade de diretriz viária?"
        {...simNao}
        valor={infra.diretriz_solicitada}
        onChange={(v) => setI('diretriz_solicitada', v)}
      />
      <EscolhaPQ
        id="diretriz-execucao"
        rotulo="Tem necessidade de execução de diretriz?"
        {...simNao}
        valor={infra.diretriz_execucao}
        onChange={(v) => setI('diretriz_execucao', v)}
      />
      <Condicional aberto={infra.diretriz_execucao === 'Sim'}>
        <NumeroInfra
          id="diretriz-tamanho"
          rotulo="Tamanho"
          unidade="m"
          valor={infra.diretriz_tamanho}
          onChange={(v) => setI('diretriz_tamanho', v)}
        />
        <NumeroInfra
          id="diretriz-custo"
          rotulo="Custo"
          unidade="R$"
          valor={infra.diretriz_custo}
          onChange={(v) => setI('diretriz_custo', v)}
        />
      </Condicional>

      <Separator />
      <div className="flex items-center justify-between gap-3 rounded-lg bg-emerald-50 px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-slate-800">Custo total de infra</p>
          <p className="text-xs text-slate-500">
            Soma automática dos custos dos itens marcados com SIM
          </p>
        </div>
        <p className="text-lg font-bold text-emerald-800" aria-label="Custo total de infra">
          {custoTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
        </p>
      </div>
    </div>
  )
}

/** Múltipla escolha com "Marcar todos" (padrão do Pipefy) */
function MultiplaPQ({
  id,
  rotulo,
  opcoes,
  rotulos,
  selecionados,
  onChange,
}: {
  id: string
  rotulo: string
  opcoes: readonly string[]
  rotulos?: Record<string, string>
  selecionados: string[]
  onChange: (proximo: string[]) => void
}) {
  const todos = opcoes.every((o) => selecionados.includes(o))
  return (
    <fieldset className="space-y-2.5">
      <legend className="mb-2.5 text-sm font-medium leading-snug text-slate-800">{rotulo}</legend>
      <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
        <Checkbox
          id={`campo-pq-${id}-todos`}
          checked={todos}
          onCheckedChange={(c) =>
            onChange(
              c
                ? [...new Set([...selecionados, ...opcoes])]
                : selecionados.filter((v) => !opcoes.includes(v)),
            )
          }
        />
        Marcar todos
      </label>
      {opcoes.map((o) => (
        <label key={o} className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <Checkbox
            id={`campo-pq-${id}-${o}`}
            checked={selecionados.includes(o)}
            onCheckedChange={(c) =>
              onChange(c ? [...selecionados, o] : selecionados.filter((v) => v !== o))
            }
          />
          {rotulos?.[o] ?? o}
        </label>
      ))}
    </fieldset>
  )
}

/** Percentual com "%" ao lado */
function PercentualPQ({
  id,
  rotulo,
  valor,
  onChange,
}: {
  id: string
  rotulo: string
  valor?: number | null
  onChange: (valor: number | null) => void
}) {
  return (
    <div className="space-y-2">
      <RotuloPQ htmlFor={`campo-pq-${id}`}>{rotulo}</RotuloPQ>
      <div className="relative">
        <Input
          id={`campo-pq-${id}`}
          type="number"
          inputMode="decimal"
          step="any"
          placeholder="Digite aqui ..."
          className="pr-9"
          value={typeof valor === 'number' && Number.isFinite(valor) ? String(valor) : ''}
          onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
          %
        </span>
      </div>
    </div>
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
  const navigate = useNavigate()
  const [draft, setDraft] = useState<Terreno | null>(terreno)
  const [saving, setSaving] = useState(false)
  const [comments, setComments] = useState<Comentario[]>([])
  const [documents, setDocuments] = useState<Documento[]>([])
  const [history, setHistory] = useState<HistoricoFase[]>([])
  const [comment, setComment] = useState('')
  const [commenting, setCommenting] = useState(false)
  const [uploading, setUploading] = useState<TipoDocumento | null>(null)
  const [confirmExcluirId, setConfirmExcluirId] = useState<string | null>(null)
  const [deletingAnexo, setDeletingAnexo] = useState(false)
  const [autosaveStatus, setAutosaveStatus] = useState<AutosaveStatus>('idle')
  const [autosaveHorario, setAutosaveHorario] = useState('')
  const [confirmExcluir, setConfirmExcluir] = useState(false)
  const [deleting, setDeleting] = useState(false)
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

  const opcoesTipologia = useMemo(() => {
    const atual = (draft?.tipologia || '').trim()
    return atual && !TIPOLOGIAS.includes(atual) ? [...TIPOLOGIAS, atual] : [...TIPOLOGIAS]
  }, [draft?.tipologia])

  const opcoesOrigemLead = useMemo(() => {
    const atual = (draft?.origem_lead || '').trim()
    return atual && !ORIGENS_LEAD.includes(atual) ? [...ORIGENS_LEAD, atual] : [...ORIGENS_LEAD]
  }, [draft?.origem_lead])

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

  // KMZ/KML do card → área no Blendi Terrenos, vinculada a este terreno
  const [levandoAoMapa, setLevandoAoMapa] = useState<string | null>(null)
  const levarAoMapa = async (arquivos: File[]) => {
    if (!draft) return
    for (const arquivo of arquivos.filter((a) => /\.(kmz|kml)$/i.test(a.name))) {
      setLevandoAoMapa(arquivo.name)
      try {
        const r = await importarKmzDoTerreno(arquivo, { id: draft.id, titulo: draft.titulo })
        toast({
          title: r.jaExistia
            ? 'Este arquivo já está no Blendi Terrenos'
            : r.criadas > 1
              ? `${r.criadas} áreas criadas no Blendi Terrenos`
              : 'Área criada no Blendi Terrenos',
          description: r.jaExistia
            ? `"${arquivo.name}" já foi levado ao mapa para este terreno.`
            : `A demarcação de "${arquivo.name}" foi salva no mapa, vinculada a este card.`,
          action: (
            <ToastAction
              altText="Ver no mapa"
              onClick={() => navigate(`/blendi-terrenos?demarcar=${encodeURIComponent(draft.id)}`)}
            >
              Ver no mapa
            </ToastAction>
          ),
        })
      } catch (err) {
        toast({
          variant: 'destructive',
          title: 'O arquivo foi anexado, mas não virou área no mapa',
          description: err instanceof Error ? err.message : 'Não foi possível ler o KMZ/KML.',
        })
      } finally {
        setLevandoAoMapa(null)
      }
    }
  }
  const levarArquivoAnexadoAoMapa = async (doc: Documento, nome: string) => {
    setLevandoAoMapa(nome)
    try {
      const dados = await baixarDocumento(doc, nome)
      await levarAoMapa([new File([dados], nome)])
    } catch (err) {
      setLevandoAoMapa(null)
      toast({
        variant: 'destructive',
        title: 'Não foi possível abrir o arquivo',
        description: err instanceof Error ? err.message : undefined,
      })
    }
  }

  const upload = async (files: FileList | null, tipo: TipoDocumento = 'outros') => {
    if (!draft || !files?.length) return
    // copia já: o campo de arquivo é limpo logo depois e a FileList esvazia
    const lista = Array.from(files)
    setUploading(tipo)
    try {
      const item = await enviarDocumentos(draft.id, lista, tipo)
      if (item) setDocuments((current) => [item, ...current])
      toast({ title: 'Arquivos anexados com sucesso' })
      // KMZ/KML anexado → vira área no Blendi Terrenos, vinculada ao card
      if (lista.some((a) => /\.(kmz|kml)$/i.test(a.name))) await levarAoMapa(lista)
    } catch {
      toast({
        variant: 'destructive',
        title: 'Falha no envio',
        description: 'Use imagens, PDF, KMZ ou KML de até 20 MB.',
      })
    } finally {
      setUploading(null)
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
          className="w-full max-w-none overflow-hidden p-0 [overflow:clip] sm:max-w-[96vw] xl:max-w-[1480px]"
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

            {/* Telas largas: cada coluna tem a própria barra de rolagem. Celular/tablet: rolagem única. */}
            <div className="min-h-0 flex-1 overflow-y-auto xl:overflow-hidden xl:[overflow:clip]">
              <div className="grid min-h-full items-stretch xl:h-full xl:grid-cols-[36%_42%_22%]">
                {/* COLUNA 1: FORMULÁRIO INICIAL — fixo em todas as fases */}
                <div className="scrollbar-filtro border-r bg-white xl:min-h-0 xl:overflow-y-auto">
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

                    <div>
                      <h3 className="text-base font-semibold text-slate-900">Formulário Inicial</h3>
                      <p className="text-xs text-slate-500">
                        Dados principais do terreno, visíveis em todas as fases
                      </p>
                    </div>

                    <div className="space-y-4">
                      <CampoInicial icone={<UserRound />} rotulo="* Nome completo" id="fi-nome">
                        <EntradaInicial
                          id="fi-nome"
                          value={draft.corretor_nome || ''}
                          onChange={(v) => set('corretor_nome', v)}
                        />
                      </CampoInicial>
                      <CampoInicial icone={<Building2 />} rotulo="Empresa" id="fi-empresa">
                        <EntradaInicial
                          id="fi-empresa"
                          value={draft.corretor_empresa || ''}
                          onChange={(v) => set('corretor_empresa', v)}
                        />
                      </CampoInicial>
                      <CampoInicial icone={<AtSign />} rotulo="* E-mail" id="fi-email">
                        <EntradaInicial
                          id="fi-email"
                          type="email"
                          value={draft.corretor_email || ''}
                          onChange={(v) => set('corretor_email', v)}
                        />
                      </CampoInicial>
                      <CampoInicial icone={<Phone />} rotulo="* Telefone" id="fi-telefone">
                        <EntradaInicial
                          id="fi-telefone"
                          value={draft.telefone || ''}
                          onChange={(v) => set('telefone', v)}
                        />
                      </CampoInicial>
                      <CampoInicial icone={<MapPin />} rotulo="* Área Localizada no Paraná?">
                        <EscolhaPQ
                          id="fi-area-parana"
                          rotulo=""
                          opcoes={['Sim', 'Não']}
                          valor={draft.area_parana ? 'Sim' : 'Não'}
                          onChange={(v) => set('area_parana', v === 'Sim')}
                          semLimpar
                        />
                      </CampoInicial>
                      <CampoInicial
                        icone={<MapPin />}
                        rotulo="* Município do Terreno (PR)"
                        id="fi-municipio"
                      >
                        <EntradaInicial
                          id="fi-municipio"
                          value={draft.cidade || ''}
                          onChange={(v) => set('cidade', v)}
                        />
                      </CampoInicial>
                      <CampoInicial icone={<MapPin />} rotulo="* Endereço" id="fi-endereco">
                        <EntradaInicial
                          id="fi-endereco"
                          value={draft.endereco || ''}
                          onChange={(v) => set('endereco', v)}
                        />
                        <Link
                          to={`/blendi-terrenos?demarcar=${encodeURIComponent(draft.id)}`}
                          className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                        >
                          <MapPin className="size-3.5" /> Ver ou demarcar no mapa
                        </Link>
                      </CampoInicial>
                      <CampoInicial icone={<Ruler />} rotulo="* Área Total (m²)" id="fi-area">
                        <EntradaInicial
                          id="fi-area"
                          type="number"
                          value={valorNumero(draft.area_m2)}
                          onChange={(v) => set('area_m2', v === '' ? 0 : Number(v))}
                        />
                      </CampoInicial>
                      <CampoInicial
                        icone={<CircleDollarSign />}
                        rotulo="* Valor do Terreno"
                        id="fi-valor"
                      >
                        <EntradaInicial
                          id="fi-valor"
                          type="number"
                          value={valorNumero(draft.preco)}
                          onChange={(v) => set('preco', v === '' ? 0 : Number(v))}
                        />
                      </CampoInicial>
                      <CampoInicial icone={<ListChecks />} rotulo="* Condição de Negociação">
                        <div className="grid gap-1.5 pt-1">
                          {CONDICOES_NEGOCIACAO.map((opcao) => (
                            <label
                              key={opcao}
                              className="flex cursor-pointer items-center gap-2 text-sm text-slate-700"
                            >
                              <Checkbox
                                checked={condicoesNegociacao.includes(opcao)}
                                onCheckedChange={() => toggleLista('condicao_negociacao', opcao)}
                                aria-label={opcao}
                              />
                              {opcao}
                            </label>
                          ))}
                        </div>
                      </CampoInicial>
                      <CampoInicial
                        icone={<AlignLeft />}
                        rotulo="Observações sobre o tipo de negociação"
                        id="fi-obs-negociacao"
                      >
                        <Textarea
                          id="fi-obs-negociacao"
                          placeholder="Clique aqui para adicionar"
                          rows={2}
                          value={draft.descricao || ''}
                          onChange={(e) => set('descricao', e.target.value)}
                          className="min-h-0 border-transparent bg-transparent px-0 shadow-none hover:border-slate-200 focus-visible:border-slate-300 focus-visible:px-3"
                        />
                      </CampoInicial>

                      {TIPOS_ANEXO.map((tipoAnexo) => (
                        <AnexosPorTipo
                          key={tipoAnexo.tipo}
                          rotulo={tipoAnexo.rotulo}
                          aceita={tipoAnexo.aceita}
                          documentos={documents.filter(
                            (d) => (d.tipo || 'outros') === tipoAnexo.tipo,
                          )}
                          enviando={uploading === tipoAnexo.tipo}
                          podeExcluir={podeExcluir}
                          excluindo={deletingAnexo}
                          onEnviar={(files) => upload(files, tipoAnexo.tipo)}
                          onExcluir={(id) => setConfirmExcluirId(id)}
                          onLevarAoMapa={levarArquivoAnexadoAoMapa}
                          levandoAoMapa={levandoAoMapa}
                        />
                      ))}
                      {documents.some((d) => (d.tipo || 'outros') === 'outros') && (
                        <AnexosPorTipo
                          rotulo="Outros anexos"
                          documentos={documents.filter((d) => (d.tipo || 'outros') === 'outros')}
                          enviando={uploading === 'outros'}
                          podeExcluir={podeExcluir}
                          excluindo={deletingAnexo}
                          onEnviar={(files) => upload(files, 'outros')}
                          onExcluir={(id) => setConfirmExcluirId(id)}
                          onLevarAoMapa={levarArquivoAnexadoAoMapa}
                          levandoAoMapa={levandoAoMapa}
                        />
                      )}
                    </div>
                  </div>
                </div>

                {/* COLUNA 2: CAMPOS DA FASE ATUAL (os dados ficam gravados ao trocar de fase) */}
                <div className="scrollbar-filtro border-r bg-slate-50/40 xl:min-h-0 xl:overflow-y-auto">
                  <div className="space-y-4 p-5 md:p-8">
                    <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
                      <span className="text-sm font-semibold text-slate-800">Fase atual</span>
                      <Badge
                        variant="outline"
                        className={
                          isDiscarded
                            ? 'border-red-200 bg-red-50 text-red-700'
                            : 'border-amber-200 bg-amber-50 text-amber-700'
                        }
                      >
                        {draft.fase}
                      </Badge>
                    </div>

                    {draft.fase === 'Recebimento' && (
                      <p className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">
                        Nesta fase, preencha o Formulário Inicial. Os campos de cada etapa aparecem
                        quando o terreno avança.
                      </p>
                    )}
                    {draft.fase === 'Pré-Qualificação' && (
                      <Secao titulo="Pré-Qualificação">
                        <div className="space-y-5 sm:col-span-2">
                          <div className="space-y-2">
                            <RotuloPQ htmlFor="campo-origem-lead">* Origem do Lead</RotuloPQ>
                            <div className="relative">
                              <Select
                                value={draft.origem_lead || ''}
                                onValueChange={(v) => set('origem_lead', v)}
                              >
                                <SelectTrigger
                                  id="campo-origem-lead"
                                  className={cn('h-11', draft.origem_lead && '[&>span]:pr-12')}
                                >
                                  <SelectValue placeholder="Selecione a origem" />
                                </SelectTrigger>
                                <SelectContent>
                                  {opcoesOrigemLead.map((o) => (
                                    <SelectItem key={o} value={o}>
                                      {o}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              {draft.origem_lead && (
                                <button
                                  type="button"
                                  onClick={() => set('origem_lead', '')}
                                  className="absolute right-10 top-1/2 flex h-5 -translate-y-1/2 items-center border-r border-slate-200 pr-2.5 text-slate-500 hover:text-red-600"
                                  title="Limpar origem"
                                  aria-label="Limpar origem do lead"
                                >
                                  <X className="size-4" />
                                </button>
                              )}
                            </div>
                          </div>

                          <EscolhaPQ
                            id="primeira-vez"
                            rotulo="* Primeira vez que o terreno chega para a Blendi?"
                            opcoes={['Sim', 'Não']}
                            valor={draft.primeira_vez}
                            onChange={(v) => set('primeira_vez', v)}
                          />

                          <EscolhaPQ
                            id="cidade-estrategica"
                            rotulo="* CIDADE: está nas cidades listadas no planejamento estratégico?"
                            opcoes={['Sim', 'Não']}
                            valor={draft.cidade_estrategica}
                            onChange={(v) => set('cidade_estrategica', v)}
                          />

                          <div className="space-y-2">
                            <RotuloPQ htmlFor="campo-pq-zoneamento">
                              * Qual é o Zoneamento?
                            </RotuloPQ>
                            <Input
                              id="campo-pq-zoneamento"
                              value={draft.zoneamento || ''}
                              onChange={(e) => set('zoneamento', e.target.value)}
                              autoComplete="off"
                            />
                          </div>

                          <div className="space-y-2">
                            <RotuloPQ htmlFor="campo-pq-pavimentos">
                              * Qual número máximo de Pavimentos?
                            </RotuloPQ>
                            <Input
                              id="campo-pq-pavimentos"
                              value={draft.max_pavimentos || ''}
                              onChange={(e) => set('max_pavimentos', e.target.value)}
                              autoComplete="off"
                            />
                          </div>

                          <TextoPQ
                            id="condicao-comercial"
                            rotulo="CONDIÇÃO: Qual é exatamente a condição comercial sugerida pelo proprietário?"
                            valor={draft.condicao_comercial}
                            onChange={(v) => set('condicao_comercial', v)}
                          />

                          <EscolhaPQ
                            id="area-liquida-minima"
                            rotulo="* ÁREA LÍQUIDA MÍNIMA?"
                            opcoes={['Sim', 'Não']}
                            valor={draft.area_liquida_minima}
                            onChange={(v) => set('area_liquida_minima', v)}
                          />

                          <div className="space-y-2">
                            <RotuloPQ htmlFor="campo-pq-area-liquida">
                              * OBS: QUAL A ÁREA LÍQUIDA?
                            </RotuloPQ>
                            <Input
                              id="campo-pq-area-liquida"
                              value={draft.area_liquida_obs || ''}
                              onChange={(e) => set('area_liquida_obs', e.target.value)}
                              autoComplete="off"
                            />
                          </div>

                          <TextoPQ
                            id="topografia"
                            rotulo="TOPOGRAFIA"
                            valor={draft.topografia}
                            onChange={(v) => set('topografia', v)}
                          />

                          <TextoPQ
                            id="entorno"
                            rotulo="ENTORNO DO TERRENO"
                            ajuda='Utilizar Street View do Google para analisar vizinhança do terreno, possíveis "favelas" ou problemas que inviabilizem o acesso por determinadas ruas.'
                            valor={draft.entorno}
                            onChange={(v) => set('entorno', v)}
                          />

                          <TextoPQ
                            id="infra-nao-incidente"
                            rotulo="INFRA NÃO INCIDENTE"
                            valor={draft.infra_nao_incidente}
                            onChange={(v) => set('infra_nao_incidente', v)}
                          />

                          <div className="space-y-2">
                            <RotuloPQ htmlFor="campo-pq-valor-medio">
                              Valor Médio Apartamentos da Região - IM
                            </RotuloPQ>
                            <Input
                              id="campo-pq-valor-medio"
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
                          </div>

                          <EscolhaPQ
                            id="documentacao-completa"
                            rotulo="DOCUMENTAÇÃO: está completa?"
                            ajuda="Guia Amarela com validade de 3 meses, KMZ, Matrícula (desejável)."
                            opcoes={['Sim', 'Não']}
                            valor={draft.documentacao_completa}
                            onChange={(v) => set('documentacao_completa', v)}
                          />

                          <EscolhaPQ
                            id="qualificacao-resultado"
                            rotulo="* O terreno está"
                            opcoes={['Pré-Qualificado', 'Desqualificado']}
                            valor={draft.qualificacao_resultado}
                            onChange={(v) => set('qualificacao_resultado', v)}
                            vertical
                          />
                        </div>
                      </Secao>
                    )}
                    {draft.fase === 'Qualificação' && (
                      <Secao titulo="Qualificação">
                        <div className="space-y-5 sm:col-span-2">
                          <p className="text-xs font-semibold text-slate-500">
                            Quantidade de Unidades
                          </p>

                          <EscolhaPQ
                            id="doc-completa-qualificacao"
                            rotulo="DOCUMENTAÇÃO ESTÁ COMPLETA"
                            ajuda="Matrícula é documento obrigatório."
                            opcoes={['Sim', 'Não']}
                            rotulos={{ Sim: 'SIM', Não: 'NÃO' }}
                            valor={draft.doc_completa_qualificacao}
                            onChange={(v) => set('doc_completa_qualificacao', v)}
                            vertical
                          />

                          <TextoPQ
                            id="documentacao-observacoes"
                            rotulo="DOCUMENTAÇÃO - OBSERVAÇÕES"
                            valor={draft.documentacao_observacoes}
                            onChange={(v) => set('documentacao_observacoes', v)}
                          />

                          <EscolhaPQ
                            id="viabilidade-preenchida"
                            rotulo="* Viabilidade preenchida?"
                            opcoes={['Sim', 'Não']}
                            rotulos={{ Sim: 'SIM', Não: 'NÃO' }}
                            valor={draft.viabilidade_previa}
                            onChange={(v) => set('viabilidade_previa', v)}
                          />

                          <NumeroPQ
                            id="num-uh"
                            rotulo="* Número de Unidades - Viabilidade"
                            valor={draft.num_uh}
                            onChange={(v) => set('num_uh', v)}
                          />
                          <NumeroPQ
                            id="valor-venda-medio"
                            rotulo="* Valor de Venda Médio (visão Blendi) - Viabilidade"
                            valor={draft.valor_venda_medio_blendi}
                            onChange={(v) => set('valor_venda_medio_blendi', v)}
                          />
                          <NumeroPQ
                            id="custo-obra-m2"
                            rotulo="* Custo de obra/m² - Viabilidade"
                            valor={draft.custo_obra_m2}
                            onChange={(v) => set('custo_obra_m2', v)}
                          />
                          <NumeroPQ
                            id="margem-liquida"
                            rotulo="* Margem líquida - Viabilidade"
                            valor={draft.margem_liquida_percentual}
                            onChange={(v) => set('margem_liquida_percentual', v)}
                          />

                          <AnexosPorTipo
                            rotulo="Copy of Anexos"
                            documentos={documents.filter((d) => d.tipo === 'qualificacao')}
                            enviando={uploading === 'qualificacao'}
                            podeExcluir={podeExcluir}
                            excluindo={deletingAnexo}
                            onEnviar={(files) => upload(files, 'qualificacao')}
                            onExcluir={(id) => setConfirmExcluirId(id)}
                            textoAdicionar="+ Adicionar novos arquivos"
                          />

                          <BlocoInfra infra={draft.infra || {}} onChange={(v) => set('infra', v)} />

                          <EscolhaPQ
                            id="terreno-qualificado"
                            rotulo="* TERRENO ESTÁ QUALIFICADO?"
                            opcoes={['Sim', 'Não']}
                            valor={draft.terreno_qualificado}
                            onChange={(v) => set('terreno_qualificado', v)}
                          />

                          <TextoPQ
                            id="observacoes-terreno"
                            rotulo="Observações sobre o Terreno"
                            valor={draft.observacoes_terreno}
                            onChange={(v) => set('observacoes_terreno', v)}
                          />
                        </div>
                      </Secao>
                    )}
                    {draft.fase === 'Negócio Fechado' && (
                      <Secao titulo="Negócio Fechado">
                        <div className="space-y-5 sm:col-span-2">
                          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                            <p className="text-sm font-semibold text-slate-800">
                              Viabilidade Negócio Fechado
                            </p>
                            <DataPQ
                              id="data-viabilidade-negocio"
                              rotulo="Data da viabilidade"
                              valor={draft.data_viabilidade_negocio}
                              onChange={(v) => set('data_viabilidade_negocio', v)}
                            />
                            <AnexosPorTipo
                              rotulo="Planilha da viabilidade (Excel)"
                              aceita=".xlsx,.xls,.xlsm,.xlsb"
                              documentos={documents.filter((d) => d.tipo === 'viabilidade_negocio')}
                              enviando={uploading === 'viabilidade_negocio'}
                              podeExcluir={podeExcluir}
                              excluindo={deletingAnexo}
                              onEnviar={(files) => upload(files, 'viabilidade_negocio')}
                              onExcluir={(id) => setConfirmExcluirId(id)}
                              textoAdicionar="+ Anexar planilha"
                            />
                          </div>
                          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                            <p className="text-sm font-semibold text-slate-800">
                              Viabilidade Empreendimento
                            </p>
                            <DataPQ
                              id="data-viabilidade-empreendimento"
                              rotulo="Data da viabilidade"
                              valor={draft.data_viabilidade_empreendimento}
                              onChange={(v) => set('data_viabilidade_empreendimento', v)}
                            />
                            <AnexosPorTipo
                              rotulo="Planilha da viabilidade (Excel)"
                              aceita=".xlsx,.xls,.xlsm,.xlsb"
                              documentos={documents.filter(
                                (d) => d.tipo === 'viabilidade_empreendimento',
                              )}
                              enviando={uploading === 'viabilidade_empreendimento'}
                              podeExcluir={podeExcluir}
                              excluindo={deletingAnexo}
                              onEnviar={(files) => upload(files, 'viabilidade_empreendimento')}
                              onExcluir={(id) => setConfirmExcluirId(id)}
                              textoAdicionar="+ Anexar planilha"
                            />
                          </div>
                          <ComparativoViabilidades
                            documentos={documents}
                            dataNegocio={draft.data_viabilidade_negocio}
                            dataEmpreendimento={draft.data_viabilidade_empreendimento}
                          />
                        </div>
                      </Secao>
                    )}
                    {(draft.fase === 'Estudo de Implantação' ||
                      draft.fase === 'Estudo de Massa') && (
                      <Secao titulo="Estudo de Implantação">
                        <div className="space-y-5 sm:col-span-2">
                          <EscolhaPQ
                            id="enviado-estudo"
                            rotulo="Enviado para estudo?"
                            opcoes={['Sim', 'Não']}
                            rotulos={{ Sim: 'SIM', Não: 'NÃO' }}
                            valor={draft.enviado_estudo}
                            onChange={(v) => set('enviado_estudo', v)}
                          />
                          <div className="space-y-2">
                            <RotuloPQ htmlFor="campo-pq-link-trello">
                              * Link Trello - Produto
                            </RotuloPQ>
                            <Input
                              id="campo-pq-link-trello"
                              type="url"
                              placeholder="Digite aqui ..."
                              value={draft.link_trello || ''}
                              onChange={(e) => set('link_trello', e.target.value)}
                              autoComplete="off"
                            />
                          </div>
                          <DataPQ
                            id="data-envio-estudo"
                            rotulo="Data de envio:"
                            valor={draft.data_envio_estudo}
                            onChange={(v) => set('data_envio_estudo', v)}
                          />
                          <div className="space-y-2">
                            <RotuloPQ htmlFor="campo-pq-resumo-estudo">Resumo Estudo</RotuloPQ>
                            <ul className="list-disc space-y-1 pl-5 text-xs text-slate-500">
                              <li>Área do terreno</li>
                              <li>Área útil do terreno</li>
                              <li>Produto</li>
                              <li>Número de unidades</li>
                              <li>Observação</li>
                            </ul>
                            <Textarea
                              id="campo-pq-resumo-estudo"
                              placeholder="Digite aqui ..."
                              rows={3}
                              value={draft.resumo_estudo || ''}
                              onChange={(e) => set('resumo_estudo', e.target.value)}
                            />
                          </div>
                          <DataPQ
                            id="data-entrega-estudo"
                            rotulo="Data de entrega do Estudo"
                            valor={draft.data_entrega_estudo}
                            onChange={(v) => set('data_entrega_estudo', v)}
                          />
                          <NumeroPQ
                            id="num-unidades-estudo"
                            rotulo="* Número de Unidades Estudo - PRODUTO"
                            valor={draft.num_unidades_estudo}
                            onChange={(v) => set('num_unidades_estudo', v)}
                          />
                          <div className="space-y-2">
                            <RotuloPQ htmlFor="campo-pq-tipologia">* TIPOLOGIA</RotuloPQ>
                            <Select
                              value={draft.tipologia || ''}
                              onValueChange={(v) => set('tipologia', v)}
                            >
                              <SelectTrigger id="campo-pq-tipologia">
                                <SelectValue placeholder="Escolha uma opção" />
                              </SelectTrigger>
                              <SelectContent>
                                {opcoesTipologia.length === 0 && (
                                  <p className="px-2 py-1.5 text-xs text-slate-500">
                                    Opções ainda não cadastradas
                                  </p>
                                )}
                                {opcoesTipologia.map((o) => (
                                  <SelectItem key={o} value={o}>
                                    {o}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <RotuloPQ htmlFor="campo-pq-percentual-vagas">
                              Porcentagem de vaga
                            </RotuloPQ>
                            <div className="relative">
                              <Input
                                id="campo-pq-percentual-vagas"
                                type="number"
                                inputMode="decimal"
                                step="any"
                                placeholder="Digite aqui ..."
                                className="pr-9"
                                value={
                                  draft.percentual_vagas_estudo === null ||
                                  draft.percentual_vagas_estudo === undefined
                                    ? ''
                                    : String(draft.percentual_vagas_estudo)
                                }
                                onChange={(e) =>
                                  set(
                                    'percentual_vagas_estudo',
                                    e.target.value === '' ? null : Number(e.target.value),
                                  )
                                }
                              />
                              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
                                %
                              </span>
                            </div>
                          </div>

                          <BlocoInfra infra={draft.infra || {}} onChange={(v) => set('infra', v)} />

                          <div className="space-y-2">
                            <RotuloPQ htmlFor="campo-pq-motivo-descarte-estudo">
                              Motivo de Descarte - Estudo de Implantação
                            </RotuloPQ>
                            <Input
                              id="campo-pq-motivo-descarte-estudo"
                              placeholder="Digite aqui ..."
                              value={draft.motivo_descarte_estudo || ''}
                              onChange={(e) => set('motivo_descarte_estudo', e.target.value)}
                              autoComplete="off"
                            />
                          </div>
                        </div>
                      </Secao>
                    )}
                    {draft.fase === 'Proposta' && (
                      <Secao titulo="Desenvolvimento de Proposta">
                        <div className="space-y-5 sm:col-span-2">
                          <DataPQ
                            id="data-envio-proposta"
                            rotulo="* Data de Envio Proposta"
                            valor={draft.data_envio_proposta}
                            onChange={(v) => set('data_envio_proposta', v)}
                          />
                          <NumeroPQ
                            id="ticket-medio-proprietario"
                            rotulo="Ticket Médio - Visão proprietário"
                            valor={draft.ticket_medio_proprietario}
                            onChange={(v) => set('ticket_medio_proprietario', v)}
                          />
                          <NumeroPQ
                            id="ticket-medio-blendi"
                            rotulo="* Ticket Médio - Visão Blendi"
                            valor={draft.ticket_medio_blendi}
                            onChange={(v) => set('ticket_medio_blendi', v)}
                          />
                          <MultiplaPQ
                            id="formato-pagamento"
                            rotulo="* Proposta"
                            opcoes={FORMATOS_PAGAMENTO_PROPOSTA}
                            rotulos={{
                              Física: 'Permuta Física',
                              Financeira: 'Permuta Financeira',
                              Torna: 'Torna',
                            }}
                            selecionados={formatosPagamento}
                            onChange={(v) => set('formato_pagamento', v)}
                          />
                          <NumeroPQ
                            id="percentual-liquido-vgv"
                            rotulo="* Proposta - % líquido do VGV"
                            valor={draft.percentual_liquido_vgv_proposta}
                            onChange={(v) => set('percentual_liquido_vgv_proposta', v)}
                          />
                          <NumeroPQ
                            id="valor-proposta"
                            rotulo="* Proposta - R$ Total."
                            valor={draft.valor_proposta}
                            onChange={(v) => set('valor_proposta', v)}
                          />
                          <NumeroPQ
                            id="vgv-total-blendi"
                            rotulo="VGV Total - Visão Blendi"
                            valor={draft.vgv_empreendimento_blendi}
                            onChange={(v) => set('vgv_empreendimento_blendi', v)}
                          />
                          <PercentualPQ
                            id="custo-terreno-vgv"
                            rotulo="Custo do terreno X VGV"
                            valor={draft.custo_terreno_vgv_proposta}
                            onChange={(v) => set('custo_terreno_vgv_proposta', v ?? undefined)}
                          />
                          <NumeroPQ
                            id="margem-liquida-proposta"
                            rotulo="* Margem Líquida - %"
                            valor={draft.margem_liquida_proposta}
                            onChange={(v) => set('margem_liquida_proposta', v)}
                          />
                          <TextoPQ
                            id="observacoes-proposta"
                            rotulo="Observações sobre o Desenvolvimento de Proposta"
                            valor={draft.observacoes_proposta}
                            onChange={(v) => set('observacoes_proposta', v)}
                          />
                          <DataPQ
                            id="solicitacao-viabilidades"
                            rotulo="Solicitação Viabilidades (Copel e Sanepar)"
                            valor={draft.data_solicitacao_viabilidade_concessionarias}
                            onChange={(v) => set('data_solicitacao_viabilidade_concessionarias', v)}
                          />
                          <EscolhaPQ
                            id="proposta-aceita"
                            rotulo="* Proposta Aceita?"
                            opcoes={['Sim', 'Não']}
                            valor={draft.proposta_aceita}
                            onChange={(v) => set('proposta_aceita', v)}
                            vertical
                          />
                        </div>
                      </Secao>
                    )}
                    {draft.fase === 'Contrato' && (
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
                    )}
                    {isDiscarded && (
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
                    )}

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

                {/* COLUNA 3: COMENTÁRIOS + HISTÓRICO */}
                <div className="scrollbar-filtro bg-slate-50/60 xl:min-h-0 xl:overflow-y-auto">
                  <div className="space-y-6 p-5 md:p-6">
                    {FASES_COM_PROPOSTAS.includes(draft.fase) && (
                      <>
                        <PropostasRealizadas
                          terreno={draft}
                          podeRegistrar={draft.fase === 'Proposta'}
                          podeExcluir={podeExcluir}
                        />
                        <Separator />
                      </>
                    )}
                    <MercadoDaCidade
                      terreno={{ id: draft.id, endereco: draft.endereco, cidade: draft.cidade }}
                    />
                    {(draft.cidade || draft.endereco) && <Separator />}
                    <section>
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
                            <p className="whitespace-pre-wrap text-sm text-slate-700">
                              {c.conteudo}
                            </p>
                          </div>
                        ))}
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
                              {h.observacao && (
                                <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-amber-700">
                                  <AlertTriangle className="size-3.5 shrink-0" />
                                  {h.observacao}
                                </p>
                              )}
                              <p className="text-[10px] text-slate-400">
                                <span className="font-medium text-slate-500">
                                  {h.expand?.alterado_por?.name ||
                                    (h.alterado_por ? 'Usuário' : 'Autor não registrado')}
                                </span>
                                {' · '}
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
