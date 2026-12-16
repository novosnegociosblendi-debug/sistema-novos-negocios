/** Linha da tabela de vendas de um empreendimento concorrente */
export interface LinhaTabelaVendas {
  tipologia: string
  area_privativa: number | null
  preco: number | null
  quantidade?: number | null
}

export const STATUS_EMPREENDIMENTO = ['Lançamento', 'Em obras', 'Pronto', 'Esgotado'] as const
export const PADROES_EMPREENDIMENTO = ['Econômico (MCMV)', 'Médio', 'Médio-alto', 'Alto'] as const

export interface EmpreendimentoMercado {
  id: string
  nome: string
  construtora?: string
  cidade: string
  bairro?: string
  endereco?: string
  cep?: string
  logradouro?: string
  numero?: string
  latitude?: number | null
  longitude?: number | null
  status?: string
  padrao?: string
  lancamento?: string
  entrega?: string
  total_unidades?: number | null
  unidades_disponiveis?: number | null
  data_tabela?: string
  tabela_vendas: LinhaTabelaVendas[]
  fonte?: string
  observacoes?: string
  anexos?: string[]
  criado_por?: string
  created: string
  updated: string
  collectionId?: string
  collectionName?: string
  expand?: { criado_por?: { id: string; name?: string } }
}

export type EmpreendimentoMercadoInput = Omit<
  EmpreendimentoMercado,
  'id' | 'created' | 'updated' | 'expand' | 'anexos' | 'criado_por'
>
