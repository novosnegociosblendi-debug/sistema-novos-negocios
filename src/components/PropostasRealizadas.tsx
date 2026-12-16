import { useEffect, useMemo, useState } from 'react'
import { FileStack, GitCompareArrows, Loader2, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { cn } from '@/lib/utils'
import { excluirProposta, listarPropostas, registrarProposta } from '@/services/terrenos'
import type { DadosProposta, PropostaRegistrada, Terreno } from '@/types/terreno'

/** Fases em que o quadro aparece */
export const FASES_COM_PROPOSTAS = ['Proposta', 'Contrato', 'Negócio Fechado']

const ROTULO_FORMATO: Record<string, string> = {
  Física: 'Permuta Física',
  Financeira: 'Permuta Financeira',
  Torna: 'Torna',
}

type Tipo = 'data' | 'moeda' | 'percentual' | 'lista' | 'texto'
const CAMPOS: { chave: keyof DadosProposta; rotulo: string; tipo: Tipo }[] = [
  { chave: 'data_envio_proposta', rotulo: 'Data de Envio Proposta', tipo: 'data' },
  {
    chave: 'ticket_medio_proprietario',
    rotulo: 'Ticket Médio - Visão proprietário',
    tipo: 'moeda',
  },
  { chave: 'ticket_medio_blendi', rotulo: 'Ticket Médio - Visão Blendi', tipo: 'moeda' },
  { chave: 'formato_pagamento', rotulo: 'Proposta', tipo: 'lista' },
  {
    chave: 'percentual_liquido_vgv_proposta',
    rotulo: 'Proposta - % líquido do VGV',
    tipo: 'percentual',
  },
  { chave: 'valor_proposta', rotulo: 'Proposta - R$ Total', tipo: 'moeda' },
  { chave: 'vgv_empreendimento_blendi', rotulo: 'VGV Total - Visão Blendi', tipo: 'moeda' },
  { chave: 'custo_terreno_vgv_proposta', rotulo: 'Custo do terreno X VGV', tipo: 'percentual' },
  { chave: 'margem_liquida_proposta', rotulo: 'Margem Líquida - %', tipo: 'percentual' },
  { chave: 'observacoes_proposta', rotulo: 'Observações', tipo: 'texto' },
  {
    chave: 'data_solicitacao_viabilidade_concessionarias',
    rotulo: 'Solicitação Viabilidades (Copel e Sanepar)',
    tipo: 'data',
  },
  { chave: 'proposta_aceita', rotulo: 'Proposta Aceita?', tipo: 'texto' },
]

const num = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v !== 0 ? v : null
const moeda = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const pct = (v: number) =>
  `${v.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}%`
const dataBR = (v?: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || '')
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}
const lista = (v: unknown): string[] =>
  Array.isArray(v) ? (v as string[]).filter(Boolean) : typeof v === 'string' && v ? [v] : []

function formatar(valor: unknown, tipo: Tipo): string {
  if (tipo === 'moeda') return num(valor) === null ? '—' : moeda(num(valor)!)
  if (tipo === 'percentual') return num(valor) === null ? '—' : pct(num(valor)!)
  if (tipo === 'data') return dataBR(valor as string) || '—'
  if (tipo === 'lista') {
    const l = lista(valor)
    return l.length ? l.map((x) => ROTULO_FORMATO[x] ?? x).join(', ') : '—'
  }
  return typeof valor === 'string' && valor.trim() ? valor : '—'
}

/** Diferença para a proposta anterior (R$ e % em moeda; p.p. em percentuais) */
function variacao(atual: unknown, anterior: unknown, tipo: Tipo) {
  const a = num(atual)
  const b = num(anterior)
  if (a === null || b === null || a === b) return null
  const d = a - b
  const sinal = d > 0 ? '+' : '−'
  if (tipo === 'moeda') {
    const rel = (d / b) * 100
    return {
      sobe: d > 0,
      texto: `${sinal}${moeda(Math.abs(d))} (${sinal}${Math.abs(rel).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)`,
    }
  }
  return {
    sobe: d > 0,
    texto: `${sinal}${Math.abs(d).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} p.p.`,
  }
}

export function dadosDaProposta(t: Terreno): DadosProposta {
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v !== 0 ? v : null)
  return {
    data_envio_proposta: (t.data_envio_proposta || '').slice(0, 10),
    ticket_medio_proprietario: n(t.ticket_medio_proprietario),
    ticket_medio_blendi: n(t.ticket_medio_blendi),
    formato_pagamento: lista(t.formato_pagamento),
    percentual_liquido_vgv_proposta: n(t.percentual_liquido_vgv_proposta),
    valor_proposta: n(t.valor_proposta),
    vgv_empreendimento_blendi: n(t.vgv_empreendimento_blendi),
    custo_terreno_vgv_proposta: n(t.custo_terreno_vgv_proposta),
    margem_liquida_proposta: n(t.margem_liquida_proposta),
    observacoes_proposta: t.observacoes_proposta || '',
    data_solicitacao_viabilidade_concessionarias: (
      t.data_solicitacao_viabilidade_concessionarias || ''
    ).slice(0, 10),
    proposta_aceita: t.proposta_aceita || '',
  }
}

const iguais = (a: DadosProposta, b: DadosProposta) =>
  CAMPOS.every((c) => formatar(a[c.chave], c.tipo) === formatar(b[c.chave], c.tipo))

export default function PropostasRealizadas({
  terreno,
  podeRegistrar,
  podeExcluir,
}: {
  terreno: Terreno
  podeRegistrar: boolean
  podeExcluir: boolean
}) {
  const { toast } = useToast()
  const [propostas, setPropostas] = useState<PropostaRegistrada[]>([])
  const [carregando, setCarregando] = useState(true)
  const [registrando, setRegistrando] = useState(false)
  const [confirmarId, setConfirmarId] = useState<string | null>(null)
  const [comparar, setComparar] = useState(false)

  useEffect(() => {
    let ativo = true
    setCarregando(true)
    listarPropostas(terreno.id)
      .then((l) => ativo && setPropostas(l))
      .catch(() => ativo && setPropostas([]))
      .finally(() => ativo && setCarregando(false))
    return () => {
      ativo = false
    }
  }, [terreno.id])

  const ordenadas = useMemo(() => [...propostas].sort((a, b) => a.numero - b.numero), [propostas])

  const registrar = async () => {
    const dados = dadosDaProposta(terreno)
    if (!dados.valor_proposta && !dados.percentual_liquido_vgv_proposta) {
      toast({
        title: 'Proposta incompleta',
        description:
          'Preencha "Proposta - R$ Total" ou "Proposta - % líquido do VGV" antes de registrar.',
        variant: 'destructive',
      })
      return
    }
    const ultima = ordenadas[ordenadas.length - 1]
    if (ultima && iguais(ultima.dados || {}, dados)) {
      toast({
        title: 'Nada mudou',
        description: `Os campos estão iguais à Proposta ${ultima.numero}, que já está registrada.`,
      })
      return
    }
    setRegistrando(true)
    try {
      const nova = await registrarProposta(terreno.id, dados)
      const [comNome] = await listarPropostas(terreno.id).then((l) =>
        l.filter((p) => p.id === nova.id),
      )
      setPropostas((atual) => [...atual, comNome || nova])
      toast({
        title: `Proposta ${(comNome || nova).numero} registrada`,
        description: 'Ela fica guardada mesmo que os campos mudem depois.',
      })
    } catch (e) {
      toast({ title: 'Erro ao registrar', description: getErrorMessage(e), variant: 'destructive' })
    } finally {
      setRegistrando(false)
    }
  }

  const excluir = async (id: string) => {
    try {
      await excluirProposta(id)
      setPropostas((atual) => atual.filter((p) => p.id !== id))
    } catch (e) {
      toast({ title: 'Erro ao excluir', description: getErrorMessage(e), variant: 'destructive' })
    } finally {
      setConfirmarId(null)
    }
  }

  return (
    <section>
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
        <FileStack className="size-4 text-emerald-600" />
        Propostas realizadas ({ordenadas.length})
      </h3>

      {(podeRegistrar || ordenadas.length >= 2) && (
        <div className="mb-3 flex flex-wrap gap-2">
          {podeRegistrar && (
            <Button
              type="button"
              size="sm"
              onClick={registrar}
              disabled={registrando}
              className="min-w-0 flex-[1_1_9rem] bg-[#0a6821] px-2 text-xs text-white hover:bg-[#08561b]"
            >
              {registrando ? (
                <Loader2 className="mr-1 size-4 animate-spin" />
              ) : (
                <Plus className="mr-1 size-4" />
              )}
              Registrar proposta
            </Button>
          )}
          {ordenadas.length >= 2 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-w-0 flex-[1_1_6rem] border-emerald-300 px-2 text-xs text-emerald-800 hover:bg-emerald-50"
              onClick={() => setComparar(true)}
            >
              <GitCompareArrows className="mr-1 size-4" />
              Comparar
            </Button>
          )}
        </div>
      )}

      {carregando ? (
        <p className="text-sm text-slate-500">Carregando…</p>
      ) : ordenadas.length === 0 ? (
        <p className="text-sm text-slate-500">
          Nenhuma proposta registrada.
          {podeRegistrar && ' Preencha os campos da fase e clique em "Registrar proposta".'}
        </p>
      ) : (
        <div className="space-y-2.5">
          {[...ordenadas].reverse().map((p, i) => {
            const d = p.dados || {}
            const anterior = ordenadas[ordenadas.indexOf(p) - 1]
            const varTotal = anterior
              ? variacao(d.valor_proposta, anterior.dados?.valor_proposta, 'moeda')
              : null
            return (
              <div
                key={p.id}
                className={cn(
                  'rounded-xl border bg-white p-3 text-xs shadow-xs',
                  i === 0 ? 'border-emerald-300' : 'border-slate-200',
                )}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-800">
                    Proposta {p.numero}
                    {i === 0 && (
                      <span className="ml-1.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                        mais recente
                      </span>
                    )}
                  </span>
                  {podeExcluir &&
                    (confirmarId === p.id ? (
                      <span className="flex items-center gap-1.5">
                        <span className="text-slate-500">Excluir?</span>
                        <button
                          type="button"
                          className="font-medium text-red-600 hover:underline"
                          onClick={() => excluir(p.id)}
                        >
                          Sim
                        </button>
                        <button
                          type="button"
                          className="text-slate-500 hover:underline"
                          onClick={() => setConfirmarId(null)}
                        >
                          Não
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Excluir proposta ${p.numero}`}
                        className="text-slate-400 hover:text-red-600"
                        onClick={() => setConfirmarId(p.id)}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    ))}
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 text-slate-600">
                  <dt>Enviada em</dt>
                  <dd className="text-right font-medium text-slate-800">
                    {formatar(d.data_envio_proposta, 'data')}
                  </dd>
                  <dt>R$ Total</dt>
                  <dd className="text-right font-medium text-slate-800">
                    {formatar(d.valor_proposta, 'moeda')}
                  </dd>
                  {varTotal && (
                    <dd
                      className={cn(
                        'col-span-2 -mt-0.5 text-right text-[11px]',
                        varTotal.sobe ? 'text-emerald-700' : 'text-[#74391f]',
                      )}
                    >
                      {varTotal.sobe ? '▲' : '▼'} {varTotal.texto} vs. Proposta {anterior!.numero}
                    </dd>
                  )}
                  <dt>% líquido VGV</dt>
                  <dd className="text-right font-medium text-slate-800">
                    {formatar(d.percentual_liquido_vgv_proposta, 'percentual')}
                  </dd>
                  <dt>Terreno x VGV</dt>
                  <dd className="text-right font-medium text-slate-800">
                    {formatar(d.custo_terreno_vgv_proposta, 'percentual')}
                  </dd>
                  <dt>Margem</dt>
                  <dd className="text-right font-medium text-slate-800">
                    {formatar(d.margem_liquida_proposta, 'percentual')}
                  </dd>
                  <dt>Formato</dt>
                  <dd className="text-right font-medium text-slate-800">
                    {formatar(d.formato_pagamento, 'lista')}
                  </dd>
                  <dt>Aceita?</dt>
                  <dd className="text-right font-medium text-slate-800">
                    {formatar(d.proposta_aceita, 'texto')}
                  </dd>
                </dl>
                <p className="mt-2 border-t pt-1.5 text-[10px] text-slate-400">
                  Registrada por {p.expand?.criado_por?.name || 'Usuário'} em{' '}
                  {new Date(p.created).toLocaleString('pt-BR')}
                </p>
              </div>
            )
          })}
        </div>
      )}

      <Dialog open={comparar} onOpenChange={setComparar}>
        <DialogContent className="max-h-[90vh] max-w-[min(96vw,72rem)] overflow-auto">
          <DialogHeader>
            <DialogTitle>Comparativo de propostas</DialogTitle>
            <DialogDescription>
              Cada coluna é uma proposta registrada. Abaixo dos valores aparece a diferença para a
              proposta anterior.
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse text-sm">
              <thead>
                <tr>
                  <th className="sticky left-0 bg-[#c7d300] px-3 py-2 text-left font-semibold text-slate-800">
                    Campo
                  </th>
                  {ordenadas.map((p) => (
                    <th
                      key={p.id}
                      className="bg-[#c7d300] px-3 py-2 text-left font-semibold whitespace-nowrap text-slate-800"
                    >
                      Proposta {p.numero}
                      <span className="block text-[11px] font-normal">
                        {formatar(p.dados?.data_envio_proposta, 'data') !== '—'
                          ? `Enviada em ${formatar(p.dados?.data_envio_proposta, 'data')}`
                          : `Registrada em ${new Date(p.created).toLocaleDateString('pt-BR')}`}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CAMPOS.map((c) => (
                  <tr key={c.chave} className="border-b border-slate-200 align-top">
                    <th className="sticky left-0 bg-white px-3 py-2 text-left font-medium text-slate-700">
                      {c.rotulo}
                    </th>
                    {ordenadas.map((p, i) => {
                      const v = p.dados?.[c.chave]
                      const ant = i > 0 ? ordenadas[i - 1].dados?.[c.chave] : undefined
                      const mudou = i > 0 && formatar(v, c.tipo) !== formatar(ant, c.tipo)
                      const dif =
                        i > 0 && (c.tipo === 'moeda' || c.tipo === 'percentual')
                          ? variacao(v, ant, c.tipo)
                          : null
                      return (
                        <td
                          key={p.id}
                          className={cn(
                            'px-3 py-2 text-slate-800',
                            c.tipo === 'texto' && 'max-w-64 whitespace-pre-wrap',
                            mudou && 'bg-emerald-50/70',
                          )}
                        >
                          {formatar(v, c.tipo)}
                          {dif && (
                            <span
                              className={cn(
                                'block text-[11px]',
                                dif.sobe ? 'text-emerald-700' : 'text-[#74391f]',
                              )}
                            >
                              {dif.sobe ? '▲' : '▼'} {dif.texto}
                            </span>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500">
            Células em verde-claro mudaram em relação à proposta anterior.
          </p>
        </DialogContent>
      </Dialog>
    </section>
  )
}
