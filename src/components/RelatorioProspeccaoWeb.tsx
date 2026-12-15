import { useMemo, useState } from 'react'
import {
  Globe,
  Building,
  TrendingUp,
  Inbox,
  Filter,
  ArrowRight,
  ExternalLink,
  MapPin,
  Calendar,
  Sparkles,
  PieChart as PieChartIcon,
  BarChart3,
  Layers,
  CheckCircle2,
  AlertCircle,
  Clock,
  AlertTriangle,
  RefreshCw,
  Search,
} from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  PieChart,
  Pie,
} from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
import { formatCurrencyBRL, cn } from '@/lib/utils'
import type { TerrenoProspectado } from '@/services/prospeccao'
import { FunilProspeccaoCidade } from '@/components/FunilProspeccaoCidade'

// Lista completa e catalogada de fontes/sites monitorados (Londrina e Maringá)
export const SITES_PROSPECCAO_MONITORADOS = [
  // 7 Portais originais de Londrina
  {
    key: 'santamerica',
    nome: 'Santamérica',
    cidade: 'Londrina',
    aliases: ['santamerica', 'santamérica'],
    url: 'https://www.santamerica.com.br',
    cor: '#059669',
  },
  {
    key: 'imobiliariaperez',
    nome: 'Imobiliária Perez',
    cidade: 'Londrina',
    aliases: ['imobiliariaperez', 'imobiliaria perez', 'perez'],
    url: 'https://www.imobiliariaperez.com.br',
    cor: '#0284c7',
  },
  {
    key: 'raulfulgencio',
    nome: 'Raul Fulgencio',
    cidade: 'Londrina',
    aliases: ['raulfulgencio', 'raul fulgencio'],
    url: 'https://raulfulgencio.com.br',
    cor: '#7c3aed',
  },
  {
    key: 'veneza',
    nome: 'Imobiliária Veneza',
    cidade: 'Londrina',
    aliases: ['veneza', 'imobiliaria veneza', 'imobiliária veneza'],
    url: 'https://www.veneza.com.br',
    cor: '#d97706',
  },
  {
    key: 'imobiliariainglaterra',
    nome: 'Imobiliária Inglaterra',
    cidade: 'Londrina',
    aliases: ['imobiliariainglaterra', 'imobiliaria inglaterra', 'inglaterra'],
    url: 'https://www.imobiliariainglaterra.com.br',
    cor: '#dc2626',
  },
  {
    key: 'imobiliariar10',
    nome: 'Imobiliária R10',
    cidade: 'Londrina',
    aliases: ['imobiliariar10', 'imobiliaria r10', 'r10'],
    url: 'https://imobiliariar10.com.br',
    cor: '#0d9488',
  },
  {
    key: 'imobiliariahope',
    nome: 'Imobiliária Hope',
    cidade: 'Londrina',
    aliases: ['imobiliariahope', 'imobiliaria hope', 'hope'],
    url: 'https://imobiliariahope.com.br',
    cor: '#ea580c',
  },

  // Novos Portais de Londrina
  {
    key: 'imobiliariamonaco',
    nome: 'Imobiliária Mônaco',
    cidade: 'Londrina',
    aliases: ['monaco', 'mônaco', 'imobiliariamonaco'],
    url: 'https://www.imobiliariamonaco.com.br',
    cor: '#2563eb',
  },
  {
    key: 'imobiliariaatual',
    nome: 'Imobiliária Atual',
    cidade: 'Londrina',
    aliases: ['atual', 'imobiliariaatual'],
    url: 'https://www.imobiliariaatual.com.br',
    cor: '#0891b2',
  },
  {
    key: 'ariaimoveis',
    nome: 'Aria Imóveis',
    cidade: 'Londrina',
    aliases: ['aria', 'ariaimoveis'],
    url: 'https://www.ariaimoveis.com.br',
    cor: '#4f46e5',
  },
  {
    key: 'imobiliariaeuropa',
    nome: 'Imobiliária Europa',
    cidade: 'Londrina',
    aliases: ['europa', 'imobiliariaeuropa'],
    url: 'https://www.imobiliariaeuropa.com.br',
    cor: '#3b82f6',
  },
  {
    key: 'imobiliariaavenida',
    nome: 'Imobiliária Avenida',
    cidade: 'Londrina',
    aliases: ['avenida', 'imobiliariaavenida'],
    url: 'https://imobiliariaavenida.com.br',
    cor: '#16a34a',
  },
  {
    key: 'londrinacred',
    nome: 'Londrina Cred Imóveis',
    cidade: 'Londrina',
    aliases: ['londrinacred'],
    url: 'https://londrinacred.com',
    cor: '#ca8a04',
  },
  {
    key: 'imobiliariasenador',
    nome: 'Imobiliária Senador',
    cidade: 'Londrina',
    aliases: ['senador', 'imobiliariasenador'],
    url: 'https://www.imobiliariasenador.com.br',
    cor: '#9333ea',
  },
  {
    key: 'igapoimobiliaria',
    nome: 'Igapó Imobiliária',
    cidade: 'Londrina',
    aliases: ['igapo', 'igapó', 'igapoimobiliaria'],
    url: 'https://igapoimobiliaria.com.br',
    cor: '#059669',
  },
  {
    key: 'irineupereiraimoveis',
    nome: 'Irineu Pereira Imóveis',
    cidade: 'Londrina',
    aliases: ['irineupereira', 'irineu pereira'],
    url: 'https://irineupereiraimoveis.com.br',
    cor: '#475569',
  },
  {
    key: 'pkcorretores',
    nome: 'PK Corretores',
    cidade: 'Londrina',
    aliases: ['pkcorretores', 'pk'],
    url: 'https://www.pkcorretores.com.br',
    cor: '#0284c7',
  },
  {
    key: 'imobiliariainvestimento',
    nome: 'Imobiliária Investimento',
    cidade: 'Londrina',
    aliases: ['investimento', 'imobiliariainvestimento'],
    url: 'https://imobiliariainvestimento.com.br',
    cor: '#10b981',
  },
  {
    key: 'imobconecta',
    nome: 'Imob Conecta',
    cidade: 'Londrina',
    aliases: ['imobconecta', 'conecta'],
    url: 'https://imobconecta.com.br',
    cor: '#6366f1',
  },
  {
    key: 'gniimobiliaria',
    nome: 'GNI Imobiliária',
    cidade: 'Londrina',
    aliases: ['gni', 'gniimobiliaria'],
    url: 'https://gniimobiliaria.com.br',
    cor: '#84cc16',
  },
  {
    key: 'pilarteximoveis',
    nome: 'Pilartex Imóveis',
    cidade: 'Londrina',
    aliases: ['pilartex', 'pilarteximoveis'],
    url: 'https://pilarteximoveis.com.br',
    cor: '#e11d48',
  },
  {
    key: 'multiimoveislondrina',
    nome: 'Multi Imóveis Londrina',
    cidade: 'Londrina',
    aliases: ['multiimoveis', 'multi'],
    url: 'https://www.multiimoveislondrina.com',
    cor: '#06b6d4',
  },
  {
    key: '88imoveis',
    nome: '88 Imóveis',
    cidade: 'Londrina',
    aliases: ['88imoveis', '88'],
    url: 'https://www.88imoveis.com.br',
    cor: '#f97316',
  },
  {
    key: 'dreamcasa',
    nome: 'Dream Casa Londrina',
    cidade: 'Londrina',
    aliases: ['dreamcasa', 'dream casa'],
    url: 'https://www.dreamcasa.com.br',
    cor: '#8b5cf6',
  },
  {
    key: 'catuaiimoveis',
    nome: 'Catuai Imóveis',
    cidade: 'Londrina',
    aliases: ['catuai', 'catuaí', 'catuaiimoveis'],
    url: 'https://www.catuaiimoveis.com.br',
    cor: '#14b8a6',
  },
  {
    key: 'brluaniimobiliaria',
    nome: 'Brluani Imobiliária',
    cidade: 'Londrina',
    aliases: ['brluani', 'brluaniimobiliaria'],
    url: 'https://brluaniimobiliaria.com.br',
    cor: '#d97706',
  },
  {
    key: 'c21class',
    nome: 'Century 21 Class',
    cidade: 'Londrina',
    aliases: ['c21class', 'century 21', 'c21'],
    url: 'https://www.c21class.com.br',
    cor: '#eab308',
  },
  {
    key: 'auroraimobi',
    nome: 'Aurora Imobi',
    cidade: 'Londrina',
    aliases: ['auroraimobi', 'aurora'],
    url: 'https://www.auroraimobi.com.br',
    cor: '#ec4899',
  },
  {
    key: 'drsimoveis',
    nome: 'DRS Imóveis',
    cidade: 'Londrina',
    aliases: ['drsimoveis', 'drs'],
    url: 'https://drsimoveis.com.br',
    cor: '#64748b',
  },
  {
    key: 'crvimobiliaria',
    nome: 'CRV Imobiliária',
    cidade: 'Londrina',
    aliases: ['crv', 'crvimobiliaria'],
    url: 'https://www.crvimobiliaria.com.br',
    cor: '#0ea5e9',
  },
  {
    key: 'gmximobiliaria',
    nome: 'GMX Imobiliária',
    cidade: 'Londrina',
    aliases: ['gmx', 'gmximobiliaria'],
    url: 'https://www.gmximobiliaria.com.br',
    cor: '#a855f7',
  },
  {
    key: 'tyimoveis',
    nome: 'TY Imóveis',
    cidade: 'Londrina',
    aliases: ['tyimoveis', 'ty'],
    url: 'https://tyimoveis.com.br',
    cor: '#22c55e',
  },
  {
    key: 'sub100_londrina',
    nome: 'Sub100 Imóveis Londrina',
    cidade: 'Londrina',
    aliases: ['sub100 londrina', 'sub100_londrina'],
    url: 'https://sub100.com.br/imoveis/venda/terreno/londrina-pr/area-total-1000-a-50001m2/pagina-1/ordem-mais-relevantes/0.9321901487304233',
    cor: '#f59e0b',
  },
  {
    key: 'santangeloimoveis',
    nome: 'Santângelo Imóveis',
    cidade: 'Londrina',
    aliases: ['santangelo', 'santângelo', 'santangeloimoveis'],
    url: 'https://santangeloimoveis.com.br/',
    cor: '#0ea5e9',
  },

  // Novos Portais de Maringá
  {
    key: 'sub100',
    nome: 'Sub100 Imóveis',
    cidade: 'Maringá',
    aliases: ['sub100', 'sub 100'],
    url: 'https://sub100.com.br',
    cor: '#f59e0b',
  },
  {
    key: 'imoblist',
    nome: 'Imoblist Maringá',
    cidade: 'Maringá',
    aliases: ['imoblist'],
    url: 'https://imoblist.com.br',
    cor: '#3b82f6',
  },
  {
    key: 'pedrogranado',
    nome: 'Pedro Granado Imóveis',
    cidade: 'Maringá',
    aliases: ['pedrogranado', 'pedro granado'],
    url: 'https://www.pedrogranado.com.br',
    cor: '#10b981',
  },
  {
    key: 'opcaoimoveis',
    nome: 'Opção Imóveis',
    cidade: 'Maringá',
    aliases: ['opcao', 'opção', 'opcaoimoveis'],
    url: 'https://opcaoimoveis.com.br',
    cor: '#ef4444',
  },
  {
    key: 'silvioiwata',
    nome: 'Silvio Iwata Imóveis',
    cidade: 'Maringá',
    aliases: ['silvioiwata', 'silvio iwata', 'iwata'],
    url: 'https://silvioiwata.com.br',
    cor: '#8b5cf6',
  },
  {
    key: 'imoradadosol',
    nome: 'Morada do Sol Imóveis',
    cidade: 'Maringá',
    aliases: ['moradadosol', 'morada do sol'],
    url: 'https://www.imoradadosol.com.br',
    cor: '#f97316',
  },
  {
    key: 'sandaloimoveis',
    nome: 'Sândalo Imóveis',
    cidade: 'Maringá',
    aliases: ['sandalo', 'sândalo', 'sandaloimoveis'],
    url: 'https://www.sandaloimoveis.com.br',
    cor: '#06b6d4',
  },
  {
    key: 'madeiraimobiliaria',
    nome: 'Madeira Imobiliária',
    cidade: 'Maringá',
    aliases: ['madeira', 'madeiraimobiliaria'],
    url: 'https://madeiraimobiliaria.com.br',
    cor: '#b45309',
  },
  {
    key: 'granadoimoveis',
    nome: 'Granado Imóveis',
    cidade: 'Maringá',
    aliases: ['granadoimoveis', 'granado'],
    url: 'https://www.granadoimoveis.com.br',
    cor: '#047857',
  },
  {
    key: 'imoveiscorretoranoeli',
    nome: 'Corretora Noeli Imóveis',
    cidade: 'Maringá',
    aliases: ['noeli', 'corretoranoeli'],
    url: 'https://imoveiscorretoranoeli.com.br',
    cor: '#ec4899',
  },
  {
    key: 'imobiliariaherval',
    nome: 'Imobiliária Herval',
    cidade: 'Maringá',
    aliases: ['herval', 'imobiliariaherval'],
    url: 'https://www.imobiliariaherval.com.br',
    cor: '#1e3a8a',
  },
  {
    key: 'idealimoveismga',
    nome: 'Ideal Imóveis Maringá',
    cidade: 'Maringá',
    aliases: ['idealimoveis', 'idealimoveismga', 'ideal'],
    url: 'https://idealimoveismga.com.br',
    cor: '#0284c7',
  },
  {
    key: 'beltrameimoveis',
    nome: 'Beltrame Imóveis',
    cidade: 'Maringá',
    aliases: ['beltrame', 'beltrameimoveis'],
    url: 'https://www.beltrameimoveis.com.br',
    cor: '#6d28d9',
  },
  {
    key: 'ingaville',
    nome: 'Ingaville Imóveis',
    cidade: 'Maringá',
    aliases: ['ingaville', 'ingavilleimoveis'],
    url: 'https://www.ingaville.com.br',
    cor: '#15803d',
  },
  {
    key: 'murakamiimoveis',
    nome: 'Murakami Imóveis',
    cidade: 'Maringá',
    aliases: ['murakami', 'murakamiimoveis'],
    url: 'http://murakamiimoveis.com.br',
    cor: '#c026d3',
  },
  {
    key: 'sandri',
    nome: 'Sandri Imóveis',
    cidade: 'Maringá',
    aliases: ['sandri', 'sandriimoveis'],
    url: 'https://www.sandri.com.br',
    cor: '#0d9488',
  },
  {
    key: 'leloimoveis',
    nome: 'Lelo Imóveis',
    cidade: 'Maringá',
    aliases: ['lelo', 'leloimoveis'],
    url: 'https://www.leloimoveis.com.br',
    cor: '#e11d48',
  },
  {
    key: 'massaruimoveis',
    nome: 'Massaru Imóveis',
    cidade: 'Maringá',
    aliases: ['massaru', 'massaruimoveis'],
    url: 'https://massaruimoveis.com.br',
    cor: '#4338ca',
  },
  {
    key: 'harakiimoveis',
    nome: 'Haraki Imóveis',
    cidade: 'Maringá',
    aliases: ['haraki', 'harakiimoveis'],
    url: 'https://harakiimoveis.com.br',
    cor: '#ca8a04',
  },
  {
    key: 'gruponobremaringa',
    nome: 'Grupo Nobre Maringá',
    cidade: 'Maringá',
    aliases: ['gruponobre', 'nobre'],
    url: 'https://www.gruponobremaringa.com.br',
    cor: '#7e22ce',
  },
  {
    key: 'bellakaza',
    nome: 'Bellakaza Imóveis',
    cidade: 'Maringá',
    aliases: ['bellakaza', 'bella kaza'],
    url: 'https://bellakaza.com.br',
    cor: '#ea580c',
  },
  {
    key: 'gabrielimoveis',
    nome: 'Gabriel Imóveis',
    cidade: 'Maringá',
    aliases: ['gabrielimoveis', 'gabriel'],
    url: 'https://gabrielimoveis.com.br',
    cor: '#0284c7',
  },
  {
    key: 'irenemessiasimoveis',
    nome: 'Irene Messias Imóveis',
    cidade: 'Maringá',
    aliases: ['irenemessias', 'irene messias'],
    url: 'https://irenemessiasimoveis.com.br',
    cor: '#be185d',
  },
  {
    key: 'helainoimoveis',
    nome: 'Helaino Imóveis',
    cidade: 'Maringá',
    aliases: ['helaino', 'helainoimoveis'],
    url: 'https://helainoimoveis.com.br',
    cor: '#059669',
  },
  {
    key: 'imobiliariaportoseguromga',
    nome: 'Porto Seguro Maringá',
    cidade: 'Maringá',
    aliases: ['portoseguro', 'porto seguro'],
    url: 'https://imobiliariaportoseguromga.com.br',
    cor: '#0369a1',
  },
  {
    key: 'dubaiimoveismaringa',
    nome: 'Dubai Imóveis Maringá',
    cidade: 'Maringá',
    aliases: ['dubai', 'dubaiimoveis'],
    url: 'https://www.dubaiimoveismaringa.com.br',
    cor: '#b45309',
  },
  {
    key: 'bonnyimoveis',
    nome: 'Bonny Imóveis',
    cidade: 'Maringá',
    aliases: ['bonny', 'bonnyimoveis'],
    url: 'https://bonnyimoveis.com.br',
    cor: '#6d28d9',
  },
  {
    key: 'casainga',
    nome: 'Casa Ingá Imóveis',
    cidade: 'Maringá',
    aliases: ['casainga', 'casa inga', 'casa ingá'],
    url: 'https://casainga.com.br',
    cor: '#15803d',
  },
  {
    key: 'patrimonioimoveisprontos',
    nome: 'Patrimônio Imóveis Prontos',
    cidade: 'Maringá',
    aliases: ['patrimonio', 'patrimônio'],
    url: 'https://www.patrimonioimoveisprontos.com.br',
    cor: '#1e40af',
  },
  {
    key: 'shimizuimoveis',
    nome: 'Shimizu Imóveis',
    cidade: 'Maringá',
    aliases: ['shimizu', 'shimizuimoveis'],
    url: 'https://www.shimizuimoveis.com.br',
    cor: '#0f766e',
  },
  {
    key: 'propostaimoveis',
    nome: 'Proposta Imóveis',
    cidade: 'Maringá',
    aliases: ['proposta', 'propostaimoveis'],
    url: 'https://propostaimoveis.com.br',
    cor: '#c2410c',
  },
  {
    key: 'barakimoveis',
    nome: 'Barak Imóveis',
    cidade: 'Maringá',
    aliases: ['barak', 'barakimoveis'],
    url: 'https://www.barakimoveis.com.br',
    cor: '#475569',
  },
  {
    key: 'fg4imoveis',
    nome: 'FG4 Imóveis',
    cidade: 'Maringá',
    aliases: ['fg4', 'fg4imoveis'],
    url: 'https://fg4imoveis.com.br',
    cor: '#334155',
  },
  {
    key: 'guerraimoveis',
    nome: 'Guerra Imóveis',
    cidade: 'Maringá',
    aliases: ['guerra', 'guerraimoveis'],
    url: 'https://www.guerraimoveis.com.br',
    cor: '#991b1b',
  },
  {
    key: 'lotusconstrutora',
    nome: 'Lotus Construtora',
    cidade: 'Maringá',
    aliases: ['lotus', 'lotusconstrutora'],
    url: 'http://lotusconstrutora.com.br',
    cor: '#7c3aed',
  },
  {
    key: 'construtoracidadeverde',
    nome: 'Construtora Cidade Verde',
    cidade: 'Maringá',
    aliases: ['cidadeverde', 'cidade verde'],
    url: 'https://construtoracidadeverde.com.br',
    cor: '#16a34a',
  },
  {
    key: 'mendeseconrado',
    nome: 'Mendes & Conrado Imóveis',
    cidade: 'Maringá',
    aliases: ['mendeseconrado', 'mendes e conrado'],
    url: 'https://mendeseconrado.com.br',
    cor: '#854d0e',
  },
  {
    key: 'martinselectimoveis',
    nome: 'Martins Select Imóveis',
    cidade: 'Maringá',
    aliases: ['martinsselect', 'martins select'],
    url: 'https://www.martinselectimoveis.com.br',
    cor: '#0369a1',
  },
  {
    key: 'iclasse',
    nome: 'iClasse Imóveis',
    cidade: 'Maringá',
    aliases: ['iclasse', 'i classe'],
    url: 'https://iclasse.com.br',
    cor: '#4338ca',
  },
  {
    key: 'tarobaimoveis',
    nome: 'Tarobá Imóveis',
    cidade: 'Maringá',
    aliases: ['taroba', 'tarobá', 'tarobaimoveis'],
    url: 'https://tarobaimoveis.com.br',
    cor: '#0f766e',
  },
]

export interface RelatorioProspeccaoWebProps {
  terrenos: TerrenoProspectado[]
  onAtualizar?: () => void
  loading?: boolean
  onPromover?: (terreno: TerrenoProspectado) => void
  promovendoId?: string | null
  falhasUltimaVarredura?: Array<{ site: string; cidade?: string; status: string; message?: string }>
}

export function RelatorioProspeccaoWeb({
  terrenos,
  onAtualizar,
  loading = false,
  onPromover,
  promovendoId,
  falhasUltimaVarredura = [],
}: RelatorioProspeccaoWebProps) {
  const [fonteFiltro, setFonteFiltro] = useState<string>('todas')
  const [statusFiltro, setStatusFiltro] = useState<string>('todos')
  const [busca, setBusca] = useState<string>('')
  const [fonteSelecionada, setFonteSelecionada] = useState<string | null>(null)
  const [subAbaFunil, setSubAbaFunil] = useState<'geral' | 'cidades'>('geral')

  // Normalização de nomes de fonte para agrupamento uniforme
  const normalizarFonte = (fonte: string | undefined | null): string => {
    if (!fonte) return 'Outros'
    const lower = fonte
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '')

    for (const site of SITES_PROSPECCAO_MONITORADOS) {
      for (const alias of site.aliases) {
        const cleanAlias = alias
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]/g, '')
        if (lower.includes(cleanAlias) || cleanAlias.includes(lower)) {
          return site.nome
        }
      }
    }
    return fonte.trim()
  }

  // 1. Total de terrenos capturados
  const totalCapturados = terrenos.length

  // 4. Terrenos promovidos ao pipeline
  const promovidos = useMemo(
    () => terrenos.filter((t) => t.status === 'promovido' || Boolean(t.promovido_terreno_id)),
    [terrenos],
  )
  const totalPromovidos = promovidos.length

  // Descartados (mapeados mas descartados na Prospecção Web)
  const descartados = useMemo(() => terrenos.filter((t) => t.status === 'descartado'), [terrenos])
  const totalDescartados = descartados.length

  // 5. Terrenos que seguem disponíveis (não promovidos, não descartados e não ignorados)
  const disponiveis = useMemo(
    () =>
      terrenos.filter(
        (t) =>
          t.status !== 'promovido' &&
          !t.promovido_terreno_id &&
          t.status !== 'descartado' &&
          t.status !== 'ignorado',
      ),
    [terrenos],
  )
  const totalDisponiveis = disponiveis.length

  // Ignorados
  const totalIgnorados = useMemo(
    () => terrenos.filter((t) => t.status === 'ignorado').length,
    [terrenos],
  )

  // 3. Quantos sites foram consultados / monitorados
  // Conjunto de fontes presentes no banco + lista configurada
  const fontesNoBanco = useMemo(() => {
    const set = new Set<string>()
    terrenos.forEach((t) => {
      if (t.fonte) set.add(normalizarFonte(t.fonte))
    })
    return set
  }, [terrenos])

  const totalSitesConsultados = useMemo(() => {
    // Total de fontes que têm terrenos capturados ou são rastreadas
    const set = new Set<string>()
    SITES_PROSPECCAO_MONITORADOS.forEach((s) => set.add(s.nome))
    fontesNoBanco.forEach((f) => set.add(f))
    return set.size
  }, [fontesNoBanco])

  // 2. Quantos terrenos capturados por site/fonte
  const estatisticasPorFonte = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string
        nome: string
        cidade?: string
        url: string
        cor: string
        capturados: number
        disponiveis: number
        promovidos: number
        areaTotalM2: number
        valorTotal: number
      }
    >()

    SITES_PROSPECCAO_MONITORADOS.forEach((site) => {
      map.set(site.nome, {
        key: site.key,
        nome: site.nome,
        cidade: site.cidade,
        url: site.url,
        cor: site.cor,
        capturados: 0,
        disponiveis: 0,
        promovidos: 0,
        areaTotalM2: 0,
        valorTotal: 0,
      })
    })

    // Contabilizar terrenos reais
    terrenos.forEach((t) => {
      const nomeNorm = normalizarFonte(t.fonte)
      let item = map.get(nomeNorm)
      if (!item) {
        item = {
          key: nomeNorm.toLowerCase().replace(/[^a-z0-9]/g, ''),
          nome: nomeNorm,
          cidade: t.cidade,
          url: t.link_anuncio ? new URL(t.link_anuncio).origin : '',
          cor: '#64748b',
          capturados: 0,
          disponiveis: 0,
          promovidos: 0,
          areaTotalM2: 0,
          valorTotal: 0,
        }
        map.set(nomeNorm, item)
      }

      item.capturados += 1
      item.areaTotalM2 += Number(t.area_m2 || 0)
      item.valorTotal += Number(t.preco || 0)

      if (t.status === 'promovido' || Boolean(t.promovido_terreno_id)) {
        item.promovidos += 1
      } else if (t.status === 'descartado') {
        // contabilizado em capturados
      } else if (t.status === 'disponivel' || !t.status) {
        item.disponiveis += 1
      }
    })

    return Array.from(map.values()).sort((a, b) => b.capturados - a.capturados)
  }, [terrenos])

  // Dados para gráfico de barras por fonte
  const barChartData = useMemo(() => {
    return estatisticasPorFonte.map((f) => ({
      name: f.nome,
      capturados: f.capturados,
      disponiveis: f.disponiveis,
      promovidos: f.promovidos,
      cor: f.cor,
    }))
  }, [estatisticasPorFonte])

  // Dados para pizza de distribuição por fonte (apenas fontes com > 0 capturados)
  const pieChartData = useMemo(() => {
    const comDados = estatisticasPorFonte.filter((f) => f.capturados > 0)
    if (comDados.length === 0) return []
    return comDados.map((f) => ({
      name: f.nome,
      value: f.capturados,
      cor: f.cor,
    }))
  }, [estatisticasPorFonte])

  // Funil de Prospecção Web:
  // Etapa 1: Capturados (100%)
  // Etapa 2: Disponíveis (Avaliados e aptos)
  // Etapa 3: Descartados (Mapeados mas descartados)
  // Etapa 4: Promovidos ao Pipeline
  const funilProspeccao = useMemo(() => {
    const txDisponiveis =
      totalCapturados > 0 ? Math.round((totalDisponiveis / totalCapturados) * 100) : 0

    const txDescartados =
      totalCapturados > 0 ? Number(((totalDescartados / totalCapturados) * 100).toFixed(1)) : 0

    // Conversão de disponíveis para promovidos (ou em relação ao topo)
    const txPromovidosDoTopo =
      totalCapturados > 0 ? ((totalPromovidos / totalCapturados) * 100).toFixed(1) : '0'

    const txConversaoDisponivelParaPromovido =
      totalDisponiveis + totalPromovidos > 0
        ? Math.round((totalPromovidos / (totalDisponiveis + totalPromovidos)) * 100)
        : 0

    return [
      {
        etapa: 'Capturados',
        ordem: 1,
        quantidade: totalCapturados,
        pctTopo: 100,
        pctConversaoAnterior: 100,
        subtitulo: 'Total de anúncios capturados pelos scrapers web',
        corGradient: 'from-emerald-950 via-emerald-900 to-emerald-800',
        corSolida: '#064e3b',
        badgeBg: 'bg-emerald-900',
      },
      {
        etapa: 'Disponíveis',
        ordem: 2,
        quantidade: totalDisponiveis,
        pctTopo: txDisponiveis,
        pctConversaoAnterior: txDisponiveis,
        subtitulo: 'Aguardando triagem técnica ou decisão de promoção',
        corGradient: 'from-emerald-800 via-emerald-700 to-teal-700',
        corSolida: '#047857',
        badgeBg: 'bg-emerald-700',
      },
      {
        etapa: 'Descartados',
        ordem: 3,
        quantidade: totalDescartados,
        pctTopo: txDescartados,
        pctConversaoAnterior: txDescartados,
        subtitulo: 'Mapeados mas descartados na Prospecção Web',
        corGradient: 'from-rose-800 via-rose-700 to-red-600',
        corSolida: '#be123c',
        badgeBg: 'bg-rose-700',
      },
      {
        etapa: 'Promovidos ao Pipeline',
        ordem: 4,
        quantidade: totalPromovidos,
        pctTopo: Number(txPromovidosDoTopo),
        pctConversaoAnterior: txConversaoDisponivelParaPromovido,
        subtitulo: 'Inseridos no Pipeline Principal (Qualificação)',
        corGradient: 'from-teal-600 via-emerald-600 to-emerald-500',
        corSolida: '#059669',
        badgeBg: 'bg-teal-700',
      },
    ]
  }, [totalCapturados, totalDisponiveis, totalDescartados, totalPromovidos])

  // Filtragem de tabela de terrenos
  const terrenosFiltrados = useMemo(() => {
    return terrenos.filter((t) => {
      const matchBusca =
        !busca.trim() ||
        `${t.titulo} ${t.cidade} ${t.fonte}`.toLowerCase().includes(busca.toLowerCase())

      const matchFonte = fonteFiltro === 'todas' || normalizarFonte(t.fonte) === fonteFiltro

      const matchFonteSelecionada =
        !fonteSelecionada || normalizarFonte(t.fonte) === fonteSelecionada

      let matchStatus = true
      if (statusFiltro === 'disponivel') {
        matchStatus =
          t.status !== 'promovido' && !t.promovido_terreno_id && t.status !== 'descartado'
      } else if (statusFiltro === 'promovido') {
        matchStatus = t.status === 'promovido' || Boolean(t.promovido_terreno_id)
      } else if (statusFiltro === 'descartado') {
        matchStatus = t.status === 'descartado'
      } else if (statusFiltro === 'ignorado') {
        matchStatus = t.status === 'ignorado'
      }

      return matchBusca && matchFonte && matchFonteSelecionada && matchStatus
    })
  }, [terrenos, busca, fonteFiltro, fonteSelecionada, statusFiltro])

  return (
    <div className="space-y-6">
      {/* CABEÇALHO DO RELATÓRIO */}
      <Card className="border-emerald-200 bg-gradient-to-br from-white via-emerald-50/20 to-white shadow-xs overflow-hidden">
        <CardHeader className="border-b border-emerald-100/80 bg-white/90 pb-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-xl bg-emerald-800 text-white shadow-xs">
                <Globe className="size-5 text-emerald-100" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-xl font-bold text-emerald-950">
                    Relatório de Prospecção Web
                  </CardTitle>
                  <Badge className="bg-emerald-700 hover:bg-emerald-700 text-white font-medium text-xs">
                    Varredura Ativa
                  </Badge>
                </div>
                <CardDescription className="text-xs text-slate-500 mt-0.5">
                  Métricas de captura de terrenos online (Londrina ≥ 5.000 m² | Maringá ≥ 3.500 m²),
                  cobertura de 62 portais imobiliários e conversão ao pipeline
                </CardDescription>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start md:self-auto">
              {onAtualizar && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onAtualizar}
                  disabled={loading}
                  className="h-8 text-xs bg-white border-emerald-200 text-emerald-900 hover:bg-emerald-50 font-medium"
                >
                  <RefreshCw
                    className={cn('mr-1.5 size-3.5 text-emerald-700', loading && 'animate-spin')}
                  />
                  Atualizar Dados
                </Button>
              )}
              <Badge
                variant="outline"
                className="bg-emerald-50 text-emerald-900 border-emerald-300 text-xs px-2.5 py-1 font-semibold"
              >
                {totalSitesConsultados} sites consultados
              </Badge>
            </div>
          </div>

          {/* 6 CARDS DE INDICADORES PRINCIPAIS COM DESCARTE */}
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-3 border-t border-emerald-100/60">
            {/* 1. Total Capturados */}
            <div className="rounded-xl bg-white p-3 border border-emerald-100 shadow-2xs">
              <div className="flex items-center justify-between text-slate-500 text-xs">
                <span className="font-semibold text-emerald-900 uppercase tracking-wider text-[10px]">
                  1. Mapeados
                </span>
                <Globe className="size-3.5 text-emerald-700" />
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-xl font-black text-slate-950">{totalCapturados}</span>
                <span className="text-[11px] text-slate-400">terrenos</span>
              </div>
              <p className="mt-0.5 text-[10px] text-slate-500 truncate">Total na base</p>
            </div>

            {/* 2. Sites Consultados */}
            <div className="rounded-xl bg-white p-3 border border-emerald-100 shadow-2xs">
              <div className="flex items-center justify-between text-slate-500 text-xs">
                <span className="font-semibold text-emerald-900 uppercase tracking-wider text-[10px]">
                  2. Portais
                </span>
                <Layers className="size-3.5 text-emerald-700" />
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-xl font-black text-slate-950">{totalSitesConsultados}</span>
                <span className="text-[11px] text-slate-400">sites</span>
              </div>
              <p className="mt-0.5 text-[10px] text-slate-500 truncate">Londrina & Maringá</p>
            </div>

            {/* 3. Terrenos Seguem Disponíveis */}
            <div className="rounded-xl bg-white p-3 border border-emerald-100 shadow-2xs">
              <div className="flex items-center justify-between text-slate-500 text-xs">
                <span className="font-semibold text-emerald-800 uppercase tracking-wider text-[10px]">
                  3. Disponíveis
                </span>
                <Inbox className="size-3.5 text-emerald-600" />
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-xl font-black text-emerald-700">{totalDisponiveis}</span>
                <span className="text-[11px] text-slate-400">ativos</span>
              </div>
              <p className="mt-0.5 text-[10px] text-slate-500 truncate">
                {totalCapturados > 0
                  ? `${Math.round((totalDisponiveis / totalCapturados) * 100)}% da prospecção`
                  : 'Aguardando'}
              </p>
            </div>

            {/* 4. Terrenos Descartados */}
            <div className="rounded-xl bg-white p-3 border border-rose-200 shadow-2xs">
              <div className="flex items-center justify-between text-slate-500 text-xs">
                <span className="font-semibold text-rose-800 uppercase tracking-wider text-[10px]">
                  4. Descartados
                </span>
                <span className="size-2 rounded-full bg-rose-600" />
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-xl font-black text-rose-700">{totalDescartados}</span>
                <span className="text-[11px] text-slate-400">descartes</span>
              </div>
              <p className="mt-0.5 text-[10px] text-rose-600 font-medium truncate">
                {totalCapturados > 0
                  ? `${((totalDescartados / totalCapturados) * 100).toFixed(1)}% do topo`
                  : '0%'}
              </p>
            </div>

            {/* 5. Terrenos Promovidos ao Pipeline */}
            <div className="rounded-xl bg-white p-3 border border-emerald-100 shadow-2xs">
              <div className="flex items-center justify-between text-slate-500 text-xs">
                <span className="font-semibold text-blue-900 uppercase tracking-wider text-[10px]">
                  5. Promovidos
                </span>
                <TrendingUp className="size-3.5 text-blue-600" />
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-xl font-black text-blue-900">{totalPromovidos}</span>
                <span className="text-[11px] text-slate-400">ao pipeline</span>
              </div>
              <p className="mt-0.5 text-[10px] text-blue-700 font-medium truncate">Qualificação</p>
            </div>

            {/* 6. Taxa de Conversão Global */}
            <div className="rounded-xl bg-emerald-900 text-white p-3 shadow-2xs col-span-2 sm:col-span-1">
              <div className="flex items-center justify-between text-emerald-200 text-xs">
                <span className="font-medium uppercase tracking-wider text-[10px] flex items-center gap-1">
                  <Sparkles className="size-3" /> Conversão
                </span>
                <span className="text-[9px] bg-emerald-800 px-1 py-0.2 rounded font-semibold">
                  Pipeline
                </span>
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-xl font-black text-white">
                  {totalCapturados > 0
                    ? `${((totalPromovidos / totalCapturados) * 100).toFixed(1)}%`
                    : '0%'}
                </span>
              </div>
              <p className="mt-0.5 text-[10px] text-emerald-200/90 truncate">Mapeado → Pipeline</p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4 md:p-6 space-y-6">
          {/* SELETOR INTERNO DO FUNIL: VISÃO GERAL vs VISÃO POR CIDADE */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-50/50 p-2.5 rounded-xl border border-emerald-100">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-emerald-950 uppercase tracking-wide">
                Exibição do Funil:
              </span>
              <span className="text-xs text-slate-500">
                Alterne entre a visão consolidada ou o funil dividido por cidade (Londrina e
                Maringá)
              </span>
            </div>

            <div className="flex items-center gap-1.5 self-start sm:self-auto">
              <Button
                variant={subAbaFunil === 'geral' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSubAbaFunil('geral')}
                className={cn(
                  'h-8 text-xs font-semibold',
                  subAbaFunil === 'geral'
                    ? 'bg-emerald-800 hover:bg-emerald-900 text-white'
                    : 'bg-white text-slate-700 hover:bg-slate-50',
                )}
              >
                <Layers className="size-3.5 mr-1.5" />
                Funil Consolidado (Geral)
              </Button>
              <Button
                variant={subAbaFunil === 'cidades' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSubAbaFunil('cidades')}
                className={cn(
                  'h-8 text-xs font-semibold',
                  subAbaFunil === 'cidades'
                    ? 'bg-emerald-800 hover:bg-emerald-900 text-white'
                    : 'bg-white text-slate-700 hover:bg-slate-50',
                )}
              >
                <MapPin className="size-3.5 mr-1.5" />
                Funil por Cidade (Londrina & Maringá)
              </Button>
            </div>
          </div>

          {subAbaFunil === 'cidades' ? (
            /* VISÃO DE FUNIL DIVIDIDA POR CIDADE (LONDRINA E MARINGÁ) */
            <FunilProspeccaoCidade
              terrenos={terrenos}
              onPromover={onPromover}
              promovendoId={promovendoId}
            />
          ) : (
            /* VISÃO DE FUNIL DE PROSPECÇÃO GERAL: CAPTURADOS → DISPONÍVEIS → PROMOVIDOS (INTACTA) */
            <div className="rounded-2xl border border-emerald-200 bg-gradient-to-b from-white via-emerald-50/20 to-white p-5 shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-emerald-950 flex items-center gap-2">
                    <span className="size-2 rounded-full bg-emerald-700" />
                    Funil de Conversão da Prospecção Web (Geral)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Etapas: <strong>Capturados</strong> → <strong>Disponíveis</strong> →{' '}
                    <strong>Promovidos ao Pipeline</strong>, com quantidades e taxas de retenção
                  </p>
                </div>

                <Badge className="bg-emerald-100 text-emerald-950 border-emerald-300 self-start sm:self-auto font-semibold">
                  Taxa Geral:{' '}
                  {totalCapturados > 0 ? ((totalPromovidos / totalCapturados) * 100).toFixed(1) : 0}
                  % de conversão
                </Badge>
              </div>

              {/* BARRAS DO FUNIL COM LARGURA PROPORCIONAL E TAXAS */}
              <div className="space-y-4 pt-1">
                {funilProspeccao.map((etapa, idx) => {
                  const maxVal = Math.max(1, totalCapturados)
                  const largura = Math.max(22, (etapa.quantidade / maxVal) * 100)

                  return (
                    <div key={etapa.etapa} className="space-y-1.5">
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                        {/* Label da Etapa */}
                        <div className="lg:col-span-3 flex items-center justify-between lg:justify-start gap-2">
                          <div className="flex items-center gap-2">
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-900">
                              {etapa.ordem}
                            </span>
                            <div>
                              <span className="font-bold text-sm text-slate-900 block">
                                {etapa.etapa}
                              </span>
                              <span className="text-[11px] text-slate-400 hidden sm:block">
                                {etapa.subtitulo}
                              </span>
                            </div>
                          </div>

                          <Badge variant="outline" className="lg:hidden text-xs font-bold">
                            {etapa.quantidade}
                          </Badge>
                        </div>

                        {/* Barra Central do Funil */}
                        <div className="lg:col-span-6">
                          <div
                            className={cn(
                              'relative flex items-center justify-between h-11 rounded-xl px-4 text-white shadow-xs transition-all duration-300',
                              'bg-gradient-to-r',
                              etapa.corGradient,
                            )}
                            style={{
                              width: `${largura}%`,
                              marginLeft: 'auto',
                              marginRight: 'auto',
                            }}
                          >
                            <div className="flex items-center gap-2 min-w-0 z-10">
                              <span className="font-bold text-sm truncate">{etapa.etapa}</span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 z-10">
                              <span className="text-base font-extrabold">{etapa.quantidade}</span>
                              <span className="text-[10px] opacity-80 uppercase tracking-wider font-semibold">
                                ({etapa.pctTopo}%)
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Informação Lateral: Taxa de Conversão */}
                        <div className="lg:col-span-3 flex items-center justify-between lg:justify-end gap-2 text-xs">
                          {idx === 0 ? (
                            <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-1 text-slate-600 text-right">
                              <span className="text-[10px] text-slate-400 block uppercase">
                                Base
                              </span>
                              <span className="font-bold text-slate-900">100% dos Terrenos</span>
                            </div>
                          ) : idx === 1 ? (
                            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1 text-emerald-900 text-right">
                              <span className="text-[10px] text-emerald-700 block uppercase">
                                Retenção Ativa
                              </span>
                              <span className="font-bold text-emerald-950">
                                {etapa.pctTopo}% dos capturados
                              </span>
                            </div>
                          ) : (
                            <div className="rounded-lg bg-teal-50 border border-teal-200 px-3 py-1 text-teal-900 text-right">
                              <span className="text-[10px] text-teal-700 block uppercase">
                                Conversão ao Pipeline
                              </span>
                              <span className="font-bold text-teal-950">
                                {etapa.pctTopo}% do total capturado
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Seta e Taxa de Passagem para a próxima etapa */}
                      {idx < funilProspeccao.length - 1 && (
                        <div className="my-1 flex items-center justify-center">
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 bg-white px-2.5 py-0.5 rounded-full border border-slate-200 shadow-2xs">
                            <ArrowRight className="size-3 text-emerald-600" />
                            <span>
                              {idx === 0
                                ? 'Disponíveis: '
                                : idx === 1
                                  ? 'Descartes: '
                                  : 'Conversão ao Pipeline: '}
                              <strong className={idx === 1 ? 'text-rose-700' : 'text-emerald-800'}>
                                {idx === 0
                                  ? `${funilProspeccao[1]?.pctTopo ?? 0}%`
                                  : idx === 1
                                    ? `${funilProspeccao[2]?.pctTopo ?? 0}%`
                                    : `${funilProspeccao[3]?.pctConversaoAnterior ?? 0}%`}
                              </strong>
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              {/* TABELA COMPARATIVA DO FUNIL */}
              <div className="mt-4 rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
                <table className="w-full text-left text-xs">
                  <thead className="border-b bg-slate-50/70 text-slate-600 font-semibold">
                    <tr>
                      <th className="px-4 py-2.5">Etapa do Funil</th>
                      <th className="px-4 py-2.5 text-center">Quantidade</th>
                      <th className="px-4 py-2.5 text-center">% do Total Capturado</th>
                      <th className="px-4 py-2.5 text-center">Taxa vs Etapa Anterior</th>
                      <th className="px-4 py-2.5 text-right">Status Operacional</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {funilProspeccao.map((etapa, idx) => (
                      <tr key={etapa.etapa} className="hover:bg-slate-50/50">
                        <td className="px-4 py-2.5 font-semibold text-slate-900 flex items-center gap-2">
                          <span
                            className="size-2 rounded-full"
                            style={{ backgroundColor: etapa.corSolida }}
                          />
                          {etapa.etapa}
                        </td>
                        <td className="px-4 py-2.5 text-center font-bold text-slate-900">
                          {etapa.quantidade}
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <Badge
                            variant="outline"
                            className="font-bold bg-emerald-50 text-emerald-900 border-emerald-200 text-[10px]"
                          >
                            {etapa.pctTopo}%
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          {idx === 0 ? (
                            <span className="text-slate-400">100% (Entrada)</span>
                          ) : (
                            <span className="font-semibold text-emerald-800">
                              {idx === 1
                                ? `${etapa.pctTopo}%`
                                : `${etapa.pctConversaoAnterior}% dos aptos`}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-600">
                          {idx === 0 && 'Monitoramento ativo nos portais'}
                          {idx === 1 && `${etapa.quantidade} aguardando promoção`}
                          {idx === 2 && `${etapa.quantidade} descartados na prospecção`}
                          {idx === 3 && `${etapa.quantidade} inseridos no pipeline (Qualificação)`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* DISTRIBUIÇÃO POR SITE/FONTE (REQUISITO 2: QUANTOS POR SITE) */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <BarChart3 className="size-4 text-emerald-700" />
                  Captura por Site / Fonte Imobiliária
                </h3>
                <p className="text-xs text-slate-500">
                  Acompanhamento individual dos 62 portais imobiliários monitorados em Londrina e
                  Maringá
                </p>
              </div>

              <div className="flex items-center gap-2">
                {fonteSelecionada && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setFonteSelecionada(null)}
                    className="h-8 text-xs text-emerald-800 hover:bg-emerald-50"
                  >
                    Limpar filtro por portal ({fonteSelecionada})
                  </Button>
                )}
              </div>
            </div>

            {/* GRÁFICOS: BARRAS HORIZONTAIS E PIZZA DE FONTES */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Gráfico de Barras */}
              <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                    Volume de Terrenos por Portal
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Clique em um portal para filtrar
                  </span>
                </div>

                <div className="h-[280px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={barChartData}
                      layout="vertical"
                      margin={{ top: 5, right: 30, left: 40, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                      <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        tick={{ fontSize: 11, fill: '#1e293b' }}
                        width={130}
                      />
                      <Tooltip
                        formatter={(val: number | undefined, name: string | undefined) => [
                          `${val ?? 0} terrenos`,
                          name === 'capturados'
                            ? 'Total Capturado'
                            : name === 'disponiveis'
                              ? 'Disponíveis'
                              : 'Promovidos',
                        ]}
                        contentStyle={{
                          backgroundColor: '#064e3b',
                          borderColor: '#047857',
                          color: '#fff',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                        itemStyle={{ color: '#fff' }}
                      />
                      <Bar
                        dataKey="capturados"
                        radius={[0, 6, 6, 0]}
                        onClick={(data) => {
                          if (data && data.name) {
                            setFonteSelecionada(fonteSelecionada === data.name ? null : data.name)
                          }
                        }}
                        className="cursor-pointer"
                      >
                        {barChartData.map((entry) => (
                          <Cell
                            key={`cell-${entry.name}`}
                            fill={
                              fonteSelecionada === entry.name ? '#059669' : entry.cor || '#10b981'
                            }
                            opacity={fonteSelecionada && fonteSelecionada !== entry.name ? 0.4 : 1}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Pizza de Fontes */}
              <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                      <PieChartIcon className="size-3.5 text-emerald-700" />
                      Participação por Portal
                    </span>
                  </div>

                  <div className="h-[200px] w-full mt-2">
                    {pieChartData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieChartData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={75}
                            innerRadius={45}
                            paddingAngle={3}
                          >
                            {pieChartData.map((entry) => (
                              <Cell key={`slice-${entry.name}`} fill={entry.cor} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(val: number | undefined) => [
                              `${val ?? 0} terrenos (${totalCapturados > 0 ? Math.round(((val ?? 0) / totalCapturados) * 100) : 0}%)`,
                              'Capturados',
                            ]}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-xs text-slate-400">
                        Nenhum terreno capturado ainda
                      </div>
                    )}
                  </div>
                </div>

                {/* Legenda compacta */}
                <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100 text-[11px] max-h-36 overflow-y-auto">
                  {estatisticasPorFonte
                    .filter((f) => f.capturados > 0)
                    .slice(0, 8)
                    .map((f) => (
                      <button
                        key={f.nome}
                        type="button"
                        onClick={() =>
                          setFonteSelecionada(fonteSelecionada === f.nome ? null : f.nome)
                        }
                        className={cn(
                          'flex items-center justify-between p-1 rounded hover:bg-slate-50 transition-colors text-left',
                          fonteSelecionada === f.nome && 'bg-emerald-50 font-bold',
                        )}
                      >
                        <span className="flex items-center gap-1 truncate max-w-[100px] text-slate-700">
                          <span
                            className="size-2 rounded-full shrink-0"
                            style={{ backgroundColor: f.cor }}
                          />
                          <span className="truncate">{f.nome}</span>
                        </span>
                        <span className="font-semibold text-slate-900">{f.capturados}</span>
                      </button>
                    ))}
                </div>
              </div>
            </div>

            {/* SITES COM FALHA OU BLOQUEIO NA ÚLTIMA VARREDURA (REQUISITO TRATAMENTO DE FALHAS) */}
            {falhasUltimaVarredura.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 shadow-2xs space-y-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="size-4 text-amber-600 shrink-0" />
                  <span className="text-xs font-bold text-amber-900 uppercase tracking-wide">
                    Portais com Alerta / Bloqueio na Última Varredura (
                    {falhasUltimaVarredura.length})
                  </span>
                </div>
                <p className="text-[11px] text-slate-600">
                  Os seguintes portais retornaram erro de conexão, timeout ou bloqueio de robô (ex:
                  Cloudflare/403). A varredura continuou normalmente nos demais:
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {falhasUltimaVarredura.map((falha) => (
                    <Badge
                      key={falha.site}
                      variant="outline"
                      className="text-[11px] bg-white border-amber-300 text-amber-900 flex items-center gap-1"
                    >
                      <span>{falha.site}</span>
                      <span className="text-amber-500 font-normal">({falha.status})</span>
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* TABELA DETALHADA POR SITE/FONTE (TODOS OS PORTAIS) */}
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
              <div className="bg-slate-50/80 px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                    Detalhamento dos Portais Imobiliários Consultados
                  </span>
                  <p className="text-[11px] text-slate-500">
                    Total capturado, disponíveis para análise e taxa de promoção por site (Londrina
                    e Maringá)
                  </p>
                </div>
                <Badge variant="outline" className="bg-white text-xs font-bold">
                  {estatisticasPorFonte.length} portais catalogados
                </Badge>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b bg-slate-50/50 text-slate-600 font-semibold">
                    <tr>
                      <th className="px-4 py-3">Site / Portal</th>
                      <th className="px-4 py-3 text-center">Cidade</th>
                      <th className="px-4 py-3 text-center">Capturados</th>
                      <th className="px-4 py-3 text-center">Disponíveis</th>
                      <th className="px-4 py-3 text-center">Promovidos</th>
                      <th className="px-4 py-3 text-center">% do Total</th>
                      <th className="px-4 py-3 text-right">Área Total</th>
                      <th className="px-4 py-3 text-right">Valor Total Estimado</th>
                      <th className="px-4 py-3 text-center">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {estatisticasPorFonte.map((site) => {
                      const isSelected = fonteSelecionada === site.nome
                      const pctTotal =
                        totalCapturados > 0
                          ? Math.round((site.capturados / totalCapturados) * 100)
                          : 0

                      return (
                        <tr
                          key={site.nome}
                          onClick={() => setFonteSelecionada(isSelected ? null : site.nome)}
                          className={cn(
                            'cursor-pointer transition-colors',
                            isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50',
                          )}
                        >
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            <div className="flex items-center gap-2">
                              <span
                                className="size-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: site.cor }}
                              />
                              <div>
                                <span className="font-semibold text-slate-900 block">
                                  {site.nome}
                                </span>
                                {site.url && (
                                  <a
                                    href={site.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="text-[10px] text-slate-400 hover:text-emerald-700 flex items-center gap-1"
                                  >
                                    <span>{site.url.replace(/^https?:\/\/(www\.)?/, '')}</span>
                                    <ExternalLink className="size-2.5" />
                                  </a>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3 text-center">
                            <Badge
                              variant="outline"
                              className={cn(
                                'text-[10px] font-medium',
                                site.cidade === 'Maringá'
                                  ? 'bg-teal-50 text-teal-800 border-teal-200'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200',
                              )}
                            >
                              {site.cidade || 'Londrina'}
                            </Badge>
                          </td>

                          <td className="px-4 py-3 text-center font-bold text-slate-900">
                            <Badge
                              className={cn(
                                'font-bold',
                                site.capturados > 0
                                  ? 'bg-emerald-900 text-white'
                                  : 'bg-slate-100 text-slate-500 hover:bg-slate-100',
                              )}
                            >
                              {site.capturados}
                            </Badge>
                          </td>

                          <td className="px-4 py-3 text-center text-emerald-800 font-semibold">
                            {site.disponiveis}
                          </td>

                          <td className="px-4 py-3 text-center text-blue-700 font-bold">
                            {site.promovidos}
                          </td>

                          <td className="px-4 py-3 text-center">
                            <Badge
                              variant="outline"
                              className="bg-emerald-50 text-emerald-900 border-emerald-200 text-[10px]"
                            >
                              {pctTotal}%
                            </Badge>
                          </td>

                          <td className="px-4 py-3 text-right text-slate-700">
                            {site.areaTotalM2 > 0
                              ? `${Number(site.areaTotalM2).toLocaleString('pt-BR')} m²`
                              : '—'}
                          </td>

                          <td className="px-4 py-3 text-right font-medium text-slate-900">
                            {site.valorTotal > 0 ? formatCurrencyBRL(site.valorTotal) : '—'}
                          </td>

                          <td className="px-4 py-3 text-center">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs text-emerald-800 hover:text-emerald-950 hover:bg-emerald-100"
                              onClick={(e) => {
                                e.stopPropagation()
                                setFonteSelecionada(isSelected ? null : site.nome)
                              }}
                            >
                              {isSelected ? 'Limpar' : 'Filtrar'}
                            </Button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* LISTA COMPLETA DOS TERRENOS PROSPECTADOS COM FILTROS */}
          <div className="space-y-4 pt-4 border-t border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Inbox className="size-4 text-emerald-700" />
                  Listagem de Terrenos Prospectados ({terrenosFiltrados.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Consulte os registros reais capturados da collection terrenos_prospeccao
                </p>
              </div>

              {/* FILTROS DA TABELA */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-56">
                  <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
                  <Input
                    placeholder="Buscar título, cidade..."
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    className="h-8 pl-8 text-xs bg-white"
                  />
                </div>

                <Select value={fonteFiltro} onValueChange={setFonteFiltro}>
                  <SelectTrigger className="h-8 w-[150px] bg-white text-xs">
                    <SelectValue placeholder="Fonte" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todas as fontes</SelectItem>
                    {estatisticasPorFonte.map((s) => (
                      <SelectItem key={s.nome} value={s.nome}>
                        {s.nome} ({s.capturados})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={statusFiltro} onValueChange={setStatusFiltro}>
                  <SelectTrigger className="h-8 w-[140px] bg-white text-xs">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos status</SelectItem>
                    <SelectItem value="disponivel">Disponíveis ({totalDisponiveis})</SelectItem>
                    <SelectItem value="descartado">Descartados ({totalDescartados})</SelectItem>
                    <SelectItem value="promovido">Promovidos ({totalPromovidos})</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* TABELA DE TERRENOS PROSPECTADOS */}
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b bg-slate-50/70 text-slate-600 font-semibold">
                    <tr>
                      <th className="px-4 py-3">Terreno / Título</th>
                      <th className="px-4 py-3">Fonte / Site</th>
                      <th className="px-4 py-3 text-center">Status</th>
                      <th className="px-4 py-3">Cidade / UF</th>
                      <th className="px-4 py-3 text-right">Área</th>
                      <th className="px-4 py-3 text-right">Preço</th>
                      <th className="px-4 py-3 text-center">Data Captura</th>
                      <th className="px-4 py-3 text-center">Anúncio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {terrenosFiltrados.length > 0 ? (
                      terrenosFiltrados.map((t) => {
                        const isProm = t.status === 'promovido' || Boolean(t.promovido_terreno_id)

                        return (
                          <tr key={t.id} className="hover:bg-slate-50/60 transition-colors">
                            <td className="px-4 py-3 font-semibold text-slate-900 max-w-[280px]">
                              <p className="line-clamp-2" title={t.titulo}>
                                {t.titulo}
                              </p>
                              {isProm && t.promovido_em && (
                                <span className="text-[10px] text-emerald-700 font-medium flex items-center gap-1 mt-0.5">
                                  <CheckCircle2 className="size-3" />
                                  Promovido em{' '}
                                  {new Date(t.promovido_em).toLocaleDateString('pt-BR')}
                                </span>
                              )}
                            </td>

                            <td className="px-4 py-3">
                              <Badge
                                variant="outline"
                                className="bg-emerald-50 text-emerald-900 border-emerald-200 font-medium text-[10px]"
                              >
                                {t.fonte || 'Web'}
                              </Badge>
                            </td>

                            <td className="px-4 py-3 text-center">
                              {isProm ? (
                                <Badge className="bg-emerald-600 text-white hover:bg-emerald-600 text-[10px]">
                                  Promovido
                                </Badge>
                              ) : t.status === 'descartado' ? (
                                <Badge className="bg-rose-100 text-rose-800 border-rose-200 hover:bg-rose-100 text-[10px]">
                                  Descartado
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="border-emerald-300 text-emerald-800 bg-white text-[10px]"
                                >
                                  Disponível
                                </Badge>
                              )}
                            </td>

                            <td className="px-4 py-3 text-slate-700">
                              {t.cidade || 'Londrina'}/{t.estado || 'PR'}
                            </td>

                            <td className="px-4 py-3 text-right font-medium text-slate-900">
                              {t.area_m2 ? `${Number(t.area_m2).toLocaleString('pt-BR')} m²` : '—'}
                            </td>

                            <td className="px-4 py-3 text-right font-semibold text-slate-900">
                              {t.preco ? formatCurrencyBRL(t.preco) : 'Sob consulta'}
                            </td>

                            <td className="px-4 py-3 text-center text-slate-500">
                              {t.data_captura
                                ? new Date(t.data_captura).toLocaleDateString('pt-BR')
                                : '—'}
                            </td>

                            <td className="px-4 py-3 text-center">
                              {t.link_anuncio ? (
                                <div className="inline-flex items-center gap-1.5 justify-center">
                                  <a
                                    href={t.link_anuncio}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-900 hover:underline text-[11px] font-medium"
                                  >
                                    <span>Abrir</span>
                                    <ExternalLink className="size-3" />
                                  </a>
                                  {t.link_suspeito && (
                                    <span
                                      title="Link pode estar desatualizado ou apontar para busca geral"
                                      className="inline-flex items-center rounded-full bg-amber-100 p-0.5 text-amber-700 cursor-help"
                                    >
                                      <AlertTriangle className="size-2.5" />
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        )
                      })
                    ) : (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-slate-400 text-xs">
                          Nenhum terreno prospectado encontrado com os filtros selecionados.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
