import { useState, useMemo, useRef, useEffect } from 'react'
import {
  Search,
  PhoneCall,
  Calendar,
  Building,
  Phone,
  Mail,
  MapPin,
  Trash2,
  SlidersHorizontal,
  Plus,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Info,
  ExternalLink,
  MessageCircle,
  Clock,
  Sparkles,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatarDataBR, obterHojeBR } from '@/lib/utils'
import type { ParceiroCadastroItem, SemaforoContato } from '@/types/parceiros-cadastro'

interface ControleContatosTabelaProps {
  parceiros: ParceiroCadastroItem[]
  carregando: boolean
  onLigueiHoje: (parceiro: ParceiroCadastroItem) => void
  onRegistrarManual: (parceiro: ParceiroCadastroItem) => void
  onExcluirParceiro?: (parceiro: ParceiroCadastroItem) => void
  onAbrirNovoCorretor: () => void
  onAbrirImportador: () => void
}

type OrdenacaoCampo =
  | 'diasSemContato'
  | 'nome'
  | 'data_ultimo_contato'
  | 'nivel'
  | 'quantidade_terrenos'
  | 'terrenos_total'

export default function ControleContatosTabela({
  parceiros,
  carregando,
  onLigueiHoje,
  onRegistrarManual,
  onExcluirParceiro,
  onAbrirNovoCorretor,
  onAbrirImportador,
}: ControleContatosTabelaProps) {
  const [busca, setBusca] = useState('')
  const [filtroSemaforo, setFiltroSemaforo] = useState<'todos' | SemaforoContato>('todos')
  const [filtroStatusContato, setFiltroStatusContato] = useState<string>('todos')
  const [filtroNivel, setFiltroNivel] = useState<string>('todos')
  const [filtroCidade, setFiltroCidade] = useState<string>('todas')
  const [filtroVencimento, setFiltroVencimento] = useState<
    'todos' | 'dentro_do_prazo' | 'vencidos' | 'nunca_contatados'
  >('todos')
  const [ordenacao, setOrdenacao] = useState<OrdenacaoCampo>('diasSemContato')
  const [direcaoAsc, setDirecaoAsc] = useState<boolean>(false) // decrescente = mais dias sem contato primeiro

  // Modal de Detalhes da Linha Selecionada
  const [parceiroDetalhe, setParceiroDetalhe] = useState<ParceiroCadastroItem | null>(null)

  // Controle de scroll horizontal do container
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const verificarScroll = () => {
    const el = scrollContainerRef.current
    if (!el) return
    const temOverflow = el.scrollWidth > el.clientWidth + 2
    setCanScrollLeft(el.scrollLeft > 4)
    setCanScrollRight(temOverflow && el.scrollLeft < el.scrollWidth - el.clientWidth - 4)
  }

  useEffect(() => {
    verificarScroll()
    const el = scrollContainerRef.current
    if (!el) return
    const onScroll = () => verificarScroll()
    el.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      el.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [parceiros])

  const rolarTabela = (direcao: 'esquerda' | 'direita') => {
    const el = scrollContainerRef.current
    if (!el) return
    const offset = direcao === 'esquerda' ? -350 : 350
    el.scrollBy({ left: offset, behavior: 'smooth' })
  }

  // Lista deduplicada e ordenada de cidades presentes nos parceiros
  const cidadesDisponiveis = useMemo(() => {
    const setCidades = new Set<string>()
    for (const p of parceiros) {
      const mun = (p.municipio || '').trim()
      if (mun) {
        setCidades.add(mun)
      }
    }
    return Array.from(setCidades).sort((a, b) =>
      a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }),
    )
  }, [parceiros])

  // Filtros aplicados
  const parceirosFiltrados = useMemo(() => {
    return parceiros.filter((p) => {
      if (busca.trim()) {
        const q = busca.toLowerCase()
        const matchNome = (p.nome || '').toLowerCase().includes(q)
        const matchEmp = (p.empresa || '').toLowerCase().includes(q)
        const matchTel = (p.telefone || '').toLowerCase().includes(q)
        const matchMun = (p.municipio || '').toLowerCase().includes(q)
        const matchMail = (p.email || '').toLowerCase().includes(q)
        if (!matchNome && !matchEmp && !matchTel && !matchMun && !matchMail) return false
      }

      if (filtroSemaforo !== 'todos' && p.semaforo !== filtroSemaforo) {
        return false
      }

      if (filtroStatusContato !== 'todos' && p.status_do_contato !== filtroStatusContato) {
        return false
      }

      if (filtroNivel !== 'todos' && String(p.nivel) !== filtroNivel) {
        return false
      }

      if (filtroCidade !== 'todas') {
        const mun = (p.municipio || '').trim().toLowerCase()
        if (mun !== filtroCidade.trim().toLowerCase()) {
          return false
        }
      }

      if (filtroVencimento !== 'todos') {
        if (filtroVencimento === 'dentro_do_prazo') {
          // Corretores dentro do prazo de 7 dias sem contato (semáforo verde / diasSemContato <= 7 e não nuncaContatado)
          if (p.semaforo !== 'verde') return false
        } else if (filtroVencimento === 'vencidos') {
          // Vencidos = mais de 7 dias (amarelo 8–14 e vermelho 15+ / nunca contatados)
          if (p.semaforo === 'verde') return false
        } else if (filtroVencimento === 'nunca_contatados') {
          if (!p.nuncaContatado) return false
        }
      }

      return true
    })
  }, [
    parceiros,
    busca,
    filtroSemaforo,
    filtroStatusContato,
    filtroNivel,
    filtroCidade,
    filtroVencimento,
  ])

  // Ordenação: lista com os mais antigos primeiro por padrão (maior número de dias sem contato)
  const parceirosOrdenados = useMemo(() => {
    const copia = [...parceirosFiltrados]
    copia.sort((a, b) => {
      let valA: number | string = ''
      let valB: number | string = ''

      if (ordenacao === 'diasSemContato') {
        valA = a.diasSemContato ?? 9999
        valB = b.diasSemContato ?? 9999
      } else if (ordenacao === 'nome') {
        valA = (a.nome || '').toLowerCase()
        valB = (b.nome || '').toLowerCase()
      } else if (ordenacao === 'data_ultimo_contato') {
        valA = a.data_ultimo_contato || ''
        valB = b.data_ultimo_contato || ''
      } else if (ordenacao === 'nivel') {
        valA = Number(a.nivel || 2)
        valB = Number(b.nivel || 2)
      } else if (ordenacao === 'quantidade_terrenos' || ordenacao === 'terrenos_total') {
        valA = Number(a.contagemTerrenos?.total ?? a.quantidade_terrenos ?? 0)
        valB = Number(b.contagemTerrenos?.total ?? b.quantidade_terrenos ?? 0)
      }

      if (valA < valB) return direcaoAsc ? -1 : 1
      if (valA > valB) return direcaoAsc ? 1 : -1
      return 0
    })
    return copia
  }, [parceirosFiltrados, ordenacao, direcaoAsc])

  // Contadores rápidos para resumo
  const totaisSemaforo = useMemo(() => {
    let verde = 0
    let amarelo = 0
    let vermelho = 0
    for (const p of parceiros) {
      if (p.semaforo === 'verde') verde++
      else if (p.semaforo === 'amarelo') amarelo++
      else vermelho++
    }
    return { verde, amarelo, vermelho, total: parceiros.length }
  }, [parceiros])

  const alternarOrdenacao = (campo: OrdenacaoCampo) => {
    if (ordenacao === campo) {
      setDirecaoAsc(!direcaoAsc)
    } else {
      setOrdenacao(campo)
      // Terrenos e dias sem contato: por padrão decrescente (mais terrenos primeiro, mais dias primeiro)
      if (
        campo === 'terrenos_total' ||
        campo === 'quantidade_terrenos' ||
        campo === 'diasSemContato'
      ) {
        setDirecaoAsc(false)
      } else {
        setDirecaoAsc(true)
      }
    }
  }

  return (
    <div className="space-y-4">
      {/* Cards de Resumo do Semáforo */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div
          onClick={() => setFiltroSemaforo('todos')}
          className={`cursor-pointer p-3.5 rounded-xl border transition-all ${
            filtroSemaforo === 'todos'
              ? 'border-slate-800 bg-slate-900 text-white shadow-xs'
              : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider block opacity-75">
            Total de Parceiros
          </span>
          <p className="text-2xl font-black mt-0.5">{totaisSemaforo.total}</p>
          <span className="text-[11px] opacity-70">Cadastrados no CRM</span>
        </div>

        <div
          onClick={() => setFiltroSemaforo(filtroSemaforo === 'verde' ? 'todos' : 'verde')}
          className={`cursor-pointer p-3.5 rounded-xl border transition-all ${
            filtroSemaforo === 'verde'
              ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
              : 'border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/60 text-emerald-950'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider">Verde (≤ 7 dias)</span>
            <span className="size-2 rounded-full bg-emerald-500 ring-2 ring-emerald-300" />
          </div>
          <p className="text-2xl font-black mt-0.5">{totaisSemaforo.verde}</p>
          <span className="text-[11px] opacity-80">Em dia com o relacionamento</span>
        </div>

        <div
          onClick={() => setFiltroSemaforo(filtroSemaforo === 'amarelo' ? 'todos' : 'amarelo')}
          className={`cursor-pointer p-3.5 rounded-xl border transition-all ${
            filtroSemaforo === 'amarelo'
              ? 'border-amber-500 bg-amber-500 text-white shadow-xs'
              : 'border-amber-200 bg-amber-50/70 hover:bg-amber-100/60 text-amber-950'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider">
              Amarelo (8–14 dias)
            </span>
            <span className="size-2 rounded-full bg-amber-500 ring-2 ring-amber-300" />
          </div>
          <p className="text-2xl font-black mt-0.5">{totaisSemaforo.amarelo}</p>
          <span className="text-[11px] opacity-80">Atenção: contato recente necessário</span>
        </div>

        <div
          onClick={() => setFiltroSemaforo(filtroSemaforo === 'vermelho' ? 'todos' : 'vermelho')}
          className={`cursor-pointer p-3.5 rounded-xl border transition-all ${
            filtroSemaforo === 'vermelho'
              ? 'border-red-600 bg-red-600 text-white shadow-xs'
              : 'border-red-200 bg-red-50/70 hover:bg-red-100/60 text-red-950'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider">
              Vermelho (15+ dias / Nunca)
            </span>
            <span className="size-2 rounded-full bg-red-500 ring-2 ring-red-300 animate-pulse" />
          </div>
          <p className="text-2xl font-black mt-0.5">{totaisSemaforo.vermelho}</p>
          <span className="text-[11px] opacity-80">Urgente: ligar hoje</span>
        </div>
      </div>

      {/* Barra de Filtros, Busca e Navegação da Tabela */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-center gap-2 flex-1">
          <div className="relative w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por corretor, imobiliária, telefone ou cidade..."
              className="h-9 bg-white pl-9 text-xs border-slate-200"
            />
          </div>

          <Select value={filtroStatusContato} onValueChange={setFiltroStatusContato}>
            <SelectTrigger className="h-9 w-full sm:w-44 bg-white text-xs border-slate-200">
              <SelectValue placeholder="Status Contato" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os Status</SelectItem>
              <SelectItem value="Ativo">Ativo</SelectItem>
              <SelectItem value="Aguardando resposta">Aguardando resposta</SelectItem>
              <SelectItem value="Sem resposta">Sem resposta</SelectItem>
              <SelectItem value="Contato não realizado">Contato não realizado</SelectItem>
              <SelectItem value="Inativo">Inativo</SelectItem>
            </SelectContent>
          </Select>

          <Select value={filtroNivel} onValueChange={setFiltroNivel}>
            <SelectTrigger className="h-9 w-full sm:w-32 bg-white text-xs border-slate-200">
              <SelectValue placeholder="Nível" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos Níveis</SelectItem>
              <SelectItem value="1">Nível 1 (Top)</SelectItem>
              <SelectItem value="2">Nível 2</SelectItem>
              <SelectItem value="3">Nível 3</SelectItem>
            </SelectContent>
          </Select>

          {/* Filtro por Cidade */}
          <Select value={filtroCidade} onValueChange={setFiltroCidade}>
            <SelectTrigger className="h-9 w-full sm:w-44 bg-white text-xs border-slate-200">
              <SelectValue placeholder="Todas as cidades" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="todas">Todas as cidades</SelectItem>
              {cidadesDisponiveis.map((cidade) => (
                <SelectItem key={cidade} value={cidade}>
                  {cidade}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Filtro por Vencimento */}
          <Select
            value={filtroVencimento}
            onValueChange={(val) =>
              setFiltroVencimento(
                val as 'todos' | 'dentro_do_prazo' | 'vencidos' | 'nunca_contatados',
              )
            }
          >
            <SelectTrigger className="h-9 w-full sm:w-52 bg-white text-xs border-slate-200">
              <SelectValue placeholder="Vencimento" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os prazos</SelectItem>
              <SelectItem value="dentro_do_prazo">Dentro do prazo (não venceram · ≤ 7d)</SelectItem>
              <SelectItem value="vencidos">Vencidos (&gt; 7 dias)</SelectItem>
              <SelectItem value="nunca_contatados">Nunca contatados</SelectItem>
            </SelectContent>
          </Select>

          {(filtroSemaforo !== 'todos' ||
            filtroStatusContato !== 'todos' ||
            filtroNivel !== 'todos' ||
            filtroCidade !== 'todas' ||
            filtroVencimento !== 'todos' ||
            busca.trim() !== '') && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setBusca('')
                setFiltroSemaforo('todos')
                setFiltroStatusContato('todos')
                setFiltroNivel('todos')
                setFiltroCidade('todas')
                setFiltroVencimento('todos')
              }}
              className="h-9 text-xs text-slate-600 hover:text-slate-900 shrink-0"
              title="Limpar todos os filtros da tabela"
            >
              Limpar Filtros ✕
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2 justify-end">
          {/* Controles visuais de rolagem horizontal da tabela */}
          <div className="hidden sm:flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => rolarTabela('esquerda')}
              disabled={!canScrollLeft}
              className="h-7 w-7 p-0 text-slate-600 hover:text-slate-900 disabled:opacity-30"
              title="Rolar planilha para a esquerda"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span className="text-[10px] font-semibold text-slate-400 px-1 select-none">
              Planilha
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => rolarTabela('direita')}
              disabled={!canScrollRight}
              className="h-7 w-7 p-0 text-slate-600 hover:text-slate-900 disabled:opacity-30"
              title="Rolar planilha para a direita (ver últimas colunas e ações)"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>

          <Button
            size="sm"
            onClick={onAbrirNovoCorretor}
            className="h-9 text-xs bg-emerald-700 hover:bg-emerald-800 text-white gap-1.5"
          >
            <Plus className="size-3.5" />
            <span>Cadastrar Corretor</span>
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={onAbrirImportador}
            className="h-9 text-xs bg-white border-emerald-300 text-emerald-800 hover:bg-emerald-50 gap-1.5 font-semibold"
          >
            <SlidersHorizontal className="size-3.5 text-emerald-700" />
            <span>Importar Planilha</span>
          </Button>
        </div>
      </div>

      {/* Indicador sutil de rolagem horizontal se houver colunas além do viewport */}
      {canScrollRight && (
        <div className="flex items-center justify-between text-[11px] text-emerald-800 bg-emerald-50/80 border border-emerald-200 rounded-lg px-3 py-1.5">
          <div className="flex items-center gap-1.5">
            <Info className="size-3.5 text-emerald-600 shrink-0" />
            <span>
              Mais colunas disponíveis à direita (Último Contato e Ações). Use a barra de rolagem, o
              touchpad ou clique na linha para abrir o resumo completo.
            </span>
          </div>
          <button
            type="button"
            onClick={() => rolarTabela('direita')}
            className="font-bold underline hover:text-emerald-950 text-xs shrink-0 ml-2"
          >
            Ver ações →
          </button>
        </div>
      )}

      {/* Tabela de Controle de Contatos com Semáforo */}
      <div className="relative rounded-xl border border-slate-200 bg-white shadow-xs">
        {/* Sombra de indicação de scroll lateral */}
        {canScrollLeft && (
          <div
            onClick={() => rolarTabela('esquerda')}
            className="cursor-pointer absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-slate-900/10 to-transparent pointer-events-auto z-20 flex items-center justify-start pl-1 group"
            title="Rolar à esquerda"
          >
            <span className="size-5 rounded-full bg-white/90 shadow grid place-items-center text-slate-700 opacity-60 group-hover:opacity-100 transition-opacity">
              <ChevronLeft className="size-3.5" />
            </span>
          </div>
        )}
        {canScrollRight && (
          <div
            onClick={() => rolarTabela('direita')}
            className="cursor-pointer absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-slate-900/10 to-transparent pointer-events-auto z-20 flex items-center justify-end pr-1 group"
            title="Rolar à direita para ver ações"
          >
            <span className="size-5 rounded-full bg-white/90 shadow grid place-items-center text-slate-700 opacity-60 group-hover:opacity-100 transition-opacity">
              <ChevronRight className="size-3.5" />
            </span>
          </div>
        )}

        <div
          ref={scrollContainerRef}
          onScroll={verificarScroll}
          tabIndex={0}
          aria-label="Tabela de contatos dos corretores com rolagem horizontal"
          className="overflow-x-auto w-full focus:outline-none focus:ring-1 focus:ring-emerald-500/30 rounded-xl"
        >
          <table className="w-full text-left text-xs sm:text-sm min-w-[1360px] border-collapse">
            <thead className="border-b bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500 select-none">
              <tr>
                {/* Semáforo / Dias */}
                <th
                  className="px-3.5 py-3 cursor-pointer hover:bg-slate-100 transition-colors w-[150px] min-w-[150px] text-center"
                  onClick={() => alternarOrdenacao('diasSemContato')}
                  title="Clique para ordenar (mais antigos primeiro por padrão)"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>Semáforo / Dias</span>
                    <ArrowUpDown className="size-3 text-slate-400" />
                  </div>
                </th>

                {/* Corretor */}
                <th
                  className="px-3.5 py-3 cursor-pointer hover:bg-slate-100 transition-colors w-[180px] min-w-[180px]"
                  onClick={() => alternarOrdenacao('nome')}
                >
                  <div className="flex items-center gap-1">
                    <span>Corretor</span>
                    <ArrowUpDown className="size-3 text-slate-400" />
                  </div>
                </th>

                {/* Terrenos Vinculados (Pipeline / Prospecção Ativa / Total) */}
                <th
                  className="px-3 py-3 cursor-pointer hover:bg-slate-100 transition-colors w-[230px] min-w-[220px]"
                  onClick={() => alternarOrdenacao('terrenos_total')}
                  title="Clique para ordenar por quantidade de terrenos (mais terrenos primeiro)"
                >
                  <div className="flex items-center gap-1">
                    <span>Terrenos</span>
                    <ArrowUpDown className="size-3 text-slate-400" />
                  </div>
                </th>

                {/* Empresa */}
                <th className="px-3 py-3 w-[140px] min-w-[130px]">Empresa</th>

                {/* Município */}
                <th className="px-3 py-3 w-[110px] min-w-[100px]">Município</th>

                {/* Telefone / E-mail */}
                <th className="px-3 py-3 w-[160px] min-w-[150px]">Telefone / E-mail</th>

                {/* Nível */}
                <th
                  className="px-2.5 py-3 cursor-pointer hover:bg-slate-100 transition-colors text-center w-[75px] min-w-[75px]"
                  onClick={() => alternarOrdenacao('nivel')}
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>Nível</span>
                    <ArrowUpDown className="size-3 text-slate-400" />
                  </div>
                </th>

                {/* Status Contato */}
                <th className="px-2.5 py-3 text-center w-[105px] min-w-[100px]">Status</th>

                {/* Teve Resposta? */}
                <th className="px-2 py-3 text-center w-[85px] min-w-[80px]">Resposta</th>

                {/* Data Último Contato */}
                <th
                  className="px-3 py-3 cursor-pointer hover:bg-slate-100 transition-colors w-[125px] min-w-[120px]"
                  onClick={() => alternarOrdenacao('data_ultimo_contato')}
                >
                  <div className="flex items-center gap-1">
                    <span>Último Contato</span>
                    <ArrowUpDown className="size-3 text-slate-400" />
                  </div>
                </th>

                {/* Última Anotação */}
                <th className="px-3 py-3 w-[140px] min-w-[130px]">Anotação</th>

                {/* Ações de Contato - Sticky na lateral direita para sempre estar visível */}
                <th className="sticky right-0 px-3.5 py-3 text-right w-[190px] min-w-[185px] bg-slate-50/95 shadow-[-6px_0_10px_-4px_rgba(0,0,0,0.08)] z-10">
                  Ações de Contato
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {carregando ? (
                <tr>
                  <td colSpan={12} className="py-16 text-center text-slate-500 text-xs">
                    Carregando parceiros e calculando contagem de terrenos em tempo real...
                  </td>
                </tr>
              ) : parceirosOrdenados.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-16 text-center text-slate-400 text-xs">
                    <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
                      <PhoneCall className="size-8 text-slate-300" />
                      <span className="font-semibold text-slate-700">
                        Nenhum parceiro encontrado
                      </span>
                      <span className="text-slate-400 text-[11px] text-center">
                        Cadastre um novo corretor ou use o importador de planilha para subir a lista
                        com deduplicação de telefones.
                      </span>
                      <div className="flex gap-2 mt-2">
                        <Button
                          size="sm"
                          onClick={onAbrirNovoCorretor}
                          className="h-8 text-xs bg-emerald-700 text-white"
                        >
                          <Plus className="mr-1 size-3.5" /> Novo Corretor
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={onAbrirImportador}
                          className="h-8 text-xs"
                        >
                          Importar Planilha
                        </Button>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                parceirosOrdenados.map((item) => {
                  const dataFormatada = formatarDataBR(item.data_ultimo_contato)

                  const semaforoConfig =
                    item.semaforo === 'verde'
                      ? {
                          bg: 'bg-emerald-50 text-emerald-800 border-emerald-300',
                          dot: 'bg-emerald-500',
                          badgeTexto:
                            item.diasSemContato === 0
                              ? 'Hoje'
                              : item.diasSemContato === 1
                                ? '1 dia'
                                : `${item.diasSemContato} dias`,
                          subTexto:
                            item.diasSemContato === 0
                              ? 'Contatado hoje'
                              : `${item.diasSemContato}d sem contato`,
                          tooltipTexto:
                            item.diasSemContato === 0
                              ? `Contatado hoje (${dataFormatada !== '—' ? dataFormatada : obterHojeBR()})`
                              : `${item.diasSemContato} dia(s) — último contato em ${dataFormatada}`,
                        }
                      : item.semaforo === 'amarelo'
                        ? {
                            bg: 'bg-amber-50 text-amber-800 border-amber-300',
                            dot: 'bg-amber-500',
                            badgeTexto: `${item.diasSemContato} dias`,
                            subTexto: 'Atenção necessária',
                            tooltipTexto: `${item.diasSemContato} dias — último contato em ${dataFormatada}`,
                          }
                        : {
                            bg: 'bg-red-50 text-red-800 border-red-300',
                            dot: 'bg-red-500 animate-pulse',
                            badgeTexto: item.nuncaContatado
                              ? 'Nunca contatado'
                              : `${item.diasSemContato} dias`,
                            subTexto: item.nuncaContatado ? 'Sem registro' : 'Urgente: ligar hoje',
                            tooltipTexto: item.nuncaContatado
                              ? 'Nunca contatado'
                              : `${item.diasSemContato} dias — último contato em ${dataFormatada}`,
                          }

                  return (
                    <tr
                      key={item.id}
                      onClick={() => setParceiroDetalhe(item)}
                      className="hover:bg-emerald-50/40 transition-colors cursor-pointer group"
                      title="Clique para ver os detalhes e histórico completo do corretor"
                    >
                      {/* Semáforo e Contador de Dias */}
                      <td className="px-3.5 py-2.5 text-center whitespace-nowrap">
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className="inline-flex flex-col items-center gap-0.5">
                                <Badge
                                  variant="outline"
                                  className={`font-bold px-2 py-0.5 text-[11px] inline-flex items-center gap-1.5 shadow-2xs ${semaforoConfig.bg}`}
                                >
                                  <span
                                    className={`size-2 rounded-full shrink-0 ${semaforoConfig.dot}`}
                                  />
                                  <span>{semaforoConfig.badgeTexto}</span>
                                </Badge>
                                {!item.nuncaContatado && dataFormatada !== '—' ? (
                                  <span className="text-[10px] text-slate-500 font-medium">
                                    {dataFormatada}
                                  </span>
                                ) : (
                                  <span className="text-[9px] text-slate-400 font-normal">
                                    {semaforoConfig.subTexto}
                                  </span>
                                )}
                              </div>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p className="text-xs font-medium">{semaforoConfig.tooltipTexto}</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </td>

                      {/* Nome do Corretor */}
                      <td className="px-3.5 py-2.5">
                        <div className="font-semibold text-slate-900 flex items-center gap-2">
                          <div className="size-7 rounded-full bg-slate-100 text-slate-700 grid place-items-center font-bold text-[11px] shrink-0 border border-slate-200">
                            {(item.nome || 'P').slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <span className="block text-xs font-bold text-slate-900 truncate max-w-[150px] group-hover:text-emerald-800 transition-colors">
                              {item.nome}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Terrenos: Badges Pipeline (verde-escuro), Prospecção Ativa (azul), Total (negrito) + Tooltip discreto com descartados */}
                      <td className="px-3 py-2.5 text-xs whitespace-nowrap">
                        {(() => {
                          const ct = item.contagemTerrenos || {
                            pipeline: 0,
                            prospeccaoAtiva: 0,
                            total: item.quantidade_terrenos || 0,
                            descartadosProspeccao: 0,
                          }

                          const tooltipTexto =
                            ct.descartadosProspeccao > 0
                              ? `${ct.total} no total (${ct.descartadosProspeccao} descartado${ct.descartadosProspeccao > 1 ? 's' : ''} na Prospecção Ativa)`
                              : `${ct.total} terreno${ct.total === 1 ? '' : 's'} vinculado${ct.total === 1 ? '' : 's'}`

                          return (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <div className="inline-flex items-center gap-1.5 flex-wrap cursor-help">
                                    {/* Badge Pipeline: verde-escuro */}
                                    <Badge
                                      variant="outline"
                                      className="h-5 px-1.5 text-[10px] font-semibold border-emerald-800 bg-emerald-900 text-emerald-100 hover:bg-emerald-900 hover:text-emerald-100"
                                      title={`Pipeline Principal: ${ct.pipeline}`}
                                    >
                                      Pipeline: {ct.pipeline}
                                    </Badge>

                                    {/* Badge Prospecção Ativa: azul */}
                                    <Badge
                                      variant="outline"
                                      className="h-5 px-1.5 text-[10px] font-semibold border-blue-600 bg-blue-600 text-white hover:bg-blue-600 hover:text-white"
                                      title={`Prospecção Ativa: ${ct.prospeccaoAtiva}`}
                                    >
                                      Prospecção Ativa: {ct.prospeccaoAtiva}
                                    </Badge>

                                    {/* Total: em negrito */}
                                    <span className="text-[11px] font-bold text-slate-900 ml-0.5">
                                      Total: {ct.total}
                                    </span>
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <div className="text-xs space-y-0.5">
                                    <p className="font-semibold text-slate-900">{tooltipTexto}</p>
                                    <p className="text-[11px] text-slate-600">
                                      Pipeline: {ct.pipeline} · Prospecção Ativa:{' '}
                                      {ct.prospeccaoAtiva}
                                      {ct.descartadosProspeccao > 0 && (
                                        <span className="text-slate-500">
                                          {' '}
                                          ({ct.descartadosProspeccao} descartado
                                          {ct.descartadosProspeccao > 1 ? 's' : ''})
                                        </span>
                                      )}
                                    </p>
                                  </div>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )
                        })()}
                      </td>

                      {/* Empresa */}
                      <td className="px-3 py-2.5 text-xs text-slate-600">
                        {item.empresa ? (
                          <div className="flex items-center gap-1">
                            <Building className="size-3 text-slate-400 shrink-0" />
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="truncate max-w-[125px] block font-medium">
                                    {item.empresa}
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p className="text-xs">{item.empresa}</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Município */}
                      <td className="px-3 py-2.5 text-xs text-slate-600">
                        {item.municipio ? (
                          <div className="flex items-center gap-1">
                            <MapPin className="size-3 text-slate-400 shrink-0" />
                            <span className="truncate max-w-[100px] block">{item.municipio}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Telefone / E-mail */}
                      <td className="px-3 py-2.5 text-xs text-slate-700 whitespace-nowrap">
                        <div className="space-y-0.5">
                          {item.telefone && (
                            <div className="flex items-center gap-1 font-mono font-medium text-[11px]">
                              <Phone className="size-2.5 text-emerald-600 shrink-0" />
                              <span className="truncate max-w-[145px]">{item.telefone}</span>
                            </div>
                          )}
                          {item.email && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <div className="flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800">
                                    <Mail className="size-2.5 text-slate-400 shrink-0" />
                                    <span className="truncate max-w-[140px] block">
                                      {item.email}
                                    </span>
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p className="text-xs">{item.email}</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                        </div>
                      </td>

                      {/* Nível */}
                      <td className="px-2.5 py-2.5 text-center">
                        <Badge
                          variant="secondary"
                          className="text-[10px] font-bold px-1.5 py-0 bg-slate-100 text-slate-700"
                        >
                          N{item.nivel || '2'}
                        </Badge>
                      </td>

                      {/* Status do Contato */}
                      <td className="px-2.5 py-2.5 text-center">
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-medium px-1.5 py-0 ${
                            item.status_do_contato === 'Ativo'
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : item.status_do_contato === 'Inativo'
                                ? 'border-slate-300 bg-slate-100 text-slate-600'
                                : 'border-amber-300 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {item.status_do_contato || 'Ativo'}
                        </Badge>
                      </td>

                      {/* Teve Resposta? */}
                      <td className="px-2 py-2.5 text-center">
                        {item.teve_resposta === 'Sim' ? (
                          <Badge className="bg-emerald-600 text-white hover:bg-emerald-600 text-[10px] px-1.5 py-0">
                            Sim
                          </Badge>
                        ) : item.teve_resposta === 'Não' ? (
                          <Badge
                            variant="outline"
                            className="text-slate-500 border-slate-200 text-[10px] px-1.5 py-0"
                          >
                            Não
                          </Badge>
                        ) : (
                          <span className="text-slate-400 text-xs">—</span>
                        )}
                      </td>

                      {/* Data Último Contato */}
                      <td className="px-3 py-2.5 text-xs text-slate-700 font-medium whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onRegistrarManual(item)
                          }}
                          className="flex items-center gap-1 text-slate-700 hover:text-emerald-700 hover:underline group/btn text-left cursor-pointer transition-colors"
                          title="Clique para editar/definir a data do último contato"
                        >
                          <Calendar className="size-3 text-slate-400 group-hover/btn:text-emerald-600 shrink-0" />
                          <span className="font-semibold text-[11px]">{dataFormatada}</span>
                        </button>
                      </td>

                      {/* Última Anotação */}
                      <td className="px-3 py-2.5 text-xs text-slate-600">
                        {item.anotacao_ultimo_contato ? (
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="line-clamp-1 truncate block max-w-[130px] text-[11px] text-slate-600">
                                  {item.anotacao_ultimo_contato}
                                </span>
                              </TooltipTrigger>
                              <TooltipContent className="max-w-xs">
                                <p className="text-xs">{item.anotacao_ultimo_contato}</p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        ) : (
                          <span className="text-slate-400 text-[11px]">—</span>
                        )}
                      </td>

                      {/* Ações: Sticky na direita com background combinando com hover */}
                      <td
                        onClick={(e) => e.stopPropagation()}
                        className="sticky right-0 px-3.5 py-2.5 text-right whitespace-nowrap bg-white group-hover:bg-emerald-50/90 transition-colors shadow-[-6px_0_10px_-4px_rgba(0,0,0,0.08)] z-10"
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Botão Registrar Contato Manual com Escolha de Data */}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onRegistrarManual(item)}
                            className="h-7 px-2 text-[11px] bg-white hover:bg-emerald-50 text-emerald-900 border-emerald-300 gap-1 font-semibold shadow-2xs"
                            title="Registrar data de contato, resposta e anotações"
                          >
                            <Calendar className="size-3 text-emerald-700" />
                            <span className="hidden sm:inline">Registrar</span>
                          </Button>

                          {/* Botão de 1 clique: Liguei Hoje */}
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  size="sm"
                                  onClick={() => onLigueiHoje(item)}
                                  className="h-7 px-2 text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white gap-1 font-semibold shadow-2xs"
                                >
                                  <PhoneCall className="size-3" />
                                  <span>Liguei hoje</span>
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                Grava a data de hoje diretamente e zera o semáforo para Verde.
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>

                          {/* Excluir (opcional) */}
                          {onExcluirParceiro && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onExcluirParceiro(item)}
                              className="h-7 w-7 p-0 text-slate-400 hover:text-red-600 hover:bg-red-50"
                              title="Excluir corretor"
                            >
                              <Trash2 className="size-3" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Detalhes Completo do Corretor ao clicar na linha */}
      <Dialog
        open={Boolean(parceiroDetalhe)}
        onOpenChange={(open) => {
          if (!open) setParceiroDetalhe(null)
        }}
      >
        <DialogContent className="sm:max-w-lg">
          {parceiroDetalhe && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <div className="size-11 rounded-full bg-emerald-100 text-emerald-800 grid place-items-center font-bold text-base shrink-0">
                    {(parceiroDetalhe.nome || 'P').slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <DialogTitle className="text-lg font-bold text-slate-900 truncate">
                      {parceiroDetalhe.nome}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                      <span>{parceiroDetalhe.empresa || 'Sem imobiliária'}</span>
                      {parceiroDetalhe.municipio && (
                        <>
                          <span>•</span>
                          <span>{parceiroDetalhe.municipio}</span>
                        </>
                      )}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-4 py-2 text-xs">
                {/* Status e Semáforo */}
                <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Semáforo de Contato
                    </span>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span
                        className={`size-2.5 rounded-full ${
                          parceiroDetalhe.semaforo === 'verde'
                            ? 'bg-emerald-500'
                            : parceiroDetalhe.semaforo === 'amarelo'
                              ? 'bg-amber-500'
                              : 'bg-red-500'
                        }`}
                      />
                      <span className="font-bold text-slate-800 capitalize">
                        {parceiroDetalhe.semaforo} (
                        {parceiroDetalhe.nuncaContatado
                          ? 'Nunca contatado'
                          : `${parceiroDetalhe.diasSemContato} dias`}
                        )
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Último Contato Registrado
                    </span>
                    <p className="mt-1 font-semibold text-slate-800 text-sm">
                      {formatarDataBR(parceiroDetalhe.data_ultimo_contato)}
                    </p>
                  </div>
                </div>

                {/* Contatos */}
                <div className="space-y-2 border-t pt-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Canais de Comunicação
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {parceiroDetalhe.telefone && (
                      <a
                        href={`https://wa.me/55${parceiroDetalhe.telefone.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50 transition-colors"
                      >
                        <Phone className="size-4 text-emerald-600 shrink-0" />
                        <div className="min-w-0">
                          <span className="text-[10px] text-slate-400 block">
                            Telefone / WhatsApp
                          </span>
                          <span className="font-mono font-semibold text-slate-900 truncate block">
                            {parceiroDetalhe.telefone}
                          </span>
                        </div>
                      </a>
                    )}

                    {parceiroDetalhe.email && (
                      <a
                        href={`mailto:${parceiroDetalhe.email}`}
                        className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-colors"
                      >
                        <Mail className="size-4 text-slate-500 shrink-0" />
                        <div className="min-w-0">
                          <span className="text-[10px] text-slate-400 block">E-mail</span>
                          <span className="font-medium text-slate-900 truncate block">
                            {parceiroDetalhe.email}
                          </span>
                        </div>
                      </a>
                    )}
                  </div>
                </div>

                {/* Terrenos Vinculados por Origem */}
                <div className="border-t pt-3 space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Terrenos Vinculados por Origem
                  </span>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {/* Pipeline */}
                    <div className="p-2.5 rounded-lg bg-emerald-950 text-emerald-100 border border-emerald-900 shadow-2xs">
                      <span className="text-[10px] font-semibold text-emerald-300 block">
                        Pipeline
                      </span>
                      <span className="font-black text-white text-lg">
                        {parceiroDetalhe.contagemTerrenos?.pipeline ?? 0}
                      </span>
                    </div>

                    {/* Prospecção Ativa */}
                    <div className="p-2.5 rounded-lg bg-blue-600 text-white border border-blue-700 shadow-2xs">
                      <span className="text-[10px] font-semibold text-blue-100 block">
                        Prospecção Ativa
                      </span>
                      <span className="font-black text-white text-lg">
                        {parceiroDetalhe.contagemTerrenos?.prospeccaoAtiva ?? 0}
                      </span>
                    </div>

                    {/* Total */}
                    <div className="p-2.5 rounded-lg bg-slate-100 text-slate-900 border border-slate-200 shadow-2xs">
                      <span className="text-[10px] font-semibold text-slate-500 block">Total</span>
                      <span className="font-black text-slate-950 text-lg">
                        {parceiroDetalhe.contagemTerrenos?.total ??
                          parceiroDetalhe.quantidade_terrenos ??
                          0}
                      </span>
                    </div>
                  </div>

                  {(parceiroDetalhe.contagemTerrenos?.descartadosProspeccao ?? 0) > 0 && (
                    <p className="text-[11px] text-slate-500 text-center italic">
                      * {parceiroDetalhe.contagemTerrenos?.total} no total (
                      {parceiroDetalhe.contagemTerrenos?.descartadosProspeccao} descartado
                      {(parceiroDetalhe.contagemTerrenos?.descartadosProspeccao ?? 0) > 1
                        ? 's'
                        : ''}{' '}
                      na Prospecção Ativa)
                    </p>
                  )}
                </div>

                {/* Dados cadastrais */}
                <div className="grid grid-cols-3 gap-2 border-t pt-3 text-center">
                  <div className="p-2 rounded-lg bg-slate-50">
                    <span className="text-[10px] text-slate-400 block font-medium">Nível</span>
                    <span className="font-bold text-slate-800 text-sm">
                      Nível {parceiroDetalhe.nivel || 2}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50">
                    <span className="text-[10px] text-slate-400 block font-medium">Status</span>
                    <span className="font-bold text-slate-800 text-sm">
                      {parceiroDetalhe.status_do_contato || 'Ativo'}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50">
                    <span className="text-[10px] text-slate-400 block font-medium">
                      Teve Resposta
                    </span>
                    <span className="font-bold text-slate-800 text-sm">
                      {parceiroDetalhe.teve_resposta || '—'}
                    </span>
                  </div>
                </div>

                {/* Anotação */}
                {parceiroDetalhe.anotacao_ultimo_contato && (
                  <div className="border-t pt-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                      Última Anotação
                    </span>
                    <p className="p-2.5 rounded-lg bg-amber-50/60 border border-amber-200/60 text-slate-700 italic">
                      "{parceiroDetalhe.anotacao_ultimo_contato}"
                    </p>
                  </div>
                )}
              </div>

              <DialogFooter className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 border-t pt-3">
                {onExcluirParceiro && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const p = parceiroDetalhe
                      setParceiroDetalhe(null)
                      onExcluirParceiro(p)
                    }}
                    className="text-red-600 hover:bg-red-50 h-8 text-xs justify-start"
                  >
                    <Trash2 className="size-3.5 mr-1" /> Excluir
                  </Button>
                )}

                <div className="flex items-center justify-end gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const p = parceiroDetalhe
                      setParceiroDetalhe(null)
                      onRegistrarManual(p)
                    }}
                    className="h-8 text-xs bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-50 gap-1 font-semibold"
                  >
                    <Calendar className="size-3.5" />
                    <span>Registrar Contato</span>
                  </Button>

                  <Button
                    size="sm"
                    onClick={() => {
                      const p = parceiroDetalhe
                      setParceiroDetalhe(null)
                      onLigueiHoje(p)
                    }}
                    className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 font-semibold"
                  >
                    <PhoneCall className="size-3.5" />
                    <span>Liguei Hoje</span>
                  </Button>
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
