import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  RefreshCw,
  Building2,
  Globe,
  Compass,
  Layers,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  Sparkles,
  MapPin,
  CircleDollarSign,
  Ruler,
  Calendar,
  X,
  Info,
  CheckCircle2,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn, formatCurrencyBRL } from '@/lib/utils'
import type { Terreno } from '@/types/terreno'
import { isFaseDescarte } from '@/types/terreno'
import type { TerrenoProspectado } from '@/services/prospeccao'
import type { TerrenoProspeccaoAtiva } from '@/types/prospeccao-ativa'

export type FrenteFiltroReciclados = 'todas' | 'pipeline' | 'web' | 'ativa'

export interface OndeEstaoTerrenosRecicladosProps {
  terrenosPipeline: Terreno[]
  terrenosProspeccaoWeb: TerrenoProspectado[]
  terrenosProspeccaoAtiva: TerrenoProspeccaoAtiva[]
  filterPeriodo?: string
  selectedMes?: string
  selectedAno?: string
  cidadeFiltro?: string
  frenteTrabalhoFiltro?: FrenteFiltroReciclados
  onSelectTerrenoPipeline?: (terreno: Terreno) => void
}

export type EtapaRecicladoKey =
  | 'na_reciclagem'
  | 'recebimento'
  | 'qualificado'
  | 'estudo'
  | 'proposta'
  | 'contrato'
  | 'descarte'

export interface ItemRecicladoUnificado {
  uid: string // ID do registro real na frente onde está agora
  idOriginal: string
  titulo: string
  cidade: string
  estado: string
  preco: number
  area_m2: number
  faseAtual: string
  etapaKey: EtapaRecicladoKey
  etapaNome: string
  frenteOrigemAtual: 'pipeline' | 'web' | 'ativa'
  frenteNome: string
  cicloReciclagem: number
  dataRef?: string
  motivoDescarte?: string
  rawPipeline?: Terreno
  rawProspeccaoAtiva?: TerrenoProspeccaoAtiva
  rawProspeccaoWeb?: TerrenoProspectado
  naReciclagemAgora: boolean
}

export interface SegmentoDef {
  key: EtapaRecicladoKey
  label: string
  descricao: string
  corBarra: string
  corBg: string
  corBorda: string
  corBadge: string
  corTexto: string
}

export const SEGMENTOS_CONFIG: SegmentoDef[] = [
  {
    key: 'na_reciclagem',
    label: 'Na Reciclagem',
    descricao: 'Terrenos que estão atualmente aguardando reativação ou qualificação na Reciclagem',
    corBarra: '#047857', // emerald-700
    corBg: 'bg-emerald-700',
    corBorda: 'border-emerald-600',
    corBadge: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    corTexto: 'text-emerald-900',
  },
  {
    key: 'recebimento',
    label: 'Recebimento',
    descricao: 'Porta de entrada do Pipeline ou disponíveis na Prospecção',
    corBarra: '#0284c7', // sky-600
    corBg: 'bg-sky-600',
    corBorda: 'border-sky-500',
    corBadge: 'bg-sky-100 text-sky-900 border-sky-300',
    corTexto: 'text-sky-900',
  },
  {
    key: 'qualificado',
    label: 'Qualificado / Qualificação',
    descricao: 'Aprovados na pré-qualificação, vocação confirmada ou qualificados da reciclagem',
    corBarra: '#7c3aed', // violet-600
    corBg: 'bg-violet-600',
    corBorda: 'border-violet-500',
    corBadge: 'bg-violet-100 text-violet-900 border-violet-300',
    corTexto: 'text-violet-900',
  },
  {
    key: 'estudo',
    label: 'Estudo de Implantação',
    descricao: 'Em elaboração de estudo de massa, viabilidade técnica e tipologia',
    corBarra: '#0891b2', // cyan-600
    corBg: 'bg-cyan-600',
    corBorda: 'border-cyan-500',
    corBadge: 'bg-cyan-100 text-cyan-900 border-cyan-300',
    corTexto: 'text-cyan-900',
  },
  {
    key: 'proposta',
    label: 'Proposta Comercial',
    descricao: 'Proposta apresentada, valores e formatos de permuta em negociação',
    corBarra: '#ea580c', // orange-600
    corBg: 'bg-orange-600',
    corBorda: 'border-orange-500',
    corBadge: 'bg-orange-100 text-orange-900 border-orange-300',
    corTexto: 'text-orange-900',
  },
  {
    key: 'contrato',
    label: 'Contrato / Negócio Fechado',
    descricao: 'Minutas jurídicas, garantias ou contratos assinados',
    corBarra: '#0d9488', // teal-600
    corBg: 'bg-teal-600',
    corBorda: 'border-teal-500',
    corBadge: 'bg-teal-100 text-teal-900 border-teal-300',
    corTexto: 'text-teal-900',
  },
  {
    key: 'descarte',
    label: 'Descarte',
    descricao: 'Descartados após reativação (com lastro mantido)',
    corBarra: '#e11d48', // rose-600
    corBg: 'bg-rose-600',
    corBorda: 'border-rose-500',
    corBadge: 'bg-rose-100 text-rose-900 border-rose-300',
    corTexto: 'text-rose-900',
  },
]

export function OndeEstaoTerrenosReciclados({
  terrenosPipeline,
  terrenosProspeccaoWeb,
  terrenosProspeccaoAtiva,
  filterPeriodo = 'todos',
  selectedMes = 'all',
  selectedAno = 'all',
  cidadeFiltro = 'all',
  frenteTrabalhoFiltro = 'todas',
  onSelectTerrenoPipeline,
}: OndeEstaoTerrenosRecicladosProps) {
  const navigate = useNavigate()

  // Filtro interno de frente (pode sobrescrever ou seguir o recebido do pai)
  const [frenteAtiva, setFrenteAtiva] = useState<FrenteFiltroReciclados>(frenteTrabalhoFiltro)
  const [segmentoSelecionadoKey, setSegmentoSelecionadoKey] = useState<EtapaRecicladoKey | null>(
    null,
  )
  const [dialogAberto, setDialogAberto] = useState(false)

  // Atualiza frente ativa se o pai mudar
  useMemo(() => {
    if (frenteTrabalhoFiltro) {
      setFrenteAtiva(frenteTrabalhoFiltro)
    }
  }, [frenteTrabalhoFiltro])

  // Helper de filtragem de data e cidade
  const passaFiltrosGlobais = (dataStr?: string | null, cidadeStr?: string | null): boolean => {
    // 1. Período rápido (7, 30, 90 dias)
    if (filterPeriodo && filterPeriodo !== 'todos') {
      const dias = Number(filterPeriodo)
      if (dias > 0 && dataStr) {
        const diff = Date.now() - new Date(dataStr).getTime()
        if (diff > dias * 86400000) return false
      }
    }

    // 2. Mês e Ano
    if (selectedAno !== 'all' || selectedMes !== 'all') {
      if (!dataStr) return false
      const d = new Date(dataStr)
      if (isNaN(d.getTime())) return false

      const ano = d.getFullYear().toString()
      const mesNum = (d.getMonth() + 1).toString().padStart(2, '0')

      if (selectedAno !== 'all' && ano !== selectedAno) return false
      if (selectedMes !== 'all' && mesNum !== selectedMes) return false
    }

    // 3. Cidade
    if (cidadeFiltro && cidadeFiltro !== 'all') {
      const cid = (cidadeStr || '').trim().toLowerCase()
      const alvo = cidadeFiltro.trim().toLowerCase()
      if (!cid.includes(alvo) && !alvo.includes(cid)) return false
    }

    return true
  }

  // Mapa de terrenos do Pipeline por ID
  const pipelineById = useMemo(() => {
    const map = new Map<string, Terreno>()
    terrenosPipeline.forEach((t) => map.set(t.id, t))
    return map
  }, [terrenosPipeline])

  // Mapeia onde o terreno do pipeline está hoje
  const classificarEtapaPipeline = (t: Terreno): { key: EtapaRecicladoKey; nome: string } => {
    // Se está na reciclagem agora
    if (t.reciclado && !t.descartado_definitivo) {
      return { key: 'na_reciclagem', nome: 'Na Reciclagem' }
    }

    const f = (t.fase || '').trim()

    // Se é descarte
    if (isFaseDescarte(f)) {
      return { key: 'descarte', nome: f }
    }

    if (f === 'Contrato' || f === 'Negócio Fechado') {
      return { key: 'contrato', nome: f }
    }
    if (f === 'Proposta') {
      return { key: 'proposta', nome: 'Proposta' }
    }
    if (f === 'Estudo de Implantação' || f === 'Estudo de Massa') {
      return { key: 'estudo', nome: f }
    }
    if (f === 'Qualificação' || f === 'Pré-Qualificação') {
      return { key: 'qualificado', nome: f }
    }
    if (f === 'Recebimento') {
      return { key: 'recebimento', nome: 'Recebimento' }
    }

    return { key: 'qualificado', nome: f || 'Qualificação' }
  }

  // 1. Processamento e Deduplicação estrita de todos os terrenos com lastro de reciclagem
  const todosRecicladosUnificados = useMemo<ItemRecicladoUnificado[]>(() => {
    // Mapa para deduplicar estritamente por ID (se promovido, prevalece o Pipeline onde ele está agora)
    const mapa = new Map<string, ItemRecicladoUnificado>()

    // A) TERRENOS DO PIPELINE com lastro de reciclagem (passou_reciclagem com ciclos >= 1 OU reciclado=true)
    terrenosPipeline.forEach((t) => {
      const passou = Boolean(t.passou_reciclagem) && (t.ciclo_reciclagem || 0) >= 1
      const naReciclagem = Boolean(t.reciclado) && !t.descartado_definitivo

      if (!passou && !naReciclagem) return

      const dataRef = t.recuperado_em || t.reciclado_em || t.data_descarte || t.created
      if (!passaFiltrosGlobais(dataRef, t.cidade)) return

      const { key, nome } = classificarEtapaPipeline(t)

      // Identifica frente de origem original se foi promovido de outra frente
      const origLead = (t.origem_lead || '').trim().toLowerCase()
      let frenteNome = 'Pipeline Principal'
      let frenteOrigem: 'pipeline' | 'web' | 'ativa' = 'pipeline'

      if (origLead.includes('prospecção ativa') || origLead.includes('prospeccao ativa')) {
        frenteNome = 'Prospecção Ativa → Pipeline'
        frenteOrigem = 'pipeline' // Está fisicamente no Pipeline agora
      } else if (origLead.includes('prospecção web') || origLead.includes('prospeccao web')) {
        frenteNome = 'Prospecção Web → Pipeline'
        frenteOrigem = 'pipeline' // Está fisicamente no Pipeline agora
      }

      mapa.set(t.id, {
        uid: t.id,
        idOriginal: t.id,
        titulo: t.titulo,
        cidade: t.cidade || 'Não informada',
        estado: t.estado || 'PR',
        preco: Number(t.preco || 0),
        area_m2: Number(t.area_m2 || 0),
        faseAtual: nome,
        etapaKey: key,
        etapaNome: nome,
        frenteOrigemAtual: frenteOrigem,
        frenteNome,
        cicloReciclagem: t.ciclo_reciclagem || (passou ? 1 : 0),
        dataRef,
        motivoDescarte:
          t.motivo_descarte ||
          t.motivo_descarte_qualificacao ||
          t.motivo_descarte_estudo ||
          t.motivo_descarte_proposta ||
          t.motivo_descarte_contrato,
        rawPipeline: t,
        naReciclagemAgora: naReciclagem,
      })
    })

    // B) TERRENOS DA PROSPECÇÃO ATIVA
    terrenosProspeccaoAtiva.forEach((pa) => {
      const passou = Boolean(pa.passou_reciclagem) && (pa.ciclo_reciclagem || 0) >= 1
      const naReciclagem = Boolean(pa.reciclado) && !pa.descartado_definitivo

      if (!passou && !naReciclagem) return

      // Se foi promovido para o Pipeline e o registro do Pipeline já existe no mapa,
      // ele conta uma vez só na frente Pipeline onde está agora!
      if (pa.promovido_pipeline_id && mapa.has(pa.promovido_pipeline_id)) {
        return
      }

      // Se tem promovido_pipeline_id e existe no banco de terrenos, adiciona com os dados do Pipeline
      if (pa.promovido_pipeline_id) {
        const pip = pipelineById.get(pa.promovido_pipeline_id)
        if (pip) {
          const dataRef =
            pip.recuperado_em || pip.reciclado_em || pip.data_descarte || pip.created || pa.created
          if (!passaFiltrosGlobais(dataRef, pip.cidade || pa.municipio)) return

          const { key, nome } = classificarEtapaPipeline(pip)
          mapa.set(pip.id, {
            uid: pip.id,
            idOriginal: pa.id,
            titulo: pip.titulo,
            cidade: pip.cidade || pa.municipio || 'Não informada',
            estado: pip.estado || 'PR',
            preco: Number(pip.preco || pa.valor_terreno || 0),
            area_m2: Number(pip.area_m2 || pa.area_m2 || 0),
            faseAtual: nome,
            etapaKey: key,
            etapaNome: nome,
            frenteOrigemAtual: 'pipeline',
            frenteNome: 'Prospecção Ativa → Pipeline',
            cicloReciclagem: pip.ciclo_reciclagem || pa.ciclo_reciclagem || 1,
            dataRef,
            motivoDescarte: pip.motivo_descarte || pa.motivo_descarte,
            rawPipeline: pip,
            rawProspeccaoAtiva: pa,
            naReciclagemAgora: Boolean(pip.reciclado),
          })
          return
        }
      }

      // Se ainda está na Prospecção Ativa
      const dataRef = pa.recuperado_em || pa.reciclado_em || pa.descartado_em || pa.created
      if (!passaFiltrosGlobais(dataRef, pa.municipio)) return

      let etapaKey: EtapaRecicladoKey = 'recebimento'
      let etapaNome: string = pa.fase

      if (naReciclagem) {
        etapaKey = 'na_reciclagem'
        etapaNome = 'Na Reciclagem'
      } else if (pa.fase === 'Descartado' || (pa.fase as string) === 'Descarte (Enviado)') {
        etapaKey = 'descarte'
        etapaNome = 'Descarte (Enviado)'
      } else if (pa.fase === 'Qualificado') {
        etapaKey = 'qualificado'
        etapaNome = 'Qualificado'
      } else {
        // 'Terreno Mapeado', 'Enviado - Parceiro', 'Em Retorno', etc.
        etapaKey = 'recebimento'
        etapaNome = pa.fase
      }

      mapa.set(`pa_${pa.id}`, {
        uid: pa.id,
        idOriginal: pa.id,
        titulo: pa.titulo,
        cidade: pa.municipio || 'Não informada',
        estado: 'PR',
        preco: Number(pa.valor_terreno || 0),
        area_m2: Number(pa.area_m2 || 0),
        faseAtual: String(etapaNome),
        etapaKey,
        etapaNome: String(etapaNome),
        frenteOrigemAtual: 'ativa',
        frenteNome: 'Prospecção Ativa',
        cicloReciclagem: pa.ciclo_reciclagem || (passou ? 1 : 0),
        dataRef,
        motivoDescarte: pa.motivo_descarte,
        rawProspeccaoAtiva: pa,
        naReciclagemAgora: naReciclagem,
      })
    })

    // C) TERRENOS DA PROSPECÇÃO WEB
    terrenosProspeccaoWeb.forEach((pw) => {
      const passou = Boolean(pw.passou_reciclagem) && (pw.ciclo_reciclagem || 0) >= 1
      const naReciclagem = Boolean(pw.reciclado) && !pw.descartado_definitivo

      if (!passou && !naReciclagem) return

      // Se foi promovido para o Pipeline e o registro do Pipeline já existe no mapa,
      // ele conta uma vez só na frente Pipeline onde está agora!
      if (pw.promovido_terreno_id && mapa.has(pw.promovido_terreno_id)) {
        return
      }

      if (pw.promovido_terreno_id) {
        const pip = pipelineById.get(pw.promovido_terreno_id)
        if (pip) {
          const dataRef =
            pip.recuperado_em || pip.reciclado_em || pip.data_descarte || pip.created || pw.created
          if (!passaFiltrosGlobais(dataRef, pip.cidade || pw.cidade)) return

          const { key, nome } = classificarEtapaPipeline(pip)
          mapa.set(pip.id, {
            uid: pip.id,
            idOriginal: pw.id,
            titulo: pip.titulo,
            cidade: pip.cidade || pw.cidade || 'Não informada',
            estado: pip.estado || pw.estado || 'PR',
            preco: Number(pip.preco || pw.preco || 0),
            area_m2: Number(pip.area_m2 || pw.area_m2 || 0),
            faseAtual: nome,
            etapaKey: key,
            etapaNome: nome,
            frenteOrigemAtual: 'pipeline',
            frenteNome: 'Prospecção Web → Pipeline',
            cicloReciclagem: pip.ciclo_reciclagem || pw.ciclo_reciclagem || 1,
            dataRef,
            motivoDescarte: pip.motivo_descarte || pw.motivo_descarte,
            rawPipeline: pip,
            rawProspeccaoWeb: pw,
            naReciclagemAgora: Boolean(pip.reciclado),
          })
          return
        }
      }

      // Se ainda está na Prospecção Web
      const dataRef = pw.recuperado_em || pw.reciclado_em || pw.descartado_em || pw.created
      if (!passaFiltrosGlobais(dataRef, pw.cidade)) return

      let etapaKey: EtapaRecicladoKey = 'recebimento'
      let etapaNome = 'Vitrine Disponível'

      if (naReciclagem) {
        etapaKey = 'na_reciclagem'
        etapaNome = 'Na Reciclagem'
      } else if (pw.status === 'descartado') {
        etapaKey = 'descarte'
        etapaNome = 'Descartado na Web'
      } else if (pw.status === 'promovido') {
        etapaKey = 'qualificado'
        etapaNome = 'Promovido'
      }

      mapa.set(`pw_${pw.id}`, {
        uid: pw.id,
        idOriginal: pw.id,
        titulo: pw.titulo,
        cidade: pw.cidade || 'Não informada',
        estado: pw.estado || 'PR',
        preco: Number(pw.preco || 0),
        area_m2: Number(pw.area_m2 || 0),
        faseAtual: etapaNome,
        etapaKey,
        etapaNome,
        frenteOrigemAtual: 'web',
        frenteNome: 'Prospecção Web',
        cicloReciclagem: pw.ciclo_reciclagem || (passou ? 1 : 0),
        dataRef,
        motivoDescarte: pw.motivo_descarte,
        rawProspeccaoWeb: pw,
        naReciclagemAgora: naReciclagem,
      })
    })

    return Array.from(mapa.values())
  }, [
    terrenosPipeline,
    terrenosProspeccaoAtiva,
    terrenosProspeccaoWeb,
    pipelineById,
    filterPeriodo,
    selectedMes,
    selectedAno,
    cidadeFiltro,
  ])

  // 2. Filtra por Frente de Trabalho quando ativo
  const recicladosFiltrados = useMemo(() => {
    if (frenteAtiva === 'todas') return todosRecicladosUnificados
    return todosRecicladosUnificados.filter((item) => {
      if (frenteAtiva === 'pipeline') return item.frenteOrigemAtual === 'pipeline'
      if (frenteAtiva === 'web') return item.frenteOrigemAtual === 'web'
      if (frenteAtiva === 'ativa') return item.frenteOrigemAtual === 'ativa'
      return true
    })
  }, [todosRecicladosUnificados, frenteAtiva])

  const totalGeral = recicladosFiltrados.length

  // 3. Agrupamento por etapa/segmento
  const dadosSegmentos = useMemo(() => {
    return SEGMENTOS_CONFIG.map((seg) => {
      const itens = recicladosFiltrados.filter((it) => it.etapaKey === seg.key)
      const count = itens.length
      const percent = totalGeral > 0 ? Math.round((count / totalGeral) * 100) : 0
      const valorTotal = itens.reduce((acc, it) => acc + (it.preco || 0), 0)

      return {
        ...seg,
        count,
        percent,
        valorTotal,
        itens,
      }
    })
  }, [recicladosFiltrados, totalGeral])

  // Segmentos com pelo menos 1 terreno para desenhar a barra
  const segmentosComItens = useMemo(() => {
    return dadosSegmentos.filter((s) => s.count > 0)
  }, [dadosSegmentos])

  // Segmento selecionado para a lista do modal
  const segmentoModal = dadosSegmentos.find((s) => s.key === segmentoSelecionadoKey)

  // Ação: Abrir lista de terrenos ao clicar no segmento da barra ou da legenda
  const handleAbrirSegmento = (key: EtapaRecicladoKey) => {
    setSegmentoSelecionadoKey(key)
    setDialogAberto(true)
  }

  // Ação: Ao clicar em um terreno da lista, navegar direto ao card dele com highlight e sheet
  const handleNavegarParaCard = (item: ItemRecicladoUnificado) => {
    setDialogAberto(false)

    // Se estiver no Pipeline
    if (item.frenteOrigemAtual === 'pipeline' || item.rawPipeline) {
      navigate(`/?destaque=${item.uid}&sheet=1`)
      if (onSelectTerrenoPipeline && item.rawPipeline) {
        onSelectTerrenoPipeline(item.rawPipeline)
      }
      return
    }

    // Se estiver na Prospecção Ativa
    if (item.frenteOrigemAtual === 'ativa' || item.rawProspeccaoAtiva) {
      navigate(`/prospeccao-ativa?destaque=${item.uid}&sheet=1`)
      return
    }

    // Se estiver na Prospecção Web
    if (item.frenteOrigemAtual === 'web' || item.rawProspeccaoWeb) {
      navigate(`/prospeccao-web?destaque=${item.uid}&sheet=1`)
      return
    }

    // Fallback para Pipeline
    navigate(`/?destaque=${item.uid}&sheet=1`)
  }

  // Contagem específica dos que ainda estão NA Reciclagem agora
  const totalNaReciclagemAgora = useMemo(() => {
    return recicladosFiltrados.filter((it) => it.naReciclagemAgora).length
  }, [recicladosFiltrados])

  // Contagem dos recuperados que já voltaram para a esteira ativa
  const totalNaEsteira = totalGeral - totalNaReciclagemAgora

  return (
    <Card className="border-emerald-200/90 bg-gradient-to-b from-white via-emerald-50/10 to-slate-50/30 shadow-xs overflow-hidden">
      <CardHeader className="border-b border-emerald-100/70 pb-4 bg-white/95 space-y-4">
        {/* Topo do Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-emerald-800 text-white shadow-xs">
              <RefreshCw className="size-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-xl font-bold text-emerald-950">
                  Onde estão os terrenos reciclados
                </CardTitle>
                <Badge className="bg-emerald-100 text-emerald-900 border-emerald-300 font-semibold px-2 py-0.5 text-xs hover:bg-emerald-100">
                  Ciclos ≥ 1
                </Badge>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-emerald-800 text-white font-bold px-2.5 py-1 text-xs shadow-2xs">
              {totalGeral} {totalGeral === 1 ? 'terreno reciclado' : 'terrenos reciclados'}
            </Badge>

            {totalNaReciclagemAgora > 0 && (
              <Badge
                variant="outline"
                className="bg-emerald-50 text-emerald-900 border-emerald-300 font-semibold px-2 py-1 text-xs"
              >
                Na Reciclagem: {totalNaReciclagemAgora}
              </Badge>
            )}
          </div>
        </div>

        {/* Descrição */}
        <CardDescription className="text-xs text-slate-600 leading-relaxed max-w-4xl">
          Distribuição atual na esteira dos terrenos que passaram pela Reciclagem (lastro permanente
          com ciclos ≥ 1), contabilizados{' '}
          <strong className="text-slate-900 font-semibold">
            uma única vez por identificador único (ID)
          </strong>{' '}
          na frente onde estão agora. Clique em qualquer segmento ou legenda para abrir a lista e
          navegar direto ao card com destaque e sheet.
        </CardDescription>

        {/* Linha de Seletor de Frente de Trabalho */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Layers className="size-4 text-emerald-700" />
              Frente de trabalho:
            </span>
            <span className="text-xs text-slate-400 hidden sm:inline">
              (filtra a distribuição dos reciclados)
            </span>
          </div>

          <div className="w-full sm:w-80">
            <Select
              value={frenteAtiva}
              onValueChange={(v) => setFrenteAtiva(v as FrenteFiltroReciclados)}
            >
              <SelectTrigger
                aria-label="Filtrar frente de trabalho dos reciclados"
                className="w-full h-9 bg-white border-slate-200 text-xs font-medium shadow-2xs hover:border-emerald-300 focus:ring-emerald-600"
              >
                <SelectValue placeholder="Selecione a frente" />
              </SelectTrigger>
              <SelectContent align="end" className="text-xs">
                <SelectItem value="todas">
                  <div className="flex items-center justify-between gap-3 w-full">
                    <span className="flex items-center gap-2 font-medium">
                      <Sparkles className="size-3.5 text-emerald-700" />
                      Todas as frentes
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                      {todosRecicladosUnificados.length}
                    </span>
                  </div>
                </SelectItem>
                <SelectItem value="pipeline">
                  <div className="flex items-center justify-between gap-3 w-full">
                    <span className="flex items-center gap-2 font-medium">
                      <Building2 className="size-3.5 text-blue-700" />
                      Pipeline
                    </span>
                    <span className="text-[11px] font-semibold text-blue-800 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                      {
                        todosRecicladosUnificados.filter(
                          (it) => it.frenteOrigemAtual === 'pipeline',
                        ).length
                      }
                    </span>
                  </div>
                </SelectItem>
                <SelectItem value="web">
                  <div className="flex items-center justify-between gap-3 w-full">
                    <span className="flex items-center gap-2 font-medium">
                      <Globe className="size-3.5 text-amber-700" />
                      Prospecção Web
                    </span>
                    <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                      {
                        todosRecicladosUnificados.filter((it) => it.frenteOrigemAtual === 'web')
                          .length
                      }
                    </span>
                  </div>
                </SelectItem>
                <SelectItem value="ativa">
                  <div className="flex items-center justify-between gap-3 w-full">
                    <span className="flex items-center gap-2 font-medium">
                      <Compass className="size-3.5 text-purple-700" />
                      Prospecção Ativa
                    </span>
                    <span className="text-[11px] font-semibold text-purple-800 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200">
                      {
                        todosRecicladosUnificados.filter((it) => it.frenteOrigemAtual === 'ativa')
                          .length
                      }
                    </span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Resumo Rápido */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
          <div className="rounded-lg bg-emerald-50/70 p-2.5 border border-emerald-100">
            <span className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wide">
              Total com Lastro
            </span>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-emerald-950">{totalGeral}</span>
              <span className="text-xs text-slate-500">terrenos</span>
            </div>
          </div>

          <div className="rounded-lg bg-emerald-100/60 p-2.5 border border-emerald-200">
            <span className="text-[11px] font-semibold text-emerald-900 uppercase tracking-wide">
              Ainda na Reciclagem
            </span>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-emerald-950">{totalNaReciclagemAgora}</span>
              <span className="text-xs text-emerald-700 font-semibold">
                ({totalGeral > 0 ? Math.round((totalNaReciclagemAgora / totalGeral) * 100) : 0}%)
              </span>
            </div>
          </div>

          <div className="rounded-lg bg-violet-50/70 p-2.5 border border-violet-100">
            <span className="text-[11px] font-semibold text-violet-900 uppercase tracking-wide">
              Recuperados na Esteira
            </span>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-violet-950">{totalNaEsteira}</span>
              <span className="text-xs text-violet-700 font-semibold">
                ({totalGeral > 0 ? Math.round((totalNaEsteira / totalGeral) * 100) : 0}%)
              </span>
            </div>
          </div>

          <div className="rounded-lg bg-teal-50/70 p-2.5 border border-teal-100">
            <span className="text-[11px] font-semibold text-teal-900 uppercase tracking-wide">
              Volume Financeiro
            </span>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-base sm:text-lg font-bold text-teal-950 truncate">
                {formatCurrencyBRL(recicladosFiltrados.reduce((a, b) => a + (b.preco || 0), 0))}
              </span>
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4 md:p-6 space-y-6">
        {totalGeral === 0 ? (
          <div className="flex h-36 flex-col items-center justify-center rounded-xl border-2 border-dashed border-emerald-200 bg-white/60 p-4 text-center">
            <RefreshCw className="size-6 text-emerald-600 mb-2 opacity-60" />
            <p className="text-sm font-semibold text-slate-700">
              Nenhum terreno reciclado com os filtros aplicados
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Altere o período, a cidade ou a frente de trabalho selecionada para visualizar a
              distribuição.
            </p>
          </div>
        ) : (
          <>
            {/* 1. BARRA HORIZONTAL SEGMENTADA (BARRAS EMPILHADAS NO PADRÃO VISUAL DO APP) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="size-3.5 text-emerald-700" />
                  Distribuição proporcional por etapa atual
                </span>
                <span className="text-slate-400 font-normal">
                  Clique em um segmento para listar os terrenos
                </span>
              </div>

              {/* Barra Empilhada */}
              <div className="relative flex h-11 w-full overflow-hidden rounded-xl border border-slate-200/80 bg-slate-100 p-1 shadow-inner gap-1">
                {segmentosComItens.map((seg) => {
                  const widthPct = Math.max(3, (seg.count / totalGeral) * 100)

                  return (
                    <button
                      key={seg.key}
                      type="button"
                      onClick={() => handleAbrirSegmento(seg.key)}
                      style={{ width: `${widthPct}%` }}
                      className={cn(
                        'group relative flex h-full items-center justify-center rounded-lg text-white font-bold transition-all duration-300 hover:brightness-110 hover:scale-y-105 hover:z-10 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-1',
                        seg.corBg,
                      )}
                      title={`${seg.label}: ${seg.count} terrenos (${seg.percent}%) — clique para ver`}
                    >
                      {/* Texto no segmento se couber */}
                      {widthPct >= 10 && (
                        <span className="truncate px-2 text-xs tracking-tight drop-shadow-xs">
                          {seg.count}{' '}
                          <span className="font-normal opacity-90 text-[10px]">
                            ({seg.percent}%)
                          </span>
                        </span>
                      )}

                      {/* Tooltip hover */}
                      <span className="pointer-events-none absolute -top-8 z-30 hidden rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-white shadow-md group-hover:block whitespace-nowrap">
                        {seg.label}: {seg.count} ({seg.percent}%)
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 2. LEGENDA COM CORES, CONTAGEM E % POR ETAPA (CLICÁVEL) */}
            <div className="space-y-2 pt-1">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                Legenda interativa por etapa:
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                {dadosSegmentos.map((seg) => {
                  const isZero = seg.count === 0

                  return (
                    <div
                      key={seg.key}
                      onClick={() => {
                        if (!isZero) handleAbrirSegmento(seg.key)
                      }}
                      className={cn(
                        'flex items-center justify-between p-2.5 rounded-xl border transition-all text-xs select-none',
                        isZero
                          ? 'border-slate-200/60 bg-slate-50/50 opacity-45 cursor-not-allowed'
                          : 'border-slate-200 bg-white hover:border-emerald-300 hover:shadow-xs hover:bg-emerald-50/20 cursor-pointer',
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="size-3 shrink-0 rounded-full shadow-2xs"
                          style={{ backgroundColor: seg.corBarra }}
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate" title={seg.label}>
                            {seg.label}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate hidden sm:block">
                            {seg.descricao}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 ml-2">
                        <Badge
                          variant="outline"
                          className={cn('text-[11px] font-bold border px-1.5 py-0.5', seg.corBadge)}
                        >
                          {seg.count}
                        </Badge>
                        <span className="text-[11px] font-semibold text-slate-500 w-9 text-right">
                          {seg.percent}%
                        </span>
                        {!isZero && <ChevronRight className="size-3.5 text-slate-400 shrink-0" />}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Banner explicativo de navegação e deduplicação */}
            <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3 text-xs text-slate-600 flex items-start gap-2.5">
              <Info className="size-4 text-emerald-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-emerald-950">
                  Rastreabilidade e Navegação Direta:
                </p>
                <p className="leading-relaxed">
                  • <strong>Sem duplicidades:</strong> Terrenos promovidos de outras frentes (ex.:
                  Prospecção Ativa ou Web) para o Pipeline contam estritamente uma única vez na
                  etapa do Pipeline em que estão agora.
                </p>
                <p className="leading-relaxed">
                  • <strong>Acesso imediato:</strong> Ao clicar em qualquer terreno da lista, o
                  sistema navega diretamente até o Kanban correspondente (Pipeline, Prospecção Ativa
                  ou Prospecção Web), aplica um destaque com pulso visual no card e abre o detalhe
                  lateral (sheet).
                </p>
              </div>
            </div>
          </>
        )}
      </CardContent>

      {/* 3. DIALOG COM LISTA DOS TERRENOS DA ETAPA SELECIONADA */}
      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          {segmentoModal && (
            <>
              <DialogHeader className="border-b pb-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="size-3.5 rounded-full"
                      style={{ backgroundColor: segmentoModal.corBarra }}
                    />
                    <DialogTitle className="text-base font-bold text-slate-900">
                      Terrenos em: {segmentoModal.label} ({segmentoModal.count})
                    </DialogTitle>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn('text-xs font-bold border', segmentoModal.corBadge)}
                  >
                    {segmentoModal.percent}% do total reciclado
                  </Badge>
                </div>
                <DialogDescription className="text-xs text-slate-500 pt-1">
                  {segmentoModal.descricao}. Clique em um terreno para navegar ao Kanban correto com
                  destaque visual e abrir a ficha técnica.
                </DialogDescription>
              </DialogHeader>

              <div className="py-2 space-y-2.5">
                {segmentoModal.itens.length === 0 ? (
                  <p className="text-xs text-slate-400 py-8 text-center">
                    Nenhum terreno encontrado nesta etapa.
                  </p>
                ) : (
                  segmentoModal.itens.map((item) => {
                    const isNaReciclagem = item.naReciclagemAgora
                    return (
                      <div
                        key={item.uid}
                        onClick={() => handleNavegarParaCard(item)}
                        className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-white hover:border-emerald-400 hover:bg-emerald-50/20 hover:shadow-xs transition-all cursor-pointer"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-slate-900 group-hover:text-emerald-800 transition-colors">
                              {item.titulo}
                            </span>
                            <Badge
                              className={cn(
                                'h-5 border-0 text-[10px] font-semibold',
                                item.frenteOrigemAtual === 'pipeline'
                                  ? 'bg-blue-100 text-blue-800'
                                  : item.frenteOrigemAtual === 'ativa'
                                    ? 'bg-purple-100 text-purple-800'
                                    : 'bg-amber-100 text-amber-800',
                              )}
                            >
                              {item.frenteNome}
                            </Badge>
                            {item.cicloReciclagem > 0 && (
                              <Badge
                                variant="outline"
                                className="h-5 border-emerald-300 bg-emerald-50 text-emerald-800 text-[10px] font-semibold gap-1"
                              >
                                <RefreshCw className="size-2.5 text-emerald-700" />
                                {item.cicloReciclagem}º ciclo
                              </Badge>
                            )}
                            {isNaReciclagem && (
                              <Badge className="h-5 bg-emerald-700 text-white text-[10px] font-bold">
                                Na Reciclagem
                              </Badge>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                            <span className="flex items-center gap-1">
                              <MapPin className="size-3 text-slate-400" />
                              {item.cidade}/{item.estado}
                            </span>
                            {item.area_m2 > 0 && (
                              <span className="flex items-center gap-1">
                                <Ruler className="size-3 text-slate-400" />
                                {item.area_m2.toLocaleString('pt-BR')} m²
                              </span>
                            )}
                            {item.preco > 0 && (
                              <span className="flex items-center gap-1 font-semibold text-slate-800">
                                <CircleDollarSign className="size-3 text-emerald-600" />
                                {formatCurrencyBRL(item.preco)}
                              </span>
                            )}
                          </div>

                          {item.motivoDescarte && (
                            <p className="text-[11px] text-slate-500 italic line-clamp-1">
                              Motivo anterior: {item.motivoDescarte}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            size="sm"
                            className="h-8 text-xs font-semibold bg-emerald-800 hover:bg-emerald-900 text-white gap-1.5 shadow-2xs group-hover:scale-102 transition-all"
                          >
                            <span>Ver Card</span>
                            <ArrowRight className="size-3" />
                          </Button>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  )
}
