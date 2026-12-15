import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Users,
  Calendar,
  CalendarCheck2,
  CalendarClock,
  CalendarX,
  Trophy,
  Filter,
  Search,
  Plus,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  Clock,
  XCircle,
  Building,
  Phone,
  Mail,
  ChevronRight,
  TrendingUp,
  Award,
  Layers,
  ArrowRight,
  Check,
  Copy,
  Info,
  CalendarPlus,
  Unlink,
  Link2,
  UserCheck,
  UserX,
  User,
  GitCompare,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { formatarDataBR, obterHojeBR } from '@/lib/utils'
import {
  type CrmAgendaItem,
  type CorretorRankingItem,
  type OutlookIntegrationStatus,
  type CrmMetricasGestor,
  type NovaAgendaInput,
  type StatusAgenda,
  type DonoAgenda,
  type FiltroDonoAgenda,
} from '@/types/crm-corretores'
import {
  carregarDadosCrmCorretores,
  criarAgendaCRM,
  atualizarStatusAgendaCRM,
  excluirAgendaCRM,
  obterStatusOutlook,
  obterUrlAutenticacaoOutlook,
  sincronizarOutlook,
  desconectarOutlook,
} from '@/services/crm-corretores'
import { isCurrentUserAdmin } from '@/services/usuarios'
import {
  listarParceirosCadastrados,
  registrarContatoHoje,
  excluirParceiroCadastrado,
} from '@/services/crm-parceiros-contato'
import type { ParceiroCadastroItem } from '@/types/parceiros-cadastro'
import ControleContatosTabela from '@/components/ControleContatosTabela'
import ImportadorParceiros from '@/components/ImportadorParceiros'
import ConfiguracaoAlertaDialog from '@/components/ConfiguracaoAlertaDialog'
import RegistrarContatoDialog from '@/components/RegistrarContatoDialog'
import NovoCorretorDialog from '@/components/NovoCorretorDialog'
import { Bell, SlidersHorizontal, UserPlus } from 'lucide-react'

export default function CrmCorretores() {
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const [carregando, setCarregando] = useState(true)
  const [sincronizandoOutlook, setSincronizandoOutlook] = useState(false)
  const [ranking, setRanking] = useState<CorretorRankingItem[]>([])
  const [agendas, setAgendas] = useState<CrmAgendaItem[]>([])
  const [metricas, setMetricas] = useState<CrmMetricasGestor | null>(null)
  const [outlookStatus, setOutlookStatus] = useState<OutlookIntegrationStatus | null>(null)

  // Filtro de Dono da Agenda: 'Todas' | 'Lucas' | 'Franco'
  const [filtroDono, setFiltroDonoState] = useState<FiltroDonoAgenda>(() => {
    const fromParam = searchParams.get('dono_agenda')
    if (fromParam === 'Lucas' || fromParam === 'Franco' || fromParam === 'Todas') {
      return fromParam
    }
    const stored = typeof window !== 'undefined' ? localStorage.getItem('crm_filtro_dono') : null
    if (stored === 'Lucas' || stored === 'Franco' || stored === 'Todas') {
      return stored
    }
    return 'Todas'
  })

  const setFiltroDono = (novoDono: FiltroDonoAgenda) => {
    setFiltroDonoState(novoDono)
    try {
      localStorage.setItem('crm_filtro_dono', novoDono)
    } catch {
      /* intentionally ignored */
    }
    const newParams = new URLSearchParams(searchParams)
    if (novoDono === 'Todas') {
      newParams.delete('dono_agenda')
    } else {
      newParams.set('dono_agenda', novoDono)
    }
    setSearchParams(newParams, { replace: true })
  }

  // Controle de Contatos (Planilha de Parceiros / Alerta 7 dias)
  const [parceirosCadastrados, setParceirosCadastrados] = useState<ParceiroCadastroItem[]>([])
  const [carregandoParceiros, setCarregandoParceiros] = useState(false)
  const [modalImportadorAberto, setModalImportadorAberto] = useState(false)
  const [modalAlertaAberto, setModalAlertaAberto] = useState(false)
  const [modalRegistrarContatoAberto, setModalRegistrarContatoAberto] = useState(false)
  const [modalNovoCorretorAberto, setModalNovoCorretorAberto] = useState(false)
  const [parceiroSelecionadoContato, setParceiroSelecionadoContato] =
    useState<ParceiroCadastroItem | null>(null)
  const [isAdminUser, setIsAdminUser] = useState(false)

  // Filtros e busca
  const [abaAtiva, setAbaAtiva] = useState<
    'contatos' | 'ranking' | 'agendas' | 'gestor' | 'integracao'
  >('contatos')
  const [busca, setBusca] = useState('')
  const [filtroStatusAgenda, setFiltroStatusAgenda] = useState<string>('todos')
  const [filtroOrigemAgenda, setFiltroOrigemAgenda] = useState<string>('todas')

  // Modal nova agenda manual
  const [modalNovaAgendaAberto, setModalNovaAgendaAberto] = useState(false)
  const [salvandoAgenda, setSalvandoAgenda] = useState(false)
  const [novaAgendaForm, setNovaAgendaForm] = useState<NovaAgendaInput>({
    titulo: '',
    parceiro_nome: '',
    parceiro_empresa: '',
    parceiro_email: '',
    parceiro_telefone: '',
    data_inicio: new Date().toISOString().slice(0, 16),
    status: 'agendada',
    assunto: '',
    local_ou_link: 'Microsoft Teams / Presencial',
    observacoes: '',
    dono_agenda: filtroDono === 'Franco' ? 'Franco' : 'Lucas',
  })

  // Modal de Detalhes do Funil do Parceiro
  const [parceiroDetalheFunil, setParceiroDetalheFunil] = useState<CorretorRankingItem | null>(null)

  // Feedback de cópia de URL
  const [copiadoProd, setCopiadoProd] = useState(false)
  const [copiadoPrev, setCopiadoPrev] = useState(false)

  // Carregar dados principais respeitando o filtro de dono
  const carregarTudo = async (targetDono = filtroDono) => {
    setCarregando(true)
    try {
      const targetOutlookDono: DonoAgenda = targetDono === 'Franco' ? 'Franco' : 'Lucas'
      const [dadosCRM, statusOut] = await Promise.all([
        carregarDadosCrmCorretores(targetDono),
        obterStatusOutlook(targetOutlookDono),
      ])
      setRanking(dadosCRM.ranking)
      setAgendas(dadosCRM.agendas)
      setMetricas(dadosCRM.metricasGestor)
      setOutlookStatus(statusOut)
    } catch (err) {
      console.error('Erro ao carregar dados do CRM:', err)
      toast({
        title: 'Erro ao carregar CRM',
        description: 'Não foi possível buscar as informações de corretores e agendas.',
        variant: 'destructive',
      })
    } finally {
      setCarregando(false)
    }
  }

  const carregarParceirosContato = async () => {
    setCarregandoParceiros(true)
    try {
      const lista = await listarParceirosCadastrados()
      setParceirosCadastrados(lista)
    } catch (err) {
      console.error('Erro ao listar parceiros de contato:', err)
    } finally {
      setCarregandoParceiros(false)
    }
  }

  useEffect(() => {
    carregarTudo(filtroDono)
    carregarParceirosContato()
    setIsAdminUser(isCurrentUserAdmin())
  }, [filtroDono])

  // Ação de 1 clique: Liguei hoje
  const handleLigueiHoje = async (parceiro: ParceiroCadastroItem) => {
    try {
      const atualizado = await registrarContatoHoje(parceiro.id, {
        teve_resposta: 'Sim',
      })
      const dataGravadaBR =
        formatarDataBR(atualizado.data_ultimo_contato) !== '—'
          ? formatarDataBR(atualizado.data_ultimo_contato)
          : obterHojeBR()

      // Preservar contagemTerrenos já calculada
      setParceirosCadastrados((prev) =>
        prev.map((p) =>
          p.id === parceiro.id ? { ...atualizado, contagemTerrenos: p.contagemTerrenos } : p,
        ),
      )
      toast({
        title: 'Contato registrado com 1 clique!',
        description: `Último contato com ${parceiro.nome} gravado em ${dataGravadaBR}. Contador zerado para 0 dias (Verde).`,
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha ao gravar'
      toast({
        title: 'Erro ao registrar contato',
        description: msg,
        variant: 'destructive',
      })
    }
  }

  // Ação manual com modal
  const handleAbrirContatoManual = (parceiro: ParceiroCadastroItem) => {
    setParceiroSelecionadoContato(parceiro)
    setModalRegistrarContatoAberto(true)
  }

  // Excluir corretor
  const handleExcluirParceiro = async (parceiro: ParceiroCadastroItem) => {
    if (!confirm(`Deseja remover o corretor "${parceiro.nome}" do CRM?`)) return
    try {
      await excluirParceiroCadastrado(parceiro.id)
      setParceirosCadastrados((prev) => prev.filter((p) => p.id !== parceiro.id))
      toast({
        title: 'Corretor removido',
        description: `${parceiro.nome} foi removido com sucesso.`,
      })
    } catch (err) {
      toast({
        title: 'Erro ao remover',
        description: 'Não foi possível excluir o parceiro.',
        variant: 'destructive',
      })
    }
  }

  // Tratar retorno OAuth do Outlook via URL params
  useEffect(() => {
    const success = searchParams.get('outlook_success')
    const error = searchParams.get('outlook_error')
    const email = searchParams.get('email')
    const donoRetorno = (searchParams.get('dono') || 'Lucas') as DonoAgenda

    if (success) {
      toast({
        title: `Outlook conectado com sucesso (${donoRetorno})!`,
        description: email
          ? `Conta ${email} vinculada ao dono ${donoRetorno}. Sincronizando eventos...`
          : `Sua conta Microsoft foi vinculada ao dono ${donoRetorno}. Sincronizando eventos...`,
      })
      searchParams.delete('outlook_success')
      searchParams.delete('email')
      searchParams.delete('name')
      searchParams.delete('dono')
      setSearchParams(searchParams, { replace: true })

      sincronizarOutlook(donoRetorno)
        .then((res) => {
          toast({
            title: `Sincronização concluída (${donoRetorno})!`,
            description: `${res.agendas_criadas} novas reuniões importadas e ${res.agendas_atualizadas} atualizadas.`,
          })
        })
        .catch((err) => {
          console.warn('Sincronização inicial automática falhou:', err)
        })
        .finally(() => {
          carregarTudo(filtroDono)
        })
    } else if (error) {
      toast({
        title: 'Falha na conexão com o Outlook',
        description: error,
        variant: 'destructive',
      })
      searchParams.delete('outlook_error')
      searchParams.delete('dono')
      setSearchParams(searchParams, { replace: true })
    }
  }, [searchParams])

  // Iniciar fluxo OAuth Microsoft para um dono específico
  const handleConectarOutlook = (donoTarget: DonoAgenda = 'Lucas') => {
    if (!outlookStatus?.configured) {
      toast({
        title: 'Credenciais do Azure pendentes',
        description:
          'Defina MS_GRAPH_CLIENT_ID e MS_GRAPH_CLIENT_SECRET nas variáveis de ambiente para concluir a autenticação.',
      })
      setAbaAtiva('integracao')
      return
    }

    const authUrl = obterUrlAutenticacaoOutlook(donoTarget)
    window.location.href = authUrl
  }

  // Sincronizar eventos com Outlook para o dono ativo ou selecionado
  const handleSincronizarOutlook = async (donoTarget?: DonoAgenda) => {
    const dono = donoTarget || (filtroDono === 'Franco' ? 'Franco' : 'Lucas')
    const statusDono = outlookStatus?.donos?.[dono]
    if (!statusDono?.connected) {
      toast({
        title: 'Conta não conectada',
        description: `A conta do Outlook do ${dono} não está conectada. Conecte antes de sincronizar.`,
      })
      return
    }

    setSincronizandoOutlook(true)
    try {
      const res = await sincronizarOutlook(dono)
      toast({
        title: `Sincronização concluída (${dono})!`,
        description: `${res.agendas_criadas} novas reuniões importadas e ${res.agendas_atualizadas} atualizadas do Outlook.`,
      })
      await carregarTudo(filtroDono)
    } catch (err) {
      console.error('Erro na sincronização do Outlook:', err)
      toast({
        title: 'Erro na sincronização',
        description: `Não foi possível sincronizar com o calendário do ${dono}.`,
        variant: 'destructive',
      })
    } finally {
      setSincronizandoOutlook(false)
    }
  }

  // Desconectar Outlook de um dono
  const handleDesconectarOutlook = async (donoTarget: DonoAgenda = 'Lucas') => {
    if (!confirm(`Deseja realmente desconectar a conta do Outlook de ${donoTarget}?`)) return
    const ok = await desconectarOutlook(donoTarget)
    if (ok) {
      toast({
        title: `Outlook de ${donoTarget} desconectado`,
        description: 'O acesso ao calendário da Microsoft foi desvinculado.',
      })
      await carregarTudo(filtroDono)
    }
  }

  // Abrir modal de nova agenda já pré-selecionando o dono contextual
  const handleAbrirModalNovaAgenda = () => {
    const defaultDono: DonoAgenda = filtroDono === 'Franco' ? 'Franco' : 'Lucas'
    setNovaAgendaForm({
      titulo: '',
      parceiro_nome: '',
      parceiro_empresa: '',
      parceiro_email: '',
      parceiro_telefone: '',
      data_inicio: new Date().toISOString().slice(0, 16),
      status: 'agendada',
      assunto: '',
      local_ou_link: 'Microsoft Teams / Presencial',
      observacoes: '',
      dono_agenda: defaultDono,
    })
    setModalNovaAgendaAberto(true)
  }

  // Submeter nova agenda manual
  const handleSalvarNovaAgenda = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!novaAgendaForm.parceiro_nome.trim() || !novaAgendaForm.titulo.trim()) {
      toast({
        title: 'Campos obrigatórios',
        description: 'Informe pelo menos o parceiro e o título/assunto da reunião.',
        variant: 'destructive',
      })
      return
    }

    setSalvandoAgenda(true)
    try {
      await criarAgendaCRM(novaAgendaForm)
      toast({
        title: 'Agenda registrada com sucesso!',
        description: `Reunião marcada com ${novaAgendaForm.parceiro_nome} atribuída a ${novaAgendaForm.dono_agenda}.`,
      })
      setModalNovaAgendaAberto(false)
      await carregarTudo(filtroDono)
    } catch (err) {
      console.error('Erro ao salvar agenda:', err)
      toast({
        title: 'Erro ao registrar agenda',
        description: 'Não foi possível salvar o compromisso no banco de dados.',
        variant: 'destructive',
      })
    } finally {
      setSalvandoAgenda(false)
    }
  }

  // Alterar status de agenda existente
  const handleAlterarStatusAgenda = async (id: string, status: StatusAgenda) => {
    try {
      await atualizarStatusAgendaCRM(id, status)
      setAgendas((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)))
      toast({
        title: 'Status atualizado',
        description: `Agenda marcada como ${status}.`,
      })
      carregarDadosCrmCorretores(filtroDono).then((dados) => {
        setRanking(dados.ranking)
        setMetricas(dados.metricasGestor)
      })
    } catch (err) {
      toast({
        title: 'Erro ao atualizar status',
        description: 'Não foi possível atualizar o status da agenda.',
        variant: 'destructive',
      })
    }
  }

  // Filtragem de corretores no ranking
  const rankingFiltrado = useMemo(() => {
    if (!busca.trim()) return ranking
    const q = busca.toLowerCase()
    return ranking.filter(
      (r) =>
        r.nomeCompleto.toLowerCase().includes(q) ||
        r.empresa.toLowerCase().includes(q) ||
        r.telefone.toLowerCase().includes(q) ||
        (r.email || '').toLowerCase().includes(q) ||
        r.cidades.some((c) => c.toLowerCase().includes(q)),
    )
  }, [ranking, busca])

  // Filtragem de agendas
  const agendasFiltradas = useMemo(() => {
    return agendas.filter((ag) => {
      if (busca.trim()) {
        const q = busca.toLowerCase()
        const matchTitulo = (ag.titulo || '').toLowerCase().includes(q)
        const matchNome = (ag.parceiro_nome || '').toLowerCase().includes(q)
        const matchEmp = (ag.parceiro_empresa || '').toLowerCase().includes(q)
        const matchAssunto = (ag.assunto || '').toLowerCase().includes(q)
        const matchDono = (ag.dono_agenda || '').toLowerCase().includes(q)
        if (!matchTitulo && !matchNome && !matchEmp && !matchAssunto && !matchDono) return false
      }
      if (filtroStatusAgenda !== 'todos' && ag.status !== filtroStatusAgenda) {
        return false
      }
      if (filtroOrigemAgenda !== 'todas' && (ag.origem || 'manual') !== filtroOrigemAgenda) {
        return false
      }
      return true
    })
  }, [agendas, busca, filtroStatusAgenda, filtroOrigemAgenda])

  // Copiar para clipboard
  const copiarTexto = (texto: string, tipo: 'prod' | 'prev') => {
    navigator.clipboard.writeText(texto)
    if (tipo === 'prod') {
      setCopiadoProd(true)
      setTimeout(() => setCopiadoProd(false), 2000)
    } else {
      setCopiadoPrev(true)
      setTimeout(() => setCopiadoPrev(false), 2000)
    }
    toast({
      title: 'URL copiada!',
      description: 'Cole esta URL no portal Azure como URI de Redirecionamento.',
    })
  }

  // Top 3 Corretores
  const top1 = ranking[0]
  const top2 = ranking[1]
  const top3 = ranking[2]

  const conexaoLucas = outlookStatus?.donos?.Lucas
  const conexaoFranco = outlookStatus?.donos?.Franco

  // Componente reutilizável do Alternador / Seletor de Dono da Agenda
  const SeletorDonoAgenda = ({ compact = false }: { compact?: boolean }) => (
    <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1 shadow-2xs">
      <span className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
        <User className="size-3 text-slate-500" />
        <span className={compact ? 'hidden md:inline' : 'inline'}>Dono da Agenda:</span>
      </span>
      <button
        type="button"
        onClick={() => setFiltroDono('Todas')}
        className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${
          filtroDono === 'Todas'
            ? 'bg-white text-slate-900 shadow-xs'
            : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
        }`}
      >
        Todas
      </button>
      <button
        type="button"
        onClick={() => setFiltroDono('Lucas')}
        className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 ${
          filtroDono === 'Lucas'
            ? 'bg-blue-600 text-white shadow-xs'
            : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
        }`}
      >
        <span>Lucas</span>
        {conexaoLucas?.connected ? (
          <span
            className={`size-1.5 rounded-full ${filtroDono === 'Lucas' ? 'bg-emerald-300' : 'bg-emerald-500'}`}
            title="Outlook conectado"
          />
        ) : null}
      </button>
      <button
        type="button"
        onClick={() => setFiltroDono('Franco')}
        className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 ${
          filtroDono === 'Franco'
            ? 'bg-amber-600 text-white shadow-xs'
            : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
        }`}
      >
        <span>Franco</span>
        {conexaoFranco?.connected ? (
          <span
            className={`size-1.5 rounded-full ${filtroDono === 'Franco' ? 'bg-emerald-300' : 'bg-emerald-500'}`}
            title="Outlook conectado"
          />
        ) : (
          <span
            className={`text-[9px] px-1 rounded font-normal ${
              filtroDono === 'Franco'
                ? 'bg-amber-700/60 text-amber-100'
                : 'bg-slate-200 text-slate-500'
            }`}
          >
            desconectado
          </span>
        )}
      </button>
    </div>
  )

  return (
    <div className="mx-auto max-w-[1600px] p-4 md:p-6 lg:p-8 space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">CRM Corretores</h1>
            <Badge className="border-emerald-300 bg-emerald-100 text-emerald-900 font-semibold hover:bg-emerald-100">
              <Trophy className="mr-1 size-3 text-emerald-700" />
              Gestão de Relacionamento & Ranking
            </Badge>
            {filtroDono !== 'Todas' && (
              <Badge
                variant="outline"
                className={`font-semibold text-xs ${
                  filtroDono === 'Lucas'
                    ? 'border-blue-300 bg-blue-50 text-blue-800'
                    : 'border-amber-300 bg-amber-50 text-amber-800'
                }`}
              >
                Visão: {filtroDono}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500 max-w-2xl">
            Acompanhe o ranking de corretores, controle as agendas separadas por dono (Lucas e
            Franco), sincronize com o Microsoft Outlook e monitore a taxa de conversão em cada etapa
            do funil.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Alternador Global de Dono da Agenda */}
          <SeletorDonoAgenda />

          <Button
            variant="outline"
            size="sm"
            onClick={() => setModalAlertaAberto(true)}
            className="h-9 text-xs bg-white border-amber-300 text-amber-900 hover:bg-amber-50 gap-1.5 font-semibold"
            title="Configurar alerta diário por e-mail de corretores sem contato há 7 dias"
          >
            <Bell className="size-3.5 text-amber-600" />
            <span>Alerta 7 Dias</span>
          </Button>

          <Button
            size="sm"
            onClick={handleAbrirModalNovaAgenda}
            className="h-9 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
          >
            <Plus className="size-3.5" />
            <span>Nova Agenda</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              carregarTudo(filtroDono)
              carregarParceirosContato()
            }}
            disabled={carregando || carregandoParceiros}
            className="h-9 text-xs bg-white border-slate-200 text-slate-700 hover:bg-slate-50 gap-1.5"
          >
            <RefreshCw
              className={`size-3.5 ${carregando || carregandoParceiros ? 'animate-spin' : ''}`}
            />
            <span>Atualizar</span>
          </Button>
        </div>
      </div>

      {/* Cards de Métricas do Gestor */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4 border-slate-200 bg-white flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500">
              Agendas Totais {filtroDono !== 'Todas' ? `(${filtroDono})` : ''}
            </span>
            <p className="text-2xl font-bold text-slate-950 mt-0.5">
              {metricas?.totalAgendas ?? 0}
            </p>
            <span className="text-[11px] text-slate-400">
              {metricas?.agendasRealizadas ?? 0} realizadas • {metricas?.agendasAgendadas ?? 0}{' '}
              agendadas
            </span>
          </div>
          <div className="size-10 rounded-xl bg-slate-100 grid place-items-center text-slate-700">
            <Calendar className="size-5" />
          </div>
        </Card>

        <Card className="p-4 border-slate-200 bg-white flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500">Terrenos no Pipeline</span>
            <p className="text-2xl font-bold text-emerald-800 mt-0.5">
              {metricas?.totalTerrenosPipeline ?? 0}
            </p>
            <span className="text-[11px] text-slate-400">
              De {metricas?.totalTerrenosEnviados ?? 0}{' '}
              {metricas?.totalTerrenosEnviados === 1 ? 'terreno enviado' : 'terrenos enviados'}
            </span>
          </div>
          <div className="size-10 rounded-xl bg-emerald-50 grid place-items-center text-emerald-700">
            <Layers className="size-5" />
          </div>
        </Card>

        <Card className="p-4 border-slate-200 bg-white flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500">
              Taxa de Realização {filtroDono !== 'Todas' ? `(${filtroDono})` : ''}
            </span>
            <p className="text-2xl font-bold text-blue-800 mt-0.5">
              {metricas?.taxaRealizacaoAgendas.toFixed(0) ?? 0}%
            </p>
            <span className="text-[11px] text-slate-400">Agendas concluídas com corretores</span>
          </div>
          <div className="size-10 rounded-xl bg-blue-50 grid place-items-center text-blue-700">
            <CalendarCheck2 className="size-5" />
          </div>
        </Card>

        <Card className="p-4 border-slate-200 bg-white flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-slate-500">Comparativo Rápido Donos</span>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs font-bold text-blue-700">
                Lucas: {metricas?.comparativoDonos.Lucas.totalAgendas ?? 0}
              </span>
              <span className="text-slate-300">|</span>
              <span className="text-xs font-bold text-amber-700">
                Franco: {metricas?.comparativoDonos.Franco.totalAgendas ?? 0}
              </span>
            </div>
            <span className="text-[11px] text-slate-400">
              {metricas?.comparativoDonos.Lucas.agendasRealizadas ?? 0} vs{' '}
              {metricas?.comparativoDonos.Franco.agendasRealizadas ?? 0} realizadas
            </span>
          </div>
          <div className="size-10 rounded-xl bg-slate-100 grid place-items-center text-slate-600">
            <GitCompare className="size-5" />
          </div>
        </Card>
      </div>

      {/* Tabs Principais */}
      <Tabs
        value={abaAtiva}
        onValueChange={(v) => setAbaAtiva(v as any)}
        className="w-full space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <TabsList className="bg-slate-200/60 p-1">
            <TabsTrigger value="contatos" className="gap-1.5 text-xs font-semibold">
              <Phone className="size-3.5" />
              <span>Controle de Contatos</span>
              {parceirosCadastrados.length > 0 && (
                <Badge
                  variant="secondary"
                  className="ml-1 px-1.5 py-0 text-[10px] bg-emerald-100 text-emerald-800"
                >
                  {parceirosCadastrados.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="ranking" className="gap-1.5 text-xs font-semibold">
              <Trophy className="size-3.5" />
              <span>Ranking de Corretores</span>
            </TabsTrigger>
            <TabsTrigger value="agendas" className="gap-1.5 text-xs font-semibold">
              <Calendar className="size-3.5" />
              <span>Visão de Agendas</span>
              {agendas.length > 0 && (
                <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px]">
                  {agendas.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="gestor" className="gap-1.5 text-xs font-semibold">
              <TrendingUp className="size-3.5" />
              <span>Painel do Gestor</span>
            </TabsTrigger>
            <TabsTrigger value="integracao" className="gap-1.5 text-xs font-semibold">
              <Link2 className="size-3.5" />
              <span>Integração Outlook</span>
              {conexaoLucas?.connected && (
                <span className="size-2 rounded-full bg-emerald-500 ml-1" title="Lucas conectado" />
              )}
            </TabsTrigger>
          </TabsList>

          {/* Atalho de filtro Dono da Agenda para fácil acesso contextual */}
          <div className="flex items-center gap-2">
            <a
              href="/parceiros"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-900 font-semibold text-xs hover:bg-emerald-100 transition-colors"
            >
              <Users className="size-3.5 text-emerald-700" />
              <span>Visão Geral Parceiros</span>
            </a>
            <div className="hidden sm:block">
              <SeletorDonoAgenda compact />
            </div>
          </div>
        </div>

        {/* ======================= ABA 0: CONTROLE DE CONTATOS (PLANILHA / DIAS SEM CONTATO) ======================= */}
        <TabsContent value="contatos" className="space-y-4">
          <ControleContatosTabela
            parceiros={parceirosCadastrados}
            carregando={carregandoParceiros}
            onLigueiHoje={handleLigueiHoje}
            onRegistrarManual={handleAbrirContatoManual}
            onExcluirParceiro={handleExcluirParceiro}
            onAbrirNovoCorretor={() => setModalNovoCorretorAberto(true)}
            onAbrirImportador={() => setModalImportadorAberto(true)}
          />
        </TabsContent>

        {/* ======================= ABA 1: RANKING DE CORRETORES ======================= */}
        <TabsContent value="ranking" className="space-y-4">
          {/* Barra de Busca e Alternador de Dono */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar corretor, empresa ou telefone no ranking..."
                className="h-10 bg-white pl-9 text-xs sm:text-sm border-slate-200"
              />
            </div>
            <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-2">
              <SeletorDonoAgenda />
            </div>
          </div>

          {/* Destaque Top 3 com Medalhas */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* 1º Lugar - Ouro */}
            <Card className="p-4 border-amber-200 bg-linear-to-b from-amber-50/50 to-white relative overflow-hidden shadow-xs">
              <div className="absolute -right-4 -bottom-4 text-amber-200/50">
                <Trophy className="size-28" />
              </div>
              <div className="flex items-center justify-between mb-3">
                <Badge className="bg-amber-500 hover:bg-amber-500 text-white font-bold gap-1 px-2.5 py-1 text-xs">
                  <Award className="size-3.5" />
                  1º Lugar — Ouro
                </Badge>
                <span className="text-xs font-bold text-amber-700">Líder de Envios</span>
              </div>
              {top1 ? (
                <div>
                  <h3 className="font-bold text-slate-900 text-base">{top1.nomeCompleto}</h3>
                  <p className="text-xs text-slate-500 mb-3">{top1.empresa}</p>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-amber-100 text-center">
                    <div>
                      <p className="text-[10px] text-slate-400 font-medium">No Pipeline</p>
                      <p className="text-lg font-bold text-emerald-800">{top1.totalNoPipeline}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 font-medium">Qualificados</p>
                      <p className="text-lg font-bold text-blue-800">{top1.totalQualificados}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 font-medium">
                        Agendas {filtroDono !== 'Todas' ? `(${filtroDono})` : ''}
                      </p>
                      <p className="text-lg font-bold text-slate-800">{top1.totalAgendas}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-4">Nenhum corretor cadastrado</p>
              )}
            </Card>

            {/* 2º Lugar - Prata */}
            <Card className="p-4 border-slate-200 bg-linear-to-b from-slate-50/70 to-white relative overflow-hidden shadow-xs">
              <div className="absolute -right-4 -bottom-4 text-slate-200/50">
                <Trophy className="size-28" />
              </div>
              <div className="flex items-center justify-between mb-3">
                <Badge className="bg-slate-400 hover:bg-slate-400 text-white font-bold gap-1 px-2.5 py-1 text-xs">
                  <Award className="size-3.5" />
                  2º Lugar — Prata
                </Badge>
                <span className="text-xs font-bold text-slate-500">Vice-Líder</span>
              </div>
              {top2 ? (
                <div>
                  <h3 className="font-bold text-slate-900 text-base">{top2.nomeCompleto}</h3>
                  <p className="text-xs text-slate-500 mb-3">{top2.empresa}</p>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
                    <div>
                      <p className="text-[10px] text-slate-400 font-medium">No Pipeline</p>
                      <p className="text-lg font-bold text-emerald-800">{top2.totalNoPipeline}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 font-medium">Qualificados</p>
                      <p className="text-lg font-bold text-blue-800">{top2.totalQualificados}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 font-medium">
                        Agendas {filtroDono !== 'Todas' ? `(${filtroDono})` : ''}
                      </p>
                      <p className="text-lg font-bold text-slate-800">{top2.totalAgendas}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-4">Aguardando dados</p>
              )}
            </Card>

            {/* 3º Lugar - Bronze */}
            <Card className="p-4 border-amber-200/60 bg-linear-to-b from-amber-50/20 to-white relative overflow-hidden shadow-xs">
              <div className="absolute -right-4 -bottom-4 text-amber-100/40">
                <Trophy className="size-28" />
              </div>
              <div className="flex items-center justify-between mb-3">
                <Badge className="bg-amber-700 hover:bg-amber-700 text-white font-bold gap-1 px-2.5 py-1 text-xs">
                  <Award className="size-3.5" />
                  3º Lugar — Bronze
                </Badge>
                <span className="text-xs font-bold text-amber-800">Top 3</span>
              </div>
              {top3 ? (
                <div>
                  <h3 className="font-bold text-slate-900 text-base">{top3.nomeCompleto}</h3>
                  <p className="text-xs text-slate-500 mb-3">{top3.empresa}</p>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-amber-100/60 text-center">
                    <div>
                      <p className="text-[10px] text-slate-400 font-medium">No Pipeline</p>
                      <p className="text-lg font-bold text-emerald-800">{top3.totalNoPipeline}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 font-medium">Qualificados</p>
                      <p className="text-lg font-bold text-blue-800">{top3.totalQualificados}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 font-medium">
                        Agendas {filtroDono !== 'Todas' ? `(${filtroDono})` : ''}
                      </p>
                      <p className="text-lg font-bold text-slate-800">{top3.totalAgendas}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-4">Aguardando dados</p>
              )}
            </Card>
          </div>

          {/* Tabela do Ranking de Corretores com Medalhas */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5 text-center w-16">Posição</th>
                    <th className="px-5 py-3.5">Corretor / Parceiro</th>
                    <th className="px-5 py-3.5">Empresa</th>
                    <th className="px-5 py-3.5 text-center">Terrenos no Pipeline</th>
                    <th className="px-5 py-3.5 text-center">Qualificados</th>
                    <th className="px-5 py-3.5 text-center">Total Enviados</th>
                    <th className="px-5 py-3.5 text-center">
                      Agendas {filtroDono !== 'Todas' ? `(${filtroDono})` : ''}
                    </th>
                    <th className="px-5 py-3.5 text-center">Funil do Parceiro</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {carregando ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center text-slate-500 text-xs">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <RefreshCw className="size-6 animate-spin text-emerald-600" />
                          <span>Calculando ranking dos corretores...</span>
                        </div>
                      </td>
                    </tr>
                  ) : rankingFiltrado.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center text-slate-400 text-xs">
                        Nenhum corretor encontrado.
                      </td>
                    </tr>
                  ) : (
                    rankingFiltrado.map((item) => {
                      const medalha =
                        item.posicao === 1
                          ? {
                              icon: '🥇',
                              label: '1º Lugar (Ouro)',
                              bg: 'bg-amber-100 text-amber-900 border-amber-300',
                            }
                          : item.posicao === 2
                            ? {
                                icon: '🥈',
                                label: '2º Lugar (Prata)',
                                bg: 'bg-slate-100 text-slate-800 border-slate-300',
                              }
                            : item.posicao === 3
                              ? {
                                  icon: '🥉',
                                  label: '3º Lugar (Bronze)',
                                  bg: 'bg-amber-50 text-amber-800 border-amber-200',
                                }
                              : null

                      return (
                        <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-5 py-3.5 text-center">
                            {medalha ? (
                              <span
                                className={`inline-flex items-center justify-center size-8 rounded-full font-bold text-sm border ${medalha.bg}`}
                                title={medalha.label}
                              >
                                {medalha.icon}
                              </span>
                            ) : (
                              <span className="font-semibold text-slate-500 text-xs">
                                #{item.posicao}
                              </span>
                            )}
                          </td>

                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-slate-900 flex items-center gap-2">
                              <div className="size-7 rounded-full bg-emerald-100 text-emerald-800 grid place-items-center font-bold text-xs shrink-0">
                                {item.nomeCompleto.slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <span>{item.nomeCompleto}</span>
                                {item.email && (
                                  <span className="block text-[11px] text-slate-400 font-normal truncate max-w-xs">
                                    {item.email}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-5 py-3.5 text-xs text-slate-600">
                            <div className="flex items-center gap-1.5">
                              <Building className="size-3.5 text-slate-400 shrink-0" />
                              <span className="truncate max-w-xs">{item.empresa}</span>
                            </div>
                          </td>

                          <td className="px-5 py-3.5 text-center">
                            <Badge
                              className={`font-bold px-2.5 py-0.5 text-xs ${
                                item.totalNoPipeline > 0
                                  ? 'bg-emerald-600 text-white hover:bg-emerald-600'
                                  : 'bg-slate-100 text-slate-500 hover:bg-slate-100'
                              }`}
                            >
                              {item.totalNoPipeline}
                            </Badge>
                          </td>

                          <td className="px-5 py-3.5 text-center">
                            <Badge
                              variant="outline"
                              className="bg-blue-50/60 border-blue-200 text-blue-800 font-bold px-2.5 py-0.5 text-xs"
                            >
                              {item.totalQualificados}
                            </Badge>
                          </td>

                          <td className="px-5 py-3.5 text-center font-semibold text-slate-800 text-xs">
                            {item.totalTerrenosEnviados}
                          </td>

                          <td className="px-5 py-3.5 text-center">
                            <div className="inline-flex items-center gap-1 text-xs">
                              <Calendar className="size-3.5 text-slate-400" />
                              <span className="font-bold text-slate-800">{item.totalAgendas}</span>
                              <span className="text-[10px] text-slate-400">
                                ({item.agendasRealizadas} real.)
                              </span>
                            </div>
                          </td>

                          <td className="px-5 py-3.5 text-center">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setParceiroDetalheFunil(item)}
                              className="h-7 text-[11px] gap-1 bg-white hover:bg-slate-50 text-slate-700 border-slate-200"
                            >
                              <span>Ver Funil</span>
                              <ChevronRight className="size-3 text-slate-400" />
                            </Button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>

        {/* ======================= ABA 2: VISÃO DE AGENDAS ======================= */}
        <TabsContent value="agendas" className="space-y-4">
          {filtroDono === 'Franco' && agendasFiltradas.length === 0 && (
            <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/70 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="size-9 rounded-lg bg-amber-100 text-amber-800 grid place-items-center shrink-0 mt-0.5">
                  <UserX className="size-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-amber-950">
                    Visão de Franco (Outlook desconectado)
                  </h4>
                  <p className="text-xs text-amber-800 mt-0.5">
                    A conta do Franco ainda não possui conexão com o Outlook. Você pode cadastrar
                    reuniões manuais para ele a qualquer momento pelo botão{' '}
                    <strong>Nova Agenda</strong>, e quando ele conectar sua conta do Outlook na aba
                    Integração, seus eventos aparecerão automaticamente aqui.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={handleAbrirModalNovaAgenda}
                className="h-8 text-xs bg-amber-700 hover:bg-amber-800 text-white shrink-0"
              >
                <Plus className="mr-1 size-3.5" />
                Cadastrar para Franco
              </Button>
            </div>
          )}

          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row items-center gap-2 flex-1">
              <div className="relative w-full sm:max-w-xs">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar por parceiro ou assunto..."
                  className="h-10 bg-white pl-9 text-xs sm:text-sm border-slate-200"
                />
              </div>

              <Select value={filtroStatusAgenda} onValueChange={setFiltroStatusAgenda}>
                <SelectTrigger className="h-10 w-full sm:w-36 bg-white text-xs border-slate-200">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os Status</SelectItem>
                  <SelectItem value="agendada">Agendadas</SelectItem>
                  <SelectItem value="realizada">Realizadas</SelectItem>
                  <SelectItem value="cancelada">Canceladas</SelectItem>
                </SelectContent>
              </Select>

              <Select value={filtroOrigemAgenda} onValueChange={setFiltroOrigemAgenda}>
                <SelectTrigger className="h-10 w-full sm:w-36 bg-white text-xs border-slate-200">
                  <SelectValue placeholder="Origem" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas as Origens</SelectItem>
                  <SelectItem value="manual">Manual</SelectItem>
                  <SelectItem value="outlook">Outlook</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-end">
              <SeletorDonoAgenda />
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Data & Horário</th>
                    <th className="px-5 py-3.5">Dono</th>
                    <th className="px-5 py-3.5">Parceiro / Corretor</th>
                    <th className="px-5 py-3.5">Assunto / Reunião</th>
                    <th className="px-5 py-3.5">Local ou Link</th>
                    <th className="px-5 py-3.5 text-center">Origem</th>
                    <th className="px-5 py-3.5 text-center">Status</th>
                    <th className="px-5 py-3.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {carregando ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center text-slate-500 text-xs">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <RefreshCw className="size-6 animate-spin text-emerald-600" />
                          <span>Carregando agendas...</span>
                        </div>
                      </td>
                    </tr>
                  ) : agendasFiltradas.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center text-slate-400 text-xs">
                        <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
                          <Calendar className="size-8 text-slate-300" />
                          <span className="font-semibold text-slate-700">
                            {filtroDono === 'Franco'
                              ? 'Nenhuma agenda encontrada para Franco'
                              : filtroDono === 'Lucas'
                                ? 'Nenhuma agenda encontrada para Lucas'
                                : 'Nenhuma agenda encontrada'}
                          </span>
                          <span className="text-slate-400 text-[11px] text-center">
                            {filtroDono === 'Franco'
                              ? 'A visão do Franco está vazia no momento. Cadastre reuniões atribuídas a ele ou conecte o Outlook.'
                              : 'Registre uma reunião manualmente ou sincronize com o calendário do Outlook.'}
                          </span>
                          <Button
                            size="sm"
                            onClick={handleAbrirModalNovaAgenda}
                            className="mt-2 h-8 text-xs bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            <Plus className="mr-1 size-3.5" />
                            Cadastrar Reunião {filtroDono !== 'Todas' ? `(${filtroDono})` : ''}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    agendasFiltradas.map((ag) => {
                      const dataFormatada = ag.data_inicio
                        ? new Date(ag.data_inicio).toLocaleString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'

                      const donoItem = ag.dono_agenda || 'Lucas'

                      return (
                        <tr key={ag.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-5 py-3.5 text-xs text-slate-700 font-medium whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <Calendar className="size-3.5 text-slate-400 shrink-0" />
                              <span>{dataFormatada}</span>
                            </div>
                          </td>

                          <td className="px-5 py-3.5">
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-bold ${
                                donoItem === 'Lucas'
                                  ? 'bg-blue-50 border-blue-200 text-blue-700'
                                  : 'bg-amber-50 border-amber-200 text-amber-800'
                              }`}
                            >
                              <User className="mr-1 size-2.5" />
                              {donoItem}
                            </Badge>
                          </td>

                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-slate-900">
                              <span>{ag.parceiro_nome}</span>
                              {ag.parceiro_empresa && (
                                <span className="block text-[11px] text-slate-400 font-normal">
                                  {ag.parceiro_empresa}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="px-5 py-3.5 text-xs text-slate-800 max-w-xs">
                            <p className="font-medium truncate">{ag.titulo}</p>
                            {ag.assunto && ag.assunto !== ag.titulo && (
                              <p className="text-[11px] text-slate-500 truncate">{ag.assunto}</p>
                            )}
                          </td>

                          <td className="px-5 py-3.5 text-xs text-slate-600 max-w-xs truncate">
                            {ag.local_ou_link || '—'}
                          </td>

                          <td className="px-5 py-3.5 text-center">
                            {ag.origem === 'outlook' ? (
                              <Badge
                                variant="outline"
                                className="bg-blue-50 border-blue-200 text-blue-700 text-[10px] font-semibold"
                              >
                                Outlook
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="bg-slate-50 border-slate-200 text-slate-700 text-[10px] font-semibold"
                              >
                                Manual
                              </Badge>
                            )}
                          </td>

                          <td className="px-5 py-3.5 text-center">
                            {ag.status === 'realizada' ? (
                              <Badge className="bg-emerald-600 text-white hover:bg-emerald-600 text-[10px] font-semibold gap-1">
                                <CheckCircle2 className="size-3" />
                                Realizada
                              </Badge>
                            ) : ag.status === 'cancelada' ? (
                              <Badge className="bg-red-100 text-red-700 border-red-200 text-[10px] font-semibold gap-1">
                                <XCircle className="size-3" />
                                Cancelada
                              </Badge>
                            ) : (
                              <Badge className="bg-blue-100 text-blue-700 border-blue-200 text-[10px] font-semibold gap-1">
                                <Clock className="size-3" />
                                Agendada
                              </Badge>
                            )}
                          </td>

                          <td className="px-5 py-3.5 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {ag.status !== 'realizada' && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Marcar como Realizada"
                                  onClick={() => handleAlterarStatusAgenda(ag.id, 'realizada')}
                                  className="h-7 px-2 text-[11px] text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                                >
                                  <Check className="size-3 mr-1" />
                                  Concluir
                                </Button>
                              )}
                              {ag.status !== 'cancelada' && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  title="Marcar como Cancelada"
                                  onClick={() => handleAlterarStatusAgenda(ag.id, 'cancelada')}
                                  className="h-7 px-2 text-[11px] text-red-600 hover:bg-red-50 hover:text-red-700"
                                >
                                  Cancelar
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
        </TabsContent>

        {/* ======================= ABA 3: PAINEL DO GESTOR ======================= */}
        <TabsContent value="gestor" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 bg-white shadow-xs">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Filter className="size-4 text-emerald-600" />
                <span>
                  Visão do Painel:{' '}
                  {filtroDono === 'Todas'
                    ? 'Todas as Agendas (Consolidado)'
                    : `Apenas ${filtroDono}`}
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                Alterne a visão para analisar métricas globais ou filtrar o desempenho específico de
                cada dono de agenda.
              </p>
            </div>
            <SeletorDonoAgenda />
          </div>

          {/* Comparativo lado a lado Lucas vs Franco */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-950 flex items-center gap-2">
                <GitCompare className="size-5 text-blue-600" />
                <span>Comparativo de Agendas: Lucas vs. Franco</span>
              </h3>
              <Badge
                variant="outline"
                className="text-xs border-slate-200 bg-slate-50 text-slate-700"
              >
                {metricas?.totalAgendas ?? 0} Agendas Totais no CRM
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Lucas */}
              <Card className="p-5 border-blue-200 bg-linear-to-b from-blue-50/40 to-white shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="size-9 rounded-xl bg-blue-600 text-white grid place-items-center font-bold text-sm">
                      L
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 text-base">Lucas</h4>
                      <p className="text-xs text-slate-500">
                        {conexaoLucas?.connected ? (
                          <span className="text-emerald-700 font-semibold flex items-center gap-1">
                            <span className="size-2 rounded-full bg-emerald-500" />
                            Outlook Conectado ({conexaoLucas.accountEmail || 'Ativo'})
                          </span>
                        ) : (
                          <span className="text-slate-400">Outlook desconectado</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <Badge className="bg-blue-100 text-blue-800 border-blue-200 text-xs font-semibold">
                    Dono Principal
                  </Badge>
                </div>

                <div className="grid grid-cols-3 gap-2 p-3 rounded-lg bg-white border border-blue-100 text-center mb-4">
                  <div>
                    <span className="text-[10px] text-slate-400 font-medium">Marcadas</span>
                    <p className="text-2xl font-black text-blue-900">
                      {metricas?.comparativoDonos.Lucas.totalAgendas ?? 0}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-medium">Realizadas</span>
                    <p className="text-2xl font-black text-emerald-700">
                      {metricas?.comparativoDonos.Lucas.agendasRealizadas ?? 0}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-medium">Agendadas</span>
                    <p className="text-2xl font-black text-slate-700">
                      {metricas?.comparativoDonos.Lucas.agendasAgendadas ?? 0}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Taxa de Conclusão / Realização:</span>
                    <span className="font-bold text-blue-900">
                      {metricas?.comparativoDonos.Lucas.taxaRealizacao.toFixed(1) ?? 0}%
                    </span>
                  </div>
                  <div className="w-full bg-blue-100 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-blue-600 h-2 rounded-full transition-all"
                      style={{
                        width: `${metricas?.comparativoDonos.Lucas.taxaRealizacao ?? 0}%`,
                      }}
                    />
                  </div>
                </div>
              </Card>

              {/* Franco */}
              <Card className="p-5 border-amber-200 bg-linear-to-b from-amber-50/40 to-white shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="size-9 rounded-xl bg-amber-600 text-white grid place-items-center font-bold text-sm">
                      F
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 text-base">Franco</h4>
                      <p className="text-xs text-slate-500">
                        {conexaoFranco?.connected ? (
                          <span className="text-emerald-700 font-semibold flex items-center gap-1">
                            <span className="size-2 rounded-full bg-emerald-500" />
                            Outlook Conectado ({conexaoFranco.accountEmail})
                          </span>
                        ) : (
                          <span className="text-amber-800 font-medium flex items-center gap-1">
                            <span className="size-2 rounded-full bg-amber-400" />
                            Aguardando Conexão Outlook
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className="border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold"
                  >
                    Cadastro Manual Pronto
                  </Badge>
                </div>

                <div className="grid grid-cols-3 gap-2 p-3 rounded-lg bg-white border border-amber-100 text-center mb-4">
                  <div>
                    <span className="text-[10px] text-slate-400 font-medium">Marcadas</span>
                    <p className="text-2xl font-black text-amber-900">
                      {metricas?.comparativoDonos.Franco.totalAgendas ?? 0}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-medium">Realizadas</span>
                    <p className="text-2xl font-black text-emerald-700">
                      {metricas?.comparativoDonos.Franco.agendasRealizadas ?? 0}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-medium">Agendadas</span>
                    <p className="text-2xl font-black text-slate-700">
                      {metricas?.comparativoDonos.Franco.agendasAgendadas ?? 0}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Taxa de Conclusão / Realização:</span>
                    <span className="font-bold text-amber-900">
                      {metricas?.comparativoDonos.Franco.taxaRealizacao.toFixed(1) ?? 0}%
                    </span>
                  </div>
                  <div className="w-full bg-amber-100 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-amber-600 h-2 rounded-full transition-all"
                      style={{
                        width: `${metricas?.comparativoDonos.Franco.taxaRealizacao ?? 0}%`,
                      }}
                    />
                  </div>
                </div>
              </Card>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="p-5 border-slate-200 bg-white shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900 mb-2 flex items-center gap-2">
                <CalendarCheck2 className="size-4 text-emerald-600" />
                <span>
                  Eficiência de Reuniões {filtroDono !== 'Todas' ? `(${filtroDono})` : ''}
                </span>
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Proporção de reuniões agendadas que foram efetivamente concluídas com corretores.
              </p>
              <div className="space-y-3">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Agendas Realizadas</span>
                  <span className="font-bold text-slate-900">
                    {metricas?.agendasRealizadas ?? 0} de {metricas?.totalAgendas ?? 0}
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-emerald-600 h-2.5 rounded-full transition-all"
                    style={{ width: `${metricas?.taxaRealizacaoAgendas ?? 0}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500 text-right">
                  Taxa de Realização:{' '}
                  <strong>{metricas?.taxaRealizacaoAgendas.toFixed(1) ?? 0}%</strong>
                </p>
              </div>
            </Card>

            <Card className="p-5 border-slate-200 bg-white shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900 mb-2 flex items-center gap-2">
                <TrendingUp className="size-4 text-blue-600" />
                Conversão em Qualificados
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Volume de terrenos que passaram pelo filtro de qualificação técnica/comercial.
              </p>
              <div className="space-y-3">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Terrenos Qualificados</span>
                  <span className="font-bold text-slate-900">
                    {metricas?.totalTerrenosQualificados ?? 0}
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-blue-600 h-2.5 rounded-full transition-all"
                    style={{
                      width: `${
                        metricas?.totalTerrenosEnviados
                          ? (
                              (metricas.totalTerrenosQualificados /
                                metricas.totalTerrenosEnviados) *
                              100
                            ).toFixed(0)
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <p className="text-xs text-slate-500 text-right">
                  Taxa de Qualificação:{' '}
                  <strong>
                    {metricas?.totalTerrenosEnviados
                      ? (
                          (metricas.totalTerrenosQualificados / metricas.totalTerrenosEnviados) *
                          100
                        ).toFixed(1)
                      : 0}
                    %
                  </strong>
                </p>
              </div>
            </Card>

            <Card className="p-5 border-slate-200 bg-white shadow-xs">
              <h3 className="text-sm font-semibold text-slate-900 mb-2 flex items-center gap-2">
                <Layers className="size-4 text-emerald-700" />
                Chegada ao Pipeline
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Terrenos enviados pelos parceiros que entraram no pipeline principal de novos
                negócios.
              </p>
              <div className="space-y-3">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Terrenos no Pipeline</span>
                  <span className="font-bold text-emerald-800">
                    {metricas?.totalTerrenosPipeline ?? 0}
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-emerald-600 h-2.5 rounded-full transition-all"
                    style={{
                      width: `${
                        metricas?.totalTerrenosEnviados
                          ? (
                              (metricas.totalTerrenosPipeline / metricas.totalTerrenosEnviados) *
                              100
                            ).toFixed(0)
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <p className="text-xs text-slate-500 text-right">
                  Total de Parceiros Ativos: <strong>{metricas?.totalParceirosAtivos ?? 0}</strong>
                </p>
              </div>
            </Card>
          </div>

          <Card className="p-6 border-slate-200 bg-white shadow-xs">
            <h3 className="text-base font-bold text-slate-950 mb-1">Funil Consolidado do CRM</h3>
            <p className="text-xs text-slate-500 mb-6">
              Visão macro da jornada de terrenos trazidos pela rede de parceiros e corretores.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
                <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">
                  1. Terrenos Enviados
                </span>
                <p className="text-3xl font-extrabold text-slate-900 mt-2">
                  {metricas?.totalTerrenosEnviados ?? 0}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">Por toda a rede de parceiros</p>
              </div>

              <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200 text-center">
                <span className="text-xs text-blue-700 font-semibold uppercase tracking-wider">
                  2. Terrenos Qualificados
                </span>
                <p className="text-3xl font-extrabold text-blue-900 mt-2">
                  {metricas?.totalTerrenosQualificados ?? 0}
                </p>
                <p className="text-[11px] text-blue-600 mt-1">
                  Aprovados nos critérios de viabilidade
                </p>
              </div>

              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
                <span className="text-xs text-emerald-800 font-semibold uppercase tracking-wider">
                  3. No Pipeline Principal
                </span>
                <p className="text-3xl font-extrabold text-emerald-950 mt-2">
                  {metricas?.totalTerrenosPipeline ?? 0}
                </p>
                <p className="text-[11px] text-emerald-700 mt-1">Em estudo, proposta ou contrato</p>
              </div>
            </div>
          </Card>
        </TabsContent>

        {/* ======================= ABA 4: INTEGRAÇÃO OUTLOOK ======================= */}
        <TabsContent value="integracao" className="space-y-6">
          <Card className="p-6 border-slate-200 bg-white shadow-xs space-y-6">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900">
                  Integração Microsoft Outlook / Graph (Múltiplas Conexões por Dono)
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Conecte a conta do Outlook de cada responsável de forma independente (Lucas e
                Franco). Os eventos importados são atribuídos automaticamente à visão de cada dono
                com deduplicação e sem conflito de tokens.
              </p>
            </div>

            {/* Painel de Conexões Independentes: Lucas & Franco */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Lucas */}
              <div className="p-5 rounded-xl border border-blue-200 bg-blue-50/30 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="size-8 rounded-lg bg-blue-600 text-white grid place-items-center font-bold text-xs">
                        L
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm">Agenda do Lucas</h4>
                        <span className="text-[11px] text-slate-500">Dono da Agenda</span>
                      </div>
                    </div>
                    {conexaoLucas?.connected ? (
                      <Badge className="bg-emerald-600 text-white font-semibold text-xs">
                        Conectado
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="border-slate-300 bg-white text-slate-600 text-xs"
                      >
                        Desconectado
                      </Badge>
                    )}
                  </div>

                  <div className="mt-4 text-xs text-slate-600 space-y-1">
                    {conexaoLucas?.connected ? (
                      <>
                        <p className="font-semibold text-slate-900">
                          {conexaoLucas.accountName || 'Conta Ativa'}
                        </p>
                        <p className="text-slate-500 truncate">{conexaoLucas.accountEmail}</p>
                        <p className="text-[11px] text-slate-400 pt-1">
                          Última sincronização:{' '}
                          {conexaoLucas.ultimaSincronizacao
                            ? new Date(conexaoLucas.ultimaSincronizacao).toLocaleString('pt-BR')
                            : 'Pendente'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Total de agendas Outlook importadas:{' '}
                          <strong>{conexaoLucas.totalAgendasOutlook}</strong>
                        </p>
                      </>
                    ) : (
                      <p className="text-slate-500">
                        Nenhuma conta do Outlook conectada para Lucas.
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-blue-100">
                  {conexaoLucas?.connected ? (
                    <>
                      <Button
                        size="sm"
                        onClick={() => handleSincronizarOutlook('Lucas')}
                        disabled={sincronizandoOutlook}
                        className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                      >
                        <RefreshCw
                          className={`size-3 ${sincronizandoOutlook ? 'animate-spin' : ''}`}
                        />
                        <span>Sincronizar Lucas</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDesconectarOutlook('Lucas')}
                        className="h-8 text-xs bg-white text-red-600 hover:bg-red-50 border-red-200"
                      >
                        Desconectar
                      </Button>
                    </>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => handleConectarOutlook('Lucas')}
                      className="h-8 text-xs bg-blue-600 hover:bg-blue-700 text-white gap-1"
                    >
                      <Link2 className="size-3" />
                      <span>Conectar Outlook de Lucas</span>
                    </Button>
                  )}
                </div>
              </div>

              {/* Franco */}
              <div className="p-5 rounded-xl border border-amber-200 bg-amber-50/30 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="size-8 rounded-lg bg-amber-600 text-white grid place-items-center font-bold text-xs">
                        F
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm">Agenda do Franco</h4>
                        <span className="text-[11px] text-slate-500">Dono da Agenda</span>
                      </div>
                    </div>
                    {conexaoFranco?.connected ? (
                      <Badge className="bg-emerald-600 text-white font-semibold text-xs">
                        Conectado
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="border-amber-300 bg-amber-50 text-amber-800 text-xs"
                      >
                        Desconectado (Aguardando)
                      </Badge>
                    )}
                  </div>

                  <div className="mt-4 text-xs text-slate-600 space-y-1">
                    {conexaoFranco?.connected ? (
                      <>
                        <p className="font-semibold text-slate-900">
                          {conexaoFranco.accountName || 'Conta Ativa'}
                        </p>
                        <p className="text-slate-500 truncate">{conexaoFranco.accountEmail}</p>
                        <p className="text-[11px] text-slate-400 pt-1">
                          Última sincronização:{' '}
                          {conexaoFranco.ultimaSincronizacao
                            ? new Date(conexaoFranco.ultimaSincronizacao).toLocaleString('pt-BR')
                            : 'Pendente'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Total de agendas Outlook importadas:{' '}
                          <strong>{conexaoFranco.totalAgendasOutlook}</strong>
                        </p>
                      </>
                    ) : (
                      <div className="p-2.5 rounded bg-white border border-amber-100 text-amber-900 text-xs space-y-1">
                        <p className="font-semibold">Estrutura pronta para conexão futura:</p>
                        <p className="text-[11px] text-amber-800">
                          Quando o Franco conectar a sua conta Microsoft pelo botão abaixo, os
                          tokens ficarão isolados e as agendas dele serão deduplicadas e vinculadas
                          à visão dele automaticamente.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-amber-100">
                  {conexaoFranco?.connected ? (
                    <>
                      <Button
                        size="sm"
                        onClick={() => handleSincronizarOutlook('Franco')}
                        disabled={sincronizandoOutlook}
                        className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                      >
                        <RefreshCw
                          className={`size-3 ${sincronizandoOutlook ? 'animate-spin' : ''}`}
                        />
                        <span>Sincronizar Franco</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDesconectarOutlook('Franco')}
                        className="h-8 text-xs bg-white text-red-600 hover:bg-red-50 border-red-200"
                      >
                        Desconectar
                      </Button>
                    </>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => handleConectarOutlook('Franco')}
                      className="h-8 text-xs bg-amber-600 hover:bg-amber-700 text-white gap-1"
                    >
                      <Link2 className="size-3" />
                      <span>Conectar Outlook do Franco</span>
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* Instruções de Configuração no Azure / Entra ID */}
            <div className="space-y-4 pt-2 border-t border-slate-200">
              <div className="flex items-center gap-2">
                <Info className="size-4 text-blue-600" />
                <h4 className="text-sm font-bold text-slate-900">
                  Instruções para o Registro do Aplicativo no Microsoft Entra / Azure
                </h4>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                Para permitir que o CRM leia as agendas do Outlook via OAuth2, adicione as URLs de
                redirecionamento abaixo no seu aplicativo cadastrado no portal{' '}
                <a
                  href="https://entra.microsoft.com"
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 hover:underline font-semibold"
                >
                  Microsoft Entra / Azure
                </a>{' '}
                (em <em>Autenticação &gt; URIs de Redirecionamento Web</em>):
              </p>

              {/* Produção */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">
                  URI de Redirecionamento (Produção):
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    readOnly
                    value={outlookStatus?.prodCallbackUrl || ''}
                    className="h-9 text-xs bg-slate-50 font-mono"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => copiarTexto(outlookStatus?.prodCallbackUrl || '', 'prod')}
                    className="h-9 text-xs shrink-0 gap-1"
                  >
                    {copiadoProd ? (
                      <Check className="size-3 text-emerald-600" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                    <span>{copiadoProd ? 'Copiado!' : 'Copiar'}</span>
                  </Button>
                </div>
              </div>

              {/* Preview */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700">
                  URI de Redirecionamento (Ambiente Preview):
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    readOnly
                    value={outlookStatus?.previewCallbackUrl || ''}
                    className="h-9 text-xs bg-slate-50 font-mono"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => copiarTexto(outlookStatus?.previewCallbackUrl || '', 'prev')}
                    className="h-9 text-xs shrink-0 gap-1"
                  >
                    {copiadoPrev ? (
                      <Check className="size-3 text-emerald-600" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                    <span>{copiadoPrev ? 'Copiado!' : 'Copiar'}</span>
                  </Button>
                </div>
              </div>

              {/* Segredos necessários */}
              <div className="p-4 rounded-xl border border-blue-100 bg-blue-50/50 space-y-2">
                <h5 className="text-xs font-bold text-blue-950">
                  Variáveis de Ambiente / Segredos necessários no Skip:
                </h5>
                <ul className="text-xs text-blue-900 space-y-1.5 list-disc pl-5">
                  <li>
                    <code className="font-mono bg-blue-100 px-1 py-0.5 rounded font-bold">
                      MS_GRAPH_CLIENT_ID
                    </code>
                    : O "ID do aplicativo (cliente)" gerado no Azure.
                  </li>
                  <li>
                    <code className="font-mono bg-blue-100 px-1 py-0.5 rounded font-bold">
                      MS_GRAPH_CLIENT_SECRET
                    </code>
                    : O "Valor do segredo do cliente" gerado em Certificados & Segredos.
                  </li>
                  <li>
                    <strong>Permissões da API necessárias no Azure (Microsoft Graph):</strong>{' '}
                    <code className="font-mono bg-blue-100 px-1 py-0.5 rounded">
                      Calendars.Read
                    </code>
                    , <code className="font-mono bg-blue-100 px-1 py-0.5 rounded">User.Read</code>,{' '}
                    <code className="font-mono bg-blue-100 px-1 py-0.5 rounded">
                      offline_access
                    </code>
                    .
                  </li>
                </ul>
              </div>
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ======================= MODAL: NOVA AGENDA MANUAL ======================= */}
      <Dialog open={modalNovaAgendaAberto} onOpenChange={setModalNovaAgendaAberto}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={handleSalvarNovaAgenda}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CalendarPlus className="size-5 text-emerald-600" />
                <span>Nova Agenda com Parceiro</span>
              </DialogTitle>
              <DialogDescription>
                Registre um compromisso, reunião de alinhamento ou visita técnica e atribua ao dono
                responsável.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              {/* Seletor de Dono da Agenda */}
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <Label
                  htmlFor="agenda_dono"
                  className="text-xs font-semibold text-slate-700 block mb-1.5"
                >
                  Dono da Agenda *
                </Label>
                <Select
                  value={novaAgendaForm.dono_agenda}
                  onValueChange={(v) =>
                    setNovaAgendaForm({ ...novaAgendaForm, dono_agenda: v as DonoAgenda })
                  }
                >
                  <SelectTrigger id="agenda_dono" className="h-9 text-xs bg-white border-slate-300">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Lucas">
                      Lucas {conexaoLucas?.connected ? '(Outlook conectado)' : ''}
                    </SelectItem>
                    <SelectItem value="Franco">Franco (Desconectado - Cadastro manual)</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-slate-400 mt-1">
                  A reunião será salva e visualizada especificamente na visão do dono escolhido.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="parceiro_nome" className="text-xs font-semibold">
                    Nome do Parceiro / Corretor *
                  </Label>
                  <Input
                    id="parceiro_nome"
                    required
                    placeholder="Ex: João da Silva"
                    value={novaAgendaForm.parceiro_nome}
                    onChange={(e) =>
                      setNovaAgendaForm({ ...novaAgendaForm, parceiro_nome: e.target.value })
                    }
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="parceiro_empresa" className="text-xs font-semibold">
                    Imobiliária / Empresa
                  </Label>
                  <Input
                    id="parceiro_empresa"
                    placeholder="Ex: Londrina Imóveis"
                    value={novaAgendaForm.parceiro_empresa}
                    onChange={(e) =>
                      setNovaAgendaForm({ ...novaAgendaForm, parceiro_empresa: e.target.value })
                    }
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="titulo" className="text-xs font-semibold">
                  Título da Reunião / Compromisso *
                </Label>
                <Input
                  id="titulo"
                  required
                  placeholder="Ex: Apresentação de Terreno no Gleba Palhano"
                  value={novaAgendaForm.titulo}
                  onChange={(e) => setNovaAgendaForm({ ...novaAgendaForm, titulo: e.target.value })}
                  className="h-9 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="data_inicio" className="text-xs font-semibold">
                    Data e Horário *
                  </Label>
                  <Input
                    id="data_inicio"
                    type="datetime-local"
                    required
                    value={novaAgendaForm.data_inicio}
                    onChange={(e) =>
                      setNovaAgendaForm({ ...novaAgendaForm, data_inicio: e.target.value })
                    }
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="status" className="text-xs font-semibold">
                    Status
                  </Label>
                  <Select
                    value={novaAgendaForm.status}
                    onValueChange={(v) =>
                      setNovaAgendaForm({ ...novaAgendaForm, status: v as StatusAgenda })
                    }
                  >
                    <SelectTrigger id="status" className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="agendada">Agendada</SelectItem>
                      <SelectItem value="realizada">Realizada</SelectItem>
                      <SelectItem value="cancelada">Cancelada</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="parceiro_email" className="text-xs font-semibold">
                    E-mail do Corretor
                  </Label>
                  <Input
                    id="parceiro_email"
                    type="email"
                    placeholder="corretor@empresa.com.br"
                    value={novaAgendaForm.parceiro_email}
                    onChange={(e) =>
                      setNovaAgendaForm({ ...novaAgendaForm, parceiro_email: e.target.value })
                    }
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="parceiro_telefone" className="text-xs font-semibold">
                    Telefone / WhatsApp
                  </Label>
                  <Input
                    id="parceiro_telefone"
                    placeholder="(43) 99999-0000"
                    value={novaAgendaForm.parceiro_telefone}
                    onChange={(e) =>
                      setNovaAgendaForm({ ...novaAgendaForm, parceiro_telefone: e.target.value })
                    }
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="local_ou_link" className="text-xs font-semibold">
                  Local ou Link da Chamada
                </Label>
                <Input
                  id="local_ou_link"
                  placeholder="Ex: Microsoft Teams, Escritório Blendi ou In Loco"
                  value={novaAgendaForm.local_ou_link}
                  onChange={(e) =>
                    setNovaAgendaForm({ ...novaAgendaForm, local_ou_link: e.target.value })
                  }
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="observacoes" className="text-xs font-semibold">
                  Observações / Pauta
                </Label>
                <Textarea
                  id="observacoes"
                  rows={2}
                  placeholder="Assuntos a discutir, documentos a solicitar..."
                  value={novaAgendaForm.observacoes}
                  onChange={(e) =>
                    setNovaAgendaForm({ ...novaAgendaForm, observacoes: e.target.value })
                  }
                  className="text-xs"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setModalNovaAgendaAberto(false)}
                className="h-9 text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={salvandoAgenda}
                className="h-9 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {salvandoAgenda ? 'Salvando...' : 'Salvar Reunião'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ======================= MODAL: DETALHE DO FUNIL DO PARCEIRO ======================= */}
      <Dialog
        open={Boolean(parceiroDetalheFunil)}
        onOpenChange={(aberto) => !aberto && setParceiroDetalheFunil(null)}
      >
        <DialogContent className="sm:max-w-md">
          {parceiroDetalheFunil && (
            <div>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <div className="size-8 rounded-full bg-emerald-100 text-emerald-800 grid place-items-center font-bold text-xs">
                    {parceiroDetalheFunil.nomeCompleto.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <span>{parceiroDetalheFunil.nomeCompleto}</span>
                    <span className="block text-xs font-normal text-slate-500">
                      {parceiroDetalheFunil.empresa}
                    </span>
                  </div>
                </DialogTitle>
                <DialogDescription>
                  Funil de conversão de terrenos enviados por este parceiro até o Pipeline.
                </DialogDescription>
              </DialogHeader>

              <div className="py-5 space-y-4">
                <div className="space-y-3">
                  <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        1. Terrenos Enviados
                      </span>
                      <p className="text-xl font-extrabold text-slate-900 mt-0.5">
                        {parceiroDetalheFunil.funil.enviados}
                      </p>
                    </div>
                    <Badge variant="outline" className="text-xs bg-white text-slate-700">
                      100%
                    </Badge>
                  </div>

                  <div className="flex justify-center -my-1 text-slate-400">
                    <ArrowRight className="size-4 rotate-90" />
                  </div>

                  <div className="p-3 rounded-lg border border-blue-200 bg-blue-50/50 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                        2. Terrenos Qualificados
                      </span>
                      <p className="text-xl font-extrabold text-blue-900 mt-0.5">
                        {parceiroDetalheFunil.funil.qualificados}
                      </p>
                    </div>
                    <Badge className="text-xs bg-blue-600 text-white hover:bg-blue-600">
                      {parceiroDetalheFunil.funil.taxaQualificacao.toFixed(0)}%
                    </Badge>
                  </div>

                  <div className="flex justify-center -my-1 text-slate-400">
                    <ArrowRight className="size-4 rotate-90" />
                  </div>

                  <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/60 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                        3. No Pipeline Principal
                      </span>
                      <p className="text-xl font-extrabold text-emerald-950 mt-0.5">
                        {parceiroDetalheFunil.funil.noPipeline}
                      </p>
                    </div>
                    <Badge className="text-xs bg-emerald-600 text-white hover:bg-emerald-600">
                      {parceiroDetalheFunil.funil.taxaConversaoPipeline.toFixed(0)}%
                    </Badge>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">
                      Agendas {filtroDono !== 'Todas' ? `(${filtroDono})` : ''}:
                    </span>
                    <span className="font-semibold text-slate-800">
                      {parceiroDetalheFunil.totalAgendas} ({parceiroDetalheFunil.agendasRealizadas}{' '}
                      realizadas)
                    </span>
                  </div>
                  {parceiroDetalheFunil.telefone && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Telefone:</span>
                      <span className="font-semibold text-slate-800">
                        {parceiroDetalheFunil.telefone}
                      </span>
                    </div>
                  )}
                  {parceiroDetalheFunil.email && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">E-mail:</span>
                      <span className="font-semibold text-slate-800 truncate max-w-xs">
                        {parceiroDetalheFunil.email}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <DialogFooter>
                <Button
                  size="sm"
                  onClick={() => setParceiroDetalheFunil(null)}
                  className="w-full h-9 text-xs bg-slate-900 text-white hover:bg-slate-800"
                >
                  Fechar
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal Importador de Parceiros e Controle de Contato */}
      <ImportadorParceiros
        open={modalImportadorAberto}
        onOpenChange={setModalImportadorAberto}
        onImportSuccess={() => {
          carregarParceirosContato()
        }}
      />

      {/* Modal de Configuração de Destinatários do Alerta 7 dias (Restrito para Admin) */}
      <ConfiguracaoAlertaDialog
        open={modalAlertaAberto}
        onOpenChange={setModalAlertaAberto}
        isAdmin={isAdminUser}
      />

      {/* Modal de Registrar Contato Hoje ou Data Manual */}
      <RegistrarContatoDialog
        open={modalRegistrarContatoAberto}
        onOpenChange={setModalRegistrarContatoAberto}
        parceiro={parceiroSelecionadoContato}
        onSuccess={(atualizado) => {
          setParceirosCadastrados((prev) =>
            prev.map((p) =>
              p.id === atualizado.id ? { ...atualizado, contagemTerrenos: p.contagemTerrenos } : p,
            ),
          )
        }}
      />

      {/* Modal Cadastrar Novo Corretor */}
      <NovoCorretorDialog
        open={modalNovoCorretorAberto}
        onOpenChange={setModalNovoCorretorAberto}
        onSuccess={(parceiro, novo) => {
          if (novo) {
            setParceirosCadastrados((prev) => [parceiro, ...prev])
          } else {
            setParceirosCadastrados((prev) =>
              prev.map((p) => (p.id === parceiro.id ? parceiro : p)),
            )
          }
        }}
      />
    </div>
  )
}
