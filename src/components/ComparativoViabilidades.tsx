import { Fragment, useState } from 'react'
import { GitCompareArrows, Loader2 } from 'lucide-react'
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
import {
  diferenca,
  formatarIndicador,
  INDICADORES,
  lerViabilidade,
  type Indicador,
  type ResultadoViabilidade,
  type ValorIndicador,
} from '@/lib/viabilidadeExcel'
import { baixarDocumento } from '@/services/terrenos'
import type { Documento } from '@/types/terreno'

interface Lado {
  nome: string
  arquivo: string
  data: string
  resultado: ResultadoViabilidade
}

/** Planilha mais recente anexada daquele tipo */
function ultimaPlanilha(documentos: Documento[], tipo: string) {
  const docs = documentos
    .filter((d) => d.tipo === tipo)
    .sort((a, b) => String(b.created).localeCompare(String(a.created)))
  for (const doc of docs) {
    const lista = (Array.isArray(doc.arquivo) ? doc.arquivo : [doc.arquivo]).filter(Boolean)
    const planilha = lista.find((a) => /\.xls[xmb]?$/i.test(a)) || lista[0]
    if (planilha) return { doc, arquivo: planilha }
  }
  return null
}

const dataBR = (v?: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || '')
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}

const mostrar = (valor: ValorIndicador, ind: Indicador) =>
  valor === null && ind.opcional ? (
    <span className="text-xs text-slate-400">Não consta nesta viabilidade</span>
  ) : (
    formatarIndicador(valor, ind.tipo)
  )

const DESTAQUES = ['margem_liquida', 'lucro_liquido', 'vgv', 'custo_obra']

export default function ComparativoViabilidades({
  documentos,
  dataNegocio,
  dataEmpreendimento,
  /** só para a prévia local: lê os arquivos sem baixar */
  carregarArquivo,
}: {
  documentos: Documento[]
  dataNegocio?: string
  dataEmpreendimento?: string
  carregarArquivo?: (doc: Documento, arquivo: string) => Promise<ArrayBuffer>
}) {
  const { toast } = useToast()
  const [aberto, setAberto] = useState(false)
  const [carregando, setCarregando] = useState(false)
  const [lados, setLados] = useState<[Lado, Lado] | null>(null)

  const negocio = ultimaPlanilha(documentos, 'viabilidade_negocio')
  const empreendimento = ultimaPlanilha(documentos, 'viabilidade_empreendimento')
  const pronto = Boolean(negocio && empreendimento)

  const comparar = async () => {
    if (!negocio || !empreendimento) return
    setCarregando(true)
    try {
      const baixar = carregarArquivo || baixarDocumento
      const ler = async (
        nome: string,
        p: NonNullable<typeof negocio>,
        data?: string,
      ): Promise<Lado> => {
        try {
          const resultado = lerViabilidade(await baixar(p.doc, p.arquivo))
          return {
            nome,
            arquivo: p.arquivo,
            data: dataBR(data) || dataBR(resultado.dataViabilidade),
            resultado,
          }
        } catch (e) {
          throw new Error(`${nome} (${p.arquivo}): ${getErrorMessage(e)}`)
        }
      }
      const [a, b] = await Promise.all([
        ler('Viabilidade Negócio Fechado', negocio, dataNegocio),
        ler('Viabilidade Empreendimento', empreendimento, dataEmpreendimento),
      ])
      setLados([a, b])
      setAberto(true)
    } catch (e) {
      toast({
        title: 'Não foi possível ler as planilhas',
        description: getErrorMessage(e),
        variant: 'destructive',
      })
    } finally {
      setCarregando(false)
    }
  }

  const grupos = [...new Set(INDICADORES.map((i) => i.grupo))]
  const cor = (f: boolean | null) =>
    f === null ? 'text-slate-500' : f ? 'text-emerald-700' : 'text-[#74391f]'

  return (
    <div className="space-y-1.5">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!pronto || carregando}
        onClick={comparar}
        className="w-full border-emerald-300 text-emerald-800 hover:bg-emerald-50"
      >
        {carregando ? (
          <Loader2 className="mr-1.5 size-4 animate-spin" />
        ) : (
          <GitCompareArrows className="mr-1.5 size-4" />
        )}
        Comparar viabilidades
      </Button>
      {!pronto && (
        <p className="text-xs text-slate-500">
          Anexe as planilhas das duas viabilidades para liberar o comparativo.
        </p>
      )}

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[90vh] max-w-[min(96vw,64rem)] overflow-auto">
          <DialogHeader>
            <DialogTitle>Comparativo de viabilidades</DialogTitle>
            <DialogDescription>
              Negócio Fechado x Empreendimento. A diferença mostra o que mudou do Negócio Fechado
              para o Empreendimento.
            </DialogDescription>
          </DialogHeader>

          {lados && (
            <>
              <div className="grid gap-3 sm:grid-cols-4">
                {DESTAQUES.map((chave) => {
                  const ind = INDICADORES.find((i) => i.chave === chave)!
                  const d = diferenca(
                    lados[0].resultado.valores[chave],
                    lados[1].resultado.valores[chave],
                    ind,
                  )
                  return (
                    <div key={chave} className="rounded-xl border border-slate-200 bg-white p-3">
                      <p className="text-xs font-medium text-slate-500">{ind.rotulo}</p>
                      <p className="mt-1 text-base font-bold text-slate-800">
                        {formatarIndicador(lados[1].resultado.valores[chave], ind.tipo)}
                      </p>
                      <p className={cn('text-xs font-medium', cor(d?.favoravel ?? null))}>
                        {d
                          ? `${d.sobe ? '▲' : '▼'} ${d.texto}${
                              d.favoravel === null
                                ? ''
                                : d.favoravel
                                  ? ' · ganhamos'
                                  : ' · perdemos'
                            }`
                          : 'Sem mudança'}
                      </p>
                    </div>
                  )
                })}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[40rem] border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#c7d300] text-left text-slate-800">
                      <th className="px-3 py-2 font-semibold">Indicador</th>
                      {lados.map((l) => (
                        <th key={l.nome} className="px-3 py-2 font-semibold">
                          {l.nome}
                          <span className="block text-[11px] font-normal">
                            {l.data ? `Data: ${l.data} · ` : ''}
                            {l.arquivo}
                          </span>
                        </th>
                      ))}
                      <th className="px-3 py-2 font-semibold">Diferença</th>
                    </tr>
                  </thead>
                  <tbody>
                    {grupos.map((g) => (
                      <Fragment key={g}>
                        <tr>
                          <td
                            colSpan={4}
                            className="bg-slate-50 px-3 pt-3 pb-1 text-xs font-bold uppercase tracking-wide text-[#0a6821]"
                          >
                            {g}
                          </td>
                        </tr>
                        {INDICADORES.filter((i) => i.grupo === g).map((ind) => {
                          const a = lados[0].resultado.valores[ind.chave]
                          const b = lados[1].resultado.valores[ind.chave]
                          const d = diferenca(a, b, ind)
                          const textoMudou =
                            ind.tipo === 'texto' && a !== b && (a !== null || b !== null)
                          return (
                            <tr key={ind.chave} className="border-b border-slate-200">
                              <th className="px-3 py-2 text-left font-medium text-slate-700">
                                {ind.rotulo}
                              </th>
                              <td className="px-3 py-2 text-slate-800">{mostrar(a, ind)}</td>
                              <td className="px-3 py-2 text-slate-800">{mostrar(b, ind)}</td>
                              <td
                                className={cn(
                                  'px-3 py-2 text-xs font-medium',
                                  cor(d?.favoravel ?? null),
                                )}
                              >
                                {d
                                  ? `${d.sobe ? '▲' : '▼'} ${d.texto}`
                                  : textoMudou
                                    ? 'Mudou'
                                    : ind.opcional && (a === null) !== (b === null)
                                      ? a === null
                                        ? 'Só no Empreendimento'
                                        : 'Só no Negócio Fechado'
                                      : '—'}
                              </td>
                            </tr>
                          )
                        })}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>

              {(lados[0].resultado.faltando.length > 0 ||
                lados[1].resultado.faltando.length > 0) && (
                <p className="rounded-lg border-l-4 border-[#a76d12] bg-amber-50 p-2 text-xs text-slate-700">
                  ⚠ Atenção: alguns indicadores não foram encontrados nas planilhas e aparecem como
                  "—":{' '}
                  {[
                    ...new Set([...lados[0].resultado.faltando, ...lados[1].resultado.faltando]),
                  ].join(', ')}
                  .
                </p>
              )}
              <p className="text-xs text-slate-500">
                Verde = favorável para a Blendi · marrom = desfavorável · cinza = sem juízo
                (unidades, áreas, prazos). Números lidos das planilhas anexadas: confira antes de
                usar em decisões.
              </p>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
