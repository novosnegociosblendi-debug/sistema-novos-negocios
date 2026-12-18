import { useEffect, useMemo, useState } from 'react'
import { Download, FileUp, Loader2, LocateFixed, Paperclip, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/use-toast'
import { area, moeda, resumirEmpreendimento } from '@/lib/mercado'
import {
  agruparUnidades,
  importarTabelaVendas,
  unidadesComMapa,
  type MapaColunas,
  type PlanilhaLida,
} from '@/lib/tabelaVendasImport'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import {
  anexarArquivosMercado,
  buscarCep,
  buscarCoordenadas,
  removerAnexoMercado,
  salvarEmpreendimentoMercado,
  urlAnexoMercado,
} from '@/services/mercado'
import {
  PADROES_EMPREENDIMENTO,
  STATUS_EMPREENDIMENTO,
  type EmpreendimentoMercado,
  type EmpreendimentoMercadoInput,
  type LinhaTabelaVendas,
} from '@/types/mercado'

const vazio = (): EmpreendimentoMercadoInput => ({
  nome: '',
  construtora: '',
  cidade: '',
  bairro: '',
  endereco: '',
  cep: '',
  logradouro: '',
  numero: '',
  latitude: null,
  longitude: null,
  status: '',
  padrao: '',
  lancamento: '',
  entrega: '',
  total_unidades: null,
  unidades_disponiveis: null,
  data_tabela: '',
  tabela_vendas: [{ tipologia: '', area_privativa: null, preco: null, quantidade: null }],
  fonte: '',
  observacoes: '',
})

const data10 = (v?: string) => (v ? String(v).slice(0, 10) : '')
const numOuNull = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')))
const numTexto = (v?: number | null) =>
  typeof v === 'number' && Number.isFinite(v) ? String(v) : ''

function Campo({
  rotulo,
  htmlFor,
  children,
  className,
}: {
  rotulo: string
  htmlFor?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={`space-y-1.5 ${className || ''}`}>
      <Label htmlFor={htmlFor} className="text-xs font-semibold text-slate-600">
        {rotulo}
      </Label>
      {children}
    </div>
  )
}

export default function EmpreendimentoMercadoDialog({
  aberto,
  onOpenChange,
  empreendimento,
  cidades,
  onSalvo,
}: {
  aberto: boolean
  onOpenChange: (v: boolean) => void
  empreendimento: EmpreendimentoMercado | null
  cidades: string[]
  onSalvo: (e: EmpreendimentoMercado) => void
}) {
  const { toast } = useToast()
  const [f, setF] = useState<EmpreendimentoMercadoInput>(vazio())
  const [salvando, setSalvando] = useState(false)
  const [localizando, setLocalizando] = useState(false)
  const [arquivosNovos, setArquivosNovos] = useState<File[]>([])
  const [anexos, setAnexos] = useState<string[]>([])
  const [importando, setImportando] = useState<string | null>(null)
  const [importado, setImportado] = useState<{
    arquivo: string
    unidades: number
    linhas: number
    anterior: LinhaTabelaVendas[]
    planilha: PlanilhaLida | null
    mapa: MapaColunas | null
    preenchidos: string[]
  } | null>(null)

  useEffect(() => {
    if (!aberto) return
    setArquivosNovos([])
    setImportado(null)
    if (empreendimento) {
      const {
        id: _i,
        created: _c,
        updated: _u,
        expand: _e,
        anexos: a,
        criado_por: _p,
        ...resto
      } = empreendimento
      setF({
        ...vazio(),
        ...resto,
        lancamento: data10(resto.lancamento),
        entrega: data10(resto.entrega),
        data_tabela: data10(resto.data_tabela),
        tabela_vendas: resto.tabela_vendas?.length ? resto.tabela_vendas : vazio().tabela_vendas,
        logradouro: resto.logradouro || (!resto.cep && !resto.numero ? resto.endereco || '' : ''),
      })
      setAnexos(a || [])
    } else {
      setF(vazio())
      setAnexos([])
    }
  }, [aberto, empreendimento])

  const set = <K extends keyof EmpreendimentoMercadoInput>(
    k: K,
    v: EmpreendimentoMercadoInput[K],
  ) => setF((atual) => ({ ...atual, [k]: v }))
  const setLinha = (i: number, campo: keyof LinhaTabelaVendas, valor: string) =>
    setF((atual) => ({
      ...atual,
      tabela_vendas: atual.tabela_vendas.map((l, j) =>
        j === i ? { ...l, [campo]: campo === 'tipologia' ? valor : numOuNull(valor) } : l,
      ),
    }))

  const resumo = useMemo(() => resumirEmpreendimento(f), [f])

  const [buscandoCep, setBuscandoCep] = useState(false)
  const chaveEndereco = (x: EmpreendimentoMercadoInput) =>
    [x.cep, x.logradouro, x.numero, x.bairro, x.cidade]
      .map((v) => (v || '').trim().toLowerCase())
      .join('|')
  /** endereço e coordenadas como estavam ao abrir (para saber se o endereço mudou) */
  const original = useMemo(
    () =>
      empreendimento
        ? {
            chave: chaveEndereco({ ...vazio(), ...empreendimento } as EmpreendimentoMercadoInput),
            lat: empreendimento.latitude ?? null,
            lng: empreendimento.longitude ?? null,
          }
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [empreendimento, aberto],
  )
  const preencherPorCep = async (cep: string) => {
    if (cep.replace(/\D/g, '').length !== 8) return
    setBuscandoCep(true)
    try {
      const r = await buscarCep(cep)
      if (!r) {
        toast({ title: 'CEP não encontrado', variant: 'destructive' })
        return
      }
      setF((a) => ({
        ...a,
        logradouro: r.logradouro || a.logradouro,
        bairro: r.bairro || a.bairro,
        cidade: r.cidade || a.cidade,
      }))
    } catch (e) {
      toast({
        title: 'Erro ao consultar o CEP',
        description: getErrorMessage(e),
        variant: 'destructive',
      })
    } finally {
      setBuscandoCep(false)
    }
  }

  const enderecoBusca = (x: EmpreendimentoMercadoInput) => ({
    cep: x.cep,
    logradouro: x.logradouro,
    numero: x.numero,
    bairro: x.bairro,
    cidade: x.cidade,
  })

  const localizar = async () => {
    if (!f.logradouro?.trim() && !f.cep?.trim() && !f.bairro?.trim()) {
      toast({ title: 'Informe o CEP ou a rua e a cidade', variant: 'destructive' })
      return
    }
    setLocalizando(true)
    try {
      const r = await buscarCoordenadas(enderecoBusca(f))
      if (!r) {
        toast({
          title: 'Endereço não encontrado no mapa',
          description:
            'Confira o endereço ou cole as coordenadas do Google Maps (clique com o botão direito no local e copie a latitude e longitude).',
          variant: 'destructive',
        })
        return
      }
      setF((atual) => ({ ...atual, latitude: r.lat, longitude: r.lng }))
      toast({ title: `Localização encontrada (precisão: ${r.precisao})`, description: r.descricao })
    } catch (e) {
      toast({ title: 'Erro ao localizar', description: getErrorMessage(e), variant: 'destructive' })
    } finally {
      setLocalizando(false)
    }
  }

  /** Aceita "lat, lng" colado direto no campo de latitude */
  const colarCoordenadas = (texto: string) => {
    const m = /(-?\d+(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d+(?:[.,]\d+)?)/.exec(texto)
    if (m && texto.includes(',') && texto.split(',').length >= 2) {
      const lat = Number(m[1].replace(',', '.'))
      const lng = Number(m[2].replace(',', '.'))
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        setF((atual) => ({ ...atual, latitude: lat, longitude: lng }))
        return true
      }
    }
    return false
  }

  const importar = async (arquivo: File | undefined) => {
    if (!arquivo) return
    setImportando(
      arquivo.type.startsWith('image/')
        ? 'Lendo a imagem (reconhecimento de texto), pode levar alguns segundos…'
        : 'Lendo o arquivo…',
    )
    try {
      const r = await importarTabelaVendas(arquivo)
      if (!r.linhas.length) {
        toast({
          title: 'Não encontramos unidades com preço no arquivo',
          description:
            'Confira se o arquivo traz área e valor das unidades. Você pode digitar a tabela à mão; o arquivo fica anexado.',
          variant: 'destructive',
        })
      } else {
        const anterior = f.tabela_vendas
        const preenchidos: string[] = []
        const extras: Partial<EmpreendimentoMercadoInput> = {}
        if (!f.nome.trim() && r.meta.empreendimento) {
          extras.nome = r.meta.empreendimento
          preenchidos.push('nome')
        }
        if (!f.cidade.trim() && r.meta.cidade) {
          extras.cidade = r.meta.cidade
          preenchidos.push('cidade')
        }
        if (f.unidades_disponiveis == null && r.meta.disponiveis !== undefined) {
          extras.unidades_disponiveis = r.meta.disponiveis
          preenchidos.push('unidades disponíveis')
        }
        setF((a) => ({ ...a, ...extras, tabela_vendas: r.linhas }))
        setImportado({
          arquivo: arquivo.name,
          unidades: r.unidades.length,
          linhas: r.linhas.length,
          anterior,
          planilha: r.planilha,
          mapa: r.planilha?.mapa ?? null,
          preenchidos,
        })
      }
      // o arquivo original fica anexado ao empreendimento ao salvar
      setArquivosNovos((atual) => [...atual.filter((x) => x.name !== arquivo.name), arquivo])
    } catch (e) {
      toast({
        title: 'Erro ao ler o arquivo',
        description: getErrorMessage(e),
        variant: 'destructive',
      })
    } finally {
      setImportando(null)
    }
  }

  /** Usuário corrigiu qual coluna é área / preço / tipologia */
  const trocarColuna = (campo: keyof MapaColunas, j: number) => {
    if (!importado?.planilha || !importado.mapa) return
    const mapa = { ...importado.mapa, [campo]: j }
    const unidades = unidadesComMapa(importado.planilha, mapa)
    const linhas = agruparUnidades(unidades)
    setF((a) => ({ ...a, tabela_vendas: linhas }))
    setImportado({ ...importado, mapa, unidades: unidades.length, linhas: linhas.length })
  }

  const salvar = async () => {
    if (!f.nome.trim() || !f.cidade.trim()) {
      toast({ title: 'Preencha o nome e a cidade', variant: 'destructive' })
      return
    }
    setSalvando(true)
    try {
      // sem pin ainda: tenta localizar pelo endereço antes de salvar
      let coords: { latitude: number; longitude: number } | null = null
      let semPin = false
      let pinAntigo = false
      // endereço mudou e as coordenadas continuam as antigas → relocaliza
      const enderecoMudou =
        original !== null &&
        original.chave !== chaveEndereco(f) &&
        f.latitude === original.lat &&
        f.longitude === original.lng
      if (
        (f.latitude == null || f.longitude == null || enderecoMudou) &&
        (f.logradouro?.trim() || f.cep?.trim() || f.bairro?.trim())
      ) {
        try {
          const r = await buscarCoordenadas(enderecoBusca(f))
          if (r) coords = { latitude: r.lat, longitude: r.lng }
          else semPin = true
        } catch {
          semPin = true
        }
        // relocalização falhou mas já havia pin: mantém o anterior e avisa
        if (semPin && enderecoMudou) pinAntigo = true
      }
      const dados: EmpreendimentoMercadoInput = {
        ...f,
        ...(coords || {}),
        endereco: [f.logradouro?.trim(), f.numero?.trim()].filter(Boolean).join(', '),
        nome: f.nome.trim(),
        cidade: f.cidade.trim(),
        tabela_vendas: f.tabela_vendas.filter(
          (l) => l.tipologia.trim() || l.preco !== null || l.area_privativa !== null,
        ),
      }
      let salvo = await salvarEmpreendimentoMercado(dados, empreendimento?.id)
      if (arquivosNovos.length) salvo = await anexarArquivosMercado(salvo.id, arquivosNovos)
      onSalvo({ ...salvo, tabela_vendas: dados.tabela_vendas })
      toast(
        pinAntigo
          ? {
              title: 'Salvo, mas o pin continua no local anterior',
              description:
                'O novo endereço não foi encontrado no mapa. Cole as coordenadas do Google Maps para corrigir o pin.',
              variant: 'destructive',
            }
          : semPin
            ? {
                title: 'Salvo, mas sem pin no mapa',
                description:
                  'O endereço não foi encontrado. Abra o cadastro e cole as coordenadas do Google Maps para o pin aparecer.',
                variant: 'destructive',
              }
            : { title: empreendimento ? 'Empreendimento atualizado' : 'Empreendimento cadastrado' },
      )
      onOpenChange(false)
    } catch (e) {
      toast({ title: 'Erro ao salvar', description: getErrorMessage(e), variant: 'destructive' })
    } finally {
      setSalvando(false)
    }
  }

  const removerAnexo = async (nome: string) => {
    if (!empreendimento) return
    try {
      const atualizado = await removerAnexoMercado(empreendimento.id, nome)
      setAnexos(atualizado.anexos || [])
      onSalvo({ ...atualizado, tabela_vendas: f.tabela_vendas })
    } catch (e) {
      toast({ title: 'Erro ao remover', description: getErrorMessage(e), variant: 'destructive' })
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-[min(96vw,56rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {empreendimento ? 'Editar empreendimento' : 'Novo empreendimento concorrente'}
          </DialogTitle>
          <DialogDescription>
            Com o endereço localizado, o empreendimento aparece como pin no mapa Blendi Terrenos.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          <section className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="* Nome do empreendimento" htmlFor="m-nome">
              <Input id="m-nome" value={f.nome} onChange={(e) => set('nome', e.target.value)} />
            </Campo>
            <Campo rotulo="Construtora / incorporadora" htmlFor="m-construtora">
              <Input
                id="m-construtora"
                value={f.construtora || ''}
                onChange={(e) => set('construtora', e.target.value)}
              />
            </Campo>
            <Campo rotulo="Status" htmlFor="m-status">
              <Select value={f.status || ''} onValueChange={(v) => set('status', v)}>
                <SelectTrigger id="m-status">
                  <SelectValue placeholder="Escolha" />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_EMPREENDIMENTO.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo rotulo="Padrão" htmlFor="m-padrao">
              <Select value={f.padrao || ''} onValueChange={(v) => set('padrao', v)}>
                <SelectTrigger id="m-padrao">
                  <SelectValue placeholder="Escolha" />
                </SelectTrigger>
                <SelectContent>
                  {PADROES_EMPREENDIMENTO.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
          </section>

          <section className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <p className="text-sm font-semibold text-slate-800">Localização</p>
            <div className="grid gap-4 sm:grid-cols-6">
              <Campo rotulo="CEP" htmlFor="m-cep" className="sm:col-span-2">
                <div className="relative">
                  <Input
                    id="m-cep"
                    inputMode="numeric"
                    placeholder="00000-000"
                    value={f.cep || ''}
                    onChange={(e) => {
                      const d = e.target.value.replace(/\D/g, '').slice(0, 8)
                      const v = d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d
                      set('cep', v)
                      if (d.length === 8) preencherPorCep(d)
                    }}
                  />
                  {buscandoCep && (
                    <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-slate-400" />
                  )}
                </div>
              </Campo>
              <Campo rotulo="Rua" htmlFor="m-rua" className="sm:col-span-3">
                <Input
                  id="m-rua"
                  placeholder="Nome da rua / avenida"
                  value={f.logradouro || ''}
                  onChange={(e) => set('logradouro', e.target.value)}
                />
              </Campo>
              <Campo rotulo="Número" htmlFor="m-numero">
                <Input
                  id="m-numero"
                  value={f.numero || ''}
                  onChange={(e) => set('numero', e.target.value)}
                />
              </Campo>
              <Campo rotulo="Bairro" htmlFor="m-bairro" className="sm:col-span-3">
                <Input
                  id="m-bairro"
                  value={f.bairro || ''}
                  onChange={(e) => set('bairro', e.target.value)}
                />
              </Campo>
              <Campo rotulo="* Cidade" htmlFor="m-cidade" className="sm:col-span-3">
                <Input
                  id="m-cidade"
                  list="m-cidades"
                  value={f.cidade}
                  onChange={(e) => set('cidade', e.target.value)}
                />
                <datalist id="m-cidades">
                  {cidades.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </Campo>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={localizar}
                disabled={localizando}
              >
                {localizando ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                ) : (
                  <LocateFixed className="mr-1.5 size-4" />
                )}
                Localizar no mapa pelo endereço
              </Button>
              <Campo rotulo="Latitude" htmlFor="m-lat" className="w-36">
                <Input
                  id="m-lat"
                  inputMode="decimal"
                  placeholder="-23,3045"
                  value={numTexto(f.latitude)}
                  onPaste={(e) => {
                    if (colarCoordenadas(e.clipboardData.getData('text'))) e.preventDefault()
                  }}
                  onChange={(e) => set('latitude', numOuNull(e.target.value))}
                />
              </Campo>
              <Campo rotulo="Longitude" htmlFor="m-lng" className="w-36">
                <Input
                  id="m-lng"
                  inputMode="decimal"
                  placeholder="-51,1696"
                  value={numTexto(f.longitude)}
                  onChange={(e) => set('longitude', numOuNull(e.target.value))}
                />
              </Campo>
            </div>
            <p className="text-xs text-slate-500">
              Ao digitar o CEP, rua, bairro e cidade são preenchidos sozinhos. Ao salvar, o sistema
              localiza o endereço e grava o pin no mapa Blendi Terrenos. Se não encontrar, copie as
              coordenadas no Google Maps e cole no campo Latitude: as duas são preenchidas de uma
              vez.
            </p>
          </section>

          <section className="grid gap-4 sm:grid-cols-4">
            <Campo rotulo="Lançamento" htmlFor="m-lancamento">
              <Input
                id="m-lancamento"
                type="date"
                value={f.lancamento || ''}
                onChange={(e) => set('lancamento', e.target.value)}
              />
            </Campo>
            <Campo rotulo="Previsão de entrega" htmlFor="m-entrega">
              <Input
                id="m-entrega"
                type="date"
                value={f.entrega || ''}
                onChange={(e) => set('entrega', e.target.value)}
              />
            </Campo>
            <Campo rotulo="Total de unidades" htmlFor="m-total">
              <Input
                id="m-total"
                type="number"
                min={0}
                value={numTexto(f.total_unidades)}
                onChange={(e) => set('total_unidades', numOuNull(e.target.value))}
              />
            </Campo>
            <Campo rotulo="Unidades disponíveis" htmlFor="m-disp">
              <Input
                id="m-disp"
                type="number"
                min={0}
                value={numTexto(f.unidades_disponiveis)}
                onChange={(e) => set('unidades_disponiveis', numOuNull(e.target.value))}
              />
            </Campo>
          </section>

          <section className="space-y-3 rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-800">Tabela de vendas</p>
                <p className="text-xs text-slate-500">
                  Uma linha por tipologia. O R$/m² é calculado sozinho.
                </p>
              </div>
              <Campo rotulo="Data da tabela" htmlFor="m-data-tabela" className="w-44">
                <Input
                  id="m-data-tabela"
                  type="date"
                  value={f.data_tabela || ''}
                  onChange={(e) => set('data_tabela', e.target.value)}
                />
              </Campo>
            </div>
            <div className="relative flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-emerald-300 bg-emerald-50/50 p-3">
              <label
                htmlFor="m-importar-tabela"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#0a6821] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#08561b]"
              >
                {importando ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <FileUp className="size-4" />
                )}
                Subir tabela de vendas
              </label>
              <input
                id="m-importar-tabela"
                type="file"
                className="sr-only"
                accept=".pdf,.xlsx,.xls,.xlsm,.csv,.ods,image/*"
                disabled={Boolean(importando)}
                onChange={(e) => {
                  importar(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
              <span className="text-xs text-slate-600">
                {importando ||
                  'PDF, Excel/CSV ou print/foto. O sistema lê área e preço de cada unidade e preenche a tabela.'}
              </span>
            </div>
            {importado && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border-l-4 border-[#a76d12] bg-amber-50 p-2.5 text-xs text-slate-700">
                <span>
                  ⚠ Atenção: lidas <strong>{importado.unidades}</strong> unidade(s) de "
                  {importado.arquivo}", agrupadas em <strong>{importado.linhas}</strong> linha(s).
                  Confira tipologias, áreas e preços antes de salvar.
                  {importado.preenchidos.length > 0 &&
                    ` Também preenchido pelo arquivo: ${importado.preenchidos.join(', ')}.`}
                </span>
                <button
                  type="button"
                  className="font-medium text-[#0a6821] hover:underline"
                  onClick={() => {
                    setF((a) => ({ ...a, tabela_vendas: importado.anterior }))
                    setImportado(null)
                  }}
                >
                  Desfazer
                </button>
              </div>
            )}
            {importado?.planilha && importado.mapa && (
              <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3">
                <p className="text-xs font-semibold text-slate-600 sm:col-span-3">
                  Colunas usadas da planilha. Se alguma estiver errada, troque aqui e a tabela é
                  refeita.
                </p>
                {(
                  [
                    ['preco', 'Preço da unidade'],
                    ['area', 'Área privativa'],
                    ['tipologia', 'Tipologia'],
                  ] as const
                ).map(([campo, rotulo]) => (
                  <Campo key={campo} rotulo={rotulo} htmlFor={`m-col-${campo}`}>
                    <Select
                      value={String(importado.mapa![campo])}
                      onValueChange={(v) => trocarColuna(campo, Number(v))}
                    >
                      <SelectTrigger id={`m-col-${campo}`} className="bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="-1">Não tem</SelectItem>
                        {importado.planilha!.cabecalho.map((c, j) =>
                          c ? (
                            <SelectItem key={j} value={String(j)}>
                              {c}
                            </SelectItem>
                          ) : null,
                        )}
                      </SelectContent>
                    </Select>
                  </Campo>
                ))}
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[40rem] text-sm">
                <thead>
                  <tr className="bg-[#c7d300] text-left text-xs text-slate-800">
                    <th className="px-2 py-1.5 font-semibold">Tipologia</th>
                    <th className="px-2 py-1.5 font-semibold">Área privativa (m²)</th>
                    <th className="px-2 py-1.5 font-semibold">Preço (R$)</th>
                    <th className="px-2 py-1.5 font-semibold">Qtd. unidades</th>
                    <th className="px-2 py-1.5 font-semibold">R$/m²</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody>
                  {f.tabela_vendas.map((l, i) => (
                    <tr key={i} className="border-b border-slate-100">
                      <td className="px-1 py-1">
                        <Input
                          aria-label={`Tipologia linha ${i + 1}`}
                          placeholder="Ex.: 2 quartos"
                          value={l.tipologia}
                          onChange={(e) => setLinha(i, 'tipologia', e.target.value)}
                        />
                      </td>
                      <td className="px-1 py-1">
                        <Input
                          aria-label={`Área linha ${i + 1}`}
                          inputMode="decimal"
                          value={numTexto(l.area_privativa)}
                          onChange={(e) => setLinha(i, 'area_privativa', e.target.value)}
                        />
                      </td>
                      <td className="px-1 py-1">
                        <Input
                          aria-label={`Preço linha ${i + 1}`}
                          inputMode="decimal"
                          value={numTexto(l.preco)}
                          onChange={(e) => setLinha(i, 'preco', e.target.value)}
                        />
                      </td>
                      <td className="px-1 py-1">
                        <Input
                          aria-label={`Quantidade linha ${i + 1}`}
                          inputMode="numeric"
                          value={numTexto(l.quantidade)}
                          onChange={(e) => setLinha(i, 'quantidade', e.target.value)}
                        />
                      </td>
                      <td className="px-2 py-1 text-slate-700">
                        {l.preco && l.area_privativa ? moeda(l.preco / l.area_privativa) : '—'}
                      </td>
                      <td>
                        <button
                          type="button"
                          aria-label={`Remover linha ${i + 1}`}
                          className="text-slate-400 hover:text-red-600"
                          onClick={() =>
                            setF((a) => ({
                              ...a,
                              tabela_vendas: a.tabela_vendas.filter((_, j) => j !== i),
                            }))
                          }
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700 hover:underline"
              onClick={() =>
                setF((a) => ({
                  ...a,
                  tabela_vendas: [
                    ...a.tabela_vendas,
                    { tipologia: '', area_privativa: null, preco: null, quantidade: null },
                  ],
                }))
              }
            >
              <Plus className="size-4" /> Adicionar tipologia
            </button>
            <div className="grid gap-2 rounded-lg bg-emerald-50 p-3 text-sm sm:grid-cols-3">
              <p>
                <span className="text-xs text-slate-500">Ticket médio</span>
                <br />
                <strong className="text-slate-800">{moeda(resumo.ticketMedio)}</strong>
              </p>
              <p>
                <span className="text-xs text-slate-500">R$/m² médio</span>
                <br />
                <strong className="text-slate-800">{moeda(resumo.m2Medio)}</strong>
              </p>
              <p>
                <span className="text-xs text-slate-500">Áreas</span>
                <br />
                <strong className="text-slate-800">
                  {resumo.areaMin === null
                    ? '—'
                    : resumo.areaMin === resumo.areaMax
                      ? area(resumo.areaMin)
                      : `${area(resumo.areaMin)} a ${area(resumo.areaMax)}`}
                </strong>
              </p>
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Fonte da informação" htmlFor="m-fonte">
              <Input
                id="m-fonte"
                placeholder="Ex.: plantão de vendas, site, corretor"
                value={f.fonte || ''}
                onChange={(e) => set('fonte', e.target.value)}
              />
            </Campo>
            <Campo rotulo="Anexos (tabela de vendas em PDF, fotos, folder)" htmlFor="m-anexos">
              <Input
                id="m-anexos"
                type="file"
                multiple
                onChange={(e) => setArquivosNovos(Array.from(e.target.files || []))}
              />
            </Campo>
            {anexos.length > 0 && empreendimento && (
              <div className="space-y-1 sm:col-span-2">
                {anexos.map((a) => (
                  <div
                    key={a}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
                  >
                    <span className="flex min-w-0 items-center gap-2 truncate">
                      <Paperclip className="size-4 shrink-0 text-slate-400" />
                      {a}
                    </span>
                    <span className="flex items-center gap-2">
                      <a
                        href={urlAnexoMercado(empreendimento, a)}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Baixar ${a}`}
                        className="text-slate-500 hover:text-emerald-700"
                      >
                        <Download className="size-4" />
                      </a>
                      <button
                        type="button"
                        aria-label={`Remover ${a}`}
                        className="text-slate-400 hover:text-red-600"
                        onClick={() => removerAnexo(a)}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            )}
            <Campo rotulo="Observações" htmlFor="m-obs" className="sm:col-span-2">
              <Textarea
                id="m-obs"
                rows={3}
                value={f.observacoes || ''}
                onChange={(e) => set('observacoes', e.target.value)}
              />
            </Campo>
          </section>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            onClick={salvar}
            disabled={salvando}
            className="bg-[#0a6821] text-white hover:bg-[#08561b]"
          >
            {salvando && <Loader2 className="mr-1.5 size-4 animate-spin" />}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
