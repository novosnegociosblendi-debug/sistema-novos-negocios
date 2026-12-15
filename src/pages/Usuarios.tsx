import { useEffect, useState, useMemo } from 'react'
import {
  Users,
  UserPlus,
  KeyRound,
  UserCheck,
  UserX,
  Search,
  Shield,
  ShieldCheck,
  Calendar,
  Mail,
  Loader2,
  RefreshCw,
  AlertTriangle,
  Lock,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import pb from '@/lib/pocketbase/client'
import {
  listarUsuarios,
  criarUsuario,
  alternarStatusUsuario,
  redefinirSenhaUsuario,
  isCurrentUserAdmin,
  type UserItem,
} from '@/services/usuarios'

export default function Usuarios() {
  const { toast } = useToast()
  const [usuarios, setUsuarios] = useState<UserItem[]>([])
  const [carregando, setCarregando] = useState(true)
  const [busca, setBusca] = useState('')
  const [filtroStatus, setFiltroStatus] = useState<'todos' | 'ativos' | 'inativos'>('todos')
  const [isAdmin, setIsAdmin] = useState(isCurrentUserAdmin())

  // Modal Novo Usuário
  const [modalNovoAberto, setModalNovoAberto] = useState(false)
  const [novoNome, setNovoNome] = useState('')
  const [novoEmail, setNovoEmail] = useState('')
  const [novaSenha, setNovaSenha] = useState('')
  const [novoRole, setNovoRole] = useState<'admin' | 'usuario'>('usuario')
  const [salvandoNovo, setSalvandoNovo] = useState(false)
  const [showNovoSenha, setShowNovoSenha] = useState(false)

  // Modal Confirmação Ativar / Desativar
  const [modalStatusAberto, setModalStatusAberto] = useState(false)
  const [usuarioAlvoStatus, setUsuarioAlvoStatus] = useState<UserItem | null>(null)
  const [salvandoStatus, setSalvandoStatus] = useState(false)

  // Modal Redefinir Senha
  const [modalSenhaAberto, setModalSenhaAberto] = useState(false)
  const [usuarioAlvoSenha, setUsuarioAlvoSenha] = useState<UserItem | null>(null)
  const [novaSenhaReset, setNovaSenhaReset] = useState('')
  const [novaSenhaResetConfirm, setNovaSenhaResetConfirm] = useState('')
  const [salvandoSenha, setSalvandoSenha] = useState(false)
  const [showResetSenha, setShowResetSenha] = useState(false)

  const carregar = async () => {
    setCarregando(true)
    try {
      const lista = await listarUsuarios()
      setUsuarios(lista)
      setIsAdmin(isCurrentUserAdmin())
    } catch (err: unknown) {
      console.error('Erro ao listar usuários:', err)
      toast({
        title: 'Falha ao carregar usuários',
        description: 'Verifique se você possui permissão de administrador.',
        variant: 'destructive',
      })
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    carregar()
  }, [])

  // Filtragem
  const usuariosFiltrados = useMemo(() => {
    return usuarios.filter((u) => {
      if (busca.trim()) {
        const q = busca.toLowerCase()
        const matchNome = (u.name || '').toLowerCase().includes(q)
        const matchEmail = (u.email || '').toLowerCase().includes(q)
        if (!matchNome && !matchEmail) return false
      }

      if (filtroStatus === 'ativos' && u.ativo === false) return false
      if (filtroStatus === 'inativos' && u.ativo !== false) return false

      return true
    })
  }, [usuarios, busca, filtroStatus])

  // Métricas
  const totalUsuarios = usuarios.length
  const totalAtivos = usuarios.filter((u) => u.ativo !== false).length
  const totalInativos = usuarios.filter((u) => u.ativo === false).length
  const totalAdmins = usuarios.filter((u) => u.role === 'admin').length

  // Handlers
  const handleCriarUsuario = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!novoNome.trim() || !novoEmail.trim() || !novaSenha.trim()) {
      toast({
        title: 'Campos obrigatórios',
        description: 'Por favor, preencha o nome, e-mail e a senha do usuário.',
        variant: 'destructive',
      })
      return
    }
    if (novaSenha.length < 8) {
      toast({
        title: 'Senha muito curta',
        description: 'A senha deve conter no mínimo 8 caracteres.',
        variant: 'destructive',
      })
      return
    }

    setSalvandoNovo(true)
    try {
      await criarUsuario({
        name: novoNome,
        email: novoEmail,
        password: novaSenha,
        role: novoRole,
        ativo: true,
      })
      toast({
        title: 'Usuário cadastrado com sucesso',
        description: `O acesso para ${novoEmail} foi criado e já está ativo.`,
      })
      setModalNovoAberto(false)
      setNovoNome('')
      setNovoEmail('')
      setNovaSenha('')
      setNovoRole('usuario')
      await carregar()
    } catch (err: unknown) {
      console.error('Erro ao criar usuário:', err)
      const errorMsg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Erro ao cadastrar usuário'
      toast({
        title: 'Não foi possível criar o usuário',
        description: errorMsg.includes('email')
          ? 'Este e-mail já está em uso ou é inválido.'
          : errorMsg,
        variant: 'destructive',
      })
    } finally {
      setSalvandoNovo(false)
    }
  }

  const handleConfirmarStatus = async () => {
    if (!usuarioAlvoStatus) return
    const novoStatus = !(usuarioAlvoStatus.ativo !== false)

    // Prevenção: não desativar a própria conta
    if (pb.authStore.record?.id === usuarioAlvoStatus.id && !novoStatus) {
      toast({
        title: 'Operação não permitida',
        description: 'Você não pode desativar o seu próprio usuário conectado.',
        variant: 'destructive',
      })
      setModalStatusAberto(false)
      return
    }

    setSalvandoStatus(true)
    try {
      await alternarStatusUsuario(usuarioAlvoStatus.id, novoStatus)
      toast({
        title: novoStatus ? 'Usuário reativado' : 'Usuário desativado',
        description: `O acesso de ${usuarioAlvoStatus.name || usuarioAlvoStatus.email} foi ${
          novoStatus ? 'reativado com sucesso' : 'suspenso e não poderá mais logar'
        }.`,
      })
      setModalStatusAberto(false)
      setUsuarioAlvoStatus(null)
      await carregar()
    } catch (err: unknown) {
      console.error('Erro ao alterar status:', err)
      toast({
        title: 'Falha na alteração',
        description: 'Não foi possível alterar o status do usuário.',
        variant: 'destructive',
      })
    } finally {
      setSalvandoStatus(false)
    }
  }

  const handleConfirmarSenha = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!usuarioAlvoSenha) return
    if (!novaSenhaReset || novaSenhaReset.length < 8) {
      toast({
        title: 'Senha inválida',
        description: 'A nova senha precisa ter no mínimo 8 caracteres.',
        variant: 'destructive',
      })
      return
    }
    if (novaSenhaReset !== novaSenhaResetConfirm) {
      toast({
        title: 'Senhas divergentes',
        description: 'A confirmação de senha não coincide com a nova senha digitada.',
        variant: 'destructive',
      })
      return
    }

    setSalvandoSenha(true)
    try {
      await redefinirSenhaUsuario(usuarioAlvoSenha.id, novaSenhaReset)
      toast({
        title: 'Senha redefinida',
        description: `A nova senha de ${usuarioAlvoSenha.name || usuarioAlvoSenha.email} foi salva com sucesso.`,
      })
      setModalSenhaAberto(false)
      setUsuarioAlvoSenha(null)
      setNovaSenhaReset('')
      setNovaSenhaResetConfirm('')
    } catch (err: unknown) {
      console.error('Erro ao redefinir senha:', err)
      const errorMsg =
        err && typeof err === 'object' && 'response' in err
          ? String(
              (err as { response?: { message?: string; data?: { message?: string } } }).response
                ?.data?.message ||
                (err as { response?: { message?: string } }).response?.message ||
                '',
            )
          : ''
      toast({
        title: 'Falha ao redefinir',
        description:
          errorMsg ||
          (err instanceof Error && err.message
            ? err.message
            : 'Não foi possível redefinir a senha do usuário.'),
        variant: 'destructive',
      })
    } finally {
      setSalvandoSenha(false)
    }
  }

  const formatarData = (dataStr: string) => {
    if (!dataStr) return '—'
    try {
      const d = new Date(dataStr)
      return d.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    } catch {
      return dataStr
    }
  }

  // Se o usuário não for administrador
  if (!carregando && !isAdmin) {
    return (
      <div className="mx-auto max-w-4xl p-6 md:p-12">
        <Card className="border-red-200 bg-red-50/40 p-8 text-center shadow-xs">
          <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-red-100 text-red-600">
            <Lock className="size-7" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">Acesso Restrito</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            A gestão de usuários é exclusiva para administradores da plataforma Novos Negócios. Caso
            necessite de permissão, entre em contato com o responsável da equipe.
          </p>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-5 md:p-8">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">Gestão de Usuários</h1>
            <Badge className="border-emerald-300 bg-emerald-100 font-semibold text-emerald-900 hover:bg-emerald-100">
              <ShieldCheck className="mr-1 size-3 text-emerald-700" />
              Painel Administrativo
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500 max-w-2xl">
            Gerencie os membros da equipe com acesso ao Blendi Gestão de Terrenos: cadastre novos
            usuários, ative ou suspenda acessos e redefina credenciais de segurança.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={carregar}
            disabled={carregando}
            className="h-10 text-xs bg-white border-slate-200 text-slate-700 hover:bg-slate-50 gap-1.5"
          >
            <RefreshCw className={`size-3.5 ${carregando ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </Button>

          <Button
            onClick={() => setModalNovoAberto(true)}
            className="h-10 bg-emerald-700 font-semibold text-white hover:bg-emerald-800 gap-2 shadow-xs"
          >
            <UserPlus className="size-4" />
            <span>Novo Usuário</span>
          </Button>
        </div>
      </div>

      {/* Cards de Métricas */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="flex items-center justify-between border-slate-200 bg-white p-4">
          <div>
            <span className="text-xs font-medium text-slate-500">Total de Cadastros</span>
            <p className="mt-0.5 text-2xl font-bold text-slate-950">{totalUsuarios}</p>
            <span className="text-[11px] text-slate-400">Usuários no sistema</span>
          </div>
          <div className="grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-700">
            <Users className="size-5" />
          </div>
        </Card>

        <Card className="flex items-center justify-between border-slate-200 bg-white p-4">
          <div>
            <span className="text-xs font-medium text-slate-500">Usuários Ativos</span>
            <p className="mt-0.5 text-2xl font-bold text-emerald-700">{totalAtivos}</p>
            <span className="text-[11px] text-slate-400">Acesso liberado</span>
          </div>
          <div className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
            <UserCheck className="size-5" />
          </div>
        </Card>

        <Card className="flex items-center justify-between border-slate-200 bg-white p-4">
          <div>
            <span className="text-xs font-medium text-slate-500">Usuários Desativados</span>
            <p className="mt-0.5 text-2xl font-bold text-rose-700">{totalInativos}</p>
            <span className="text-[11px] text-slate-400">Acesso suspenso</span>
          </div>
          <div className="grid size-10 place-items-center rounded-xl bg-rose-50 text-rose-700">
            <UserX className="size-5" />
          </div>
        </Card>

        <Card className="flex items-center justify-between border-emerald-200 bg-gradient-to-br from-white to-emerald-50/40 p-4">
          <div>
            <span className="text-xs font-medium text-emerald-900">Administradores</span>
            <p className="mt-0.5 text-2xl font-black text-emerald-800">{totalAdmins}</p>
            <span className="text-[11px] text-emerald-700">Gestão e controle total</span>
          </div>
          <div className="grid size-10 place-items-center rounded-xl bg-emerald-600 text-white shadow-xs">
            <Shield className="size-5" />
          </div>
        </Card>
      </div>

      {/* Barra de Filtros e Busca */}
      <Card className="border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome ou e-mail..."
              className="h-10 bg-slate-50 pl-9"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Status:</span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setFiltroStatus('todos')}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-all ${
                  filtroStatus === 'todos'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Todos ({totalUsuarios})
              </button>
              <button
                type="button"
                onClick={() => setFiltroStatus('ativos')}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-all ${
                  filtroStatus === 'ativos'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Ativos ({totalAtivos})
              </button>
              <button
                type="button"
                onClick={() => setFiltroStatus('inativos')}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-all ${
                  filtroStatus === 'inativos'
                    ? 'bg-rose-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Inativos ({totalInativos})
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* Lista / Tabela de Usuários */}
      <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
        {carregando ? (
          <div className="flex h-64 flex-col items-center justify-center gap-3">
            <Loader2 className="size-7 animate-spin text-emerald-700" />
            <p className="text-sm font-medium text-slate-500">Carregando usuários cadastrados...</p>
          </div>
        ) : usuariosFiltrados.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center gap-2 p-6 text-center">
            <div className="grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-400">
              <Users className="size-6" />
            </div>
            <p className="text-base font-semibold text-slate-800">Nenhum usuário encontrado</p>
            <p className="text-xs text-slate-500">
              {busca
                ? 'Tente ajustar os termos de pesquisa ou os filtros aplicados.'
                : 'Cadastre o primeiro membro da equipe utilizando o botão "Novo Usuário".'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/75 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3.5 pl-6 pr-4">Usuário</th>
                  <th className="px-4 py-3.5">E-mail</th>
                  <th className="px-4 py-3.5">Papel</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Data de Criação</th>
                  <th className="py-3.5 pl-4 pr-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usuariosFiltrados.map((u) => {
                  const ehAtivo = u.ativo !== false
                  const ehAdmin = u.role === 'admin'
                  const ehMeuUsuario = pb.authStore.record?.id === u.id
                  const iniciais = (u.name || u.email || 'U').slice(0, 2).toUpperCase()

                  return (
                    <tr key={u.id} className="group transition-colors hover:bg-slate-50/70">
                      {/* Usuário (Avatar + Nome) */}
                      <td className="py-4 pl-6 pr-4">
                        <div className="flex items-center gap-3">
                          <Avatar className="size-9 border border-emerald-100 bg-emerald-50">
                            <AvatarFallback className="text-xs font-bold text-emerald-800">
                              {iniciais}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate font-semibold text-slate-900">
                                {u.name || 'Sem nome informado'}
                              </p>
                              {ehMeuUsuario && (
                                <Badge
                                  variant="outline"
                                  className="border-emerald-200 bg-emerald-50/80 px-1.5 py-0 text-[10px] font-semibold text-emerald-800"
                                >
                                  Você
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-slate-400">ID: {u.id}</p>
                          </div>
                        </div>
                      </td>

                      {/* E-mail */}
                      <td className="px-4 py-4 text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <Mail className="size-3.5 text-slate-400" />
                          <span className="truncate">{u.email}</span>
                        </div>
                      </td>

                      {/* Papel */}
                      <td className="px-4 py-4">
                        {ehAdmin ? (
                          <Badge className="border-emerald-200 bg-emerald-100 font-semibold text-emerald-900 hover:bg-emerald-100">
                            <Shield className="mr-1 size-3 text-emerald-700" />
                            Administrador
                          </Badge>
                        ) : (
                          <Badge
                            variant="secondary"
                            className="bg-slate-100 font-medium text-slate-700"
                          >
                            Usuário
                          </Badge>
                        )}
                      </td>

                      {/* Status Ativo */}
                      <td className="px-4 py-4">
                        {ehAtivo ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200/60">
                            <span className="size-1.5 rounded-full bg-emerald-600" />
                            Ativo
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 border border-rose-200/60">
                            <span className="size-1.5 rounded-full bg-rose-600" />
                            Desativado
                          </span>
                        )}
                      </td>

                      {/* Data de Criação */}
                      <td className="px-4 py-4 text-xs text-slate-500">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="size-3.5 text-slate-400" />
                          <span>{formatarData(u.created)}</span>
                        </div>
                      </td>

                      {/* Ações */}
                      <td className="py-4 pl-4 pr-6 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {/* Botão Redefinir Senha */}
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1 border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                            onClick={() => {
                              setUsuarioAlvoSenha(u)
                              setNovaSenhaReset('')
                              setNovaSenhaResetConfirm('')
                              setModalSenhaAberto(true)
                            }}
                          >
                            <KeyRound className="size-3.5 text-amber-600" />
                            <span className="hidden sm:inline">Redefinir Senha</span>
                          </Button>

                          {/* Botão Desativar / Reativar */}
                          {ehAtivo ? (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={ehMeuUsuario}
                              title={
                                ehMeuUsuario
                                  ? 'Você não pode desativar o próprio usuário conectado'
                                  : 'Desativar acesso'
                              }
                              className="h-8 gap-1 border-rose-200 bg-rose-50/50 text-xs font-medium text-rose-700 hover:bg-rose-100 hover:text-rose-800 disabled:opacity-50"
                              onClick={() => {
                                setUsuarioAlvoStatus(u)
                                setModalStatusAberto(true)
                              }}
                            >
                              <UserX className="size-3.5" />
                              <span className="hidden sm:inline">Desativar</span>
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 gap-1 border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                              onClick={() => {
                                setUsuarioAlvoStatus(u)
                                setModalStatusAberto(true)
                              }}
                            >
                              <UserCheck className="size-3.5" />
                              <span className="hidden sm:inline">Reativar</span>
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* MODAL 1: Novo Usuário */}
      <Dialog open={modalNovoAberto} onOpenChange={setModalNovoAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900">
              <div className="grid size-8 place-items-center rounded-lg bg-emerald-100 text-emerald-800">
                <UserPlus className="size-4" />
              </div>
              Cadastrar Novo Usuário
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Preencha os dados do colaborador para liberar o acesso ao workspace.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCriarUsuario} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="nome" className="text-xs font-semibold text-slate-700">
                Nome completo *
              </Label>
              <Input
                id="nome"
                value={novoNome}
                onChange={(e) => setNovoNome(e.target.value)}
                placeholder="Ex.: Lucas Silveira"
                className="h-10"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-semibold text-slate-700">
                E-mail corporativo *
              </Label>
              <Input
                id="email"
                type="email"
                value={novoEmail}
                onChange={(e) => setNovoEmail(e.target.value)}
                placeholder="colaborador@blendi.com.br"
                className="h-10"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="senha" className="text-xs font-semibold text-slate-700">
                Senha inicial * (mínimo 8 caracteres)
              </Label>
              <div className="relative">
                <Input
                  id="senha"
                  type={showNovoSenha ? 'text' : 'password'}
                  value={novaSenha}
                  onChange={(e) => setNovaSenha(e.target.value)}
                  placeholder="••••••••"
                  className="h-10 pr-10"
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  tabIndex={-1}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  onClick={() => setShowNovoSenha((v) => !v)}
                >
                  {showNovoSenha ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="papel" className="text-xs font-semibold text-slate-700">
                Papel / Permissões
              </Label>
              <Select value={novoRole} onValueChange={(v) => setNovoRole(v as 'admin' | 'usuario')}>
                <SelectTrigger id="papel" className="h-10">
                  <SelectValue placeholder="Selecione o papel" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="usuario">Usuário Padrão (Pipeline & Operações)</SelectItem>
                  <SelectItem value="admin">
                    Administrador (Acesso total e gestão de usuários)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <DialogFooter className="pt-3 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalNovoAberto(false)}
                disabled={salvandoNovo}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={salvandoNovo}
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-semibold"
              >
                {salvandoNovo ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="mr-1.5 size-4" />
                    Criar Usuário
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 2: Confirmação Ativar / Desativar */}
      <Dialog open={modalStatusAberto} onOpenChange={setModalStatusAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900">
              {usuarioAlvoStatus?.ativo !== false ? (
                <>
                  <div className="grid size-8 place-items-center rounded-lg bg-rose-100 text-rose-700">
                    <UserX className="size-4" />
                  </div>
                  Desativar Usuário
                </>
              ) : (
                <>
                  <div className="grid size-8 place-items-center rounded-lg bg-emerald-100 text-emerald-800">
                    <UserCheck className="size-4" />
                  </div>
                  Reativar Usuário
                </>
              )}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Esta ação altera imediatamente o acesso do colaborador ao sistema.
            </DialogDescription>
          </DialogHeader>

          <div className="py-3">
            {usuarioAlvoStatus?.ativo !== false ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
                <AlertTriangle className="size-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Tem certeza que deseja desativar este acesso?</p>
                  <p className="mt-1 text-amber-800">
                    O usuário <strong>{usuarioAlvoStatus?.name || usuarioAlvoStatus?.email}</strong>{' '}
                    será bloqueado e não conseguirá mais realizar login no sistema até que seja
                    reativado por um administrador.
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900 flex items-start gap-2.5">
                <CheckCircle2 className="size-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Confirmar reativação de acesso</p>
                  <p className="mt-1 text-emerald-800">
                    O acesso de{' '}
                    <strong>{usuarioAlvoStatus?.name || usuarioAlvoStatus?.email}</strong> será
                    restaurado e o usuário poderá efetuar login com suas credenciais.
                  </p>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalStatusAberto(false)}
              disabled={salvandoStatus}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={salvandoStatus}
              onClick={handleConfirmarStatus}
              className={
                usuarioAlvoStatus?.ativo !== false
                  ? 'bg-rose-700 hover:bg-rose-800 text-white font-semibold'
                  : 'bg-emerald-700 hover:bg-emerald-800 text-white font-semibold'
              }
            >
              {salvandoStatus ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Processando...
                </>
              ) : usuarioAlvoStatus?.ativo !== false ? (
                'Sim, Desativar Acesso'
              ) : (
                'Sim, Reativar Acesso'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL 3: Redefinir Senha */}
      <Dialog open={modalSenhaAberto} onOpenChange={setModalSenhaAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900">
              <div className="grid size-8 place-items-center rounded-lg bg-amber-100 text-amber-700">
                <KeyRound className="size-4" />
              </div>
              Redefinir Senha do Usuário
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Defina uma nova senha para{' '}
              <strong>{usuarioAlvoSenha?.name || usuarioAlvoSenha?.email}</strong>.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleConfirmarSenha} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="nova-senha-reset" className="text-xs font-semibold text-slate-700">
                Nova senha * (mínimo 8 caracteres)
              </Label>
              <div className="relative">
                <Input
                  id="nova-senha-reset"
                  type={showResetSenha ? 'text' : 'password'}
                  value={novaSenhaReset}
                  onChange={(e) => setNovaSenhaReset(e.target.value)}
                  placeholder="Nova senha segura"
                  className="h-10 pr-10"
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  tabIndex={-1}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  onClick={() => setShowResetSenha((v) => !v)}
                >
                  {showResetSenha ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="nova-senha-confirm" className="text-xs font-semibold text-slate-700">
                Confirme a nova senha *
              </Label>
              <Input
                id="nova-senha-confirm"
                type={showResetSenha ? 'text' : 'password'}
                value={novaSenhaResetConfirm}
                onChange={(e) => setNovaSenhaResetConfirm(e.target.value)}
                placeholder="Repita a nova senha"
                className="h-10"
                minLength={8}
                required
              />
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600">
              <strong className="text-slate-800">Atenção:</strong> A alteração passa a valer
              imediatamente. Certifique-se de repassar a nova senha de forma segura ao colaborador.
            </div>

            <DialogFooter className="pt-3 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalSenhaAberto(false)}
                disabled={salvandoSenha}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={salvandoSenha}
                className="bg-amber-600 hover:bg-amber-700 text-white font-semibold"
              >
                {salvandoSenha ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  <>
                    <KeyRound className="mr-1.5 size-4" />
                    Salvar Nova Senha
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
