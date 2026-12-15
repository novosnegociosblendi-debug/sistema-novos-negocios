import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  BarChart3,
  Clock3,
  Download,
  Percent,
  PieChart,
  Settings,
  SlidersHorizontal,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import TerrenoSheet from '@/components/TerrenoSheet'
import TerrenoProspeccaoDialog from '@/components/TerrenoProspeccaoDialog'
import PipefyImporter from '@/components/PipefyImporter'
import { FunilProspeccaoAtiva } from '@/components/FunilProspeccaoAtiva'
import { OndeEstaoTerrenosReciclados } from '@/components/OndeEstaoTerrenosReciclados'
import { PainelGerencial } from '@/components/PainelGerencial'
import { RelatorioProspeccaoWeb } from '@/components/RelatorioProspeccaoWeb'
import {
  listarTerrenos,
  listarTodosHistoricosFases,
  observarHistoricoFases,
  observarTerrenos,
} from '@/services/terrenos'
import {
  listarTerrenosProspectados,
  observarTerrenosProspeccao,
  type TerrenoProspectado,
} from '@/services/prospeccao'
import {
  listarTerrenosProspeccaoAtiva,
  observarTerrenosProspeccaoAtiva,
} from '@/services/prospeccao-ativa'
import type { TerrenoProspeccaoAtiva } from '@/types/prospeccao-ativa'
import {
  FASES_ATIVAS,
  FASES_DESCARTE,
  SUBCOLUNAS_DESCARTE,
  isFaseDescarte,
  type HistoricoFase,
  type Terreno,
} from '@/types/terreno'
import {
  construirMapaUltimaMovimentacao,
  extrairAnosDisponiveis,
  matchPipelinePhaseCards,
  terrenoPertenceAoPeriodo,
  terrenoPertenceAosAnosMeses,
} from '@/lib/pipelineRelatorio'
import { formatCurrencyBRL } from '@/lib/utils'
import { UploadCloud, FileSpreadsheet, RefreshCw } from 'lucide-react'
import { FiltroAnoMesMultiplo } from '@/components/FiltroAnoMesMultiplo'

const money = {
  format: (val: number | string | null | undefined) => formatCurrencyBRL(val),
}

export default function Operations({ page }: { page: 'relatorios' | 'banco' | 'configuracoes' }) {
  const [terrenos, setTerrenos] = useState<Terreno[]>([])
  const [historicos, setHistoricos] = useState<HistoricoFase[]>([])
  const [query, setQuery] = useState('')
  const [filterTipo, setFilterTipo] = useState<'todos' | 'ativos' | 'descartados'>('todos')
  const [filterPeriodo, setFilterPeriodo] = useState('todos')
  const [selectedMes, setSelectedMes] = useState('all')
  const [selectedAno, setSelectedAno] = useState('all')
  const [selectedAnosMulti, setSelectedAnosMulti] = useState<string[]>([])
  const [selectedMesesMulti, setSelectedMesesMulti] = useState<string[]>([])
  const [selectedTerreno, setSelectedTerreno] = useState<Terreno | null>(null)
  const [selectedTerrenoAtiva, setSelectedTerrenoAtiva] = useState<TerrenoProspeccaoAtiva | null>(
    null,
  )
  const [importModalOpen, setImportModalOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [terrenosProspectados, setTerrenosProspectados] = useState<TerrenoProspectado[]>([])
  const [terrenosAtiva, setTerrenosAtiva] = useState<TerrenoProspeccaoAtiva[]>([])
  const [abaRelatorios, setAbaRelatorios] = useState<'pipeline' | 'prospeccao'>('pipeline')
  const [cidadeFiltroRelatorio, setCidadeFiltroRelatorio] = useState<string>('all')

  const carregarDados = () => {
    setLoading(true)
    Promise.all([
      listarTerrenos().catch((err) => {
        console.warn('[Operations] falha ao listar terrenos:', err)
        return [] as Terreno[]
      }),
      listarTodosHistoricosFases().catch((err) => {
        console.warn('[Operations] falha ao listar históricos:', err)
        return [] as HistoricoFase[]
      }),
      listarTerrenosProspectados().catch(() => [] as TerrenoProspectado[]),
      listarTerrenosProspeccaoAtiva().catch(() => [] as TerrenoProspeccaoAtiva[]),
    ])
      .then(([dadosTerrenos, dadosHistoricos, dadosProspectados, dadosAtiva]) => {
        setTerrenos(dadosTerrenos)
        setHistoricos(dadosHistoricos)
        setTerrenosProspectados(dadosProspectados)
        setTerrenosAtiva(dadosAtiva)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    // Carregamento inicial fresco direto do banco
    carregarDados()

    // Assinatura realtime pontual para Terrenos: atualiza apenas o registro modificado em memória
    const unsubTerrenos = observarTerrenos((event) => {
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

    // Assinatura realtime pontual para Historico de Fases
    const unsubHistoricos = observarHistoricoFases((event) => {
      if (!event || !event.record) return
      const { action, record } = event
      setHistoricos((prev) => {
        if (action === 'delete') {
          return prev.filter((h) => h.id !== record.id)
        }
        if (action === 'create') {
          if (prev.some((h) => h.id === record.id)) {
            return prev.map((h) => (h.id === record.id ? record : h))
          }
          return [...prev, record]
        }
        if (action === 'update') {
          return prev.map((h) => (h.id === record.id ? record : h))
        }
        return prev
      })
    })

    const unsubWeb = observarTerrenosProspeccao(() => {
      listarTerrenosProspectados()
        .then((dados) => setTerrenosProspectados(dados))
        .catch(() => {})
    })
    const unsubAtiva = observarTerrenosProspeccaoAtiva(() => {
      listarTerrenosProspeccaoAtiva()
        .then((dados) => setTerrenosAtiva(dados))
        .catch(() => {})
    })
    return () => {
      unsubTerrenos()
      unsubHistoricos()
      unsubWeb()
      unsubAtiva()
    }
  }, [])

  // Mapa de última movimentação pré-computado por terreno (performance O(1) na filtragem)
  const mapaUltimaMovimentacao = useMemo(() => {
    return construirMapaUltimaMovimentacao(historicos)
  }, [historicos])

  // Lista de anos disponíveis extraídos dinamicamente dos terrenos
  const anosDisponiveis = useMemo(() => {
    return extrairAnosDisponiveis(terrenos, mapaUltimaMovimentacao)
  }, [terrenos, mapaUltimaMovimentacao])

  // Filtragem com período (dias ou mês/ano) consistente com o Pipeline e Kanban
  const filteredTerrenos = useMemo(() => {
    return terrenos.filter((item) => {
      // 1. Filtro rápido de dias (7, 30, 90)
      const since =
        filterPeriodo === '7' ? 7 : filterPeriodo === '30' ? 30 : filterPeriodo === '90' ? 90 : 0
      const dateRef = item.data_descarte || item.descartado_em || item.created
      const periodMatch = !since || Date.now() - new Date(dateRef).getTime() <= since * 86400000
      if (!periodMatch) return false

      // 2. Filtro de Mês e Ano consistente (com tratamento para ano_fechamento em Negócio Fechado)
      return terrenoPertenceAoPeriodo(item, selectedAno, selectedMes)
    })
  }, [filterPeriodo, selectedMes, selectedAno, terrenos])

  // Terrenos aplicados aos cards do Pipeline com suporte a múltipla seleção por Ano e Mês:
  // Nova regra: a data de referência é a data da ÚLTIMA movimentação em historico_fases
  // (registro mais recente daquele terreno). Se nunca foi movido, usa a própria data de criação (created) como fallback.
  // Nada marcado = sem filtro (mostra tudo, baseado em filteredTerrenos).
  const terrenosCardsPipeline = useMemo(() => {
    if (selectedAnosMulti.length === 0 && selectedMesesMulti.length === 0) {
      return filteredTerrenos
    }
    return filteredTerrenos.filter((item) =>
      terrenoPertenceAosAnosMeses(
        item,
        selectedAnosMulti,
        selectedMesesMulti,
        mapaUltimaMovimentacao,
      ),
    )
  }, [filteredTerrenos, selectedAnosMulti, selectedMesesMulti, mapaUltimaMovimentacao])

  const ativas = useMemo(
    () =>
      terrenosCardsPipeline.filter(
        (item) => !isFaseDescarte(item.fase) && item.qualificacao_resultado !== 'Desqualificado',
      ),
    [terrenosCardsPipeline],
  )
  const descartadas = useMemo(
    () =>
      terrenosCardsPipeline.filter(
        (item) => isFaseDescarte(item.fase) || item.qualificacao_resultado === 'Desqualificado',
      ),
    [terrenosCardsPipeline],
  )

  // Indicadores de Descarte por Etapa (consistentes com as subcolunas do Kanban)
  const descPreQualificacao = useMemo(
    () => matchPipelinePhaseCards('Descarte Pré-Qualificação', terrenosCardsPipeline),
    [terrenosCardsPipeline],
  )

  const descQualificacao = useMemo(
    () => matchPipelinePhaseCards('Descarte Qualificação', terrenosCardsPipeline),
    [terrenosCardsPipeline],
  )

  const descEstudo = useMemo(
    () => matchPipelinePhaseCards('Descarte Estudo de Implantação', terrenosCardsPipeline),
    [terrenosCardsPipeline],
  )

  const descProposta = useMemo(
    () => matchPipelinePhaseCards('Descarte em Proposta', terrenosCardsPipeline),
    [terrenosCardsPipeline],
  )

  const descContrato = useMemo(
    () => matchPipelinePhaseCards('Descarte Contrato', terrenosCardsPipeline),
    [terrenosCardsPipeline],
  )

  // Percentuais de Descarte (calculados sobre o total de descartes ou base do pipeline)
  const totalBase = terrenosCardsPipeline.length || 1
  const pctDescPreQualificacao = Math.round((descPreQualificacao.length / totalBase) * 100)
  const pctDescQualificacao = Math.round((descQualificacao.length / totalBase) * 100)
  const pctDescEstudo = Math.round((descEstudo.length / totalBase) * 100)
  const pctDescProposta = Math.round((descProposta.length / totalBase) * 100)
  const pctDescContrato = Math.round((descContrato.length / totalBase) * 100)

  // Principais Motivos de Descarte Agrupados
  const motivosRanking = useMemo(() => {
    const counts: Record<string, number> = {}
    descartadas.forEach((t) => {
      const motivo =
        t.motivo_descarte ||
        t.motivo_descarte_qualificacao ||
        t.motivo_descarte_proposta ||
        t.motivo_descarte_estudo ||
        t.motivo_descarte_contrato ||
        'Não informado'
      counts[motivo] = (counts[motivo] || 0) + 1
    })
    return Object.entries(counts)
      .map(([motivo, qtd]) => ({
        motivo,
        qtd,
        pct: Math.round((qtd / (descartadas.length || 1)) * 100),
      }))
      .sort((a, b) => b.qtd - a.qtd)
  }, [descartadas])

  // Linhas para o Banco de Terrenos
  const rows = useMemo(
    () =>
      terrenos.filter((item) => {
        const textMatch =
          `${item.titulo} ${item.cidade} ${item.corretor_nome} ${item.fase} ${item.motivo_descarte || ''} ${item.motivo_descarte_qualificacao || ''} ${item.motivo_descarte_proposta || ''}`
            .toLowerCase()
            .includes(query.toLowerCase())

        const tipoMatch =
          filterTipo === 'todos'
            ? true
            : filterTipo === 'ativos'
              ? !isFaseDescarte(item.fase)
              : isFaseDescarte(item.fase)

        return textMatch && tipoMatch
      }),
    [filterTipo, query, terrenos],
  )

  const exportCSV = () => {
    const headers = [
      'ID',
      'Terreno',
      'Status',
      'Fase Atual',
      'Etapa Origem Descarte',
      'Motivo Descarte',
      'Data Descarte',
      'Cidade',
      'Estado',
      'Corretor',
      'Área m2',
      'Valor R$',
    ]
    const csvRows = [headers.join(';')]

    rows.forEach((r) => {
      const isDesc = isFaseDescarte(r.fase)
      const motivo =
        r.motivo_descarte ||
        r.motivo_descarte_qualificacao ||
        r.motivo_descarte_proposta ||
        r.motivo_descarte_estudo ||
        r.motivo_descarte_contrato ||
        ''
      const dataDesc = r.data_descarte || r.descartado_em || ''
      csvRows.push(
        [
          r.id,
          `"${r.titulo.replace(/"/g, '""')}"`,
          isDesc ? 'Descartado' : 'Ativo',
          `"${r.fase}"`,
          `"${r.fase_origem_descarte || (isDesc ? r.fase : '')}"`,
          `"${motivo.replace(/"/g, '""')}"`,
          dataDesc ? new Date(dataDesc).toLocaleDateString('pt-BR') : '',
          `"${r.cidade || ''}"`,
          `"${r.estado || ''}"`,
          `"${r.corretor_nome || ''}"`,
          r.area_m2 || 0,
          r.preco || 0,
        ].join(';'),
      )
    })

    const blob = new Blob(['\ufeff' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `terrenos-funil-${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  if (page === 'configuracoes')
    return (
      <div className="mx-auto max-w-5xl p-5 md:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-950">Preferências do workspace</h1>
            <p className="mt-1 text-sm text-slate-500">
              Personalize o fluxo de novos negócios da equipe, regras de automação e importação de
              dados.
            </p>
          </div>

          <Button
            onClick={() => setImportModalOpen(true)}
            className="bg-[#5DB334] hover:bg-[#4E9D2A] text-white font-medium shadow-xs"
          >
            <FileSpreadsheet className="mr-2 size-4" /> Importar Planilha Pipefy
          </Button>
        </div>

        {/* Card em Destaque: Importação Pipefy */}
        <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-white shadow-xs">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="grid size-12 place-items-center rounded-xl bg-emerald-100 text-emerald-800 shadow-xs">
                <UploadCloud className="size-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-lg text-emerald-950">
                    Importação e Sincronização Pipefy
                  </CardTitle>
                  <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                    Disponível
                  </Badge>
                </div>
                <CardDescription className="text-slate-600 mt-0.5">
                  Carregue relatórios exportados do Pipefy (.xlsx / .xls) diretamente no seu
                  navegador.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-slate-600 leading-relaxed">
              O importador inteligente lê automaticamente todas as colunas de cadastro, contato de
              corretores, dimensões de terreno, propostas comerciais, motivos de descarte por etapa
              e constrói o histórico de movimentação no PocketBase com total autonomia.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button
                onClick={() => setImportModalOpen(true)}
                className="bg-[#5DB334] hover:bg-[#4E9D2A] text-white"
              >
                <FileSpreadsheet className="mr-2 size-4" /> Carregar Arquivo Excel
              </Button>
              <Button
                variant="outline"
                onClick={carregarDados}
                disabled={loading}
                className="bg-white hover:bg-slate-50 text-slate-700"
              >
                <RefreshCw className={`mr-2 size-4 ${loading ? 'animate-spin' : ''}`} /> Atualizar
                Base ({terrenos.length} registros)
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-5 md:grid-cols-2">
          {[
            [
              'Pipeline e Funil de Descarte',
              '5 etapas principais com 4 áreas específicas de descarte por etapa.',
              SlidersHorizontal,
            ],
            [
              'Automação de Desqualificação',
              'Qualificação, Estudo, Proposta e Contrato com motivos específicos e movimentação automática.',
              AlertTriangle,
            ],
            [
              'Histórico e Preservação de Dados',
              'Oportunidades descartadas mantêm 100% dos dados, arquivos e histórico de fases.',
              Clock3,
            ],
            [
              'Integrações e Inteligência Artificial',
              'PocketBase backend e Analista de Terrenos AI conectados.',
              Settings,
            ],
          ].map(([title, text, Icon]) => (
            <Card key={String(title)}>
              <CardHeader>
                <div className="mb-2 grid size-10 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
                  <Icon className="size-5" />
                </div>
                <CardTitle className="text-base">{String(title)}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-slate-500">{String(text)}</p>
                <Button variant="outline" className="mt-5">
                  Gerenciar
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        <TerrenoSheet
          terreno={selectedTerreno}
          open={Boolean(selectedTerreno)}
          onOpenChange={(v) => {
            if (!v) setSelectedTerreno(null)
          }}
          onUpdated={(updated) => {
            setSelectedTerreno(updated)
            setTerrenos((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
          }}
        />

        <PipefyImporter
          open={importModalOpen}
          onOpenChange={setImportModalOpen}
          onImportSuccess={carregarDados}
        />

        <TerrenoProspeccaoDialog
          terreno={selectedTerrenoAtiva}
          open={Boolean(selectedTerrenoAtiva)}
          onOpenChange={(v) => {
            if (!v) setSelectedTerrenoAtiva(null)
          }}
          onMoverFase={async (terrenoAtualizado, novaFase, extras) => {
            setTerrenosAtiva((prev) =>
              prev.map((t) =>
                t.id === terrenoAtualizado.id ? { ...t, fase: novaFase, ...extras } : t,
              ),
            )
            setSelectedTerrenoAtiva((prev) =>
              prev && prev.id === terrenoAtualizado.id
                ? { ...prev, fase: novaFase, ...extras }
                : prev,
            )
          }}
          onSalvarEdicao={(atualizado) => {
            setSelectedTerrenoAtiva(atualizado)
            setTerrenosAtiva((prev) => prev.map((t) => (t.id === atualizado.id ? atualizado : t)))
          }}
          onExcluir={async (id) => {
            setTerrenosAtiva((prev) => prev.filter((t) => t.id !== id))
            setSelectedTerrenoAtiva(null)
          }}
        />
      </div>
    )

  if (page === 'relatorios')
    return (
      <div className="flex flex-col min-h-[calc(100vh-4rem)]">
        {/* Faixa superior verde claro com título, abas e ações */}
        <div className="border-b border-[#D8ECCE] bg-[#F1F8EC] px-4 py-4 md:px-8 shrink-0">
          <div className="mx-auto max-w-7xl space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-bold text-slate-950">Relatórios & Inteligência</h1>
                  <Badge className="bg-white text-[#2E5E1D] border-[#CBE9B6] font-semibold shadow-2xs">
                    Gestão de Terrenos
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  Painéis gerenciais integrados de pipeline, funis de conversão e inteligência de
                  prospecção web.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setImportModalOpen(true)}
                  className="bg-white hover:bg-[#F2F9ED] border-[#CBE9B6] text-[#2E5E1D] font-medium"
                >
                  <FileSpreadsheet className="mr-1.5 size-3.5 text-[#5DB334]" /> Importar Pipefy
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={exportCSV}
                  className="bg-white hover:bg-slate-50 border-slate-300 text-slate-700 font-medium"
                >
                  <Download className="mr-2 size-4" /> Exportar dados
                </Button>
              </div>
            </div>

            {/* SELETOR DE RELATÓRIO: PIPELINE PRINCIPAL vs PROSPECÇÃO WEB */}
            <div className="flex items-center justify-between border-t border-[#D8ECCE]/70 pt-3">
              <Tabs
                value={abaRelatorios}
                onValueChange={(v) => setAbaRelatorios(v as 'pipeline' | 'prospeccao')}
                className="w-full sm:w-auto"
              >
                <TabsList className="bg-white border border-[#D8ECCE] p-1 h-10 shadow-2xs">
                  <TabsTrigger
                    value="pipeline"
                    className="text-xs sm:text-sm font-semibold px-4 data-[state=active]:bg-[#5DB334] data-[state=active]:text-white"
                  >
                    <BarChart3 className="size-4 mr-2" />
                    Pipeline & Painel Gerencial
                  </TabsTrigger>
                  <TabsTrigger
                    value="prospeccao"
                    className="text-xs sm:text-sm font-semibold px-4 data-[state=active]:bg-emerald-800 data-[state=active]:text-white"
                  >
                    <UploadCloud className="size-4 mr-2 rotate-180" />
                    Prospecção Web ({terrenosProspectados.length})
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              <span className="hidden sm:inline-block text-xs text-slate-600">
                {abaRelatorios === 'pipeline'
                  ? `${terrenos.length} terrenos no pipeline`
                  : `${terrenosProspectados.length} terrenos prospectados`}
              </span>
            </div>
          </div>
        </div>

        <div className="p-5 md:p-8 max-w-7xl mx-auto space-y-7 flex-1 w-full">
          {abaRelatorios === 'prospeccao' ? (
            <RelatorioProspeccaoWeb
              terrenos={terrenosProspectados}
              onAtualizar={carregarDados}
              loading={loading}
            />
          ) : (
            <>
              {/* 1. BLOCO PIPELINE: PAINEL GERENCIAL (DISTRIBUIÇÃO POR FASES, FUNIL DE TERRENOS E COMPARATIVO) */}
              <PainelGerencial
                terrenos={terrenos}
                historicos={historicos}
                selectedAno={selectedAno}
                setSelectedAno={setSelectedAno}
                selectedMes={selectedMes}
                setSelectedMes={setSelectedMes}
                onSelectTerreno={(terreno) => setSelectedTerreno(terreno)}
              />

              {/* CONTROLE DE FILTRO MÚLTIPLO POR ANO E MÊS (APLICADO AOS CARDS DO PIPELINE) */}
              <FiltroAnoMesMultiplo
                anosDisponiveis={anosDisponiveis}
                selectedAnos={selectedAnosMulti}
                onAnosChange={setSelectedAnosMulti}
                selectedMeses={selectedMesesMulti}
                onMesesChange={setSelectedMesesMulti}
                totalRegistrosFiltrados={terrenosCardsPipeline.length}
                totalRegistrosBase={filteredTerrenos.length}
              />

              {/* CARDS DO PIPELINE:
                1. % de Descarte por Etapa do Funil
                2. Principais Motivos */}
              <div className="grid gap-5 lg:grid-cols-3">
                {/* % de Descarte por Etapa do Funil */}
                <Card className="lg:col-span-2">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-base flex items-center gap-2">
                          <Percent className="size-4 text-red-600" />% de Descarte por Etapa do
                          Funil
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Percentual e quantidade de terrenos descartados em cada fase de decisão
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4 pt-2">
                    {/* Descarte Pré-Qualificação */}
                    <div>
                      <div className="mb-1.5 flex justify-between text-sm">
                        <span className="font-medium text-slate-800 flex items-center gap-1.5">
                          <span className="size-2 rounded-full bg-rose-500" />
                          Descarte Pré-Qualificação
                        </span>
                        <span className="font-semibold text-slate-900">
                          {descPreQualificacao.length} ({pctDescPreQualificacao}%)
                        </span>
                      </div>
                      <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-rose-600 transition-all duration-500"
                          style={{ width: `${Math.max(2, pctDescPreQualificacao)}%` }}
                        />
                      </div>
                    </div>

                    {/* Descarte Qualificação */}
                    <div>
                      <div className="mb-1.5 flex justify-between text-sm">
                        <span className="font-medium text-slate-800 flex items-center gap-1.5">
                          <span className="size-2 rounded-full bg-violet-500" />
                          Descarte Qualificação
                        </span>
                        <span className="font-semibold text-slate-900">
                          {descQualificacao.length} ({pctDescQualificacao}%)
                        </span>
                      </div>
                      <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-violet-600 transition-all duration-500"
                          style={{ width: `${Math.max(2, pctDescQualificacao)}%` }}
                        />
                      </div>
                    </div>

                    {/* Descarte Estudo de Implantação */}
                    <div>
                      <div className="mb-1.5 flex justify-between text-sm">
                        <span className="font-medium text-slate-800 flex items-center gap-1.5">
                          <span className="size-2 rounded-full bg-cyan-600" />
                          Descarte Estudo de Implantação
                        </span>
                        <span className="font-semibold text-slate-900">
                          {descEstudo.length} ({pctDescEstudo}%)
                        </span>
                      </div>
                      <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-cyan-600 transition-all duration-500"
                          style={{ width: `${Math.max(2, pctDescEstudo)}%` }}
                        />
                      </div>
                    </div>

                    {/* Descarte Proposta */}
                    <div>
                      <div className="mb-1.5 flex justify-between text-sm">
                        <span className="font-medium text-slate-800 flex items-center gap-1.5">
                          <span className="size-2 rounded-full bg-orange-500" />
                          Descarte em Proposta
                        </span>
                        <span className="font-semibold text-slate-900">
                          {descProposta.length} ({pctDescProposta}%)
                        </span>
                      </div>
                      <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-orange-500 transition-all duration-500"
                          style={{ width: `${Math.max(2, pctDescProposta)}%` }}
                        />
                      </div>
                    </div>

                    {/* Descarte Contrato */}
                    <div>
                      <div className="mb-1.5 flex justify-between text-sm">
                        <span className="font-medium text-slate-800 flex items-center gap-1.5">
                          <span className="size-2 rounded-full bg-indigo-600" />
                          Descarte Contrato
                        </span>
                        <span className="font-semibold text-slate-900">
                          {descContrato.length} ({pctDescContrato}%)
                        </span>
                      </div>
                      <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                          style={{ width: `${Math.max(2, pctDescContrato)}%` }}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Principais Motivos de Descarte */}
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <PieChart className="size-4 text-red-600" />
                      Principais Motivos
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Razões mais recorrentes de reprovação
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 pt-2">
                    {motivosRanking.length ? (
                      motivosRanking.slice(0, 6).map((item, index) => (
                        <div
                          key={item.motivo}
                          className="flex items-center justify-between text-xs"
                        >
                          <span
                            className="truncate pr-2 text-slate-700 font-medium max-w-[200px]"
                            title={item.motivo}
                          >
                            {index + 1}. {item.motivo}
                          </span>
                          <Badge
                            variant="outline"
                            className="shrink-0 bg-red-50 text-red-700 border-red-200"
                          >
                            {item.qtd} ({item.pct}%)
                          </Badge>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-400 py-6 text-center">
                        Nenhum descarte registrado ainda.
                      </p>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Distribuição Geral por Fase */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Distribuição detalhada de todas as fases
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-6 md:grid-cols-2">
                  <div className="space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                      Fases Ativas ({ativas.length})
                    </p>
                    {FASES_ATIVAS.map((fase) => {
                      const count = matchPipelinePhaseCards(fase, terrenosCardsPipeline).length
                      const width = terrenosCardsPipeline.length
                        ? Math.max(3, (count / terrenosCardsPipeline.length) * 100)
                        : 0
                      return (
                        <div key={fase}>
                          <div className="mb-1 flex justify-between text-xs">
                            <span className="text-slate-700">{fase}</span>
                            <span className="font-semibold text-slate-900">{count}</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-emerald-600"
                              style={{ width: `${width}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  <div className="space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-rose-700">
                      Subcolunas de Descarte ({descartadas.length})
                    </p>
                    {SUBCOLUNAS_DESCARTE.map((subcol) => {
                      const count = matchPipelinePhaseCards(subcol, terrenosCardsPipeline).length
                      const width = terrenosCardsPipeline.length
                        ? Math.max(3, (count / terrenosCardsPipeline.length) * 100)
                        : 0
                      return (
                        <div key={subcol}>
                          <div className="mb-1 flex justify-between text-xs">
                            <span className="text-slate-700">{subcol}</span>
                            <span className="font-semibold text-rose-700">{count}</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-rose-50">
                            <div
                              className="h-full rounded-full bg-rose-500"
                              style={{ width: `${width}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* 2. BLOCO PROSPECÇÃO ATIVA: CARD "FUNIL PROSPECÇÃO" (MÉTRICAS + DEGRAUS CUMULATIVOS) */}
              <FunilProspeccaoAtiva
                terrenos={terrenosAtiva}
                onSelectTerreno={(terreno) => setSelectedTerrenoAtiva(terreno)}
              />

              {/* ONDE ESTÃO OS TERRENOS RECICLADOS (NOVO COMPONENTE COM BARRA HORIZONTAL SEGMENTADA E NAVEGAÇÃO DIRETA) */}
              <OndeEstaoTerrenosReciclados
                terrenosPipeline={terrenos}
                terrenosProspeccaoWeb={terrenosProspectados}
                terrenosProspeccaoAtiva={terrenosAtiva}
                filterPeriodo={filterPeriodo}
                selectedMes={selectedMes}
                selectedAno={selectedAno}
                cidadeFiltro={cidadeFiltroRelatorio}
                onSelectTerrenoPipeline={(terreno) => setSelectedTerreno(terreno)}
              />
            </>
          )}

          <PipefyImporter
            open={importModalOpen}
            onOpenChange={setImportModalOpen}
            onImportSuccess={carregarDados}
          />

          <TerrenoProspeccaoDialog
            terreno={selectedTerrenoAtiva}
            open={Boolean(selectedTerrenoAtiva)}
            onOpenChange={(v) => {
              if (!v) setSelectedTerrenoAtiva(null)
            }}
            onMoverFase={async (terrenoAtualizado, novaFase, extras) => {
              setTerrenosAtiva((prev) =>
                prev.map((t) =>
                  t.id === terrenoAtualizado.id ? { ...t, fase: novaFase, ...extras } : t,
                ),
              )
              setSelectedTerrenoAtiva((prev) =>
                prev && prev.id === terrenoAtualizado.id
                  ? { ...prev, fase: novaFase, ...extras }
                  : prev,
              )
            }}
            onSalvarEdicao={(atualizado) => {
              setSelectedTerrenoAtiva(atualizado)
              setTerrenosAtiva((prev) => prev.map((t) => (t.id === atualizado.id ? atualizado : t)))
            }}
            onExcluir={async (id) => {
              setTerrenosAtiva((prev) => prev.filter((t) => t.id !== id))
              setSelectedTerrenoAtiva(null)
            }}
          />
        </div>
      </div>
    )

  // BANCO DE TERRENOS
  return (
    <div className="flex flex-col min-h-[calc(100vh-4rem)]">
      {/* Faixa superior verde claro com filtros e ações */}
      <div className="border-b border-[#D8ECCE] bg-[#F1F8EC] px-4 py-4 md:px-8 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-950">Banco de Terrenos</h1>
            <p className="mt-1 text-sm text-slate-600">
              Base completa de oportunidades ativas e descartadas com histórico preservado.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Tabs
              value={filterTipo}
              onValueChange={(v) => setFilterTipo(v as 'todos' | 'ativos' | 'descartados')}
            >
              <TabsList className="h-9 bg-white border border-[#D8ECCE] p-1 shadow-2xs">
                <TabsTrigger value="todos" className="text-xs">
                  Todos ({terrenos.length})
                </TabsTrigger>
                <TabsTrigger value="ativos" className="text-xs text-emerald-800">
                  Ativos ({terrenos.filter((t) => !isFaseDescarte(t.fase)).length})
                </TabsTrigger>
                <TabsTrigger value="descartados" className="text-xs text-red-700">
                  Descartados ({terrenos.filter((t) => isFaseDescarte(t.fase)).length})
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <Input
              className="w-full bg-white sm:w-64 h-9 text-xs border-[#D8ECCE]"
              placeholder="Buscar por nome, corretor, motivo..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />

            <Button
              size="sm"
              onClick={() => setImportModalOpen(true)}
              className="bg-[#5DB334] hover:bg-[#4E9D2A] text-white font-medium text-xs h-9 shadow-2xs"
            >
              <FileSpreadsheet className="mr-1.5 size-3.5" /> Importar Pipefy
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={exportCSV}
              className="bg-white hover:bg-slate-50 border-slate-300 text-slate-700 text-xs h-9"
            >
              <Download className="mr-1.5 size-3.5" /> CSV
            </Button>
          </div>
        </div>
      </div>

      <div className="p-5 md:p-8 space-y-5 flex-1">
        <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 whitespace-nowrap">Terreno</th>
                  <th className="px-5 py-3 whitespace-nowrap">Status</th>
                  <th className="px-5 py-3 whitespace-nowrap">Fase / Destino</th>
                  <th className="px-5 py-3 whitespace-nowrap">Motivo do Descarte</th>
                  <th className="px-5 py-3 whitespace-nowrap">Data do Descarte</th>
                  <th className="px-5 py-3 whitespace-nowrap">Localização</th>
                  <th className="px-5 py-3 whitespace-nowrap">Corretor</th>
                  <th className="px-5 py-3 whitespace-nowrap">Área</th>
                  <th className="px-5 py-3 whitespace-nowrap">Valor</th>
                  <th className="px-5 py-3 whitespace-nowrap">Observação</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.length ? (
                  rows.map((item) => {
                    const isDesc = isFaseDescarte(item.fase)
                    const motivo =
                      item.motivo_descarte ||
                      item.motivo_descarte_qualificacao ||
                      item.motivo_descarte_proposta ||
                      item.motivo_descarte_estudo ||
                      item.motivo_descarte_contrato

                    return (
                      <tr
                        key={item.id}
                        onClick={() => setSelectedTerreno(item)}
                        className="cursor-pointer transition-colors hover:bg-slate-50"
                      >
                        <td
                          className="px-5 py-4 font-semibold text-slate-900 max-w-[220px] truncate"
                          title={item.titulo}
                        >
                          {item.titulo}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          {isDesc ? (
                            <Badge className="bg-red-100 text-red-700 hover:bg-red-100 border-0">
                              Descartado
                            </Badge>
                          ) : (
                            <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 border-0">
                              Ativo
                            </Badge>
                          )}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <Badge
                            variant="outline"
                            className={isDesc ? 'border-red-200 text-red-800' : ''}
                          >
                            {item.fase}
                          </Badge>
                        </td>
                        <td
                          className="px-5 py-4 max-w-[200px] truncate text-xs text-slate-600"
                          title={motivo || ''}
                        >
                          {motivo ? (
                            <span className="font-medium text-red-900">{motivo}</span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-5 py-4 text-xs text-slate-500 whitespace-nowrap">
                          {item.data_descarte || item.descartado_em ? (
                            new Date(item.data_descarte || item.descartado_em).toLocaleDateString(
                              'pt-BR',
                            )
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-5 py-4 text-slate-600 whitespace-nowrap">
                          {item.cidade || '—'}/{item.estado || 'PR'}
                        </td>
                        <td className="px-5 py-4 text-slate-600 whitespace-nowrap">
                          {item.corretor_nome || '—'}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          {Number(item.area_m2 || 0).toLocaleString('pt-BR')} m²
                        </td>
                        <td className="px-5 py-4 font-medium whitespace-nowrap">
                          {money.format(item.preco)}
                        </td>
                        <td className="px-5 py-4 max-w-[260px] text-xs text-slate-500">
                          {item.observacao ? (
                            <span className="line-clamp-2" title={item.observacao}>
                              {item.observacao}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    )
                  })
                ) : (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400 text-xs">
                      Nenhum terreno encontrado com os filtros selecionados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <TerrenoSheet
          terreno={selectedTerreno}
          open={Boolean(selectedTerreno)}
          onOpenChange={(v) => {
            if (!v) setSelectedTerreno(null)
          }}
          onUpdated={(updated) => {
            setSelectedTerreno(updated)
            setTerrenos((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
          }}
        />

        <PipefyImporter
          open={importModalOpen}
          onOpenChange={setImportModalOpen}
          onImportSuccess={carregarDados}
        />
      </div>
    </div>
  )
}
