import { useEffect, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  CirclePlus,
  Compass,
  Database,
  ChartNoAxesCombined,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Users,
  UserCog,
  Trophy,
} from 'lucide-react'
import { BlendiLogo, BlendiSymbol } from '@/components/BlendiLogo'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import pb from '@/lib/pocketbase/client'
import { cn } from '@/lib/utils'

const nav = [
  { label: 'Pipeline', href: '/', icon: LayoutDashboard },
  { label: 'Prospecção Ativa', href: '/prospeccao-ativa', icon: TrendingUp },
  { label: 'Prospecção Web', href: '/prospeccao-web', icon: Globe },
  { label: 'Reciclagem', href: '/reciclagem', icon: RefreshCw },
  { label: 'Blendi Terrenos', href: '/blendi-terrenos', icon: Compass },
  { label: 'Relatórios', href: '/relatorios', icon: SlidersHorizontal },
  { label: 'Banco de Terrenos', href: '/banco', icon: Database },
  { label: 'Inteligência de Mercado', href: '/inteligencia-mercado', icon: ChartNoAxesCombined },
  { label: 'CRM Corretores', href: '/crm-corretores', icon: Trophy },
  { label: 'Parceiros', href: '/parceiros', icon: Users },
  { label: 'Usuários', href: '/usuarios', icon: UserCog, adminOnly: true },
  { label: 'Configurações', href: '/configuracoes', icon: Settings },
]

function SidebarContent({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean
  onNavigate: (href: string) => void
}) {
  const location = useLocation()
  return (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          'flex h-20 items-center border-b border-white/10 px-4',
          collapsed && 'justify-center px-2',
        )}
      >
        {collapsed ? (
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-white p-1.5 shadow-md">
            <BlendiSymbol className="size-full" />
          </div>
        ) : (
          <div className="flex items-center gap-3 overflow-hidden rounded-xl bg-white px-3 py-1.5 shadow-sm">
            <BlendiLogo className="h-8 w-auto max-w-[170px] object-contain" />
          </div>
        )}
      </div>

      <div className="px-3 py-5">
        <Button
          className={cn(
            'h-11 w-full bg-[#5DB334] font-semibold text-white shadow-sm hover:bg-[#4E9D2A]',
            collapsed && 'px-0',
          )}
          onClick={() => onNavigate('/?novo=1')}
        >
          <CirclePlus className="size-5 text-white" />
          {!collapsed && <span className="ml-2">Novo terreno</span>}
        </Button>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {!collapsed && (
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.2em] text-slate-500">
            Workspace
          </p>
        )}
        {nav.map((item) => {
          // Se for exclusivo para admin e usuário não for admin, não exibe
          const currentRecord = pb.authStore.record as Record<string, unknown> | null
          const isAdmin = currentRecord?.role === 'admin'
          if (item.adminOnly && !isAdmin) {
            return null
          }

          const active = location.pathname === item.href
          const Icon = item.icon
          return (
            <Tooltip key={item.href} delayDuration={0}>
              <TooltipTrigger asChild>
                <button
                  className={cn(
                    'flex h-11 w-full items-center rounded-lg px-3 text-sm font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white',
                    active && 'bg-[#5DB334]/20 text-[#AEDB8C]',
                    collapsed && 'justify-center px-0',
                  )}
                  onClick={() => onNavigate(item.href)}
                >
                  <Icon className="size-[18px] shrink-0" />
                  {!collapsed && <span className="ml-3">{item.label}</span>}
                  {active && !collapsed && (
                    <span className="ml-auto size-1.5 rounded-full bg-[#5DB334]" />
                  )}
                </button>
              </TooltipTrigger>
              {collapsed && <TooltipContent side="right">{item.label}</TooltipContent>}
            </Tooltip>
          )
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <button
          onClick={() => {
            pb.authStore.clear()
            onNavigate('/login')
          }}
          className={cn(
            'flex h-11 w-full items-center rounded-lg px-3 text-sm text-slate-400 hover:bg-white/10 hover:text-white',
            collapsed && 'justify-center px-0',
          )}
        >
          <LogOut className="size-[18px]" />
          {!collapsed && <span className="ml-3">Sair da conta</span>}
        </button>
      </div>
    </div>
  )
}

export default function Layout({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [search, setSearch] = useState(new URLSearchParams(location.search).get('busca') || '')

  const titles: Record<string, string> = {
    '/': 'Pipeline de Terrenos',
    '/prospeccao-ativa': 'Prospecção Ativa — Kanban de Aquisições',
    '/prospeccao-web': 'Prospecção Web — Terrenos Capturados',
    '/reciclagem': 'Reciclagem de Terrenos',
    '/blendi-terrenos': 'Blendi Terrenos — Satélite & Demarcação de Áreas',
    '/relatorios': 'Relatórios',
    '/banco': 'Banco de Terrenos',
    '/inteligencia-mercado': 'Inteligência de Mercado — Concorrentes & Regiões',
    '/crm-corretores': 'CRM Corretores — Ranking & Agendas',
    '/parceiros': 'Parceiros & Imobiliárias',
    '/usuarios': 'Gestão de Usuários',
    '/configuracoes': 'Configurações',
  }

  const pageNames: Record<string, string> = {
    '/': 'Pipeline',
    '/prospeccao-ativa': 'Prospecção Ativa',
    '/prospeccao-web': 'Prospecção Web',
    '/reciclagem': 'Reciclagem',
    '/blendi-terrenos': 'Blendi Terrenos',
    '/relatorios': 'Relatórios',
    '/banco': 'Banco de Terrenos',
    '/inteligencia-mercado': 'Inteligência de Mercado',
    '/crm-corretores': 'CRM Corretores',
    '/parceiros': 'Parceiros',
    '/usuarios': 'Usuários',
    '/configuracoes': 'Configurações',
  }

  const go = (href: string) => {
    navigate(href)
    setMobileOpen(false)
  }

  useEffect(() => {
    const pageName = pageNames[location.pathname]
    if (pageName && pageName !== 'Pipeline') {
      document.title = `${pageName} · Blendi Gestão de Terrenos`
    } else {
      document.title = 'Blendi Gestão de Terrenos'
    }
  }, [location.pathname])

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault()
    navigate(search.trim() ? `/?busca=${encodeURIComponent(search.trim())}` : '/')
  }

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-white">
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-40 hidden bg-[#1D3216] transition-all duration-300 lg:block',
            collapsed ? 'w-[76px]' : 'w-[248px]',
          )}
        >
          <SidebarContent collapsed={collapsed} onNavigate={go} />
          <button
            aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
            className="absolute -right-3 top-24 grid size-7 place-items-center rounded-full border bg-white text-slate-600 shadow-sm"
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
          </button>
        </aside>

        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="w-[280px] border-none bg-[#1D3216] p-0 text-white">
            <SheetTitle className="sr-only">Navegação</SheetTitle>
            <SidebarContent collapsed={false} onNavigate={go} />
          </SheetContent>
        </Sheet>

        <div
          className={cn(
            'transition-all duration-300',
            collapsed ? 'lg:pl-[76px]' : 'lg:pl-[248px]',
          )}
        >
          <header className="sticky top-0 z-30 flex h-20 items-center gap-4 border-b border-slate-200 bg-white px-4 md:px-7 shadow-xs">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden shrink-0"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="size-5" />
            </Button>

            {/* Logo da Blendi Empreendimentos no header principal com fundo branco */}
            <div className="flex items-center gap-3 shrink-0">
              <div
                className="flex items-center rounded-lg bg-white px-1 py-1 cursor-pointer transition-opacity hover:opacity-90"
                onClick={() => go('/')}
                title="Blendi Empreendimentos — Gestão de Terrenos"
              >
                <BlendiLogo className="h-9 md:h-10 w-auto max-w-[190px] md:max-w-[220px] object-contain" />
              </div>
              <div className="hidden h-8 w-px bg-slate-200 xl:block" />
            </div>

            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-slate-900 md:text-lg">
                {titles[location.pathname] || 'Gestão de Terrenos'}
              </p>
              <p className="hidden text-xs text-slate-500 sm:block">
                Novos Negócios • Blendi Empreendimentos
              </p>
            </div>
            <form
              onSubmit={submitSearch}
              className="relative ml-auto hidden w-full max-w-md md:block"
            >
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="h-10 bg-slate-50 pl-9 pr-20"
                placeholder="Buscar por terreno, cidade ou característica..."
              />
              <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1 text-[10px] font-medium text-[#4A9828]">
                <Sparkles className="size-3" /> IA
              </div>
            </form>
            <Button variant="ghost" size="icon" className="relative shrink-0">
              <Bell className="size-5 text-slate-600" />
              <span className="absolute right-2 top-2 size-2 rounded-full bg-[#5DB334] ring-2 ring-white" />
            </Button>
            <div className="hidden h-8 w-px bg-slate-200 sm:block" />
            <div className="flex items-center gap-2">
              <Avatar className="size-9 border border-[#CBE9B6]">
                <AvatarFallback className="bg-[#F2F9ED] text-xs font-bold text-[#3A7822]">
                  {(pb.authStore.record?.name || pb.authStore.record?.email || 'NN')
                    .slice(0, 2)
                    .toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="hidden max-w-36 leading-tight xl:block">
                <p className="truncate text-sm font-semibold text-slate-800">
                  {pb.authStore.record?.name || 'Novos Negócios'}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {(pb.authStore.record as Record<string, unknown>)?.role === 'admin'
                    ? 'Administrador'
                    : 'Usuário'}
                </p>
              </div>
            </div>
            <Badge
              className="hidden border-[#AEDB8C] bg-[#F2F9ED] text-[#2E5E1D] 2xl:inline-flex"
              variant="outline"
            >
              Online
            </Badge>
          </header>
          <main>{children}</main>
        </div>
      </div>
    </TooltipProvider>
  )
}
