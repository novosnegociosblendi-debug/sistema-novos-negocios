import { useEffect, useMemo, useState } from 'react'
import { Building2, MapPin, MapPinOff, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import EmpreendimentoMercadoDialog from '@/components/EmpreendimentoMercadoDialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/hooks/use-toast'
import {
  area,
  moeda,
  normalizarCidade,
  pct,
  resumirEmpreendimento,
  resumirPorRegiao,
} from '@/lib/mercado'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { cn } from '@/lib/utils'
import {
  excluirEmpreendimentoMercado,
  listarEmpreendimentosMercado,
  observarEmpreendimentosMercado,
} from '@/services/mercado'
import { isCurrentUserAdmin } from '@/services/usuarios'
import type { EmpreendimentoMercado } from '@/types/mercado'

const TODAS = '__todas__'

const dataBR = (v?: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || '')
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}

export default function EstudoMercado({
  dadosIniciais,
}: {
  /** só para a prévia local */
  dadosIniciais?: EmpreendimentoMercado[]
}) {
  const { toast } = useToast()
  const navigate = useNavigate()
  const podeExcluir = isCurrentUserAdmin()
  const [lista, setLista] = useState<EmpreendimentoMercado[]>(dadosIniciais || [])
  const [carregando, setCarregando] = useState(!dadosIniciais)
  const [busca, setBusca] = useState('')
  const [params] = useSearchParams()
  const [cidade, setCidade] = useState(params.get('cidade') || TODAS)
  const [nivel, setNivel] = useState<'cidade' | 'bairro'>('cidade')
  const [editando, setEditando] = useState<EmpreendimentoMercado | null>(null)
  const [dialogAberto, setDialogAberto] = useState(false)
  const [confirmarId, setConfirmarId] = useState<string | null>(null)

  useEffect(() => {
    if (dadosIniciais) return
    let ativo = true
    const carregar = () =>
      listarEmpreendimentosMercado()
        .then((l) => ativo && setLista(l))
        .catch((e) =>
          toast({
            title: 'Erro ao carregar',
            description: getErrorMessage(e),
            variant: 'destructive',
          }),
        )
        .finally(() => ativo && setCarregando(false))
    carregar()
    const parar = observarEmpreendimentosMercado(carregar)
    return () => {
      ativo = false
      parar()
    }
  }, [dadosIniciais, toast])

  const cidades = useMemo(() => {
    const mapa = new Map<string, string>()
    for (const e of lista) if (e.cidade) mapa.set(normalizarCidade(e.cidade), e.cidade.trim())
    return [...mapa.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [lista])

  const filtrados = useMemo(() => {
    const q = normalizarCidade(busca)
    return lista.filter((e) => {
      if (cidade !== TODAS && normalizarCidade(e.cidade) !== normalizarCidade(cidade)) return false
      if (!q) return true
      return [e.nome, e.construtora, e.bairro, e.cidade, e.endereco]
        .map(normalizarCidade)
        .some((t) => t.includes(q))
    })
  }, [lista, busca, cidade])

  const regioes = useMemo(() => resumirPorRegiao(filtrados, nivel), [filtrados, nivel])
  const geral = useMemo(
    () =>
      resumirPorRegiao(
        filtrados.map((e) => ({ ...e, cidade: 'Todas' })),
        'cidade',
      )[0],
    [filtrados],
  )

  // vindo do mapa (?abrir=<id>): abre o cadastro do empreendimento
  const idParaAbrir = params.get('abrir')
  const [jaAbriu, setJaAbriu] = useState(false)
  useEffect(() => {
    if (!idParaAbrir || jaAbriu || carregando) return
    const alvo = lista.find((e) => e.id === idParaAbrir)
    if (alvo) {
      setEditando(alvo)
      setDialogAberto(true)
    }
    setJaAbriu(true)
  }, [idParaAbrir, jaAbriu, carregando, lista])

  const abrir = (e: EmpreendimentoMercado | null) => {
    setEditando(e)
    setDialogAberto(true)
  }

  const aoSalvar = (salvo: EmpreendimentoMercado) =>
    setLista((atual) => {
      const existe = atual.some((e) => e.id === salvo.id)
      return existe
        ? atual.map((e) => (e.id === salvo.id ? { ...e, ...salvo } : e))
        : [...atual, salvo]
    })

  const excluir = async (id: string) => {
    try {
      await excluirEmpreendimentoMercado(id)
      setLista((atual) => atual.filter((e) => e.id !== id))
    } catch (e) {
      toast({ title: 'Erro ao excluir', description: getErrorMessage(e), variant: 'destructive' })
    } finally {
      setConfirmarId(null)
    }
  }

  const semPin = filtrados.filter(
    (e) => typeof e.latitude !== 'number' || typeof e.longitude !== 'number',
  ).length

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-5 md:p-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Inteligência de Mercado
          </h1>
          <p className="text-sm text-slate-500">
            Empreendimentos concorrentes, tabelas de venda e resumo por região. Cada empreendimento
            com endereço vira um pin no mapa Blendi Terrenos.
          </p>
        </div>
        <Button onClick={() => abrir(null)} className="bg-[#0a6821] text-white hover:bg-[#08561b]">
          <Plus className="mr-1.5 size-4" /> Novo empreendimento
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        {[
          { rotulo: 'Empreendimentos', valor: String(filtrados.length) },
          { rotulo: 'Ticket médio', valor: moeda(geral?.ticketMedio) },
          { rotulo: 'R$/m² médio', valor: moeda(geral?.m2Medio) },
          { rotulo: 'Vendido (com estoque informado)', valor: pct(geral?.percentualVendido) },
        ].map((k) => (
          <div key={k.rotulo} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">{k.rotulo}</p>
            <p className="mt-1 text-xl font-bold text-slate-800">{k.valor}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            className="pl-9"
            placeholder="Buscar por nome, construtora, bairro…"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>
        <Select value={cidade} onValueChange={setCidade}>
          <SelectTrigger className="sm:w-64" aria-label="Cidade">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODAS}>Todas as cidades</SelectItem>
            {cidades.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="empreendimentos">
        <TabsList>
          <TabsTrigger value="empreendimentos">Empreendimentos ({filtrados.length})</TabsTrigger>
          <TabsTrigger value="regiao">Resumo por região</TabsTrigger>
        </TabsList>

        <TabsContent value="empreendimentos" className="space-y-2">
          {semPin > 0 && (
            <p className="text-xs text-slate-500">
              <MapPinOff className="mr-1 inline size-3.5" />
              {semPin} empreendimento(s) sem localização: não aparecem no mapa.
            </p>
          )}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[60rem] text-sm">
              <thead>
                <tr className="bg-[#c7d300] text-left text-xs text-slate-800">
                  <th className="px-3 py-2 font-semibold">Empreendimento</th>
                  <th className="px-3 py-2 font-semibold">Local</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold">Áreas</th>
                  <th className="px-3 py-2 font-semibold">Ticket médio</th>
                  <th className="px-3 py-2 font-semibold">R$/m² médio</th>
                  <th className="px-3 py-2 font-semibold">Vendido</th>
                  <th className="px-3 py-2 font-semibold">Tabela de</th>
                  <th className="w-20" />
                </tr>
              </thead>
              <tbody>
                {carregando && (
                  <tr>
                    <td colSpan={9} className="px-3 py-6 text-center text-slate-500">
                      Carregando…
                    </td>
                  </tr>
                )}
                {!carregando && filtrados.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-3 py-8 text-center text-slate-500">
                      Nenhum empreendimento cadastrado. Clique em "Novo empreendimento".
                    </td>
                  </tr>
                )}
                {filtrados.map((e) => {
                  const r = resumirEmpreendimento(e)
                  const temPin = typeof e.latitude === 'number' && typeof e.longitude === 'number'
                  return (
                    <tr
                      key={e.id}
                      className="cursor-pointer border-b border-slate-100 hover:bg-slate-50"
                      onClick={() => abrir(e)}
                    >
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-800">{e.nome}</p>
                        <p className="text-xs text-slate-500">{e.construtora || '—'}</p>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="flex items-center gap-1 text-slate-700">
                          {temPin ? (
                            <MapPin className="size-3.5 text-emerald-600" aria-label="No mapa" />
                          ) : (
                            <MapPinOff
                              className="size-3.5 text-slate-300"
                              aria-label="Sem localização"
                            />
                          )}
                          {e.cidade}
                        </p>
                        <p className="text-xs text-slate-500">{e.bairro || '—'}</p>
                      </td>
                      <td className="px-3 py-2.5">
                        {e.status ? <Badge variant="outline">{e.status}</Badge> : '—'}
                        {e.padrao && <p className="mt-1 text-xs text-slate-500">{e.padrao}</p>}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {r.areaMin === null
                          ? '—'
                          : r.areaMin === r.areaMax
                            ? area(r.areaMin)
                            : `${area(r.areaMin)} a ${area(r.areaMax)}`}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-slate-800">
                        {moeda(r.ticketMedio)}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-medium text-slate-800">{moeda(r.m2Medio)}</p>
                        {r.m2Min !== null && r.m2Min !== r.m2Max && (
                          <p className="text-xs text-slate-500">
                            {moeda(r.m2Min)} a {moeda(r.m2Max)}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {pct(r.percentualVendido)}
                        {e.total_unidades !== null && e.total_unidades !== undefined && (
                          <p className="text-xs text-slate-500">{e.total_unidades} unidades</p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">{dataBR(e.data_tabela) || '—'}</td>
                      <td className="px-3 py-2.5" onClick={(ev) => ev.stopPropagation()}>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            aria-label={`Editar ${e.nome}`}
                            className="text-slate-400 hover:text-emerald-700"
                            onClick={() => abrir(e)}
                          >
                            <Pencil className="size-4" />
                          </button>
                          {podeExcluir &&
                            (confirmarId === e.id ? (
                              <span className="flex items-center gap-1 text-xs">
                                <button
                                  type="button"
                                  className="font-medium text-red-600 hover:underline"
                                  onClick={() => excluir(e.id)}
                                >
                                  Excluir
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
                                aria-label={`Excluir ${e.nome}`}
                                className="text-slate-400 hover:text-red-600"
                                onClick={() => setConfirmarId(e.id)}
                              >
                                <Trash2 className="size-4" />
                              </button>
                            ))}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="regiao" className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-600">Agrupar por</span>
            {(['cidade', 'bairro'] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setNivel(n)}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-medium',
                  nivel === n
                    ? 'border-[#0a6821] bg-[#0a6821] text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                )}
              >
                {n === 'cidade' ? 'Cidade' : 'Bairro'}
              </button>
            ))}
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[50rem] text-sm">
              <thead>
                <tr className="bg-[#c7d300] text-left text-xs text-slate-800">
                  <th className="px-3 py-2 font-semibold">Região</th>
                  <th className="px-3 py-2 font-semibold">Empreendimentos</th>
                  <th className="px-3 py-2 font-semibold">Unidades</th>
                  <th className="px-3 py-2 font-semibold">Disponíveis</th>
                  <th className="px-3 py-2 font-semibold">Vendido</th>
                  <th className="px-3 py-2 font-semibold">Ticket médio</th>
                  <th className="px-3 py-2 font-semibold">R$/m² médio</th>
                  <th className="px-3 py-2 font-semibold">Faixa R$/m²</th>
                </tr>
              </thead>
              <tbody>
                {regioes.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-3 py-8 text-center text-slate-500">
                      Sem dados para resumir.
                    </td>
                  </tr>
                )}
                {regioes.map((r) => (
                  <tr key={r.regiao} className="border-b border-slate-100">
                    <td className="px-3 py-2.5 font-semibold text-slate-800">
                      <Building2 className="mr-1.5 inline size-4 text-emerald-600" />
                      {r.regiao}
                    </td>
                    <td className="px-3 py-2.5">{r.empreendimentos}</td>
                    <td className="px-3 py-2.5">{r.unidades || '—'}</td>
                    <td className="px-3 py-2.5">{r.unidades ? r.disponiveis : '—'}</td>
                    <td className="px-3 py-2.5">{pct(r.percentualVendido)}</td>
                    <td className="px-3 py-2.5 font-medium">{moeda(r.ticketMedio)}</td>
                    <td className="px-3 py-2.5 font-medium">{moeda(r.m2Medio)}</td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {r.m2Min === null ? '—' : `${moeda(r.m2Min)} a ${moeda(r.m2Max)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500">
            Ticket e R$/m² da região são a média dos empreendimentos. Em cada empreendimento, a
            média pondera a quantidade de unidades de cada tipologia, quando informada.
          </p>
        </TabsContent>
      </Tabs>

      <p className="text-xs text-slate-500">
        <button
          type="button"
          className="font-medium text-emerald-700 hover:underline"
          onClick={() => navigate('/blendi-terrenos')}
        >
          Ver os concorrentes no mapa Blendi Terrenos
        </button>
      </p>

      <EmpreendimentoMercadoDialog
        aberto={dialogAberto}
        onOpenChange={setDialogAberto}
        empreendimento={editando}
        cidades={cidades}
        onSalvo={aoSalvar}
      />
    </div>
  )
}
