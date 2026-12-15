import { useMemo, useState } from 'react'
import { ArrowRight, History, Sparkles, TrendingUp, Undo2, XCircle } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn, formatCurrencyBRL } from '@/lib/utils'
import type { HistoricoFase, Terreno } from '@/types/terreno'
import {
  ETAPA_DESCARTADOS,
  calcularFunilMovimentacao,
  periodoOuMesAtual,
  type PeriodoMovimentacao,
  type TipoMovimentacao,
} from '@/lib/funilMovimentacao'

const MESES_CURTOS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
]

const TIPOS: Record<
  TipoMovimentacao,
  { rotulo: string; cor: string; badge: string; icone: typeof Sparkles }
> = {
  novo: {
    rotulo: 'Novos',
    cor: 'bg-[#0a6821]',
    badge: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    icone: Sparkles,
  },
  avancou: {
    rotulo: 'Avançaram',
    cor: 'bg-[#51ae32]',
    badge: 'border-lime-300 bg-lime-50 text-lime-900',
    icone: TrendingUp,
  },
  retornou: {
    rotulo: 'Retornaram',
    cor: 'bg-[#0072ce]',
    badge: 'border-sky-300 bg-sky-50 text-sky-900',
    icone: Undo2,
  },
}

/** O funil de movimentação começa em Pré-Qualificação (Recebimento não entra) */
const ETAPA_INICIAL = 'Pré-Qualificação'

const SINGULAR: Record<TipoMovimentacao, string> = {
  novo: 'Novo',
  avancou: 'Avançou',
  retornou: 'Retornou',
}

function rotuloPeriodo(p: PeriodoMovimentacao): string {
  const meses = [...p.meses].sort().map((m) => MESES_CURTOS[Number(m) - 1])
  const anos = [...p.anos].sort()
  if (meses.length === 1 && anos.length === 1) return `${meses[0]}/${anos[0].slice(2)}`
  const parteMes = meses.length ? meses.join(', ') : 'todos os meses'
  const parteAno = anos.length ? anos.join(', ') : 'todos os anos'
  return `${parteMes} · ${parteAno}`
}

const dataBR = (s: string) => {
  const d = new Date(s)
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
}

export interface FunilMovimentacaoPeriodoProps {
  /** Terrenos já filtrados por cidade e corretor (sem o filtro de período) */
  terrenos: Terreno[]
  historicos: HistoricoFase[]
  /** Anos/meses do filtro da aba; sem seleção, usa o mês atual */
  periodo: PeriodoMovimentacao
  onSelectTerreno?: (terreno: Terreno) => void
}

export function FunilMovimentacaoPeriodo({
  terrenos,
  historicos,
  periodo,
  onSelectTerreno,
}: FunilMovimentacaoPeriodoProps) {
  const [etapaAberta, setEtapaAberta] = useState<string | null>(null)
  const periodoEfetivo = useMemo(() => periodoOuMesAtual(periodo), [periodo])
  const usandoMesAtual = periodo.anos.length === 0 && periodo.meses.length === 0

  const r = useMemo(
    () => calcularFunilMovimentacao(terrenos, historicos, periodoEfetivo, ETAPA_INICIAL),
    [terrenos, historicos, periodoEfetivo],
  )
  const maior = Math.max(1, ...r.etapas.map((e) => e.total))
  const etapaSelecionada = r.etapas.find((e) => e.etapa === etapaAberta) || null

  const resumo = [
    {
      tipo: 'novo' as const,
      valor: r.totalNovos,
      texto: 'cadastrados no período que já passaram do Recebimento',
    },
    { tipo: 'avancou' as const, valor: r.totalAvancaram, texto: 'já existiam e andaram' },
    {
      tipo: 'retornou' as const,
      valor: r.totalRetornaram,
      texto: 'voltaram de etapa ou do descarte',
    },
  ]

  return (
    <Card className="rounded-2xl border border-[#d9e2da] bg-white shadow-2xs overflow-hidden">
      <CardContent className="p-5 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <h3 className="text-base sm:text-lg font-bold text-[#16271c] flex items-center gap-2">
              <History className="size-4 text-[#0a6821]" />
              Movimentação no funil · {rotuloPeriodo(periodoEfetivo)}
            </h3>
            <p className="text-xs sm:text-[13px] text-[#5f6f62] leading-relaxed max-w-3xl">
              Terrenos que <strong>entraram</strong> em cada etapa no período, a partir de{' '}
              <strong>Pré-Qualificação</strong>: o que é novo (cadastrado no período), o que já
              existia e avançou na esteira e o que retornou. Recebimento não entra na conta.
              {usandoMesAtual && ' Sem ano/mês no filtro do Funil, mostra o mês atual.'}
            </p>
          </div>
          <Badge
            variant="outline"
            className="border-[#d2dbd3] bg-[#f5f7f5] text-[#3c3c3b] text-[11px]"
          >
            {r.movimentacoesNoPeriodo} movimentaç{r.movimentacoesNoPeriodo === 1 ? 'ão' : 'ões'} a
            partir de Pré-Qualificação
          </Badge>
        </div>

        {r.novosSemHistorico > 0 && (
          <p className="rounded-lg border border-[#a76d12] bg-white px-3 py-2 text-xs text-[#3c3c3b]">
            <strong>⚠ Atenção:</strong> {r.novosSemHistorico.toLocaleString('pt-BR')} terreno
            {r.novosSemHistorico === 1 ? '' : 's'} cadastrado{r.novosSemHistorico === 1 ? '' : 's'}{' '}
            no período não {r.novosSemHistorico === 1 ? 'tem' : 'têm'} histórico de movimentação (o
            histórico do Skip anterior a 04/12/2026 não foi preservado), por isso não entram na
            conta.
          </p>
        )}

        {/* Resumo */}
        <div className="grid gap-3 sm:grid-cols-4">
          {resumo.map(({ tipo, valor, texto }) => {
            const T = TIPOS[tipo]
            const Icone = T.icone
            return (
              <div key={tipo} className="rounded-xl border border-[#d9e2da] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#3c3c3b]">
                  <span className={cn('size-2.5 rounded-full', T.cor)} />
                  <Icone className="size-3.5" />
                  {T.rotulo}
                </div>
                <div className="mt-1 text-3xl font-extrabold text-[#16271c] tabular-nums">
                  {valor.toLocaleString('pt-BR')}
                </div>
                <div className="text-[11px] text-[#5f6f62]">{texto}</div>
              </div>
            )
          })}
          <div className="rounded-xl border border-[#d9e2da] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#3c3c3b]">
              <span className="size-2.5 rounded-full bg-[#74391f]" />
              <XCircle className="size-3.5" />
              Descartados
            </div>
            <div className="mt-1 text-3xl font-extrabold text-[#16271c] tabular-nums">
              {r.totalDescartados.toLocaleString('pt-BR')}
            </div>
            <div className="text-[11px] text-[#5f6f62]">saíram da esteira no período</div>
          </div>
        </div>

        {/* Funil por etapa: degraus centralizados, largura proporcional ao total */}
        <div className="space-y-1.5">
          {r.etapas.map((e) => {
            const descarte = e.etapa === ETAPA_DESCARTADOS
            const aberta = etapaAberta === e.etapa
            // mínimo de 14% para o número caber; etapa vazia vira só um traço
            const largura = e.total > 0 ? Math.max(14, (e.total / maior) * 100) : 6
            const segmentos = descarte
              ? [{ cor: 'bg-[#74391f]', n: e.total }]
              : [
                  { cor: TIPOS.novo.cor, n: e.novos },
                  { cor: TIPOS.avancou.cor, n: e.avancaram },
                  { cor: TIPOS.retornou.cor, n: e.retornaram },
                ]
            const detalhe = [
              e.novos && `${e.novos} ${e.novos > 1 ? 'novos' : 'novo'}`,
              e.avancaram && `${e.avancaram} ${e.avancaram > 1 ? 'avançaram' : 'avançou'}`,
              e.retornaram && `${e.retornaram} ${e.retornaram > 1 ? 'retornaram' : 'retornou'}`,
            ]
              .filter(Boolean)
              .join(' · ')
            return (
              <button
                key={e.etapa}
                type="button"
                disabled={e.total === 0}
                onClick={() => setEtapaAberta(aberta ? null : e.etapa)}
                title={detalhe || 'Sem movimentação no período'}
                className={cn(
                  'grid w-full grid-cols-[110px_1fr_120px] sm:grid-cols-[170px_1fr_230px] items-center gap-3 rounded-lg px-2 py-1 text-left transition-colors',
                  e.total > 0 ? 'hover:bg-[#f5f7f5] cursor-pointer' : 'cursor-default',
                  aberta && 'bg-[#eef5ef]',
                  descarte && 'mt-3 border-t border-dashed border-[#d2dbd3] pt-3',
                )}
              >
                <span
                  className={cn(
                    'truncate text-right text-xs font-semibold',
                    e.total > 0 ? 'text-[#3c3c3b]' : 'text-slate-400',
                  )}
                >
                  {e.etapa}
                </span>
                <span className="flex justify-center">
                  <span
                    className={cn(
                      'relative flex h-9 overflow-hidden rounded-md transition-all duration-500',
                      e.total === 0 && 'h-1.5 bg-[#dbdcdb]',
                      aberta && 'ring-2 ring-[#c7d300] ring-offset-1',
                    )}
                    style={{ width: `${largura}%` }}
                  >
                    {e.total > 0 &&
                      segmentos
                        .filter((sg) => sg.n > 0)
                        .map((sg) => (
                          <span
                            key={sg.cor}
                            className={cn('h-full', sg.cor)}
                            style={{ flexGrow: sg.n }}
                          />
                        ))}
                    {e.total > 0 && (
                      <span className="absolute inset-0 grid place-items-center text-sm font-extrabold text-white tabular-nums [text-shadow:0_1px_2px_rgba(0,0,0,.35)]">
                        {e.total.toLocaleString('pt-BR')}
                      </span>
                    )}
                  </span>
                </span>
                <span className="line-clamp-2 text-[11px] leading-snug text-[#5f6f62]">
                  {descarte ? (e.total ? 'saíram da esteira' : '') : detalhe}
                </span>
              </button>
            )
          })}
        </div>

        {/* Legenda */}
        <div className="flex flex-wrap gap-4 text-[11px] text-[#5f6f62]">
          {(Object.keys(TIPOS) as TipoMovimentacao[]).map((tipo) => (
            <span key={tipo} className="flex items-center gap-1.5">
              <span className={cn('size-2.5 rounded-sm', TIPOS[tipo].cor)} />
              {TIPOS[tipo].rotulo}
            </span>
          ))}
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-[#74391f]" />
            Descartados
          </span>
          <span>Clique numa etapa para ver os terrenos.</span>
        </div>

        {/* Lista da etapa */}
        {etapaSelecionada && (
          <div className="rounded-xl border border-[#d9e2da] bg-[#f9fbf9] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-[#16271c]">
                {etapaSelecionada.etapa} · {etapaSelecionada.total} terreno
                {etapaSelecionada.total === 1 ? '' : 's'} no período
              </h4>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => setEtapaAberta(null)}
              >
                Fechar lista
              </Button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 max-h-[380px] overflow-y-auto pr-1 scrollbar-filtro">
              {etapaSelecionada.itens.map((i) => (
                <button
                  key={i.terreno.id}
                  type="button"
                  onClick={() => onSelectTerreno?.(i.terreno)}
                  className="group rounded-lg border border-[#d9e2da] bg-white p-3 text-left shadow-2xs hover:border-[#0a6821]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="line-clamp-2 text-xs font-semibold text-slate-900 group-hover:text-[#0a6821]">
                      {i.terreno.titulo}
                    </span>
                    <Badge
                      variant="outline"
                      className={cn('shrink-0 text-[9px] font-semibold', TIPOS[i.tipo].badge)}
                    >
                      {SINGULAR[i.tipo]}
                    </Badge>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1 text-[11px] text-[#5f6f62]">
                    <span className="truncate">{i.de}</span>
                    <ArrowRight className="size-3 shrink-0" />
                    <span className="truncate font-semibold text-[#3c3c3b]">{i.para}</span>
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] text-[#5f6f62]">
                    <span>
                      {dataBR(i.data)} · {i.terreno.cidade || '—'}
                    </span>
                    <span className="font-semibold text-slate-800">
                      {i.terreno.preco ? formatCurrencyBRL(i.terreno.preco) : '—'}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
