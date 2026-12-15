import { useMemo, useState } from 'react'
import {
  MapPin,
  TrendingUp,
  Inbox,
  ArrowRight,
  ExternalLink,
  CheckCircle2,
  Building,
  DollarSign,
  Maximize2,
  Layers,
  Sparkles,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatCurrencyBRL, cn } from '@/lib/utils'
import type { TerrenoProspectado } from '@/services/prospeccao'

export interface FunilProspeccaoCidadeProps {
  terrenos: TerrenoProspectado[]
  onPromover?: (terreno: TerrenoProspectado) => void
  promovendoId?: string | null
}

export interface MetricasFunilCidade {
  cidade: 'Londrina' | 'Maringá'
  estado: string
  totalCapturados: number
  totalDisponiveis: number
  totalDescartados: number
  totalPromovidos: number
  taxaDisponiveis: number // % dos capturados
  taxaDescartados: number // % dos capturados
  taxaPromovidosDoTopo: number // % dos capturados promovidos
  taxaConversaoAptos: number // % dos que estavam disponiveis/aptos e foram promovidos
  areaTotalM2: number
  areaDisponivelM2: number
  areaDescartadaM2: number
  areaPromovidaM2: number
  valorTotal: number
  valorDisponivel: number
  valorDescartado: number
  valorPromovido: number
  terrenos: TerrenoProspectado[]
  disponiveis: TerrenoProspectado[]
  descartados: TerrenoProspectado[]
  promovidos: TerrenoProspectado[]
}

// Normaliza o nome da cidade para evitar discrepâncias (ex: "Maringa", "Maringá", "maringa")
export function normalizarNomeCidade(cidadeRaw?: string | null): 'Londrina' | 'Maringá' | 'Outros' {
  if (!cidadeRaw) return 'Londrina'
  const clean = cidadeRaw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()

  if (clean.includes('londrina')) return 'Londrina'
  if (clean.includes('maringa')) return 'Maringá'
  return 'Outros'
}

function calcularMetricasCidade(
  cidadeNome: 'Londrina' | 'Maringá',
  itens: TerrenoProspectado[],
): MetricasFunilCidade {
  const filtrados = itens.filter((t) => normalizarNomeCidade(t.cidade) === cidadeNome)

  const promovidos = filtrados.filter(
    (t) => t.status === 'promovido' || Boolean(t.promovido_terreno_id),
  )
  const descartados = filtrados.filter((t) => t.status === 'descartado')
  const disponiveis = filtrados.filter(
    (t) =>
      t.status !== 'promovido' &&
      !t.promovido_terreno_id &&
      t.status !== 'descartado' &&
      t.status !== 'ignorado',
  )

  const totalCapturados = filtrados.length
  const totalDisponiveis = disponiveis.length
  const totalDescartados = descartados.length
  const totalPromovidos = promovidos.length

  const taxaDisponiveis =
    totalCapturados > 0 ? Math.round((totalDisponiveis / totalCapturados) * 100) : 0

  const taxaDescartados =
    totalCapturados > 0 ? Number(((totalDescartados / totalCapturados) * 100).toFixed(1)) : 0

  const taxaPromovidosDoTopo =
    totalCapturados > 0 ? Number(((totalPromovidos / totalCapturados) * 100).toFixed(1)) : 0

  const taxaConversaoAptos =
    totalDisponiveis + totalPromovidos > 0
      ? Math.round((totalPromovidos / (totalDisponiveis + totalPromovidos)) * 100)
      : 0

  const areaTotalM2 = filtrados.reduce((acc, t) => acc + Number(t.area_m2 || 0), 0)
  const areaDisponivelM2 = disponiveis.reduce((acc, t) => acc + Number(t.area_m2 || 0), 0)
  const areaDescartadaM2 = descartados.reduce((acc, t) => acc + Number(t.area_m2 || 0), 0)
  const areaPromovidaM2 = promovidos.reduce((acc, t) => acc + Number(t.area_m2 || 0), 0)

  const valorTotal = filtrados.reduce((acc, t) => acc + Number(t.preco || 0), 0)
  const valorDisponivel = disponiveis.reduce((acc, t) => acc + Number(t.preco || 0), 0)
  const valorDescartado = descartados.reduce((acc, t) => acc + Number(t.preco || 0), 0)
  const valorPromovido = promovidos.reduce((acc, t) => acc + Number(t.preco || 0), 0)

  return {
    cidade: cidadeNome,
    estado: 'PR',
    totalCapturados,
    totalDisponiveis,
    totalDescartados,
    totalPromovidos,
    taxaDisponiveis,
    taxaDescartados,
    taxaPromovidosDoTopo,
    taxaConversaoAptos,
    areaTotalM2,
    areaDisponivelM2,
    areaDescartadaM2,
    areaPromovidaM2,
    valorTotal,
    valorDisponivel,
    valorDescartado,
    valorPromovido,
    terrenos: filtrados,
    disponiveis,
    descartados,
    promovidos,
  }
}

interface CartaoFunilCidadeProps {
  metricas: MetricasFunilCidade
  destaqueCor?: 'emerald' | 'teal'
}

function CartaoFunilCidade({ metricas, destaqueCor = 'emerald' }: CartaoFunilCidadeProps) {
  const areaMinimaTexto = metricas.cidade === 'Maringá' ? '≥ 3.500 m²' : '≥ 5.000 m²'

  const etapas = [
    {
      etapa: 'Capturados',
      ordem: 1,
      quantidade: metricas.totalCapturados,
      pctTopo: 100,
      pctAnterior: 100,
      subtitulo: `Anúncios monitorados em ${metricas.cidade} (${areaMinimaTexto})`,
      gradiente:
        destaqueCor === 'emerald'
          ? 'from-emerald-950 via-emerald-900 to-emerald-800'
          : 'from-teal-950 via-teal-900 to-teal-800',
      corSolida: destaqueCor === 'emerald' ? '#064e3b' : '#134e4a',
      badgeCor: 'bg-emerald-900',
    },
    {
      etapa: 'Disponíveis',
      ordem: 2,
      quantidade: metricas.totalDisponiveis,
      pctTopo: metricas.taxaDisponiveis,
      pctAnterior: metricas.taxaDisponiveis,
      subtitulo: `Aguardando triagem técnica em ${metricas.cidade}`,
      gradiente:
        destaqueCor === 'emerald'
          ? 'from-emerald-800 via-emerald-700 to-teal-700'
          : 'from-teal-800 via-teal-700 to-emerald-700',
      corSolida: destaqueCor === 'emerald' ? '#047857' : '#0f766e',
      badgeCor: 'bg-emerald-700',
    },
    {
      etapa: 'Descartados',
      ordem: 3,
      quantidade: metricas.totalDescartados,
      pctTopo: metricas.taxaDescartados,
      pctAnterior: metricas.taxaDescartados,
      subtitulo: `Mapeados mas descartados em ${metricas.cidade}`,
      gradiente: 'from-rose-800 via-rose-700 to-red-600',
      corSolida: '#be123c',
      badgeCor: 'bg-rose-700',
    },
    {
      etapa: 'Promovidos ao Pipeline',
      ordem: 4,
      quantidade: metricas.totalPromovidos,
      pctTopo: metricas.taxaPromovidosDoTopo,
      pctAnterior: metricas.taxaConversaoAptos,
      subtitulo: `Inseridos no Pipeline Principal (Recebimento)`,
      gradiente:
        destaqueCor === 'emerald'
          ? 'from-teal-600 via-emerald-600 to-emerald-500'
          : 'from-emerald-600 via-teal-600 to-cyan-600',
      corSolida: destaqueCor === 'emerald' ? '#059669' : '#0d9488',
      badgeCor: 'bg-teal-700',
    },
  ]

  const maxVal = Math.max(1, metricas.totalCapturados)

  return (
    <Card className="border-emerald-200/80 bg-white shadow-xs overflow-hidden">
      <CardHeader className="bg-gradient-to-r from-emerald-50/70 via-slate-50 to-white pb-4 border-b border-emerald-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-emerald-800 text-white shadow-2xs font-bold text-sm">
              <MapPin className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-lg font-bold text-slate-900">
                  {metricas.cidade} - {metricas.estado}
                </CardTitle>
                <Badge
                  variant="outline"
                  className="bg-white border-emerald-300 text-emerald-900 font-semibold text-xs"
                >
                  {metricas.totalCapturados} capturados
                </Badge>
              </div>
              <CardDescription className="text-xs text-slate-500">
                Funil de prospecção web ativo para terrenos {areaMinimaTexto} (sem preço mínimo)
              </CardDescription>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-emerald-900 text-white px-3 py-1.5 text-right shadow-2xs">
              <span className="text-[10px] text-emerald-200 uppercase tracking-wide block font-medium">
                Taxa de Conversão
              </span>
              <span className="text-base font-black">{metricas.taxaPromovidosDoTopo}%</span>
            </div>
          </div>
        </div>

        {/* Mini cards de métricas da cidade */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 pt-3 border-t border-emerald-100/60">
          <div className="rounded-lg bg-white p-2.5 border border-slate-200">
            <span className="text-[10px] text-slate-500 font-medium block uppercase tracking-wide">
              1. Mapeados
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-xl font-extrabold text-slate-900">
                {metricas.totalCapturados}
              </span>
              <span className="text-[11px] text-slate-400">terrenos</span>
            </div>
            <span className="text-[10px] text-slate-500 block truncate mt-0.5">
              {metricas.areaTotalM2 > 0
                ? `${(metricas.areaTotalM2 / 10000).toFixed(1)} ha`
                : 'Área n/d'}
            </span>
          </div>

          <div className="rounded-lg bg-white p-2.5 border border-emerald-200">
            <span className="text-[10px] text-emerald-800 font-semibold block uppercase tracking-wide">
              2. Disponíveis
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-xl font-extrabold text-emerald-700">
                {metricas.totalDisponiveis}
              </span>
              <span className="text-[11px] text-slate-400">ativos</span>
            </div>
            <span className="text-[10px] text-emerald-700 block truncate mt-0.5 font-medium">
              {metricas.taxaDisponiveis}% do topo
            </span>
          </div>

          <div className="rounded-lg bg-white p-2.5 border border-rose-200">
            <span className="text-[10px] text-rose-800 font-semibold block uppercase tracking-wide">
              3. Descartados
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-xl font-extrabold text-rose-700">
                {metricas.totalDescartados}
              </span>
              <span className="text-[11px] text-slate-400">descartes</span>
            </div>
            <span className="text-[10px] text-rose-600 block truncate mt-0.5 font-medium">
              {metricas.taxaDescartados}% do topo
            </span>
          </div>

          <div className="rounded-lg bg-white p-2.5 border border-blue-200">
            <span className="text-[10px] text-blue-900 font-semibold block uppercase tracking-wide">
              4. Promovidos
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-xl font-extrabold text-blue-900">
                {metricas.totalPromovidos}
              </span>
              <span className="text-[11px] text-slate-400">ao pipeline</span>
            </div>
            <span className="text-[10px] text-blue-700 block truncate mt-0.5 font-medium">
              {metricas.taxaPromovidosDoTopo}% conversão
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4 md:p-5 space-y-4">
        {/* Visualização em Funil (Barras decrescentes estilizadas) */}
        <div className="space-y-3 pt-1">
          {etapas.map((etapa, idx) => {
            const largura = Math.max(24, (etapa.quantidade / maxVal) * 100)

            return (
              <div key={etapa.etapa} className="space-y-1">
                <div className="flex items-center justify-between text-xs gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-bold text-emerald-900">
                      {etapa.ordem}
                    </span>
                    <span className="font-bold text-slate-900">{etapa.etapa}</span>
                    <span className="text-slate-400 text-[11px] hidden sm:inline">
                      • {etapa.subtitulo}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-extrabold text-slate-900">{etapa.quantidade}</span>
                    <Badge
                      variant="outline"
                      className="text-[10px] px-1.5 py-0 font-semibold border-emerald-200 text-emerald-900 bg-emerald-50"
                    >
                      {etapa.pctTopo}%
                    </Badge>
                  </div>
                </div>

                {/* Barra do Funil */}
                <div
                  className={cn(
                    'relative flex items-center justify-between h-10 rounded-xl px-4 text-white shadow-xs transition-all duration-300',
                    'bg-gradient-to-r',
                    etapa.gradiente,
                  )}
                  style={{
                    width: `${largura}%`,
                    marginLeft: 'auto',
                    marginRight: 'auto',
                  }}
                >
                  <span className="text-xs font-bold truncate z-10">{etapa.etapa}</span>
                  <div className="flex items-center gap-1.5 shrink-0 z-10">
                    <span className="text-sm font-black">{etapa.quantidade}</span>
                    <span className="text-[10px] opacity-80 uppercase tracking-wider font-semibold">
                      ({etapa.pctTopo}%)
                    </span>
                  </div>
                </div>

                {/* Seta indicadora de passagem */}
                {idx < etapas.length - 1 && (
                  <div className="flex items-center justify-center py-0.5">
                    <div className="flex items-center gap-1 text-[10px] text-slate-500 bg-slate-50 px-2 py-0.5 rounded-full border border-slate-200">
                      <ArrowRight className="size-2.5 text-emerald-600" />
                      <span>
                        {idx === 0 ? 'Taxa retenção: ' : 'Taxa de promoção: '}
                        <strong className="text-emerald-800">
                          {idx === 0 ? `${etapas[1].pctTopo}%` : `${etapas[2].pctAnterior}%`}
                        </strong>
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Tabela de Detalhes da Cidade */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 overflow-hidden text-xs">
          <table className="w-full text-left">
            <thead className="bg-slate-100/70 border-b border-slate-200 text-slate-600 font-semibold text-[11px]">
              <tr>
                <th className="px-3 py-2">Etapa</th>
                <th className="px-3 py-2 text-center">Quantidade</th>
                <th className="px-3 py-2 text-center">% do Topo</th>
                <th className="px-3 py-2 text-right">Área Total</th>
                <th className="px-3 py-2 text-right">Valor Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              <tr className="hover:bg-slate-50/50">
                <td className="px-3 py-2 font-medium text-slate-900 flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-emerald-950" />
                  1. Capturados
                </td>
                <td className="px-3 py-2 text-center font-bold text-slate-900">
                  {metricas.totalCapturados}
                </td>
                <td className="px-3 py-2 text-center">
                  <Badge variant="outline" className="text-[10px] bg-slate-50">
                    100%
                  </Badge>
                </td>
                <td className="px-3 py-2 text-right text-slate-700">
                  {metricas.areaTotalM2 > 0
                    ? `${Number(metricas.areaTotalM2).toLocaleString('pt-BR')} m²`
                    : '—'}
                </td>
                <td className="px-3 py-2 text-right font-medium text-slate-900">
                  {metricas.valorTotal > 0 ? formatCurrencyBRL(metricas.valorTotal) : '—'}
                </td>
              </tr>

              <tr className="hover:bg-slate-50/50">
                <td className="px-3 py-2 font-medium text-emerald-900 flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-emerald-700" />
                  2. Disponíveis
                </td>
                <td className="px-3 py-2 text-center font-bold text-emerald-700">
                  {metricas.totalDisponiveis}
                </td>
                <td className="px-3 py-2 text-center">
                  <Badge
                    variant="outline"
                    className="text-[10px] bg-emerald-50 text-emerald-900 border-emerald-200 font-bold"
                  >
                    {metricas.taxaDisponiveis}%
                  </Badge>
                </td>
                <td className="px-3 py-2 text-right text-slate-700">
                  {metricas.areaDisponivelM2 > 0
                    ? `${Number(metricas.areaDisponivelM2).toLocaleString('pt-BR')} m²`
                    : '—'}
                </td>
                <td className="px-3 py-2 text-right font-medium text-slate-900">
                  {metricas.valorDisponivel > 0 ? formatCurrencyBRL(metricas.valorDisponivel) : '—'}
                </td>
              </tr>

              <tr className="hover:bg-slate-50/50">
                <td className="px-3 py-2 font-medium text-rose-900 flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-rose-600" />
                  3. Descartados
                </td>
                <td className="px-3 py-2 text-center font-bold text-rose-700">
                  {metricas.totalDescartados}
                </td>
                <td className="px-3 py-2 text-center">
                  <Badge
                    variant="outline"
                    className="text-[10px] bg-rose-50 text-rose-800 border-rose-200 font-bold"
                  >
                    {metricas.taxaDescartados}%
                  </Badge>
                </td>
                <td className="px-3 py-2 text-right text-slate-700">
                  {metricas.areaDescartadaM2 > 0
                    ? `${Number(metricas.areaDescartadaM2).toLocaleString('pt-BR')} m²`
                    : '—'}
                </td>
                <td className="px-3 py-2 text-right font-medium text-slate-900">
                  {metricas.valorDescartado > 0 ? formatCurrencyBRL(metricas.valorDescartado) : '—'}
                </td>
              </tr>

              <tr className="hover:bg-slate-50/50">
                <td className="px-3 py-2 font-medium text-blue-900 flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-teal-600" />
                  4. Promovidos
                </td>
                <td className="px-3 py-2 text-center font-bold text-blue-900">
                  {metricas.totalPromovidos}
                </td>
                <td className="px-3 py-2 text-center">
                  <Badge
                    variant="outline"
                    className="text-[10px] bg-teal-50 text-teal-900 border-teal-200 font-bold"
                  >
                    {metricas.taxaPromovidosDoTopo}%
                  </Badge>
                </td>
                <td className="px-3 py-2 text-right text-slate-700">
                  {metricas.areaPromovidaM2 > 0
                    ? `${Number(metricas.areaPromovidaM2).toLocaleString('pt-BR')} m²`
                    : '—'}
                </td>
                <td className="px-3 py-2 text-right font-medium text-slate-900">
                  {metricas.valorPromovido > 0 ? formatCurrencyBRL(metricas.valorPromovido) : '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Amostra dos terrenos da cidade */}
        <div className="pt-2">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block mb-2">
            Terrenos capturados em {metricas.cidade} ({metricas.terrenos.length})
          </span>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {metricas.terrenos.length > 0 ? (
              metricas.terrenos.map((t) => {
                const isProm = t.status === 'promovido' || Boolean(t.promovido_terreno_id)
                return (
                  <div
                    key={t.id}
                    className="flex items-center justify-between p-2 rounded-lg bg-slate-50 hover:bg-slate-100/80 transition-colors border border-slate-100 text-xs"
                  >
                    <div className="min-w-0 flex-1 pr-2">
                      <p className="font-medium text-slate-900 truncate" title={t.titulo}>
                        {t.titulo}
                      </p>
                      <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5">
                        <span className="text-emerald-700 font-medium">{t.fonte}</span>
                        <span>•</span>
                        <span>
                          {t.area_m2
                            ? `${Number(t.area_m2).toLocaleString('pt-BR')} m²`
                            : 'Área n/d'}
                        </span>
                        <span>•</span>
                        <span>{t.preco ? formatCurrencyBRL(t.preco) : 'Preço sob consulta'}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isProm ? (
                        <Badge className="bg-emerald-600 text-white text-[10px] px-1.5 py-0.5">
                          Promovido
                        </Badge>
                      ) : t.status === 'descartado' ? (
                        <Badge className="bg-rose-100 text-rose-800 border-rose-200 text-[10px] px-1.5 py-0.5">
                          Descartado
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="bg-white text-emerald-800 border-emerald-300 text-[10px] px-1.5 py-0.5"
                        >
                          Disponível
                        </Badge>
                      )}

                      {t.link_anuncio && (
                        <a
                          href={t.link_anuncio}
                          target="_blank"
                          rel="noreferrer"
                          className="text-slate-400 hover:text-emerald-700 p-1"
                          title="Abrir anúncio"
                        >
                          <ExternalLink className="size-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                )
              })
            ) : (
              <p className="text-xs text-slate-400 py-3 text-center">
                Nenhum terreno cadastrado para {metricas.cidade}.
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function FunilProspeccaoCidade({
  terrenos,
  onPromover,
  promovendoId,
}: FunilProspeccaoCidadeProps) {
  const [visaoFoco, setVisaoFoco] = useState<'ambas' | 'londrina' | 'maringa'>('ambas')

  const metricasLondrina = useMemo(() => calcularMetricasCidade('Londrina', terrenos), [terrenos])

  const metricasMaringa = useMemo(() => calcularMetricasCidade('Maringá', terrenos), [terrenos])

  // Outros terrenos (se houver cidade diferente)
  const outrosTerrenos = useMemo(
    () =>
      terrenos.filter(
        (t) =>
          normalizarNomeCidade(t.cidade) !== 'Londrina' &&
          normalizarNomeCidade(t.cidade) !== 'Maringá',
      ),
    [terrenos],
  )

  // Comparativo Geral
  const comparativo = useMemo(() => {
    return [
      {
        metrica: 'Premissa de Área Mínima',
        londrina: '≥ 5.000 m²',
        maringa: '≥ 3.500 m²',
      },
      {
        metrica: 'Total de Mapeados',
        londrina: metricasLondrina.totalCapturados,
        maringa: metricasMaringa.totalCapturados,
      },
      {
        metrica: 'Disponíveis para Análise',
        londrina: metricasLondrina.totalDisponiveis,
        maringa: metricasMaringa.totalDisponiveis,
      },
      {
        metrica: 'Descartados na Prospecção',
        londrina: metricasLondrina.totalDescartados,
        maringa: metricasMaringa.totalDescartados,
      },
      {
        metrica: 'Promovidos ao Pipeline Principal',
        londrina: metricasLondrina.totalPromovidos,
        maringa: metricasMaringa.totalPromovidos,
      },
      {
        metrica: 'Taxa de Retenção Disponível (%)',
        londrina: `${metricasLondrina.taxaDisponiveis}%`,
        maringa: `${metricasMaringa.taxaDisponiveis}%`,
      },
      {
        metrica: 'Taxa de Descarte (%)',
        londrina: `${metricasLondrina.taxaDescartados}%`,
        maringa: `${metricasMaringa.taxaDescartados}%`,
      },
      {
        metrica: 'Taxa de Conversão ao Pipeline (%)',
        londrina: `${metricasLondrina.taxaPromovidosDoTopo}%`,
        maringa: `${metricasMaringa.taxaPromovidosDoTopo}%`,
      },
      {
        metrica: 'Área Total Mapeada',
        londrina:
          metricasLondrina.areaTotalM2 > 0
            ? `${(metricasLondrina.areaTotalM2 / 10000).toFixed(1)} ha`
            : '—',
        maringa:
          metricasMaringa.areaTotalM2 > 0
            ? `${(metricasMaringa.areaTotalM2 / 10000).toFixed(1)} ha`
            : '—',
      },
      {
        metrica: 'Volume Total em Venda (Estimado)',
        londrina:
          metricasLondrina.valorTotal > 0 ? formatCurrencyBRL(metricasLondrina.valorTotal) : '—',
        maringa:
          metricasMaringa.valorTotal > 0 ? formatCurrencyBRL(metricasMaringa.valorTotal) : '—',
      },
    ]
  }, [metricasLondrina, metricasMaringa])

  return (
    <div className="space-y-6">
      {/* CABEÇALHO DO FUNIL POR CIDADE */}
      <Card className="border-emerald-200 bg-gradient-to-br from-white via-emerald-50/20 to-white shadow-xs">
        <CardHeader className="pb-4 border-b border-emerald-100/70">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-xl bg-emerald-800 text-white shadow-xs">
                <MapPin className="size-5 text-emerald-100" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-xl font-bold text-emerald-950">
                    Funil da Prospecção Web por Cidade
                  </CardTitle>
                  <Badge className="bg-emerald-700 hover:bg-emerald-700 text-white font-medium text-xs">
                    Londrina & Maringá
                  </Badge>
                </div>
                <CardDescription className="text-xs text-slate-500 mt-0.5">
                  Etapas do funil segmentadas individualmente: <strong>Capturados</strong> →{' '}
                  <strong>Disponíveis</strong> → <strong>Promovidos ao Pipeline</strong>
                </CardDescription>
              </div>
            </div>

            {/* SELETOR DE VISÃO (Ambas as cidades / Londrina / Maringá) */}
            <div className="flex items-center gap-2 self-start md:self-auto">
              <Tabs
                value={visaoFoco}
                onValueChange={(v) => setVisaoFoco(v as 'ambas' | 'londrina' | 'maringa')}
              >
                <TabsList className="bg-slate-100 p-1 h-9">
                  <TabsTrigger value="ambas" className="text-xs font-semibold px-3">
                    Lado a Lado ({terrenos.length})
                  </TabsTrigger>
                  <TabsTrigger value="londrina" className="text-xs font-semibold px-3">
                    Londrina ({metricasLondrina.totalCapturados})
                  </TabsTrigger>
                  <TabsTrigger value="maringa" className="text-xs font-semibold px-3">
                    Maringá ({metricasMaringa.totalCapturados})
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </div>

          {/* BANNER DE RESUMO DAS DUAS CIDADES */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-emerald-100/60">
            {/* Resumo Londrina */}
            <div className="rounded-xl bg-white p-3.5 border border-emerald-200/80 shadow-2xs flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold">
                  <MapPin className="size-3.5 text-emerald-700" />
                  <span className="uppercase tracking-wide text-emerald-950">Londrina (PR)</span>
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-black text-slate-950">
                    {metricasLondrina.totalCapturados}
                  </span>
                  <span className="text-xs text-slate-500">
                    ({metricasLondrina.totalDisponiveis} disp • {metricasLondrina.totalDescartados}{' '}
                    desc • {metricasLondrina.totalPromovidos} prom)
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-emerald-800 font-medium">
                  Conversão ao pipeline: <strong>{metricasLondrina.taxaPromovidosDoTopo}%</strong>
                </p>
              </div>

              <div className="text-right">
                <Badge
                  variant="outline"
                  className="bg-emerald-50 text-emerald-900 border-emerald-200 text-xs font-bold"
                >
                  {metricasLondrina.taxaDisponiveis}% disponíveis
                </Badge>
              </div>
            </div>

            {/* Resumo Maringá */}
            <div className="rounded-xl bg-white p-3.5 border border-teal-200/80 shadow-2xs flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold">
                  <MapPin className="size-3.5 text-teal-700" />
                  <span className="uppercase tracking-wide text-teal-950">Maringá (PR)</span>
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-black text-slate-950">
                    {metricasMaringa.totalCapturados}
                  </span>
                  <span className="text-xs text-slate-500">
                    ({metricasMaringa.totalDisponiveis} disp • {metricasMaringa.totalDescartados}{' '}
                    desc • {metricasMaringa.totalPromovidos} prom)
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-teal-800 font-medium">
                  Conversão ao pipeline: <strong>{metricasMaringa.taxaPromovidosDoTopo}%</strong>
                </p>
              </div>

              <div className="text-right">
                <Badge
                  variant="outline"
                  className="bg-teal-50 text-teal-900 border-teal-200 text-xs font-bold"
                >
                  {metricasMaringa.taxaDisponiveis}% disponíveis
                </Badge>
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 md:p-6 space-y-6">
          {/* CARDS DO FUNIL (LADO A LADO OU ISOLADO) */}
          <div
            className={cn(
              'grid gap-6',
              visaoFoco === 'ambas'
                ? 'grid-cols-1 lg:grid-cols-2'
                : 'grid-cols-1 max-w-4xl mx-auto',
            )}
          >
            {(visaoFoco === 'ambas' || visaoFoco === 'londrina') && (
              <CartaoFunilCidade metricas={metricasLondrina} destaqueCor="emerald" />
            )}

            {(visaoFoco === 'ambas' || visaoFoco === 'maringa') && (
              <CartaoFunilCidade metricas={metricasMaringa} destaqueCor="teal" />
            )}
          </div>

          {/* TABELA COMPARATIVA DE PERFORMANCE ENTRE LONDRINA E MARINGÁ */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
            <div className="bg-slate-50/80 px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                  <Sparkles className="size-3.5 text-emerald-700" />
                  Comparativo Direto de Funil: Londrina vs Maringá
                </span>
                <p className="text-[11px] text-slate-500">
                  Comparação métrica a métrica da prospecção web entre os dois polos regionais
                </p>
              </div>
              <Badge variant="outline" className="text-xs bg-white">
                Base: {terrenos.length} terrenos
              </Badge>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b bg-slate-50/60 text-slate-600 font-semibold text-[11px]">
                  <tr>
                    <th className="px-4 py-2.5">Indicador do Funil</th>
                    <th className="px-4 py-2.5 text-center bg-emerald-50/30 text-emerald-950 font-bold">
                      Londrina (PR)
                    </th>
                    <th className="px-4 py-2.5 text-center bg-teal-50/30 text-teal-950 font-bold">
                      Maringá (PR)
                    </th>
                    <th className="px-4 py-2.5 text-right">Destaque</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {comparativo.map((row) => (
                    <tr key={row.metrica} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-4 py-3 font-medium text-slate-900">{row.metrica}</td>
                      <td className="px-4 py-3 text-center font-bold text-slate-900 bg-emerald-50/20">
                        {row.londrina}
                      </td>
                      <td className="px-4 py-3 text-center font-bold text-slate-900 bg-teal-50/20">
                        {row.maringa}
                      </td>
                      <td className="px-4 py-3 text-right text-[11px] text-slate-500">
                        {typeof row.londrina === 'number' && typeof row.maringa === 'number' ? (
                          row.londrina > row.maringa ? (
                            <span className="text-emerald-700 font-semibold">
                              Londrina lidera (+{row.londrina - row.maringa})
                            </span>
                          ) : row.maringa > row.londrina ? (
                            <span className="text-teal-700 font-semibold">
                              Maringá lidera (+{row.maringa - row.londrina})
                            </span>
                          ) : (
                            <span>Empate</span>
                          )
                        ) : (
                          <span>Equilibrado</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Caso existam registros em outras cidades */}
          {outrosTerrenos.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
              <span className="font-semibold text-slate-800">
                Outras Cidades Registradas ({outrosTerrenos.length}):
              </span>
              <p className="mt-1 text-slate-500">
                {outrosTerrenos.map((t) => `${t.titulo} (${t.cidade})`).join(', ')}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
