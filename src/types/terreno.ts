export const FASES_ATIVAS = [
  'Recebimento',
  'Pré-Qualificação',
  'Qualificação',
  'Estudo de Massa',
  'Estudo de Implantação',
  'Proposta',
  'Contrato',
  'Negócio Fechado',
] as const

export const SUBCOLUNAS_DESCARTE = [
  'Descarte Qualificação',
  'Descarte Estudo de Implantação',
  'Descarte em Proposta',
  'Descarte Contrato',
  'Descarte – Pré-qualificação',
] as const

export const FASES_DESCARTE = [
  'Descarte',
  'Descarte – Pré-qualificação',
  'Descarte Pré-Qualificação',
  'Descarte Qualificação',
  'Descarte em Proposta',
  'Descarte Contrato',
  'Descarte Estudo de Implantação',
  'Descarte – Qualificação',
  'Descarte – Estudo de Implantação',
  'Descarte – Proposta',
  'Descarte – Contrato',
] as const

export const FASES = [...FASES_ATIVAS, ...FASES_DESCARTE] as const

export type FaseAtiva = (typeof FASES_ATIVAS)[number]
export type FaseDescarte = (typeof FASES_DESCARTE)[number]
export type SubcolunaDescarte = (typeof SUBCOLUNAS_DESCARTE)[number]
export type Fase =
  | (typeof FASES)[number]
  | 'Descarte'
  | 'Estudo de Massa'
  | 'Descarte Qualificação'
  | 'Descarte Estudo'
  | 'Descarte Proposta'
  | 'Descarte Contrato'
export type Prioridade = 'Alta' | 'Média' | 'Baixa'

// Helper to check if a phase is considered discarded
export function isFaseDescarte(fase: string | undefined | null): boolean {
  if (!fase) return false
  return (
    fase.startsWith('Descarte') ||
    fase === 'Descarte' ||
    fase === 'Descarte – Pré-qualificação' ||
    fase === 'Descarte – Qualificação' ||
    fase === 'Descarte – Estudo de Implantação' ||
    fase === 'Descarte – Proposta' ||
    fase === 'Descarte – Contrato'
  )
}

// Exact option constants verbatim from requirements:
// 2) MOTIVOS QUALIFICAÇÃO
export const MOTIVOS_DESCARTE_QUALIFICACAO = [
  'Forma de pagamento',
  'Valor do terreno',
  'Geometria do terreno',
  'Área líquida',
  'Topografia',
  'Infra não incidente',
  'Documentação / Restrição jurídica',
  'VGV < R$ 50 milhões',
  'ZC – 8 PAV Londrina',
  'Afastado da malha urbana',
  'Loteamento',
  'Fora do raio de interesse',
  'Outros',
] as const

export type MotivoDescarteQualificacao = (typeof MOTIVOS_DESCARTE_QUALIFICACAO)[number]

// 3) MOTIVOS ESTUDO DE IMPLANTAÇÃO
export const MOTIVOS_DESCARTE_ESTUDO = [
  'Estudo inviável / Inviabilidade técnica',
  'Potencial construtivo insuficiente',
  'Custo de obra / infraestrutura elevado',
  'Restrições ambientais / topográficas',
  'Afastado da malha urbana',
  'Loteamento',
  'Fora do raio de interesse',
  'Outros',
] as const

export type MotivoDescarteEstudo = (typeof MOTIVOS_DESCARTE_ESTUDO)[number]

// 3) MOTIVOS PROPOSTA
export const MOTIVOS_DESCARTE_PROPOSTA = [
  'Formato de pagamento',
  'Aporte antes do lançamento',
  'Valor da proposta',
  'Vendido para concorrência',
  'Afastado da malha urbana',
  'Loteamento',
  'Fora do raio de interesse',
  'Outros',
] as const

export type MotivoDescarteProposta = (typeof MOTIVOS_DESCARTE_PROPOSTA)[number]

// 3) MOTIVOS CONTRATO
export const MOTIVOS_DESCARTE_CONTRATO = [
  'Desistência do proprietário',
  'Divergência em garantias',
  'Impedimento jurídico / certidões',
  'Condições comerciais não aceitas',
  'Afastado da malha urbana',
  'Loteamento',
  'Fora do raio de interesse',
  'Outros',
] as const

export type MotivoDescarteContrato = (typeof MOTIVOS_DESCARTE_CONTRATO)[number]

export const FORMATOS_PAGAMENTO_PROPOSTA = ['Física', 'Financeira', 'Torna'] as const
export type FormatoPagamentoProposta = (typeof FORMATOS_PAGAMENTO_PROPOSTA)[number]

export const FORMATOS_GARANTIA_CAIXA = [
  'Marcar todos',
  'Confissão de divida',
  'Fiador PF',
  'Carta fiança',
  'Receber direto da Caixa',
  'Seguro Garantia',
  'Não há',
] as const
export type FormatoGarantiaCaixa = (typeof FORMATOS_GARANTIA_CAIXA)[number]

export const CONDICOES_NEGOCIACAO = [
  'Aceita Permuta Financeira',
  'Aceita Permuta Física no Local',
  'Não aceita permuta',
  'Exigência de Entrada',
  'Outro',
] as const
export type CondicaoNegociacao = (typeof CONDICOES_NEGOCIACAO)[number]

export interface Terreno {
  id: string
  titulo: string
  corretor_nome: string
  corretor_empresa: string
  corretor_email: string
  telefone: string
  area_parana: boolean
  cidade: string
  estado: string
  endereco: string
  area_m2: number
  preco: number
  condicao_negociacao?: string[] | string
  descricao: string
  fase: Fase | string
  prioridade: Prioridade | ''
  origem_lead: string
  primeira_vez: string
  cidade_estrategica: string
  zoneamento: string
  max_pavimentos: string
  condicao_comercial: string
  area_liquida_minima: string
  area_liquida_obs: string
  topografia: string
  entorno: string
  infra_nao_incidente: string
  valor_medio_regiao: number
  documentacao_completa: string
  qualificacao_resultado: string
  observacao: string
  descartado_em: string
  data_descarte?: string
  fase_origem_descarte?: string
  motivo_descarte?: string
  reciclado?: boolean
  reciclado_em?: string
  descartado_definitivo?: boolean
  descartado_definitivo_em?: string
  passou_reciclagem?: boolean
  ciclo_reciclagem?: number
  historico_reciclagem?: Array<{
    ido_em?: string
    voltou_em?: string
    acao?: 'reativar' | 'qualificar'
    origem?: string
    fase_destino?: string
    motivo?: string
    data_cadastro_original?: string
  }>
  recuperado_em?: string
  recuperado_motivo?: string
  data_cadastro?: string
  data_cadastro_original?: string

  // 1. QUALIFICAÇÃO
  viabilidade_previa?: string
  num_uh?: number
  valor_venda_medio_blendi?: number
  custo_obra_m2?: number
  margem_liquida_percentual?: number
  data_solicitacao_viabilidade_concessionarias?: string
  pasta_servidor_onedrive?: string
  terreno_qualificado?: 'Sim' | 'Não' | string
  motivo_descarte_qualificacao?: MotivoDescarteQualificacao | string

  // 2. ESTUDO DE IMPLANTAÇÃO
  data_envio_estudo?: string
  data_entrega_estudo?: string
  tipologia?: string
  link_trello?: string
  estudo_aprovado?: 'Sim' | 'Não' | string
  motivo_descarte_estudo?: MotivoDescarteEstudo | string

  // 3. PROPOSTA
  data_envio_proposta?: string
  valor_proposta?: number
  valor_m2_terreno?: number
  formato_pagamento?: string[] | string
  ticket_medio_proprietario?: number
  ticket_medio_blendi?: number
  vgv_empreendimento_blendi?: number
  proposta_aceita?: 'Sim' | 'Não' | string
  motivo_descarte_proposta?: MotivoDescarteProposta | string

  // 4. CONTRATO
  data_envio_proprietario?: string
  data_assinatura_contrato?: string
  formato_garantia_caixa?: string[] | string
  percentual_vgv?: number
  valor_proposta_contrato?: number
  contrato_assinado?: 'Sim' | 'Não' | string
  motivo_descarte_contrato?: MotivoDescarteContrato | string

  // 5. NEGÓCIO FECHADO
  ano_fechamento?: number
  resumo_negocio_fechado?: string
  percentual_permuta?: number
  formato_garantia?: string
  valor_final_terreno?: number
  valor_final_m2?: number
  valor_final_proposta_negocio?: number

  created: string
  updated: string
}

export interface Comentario {
  id: string
  terreno: string
  user: string
  conteudo: string
  created: string
  expand?: { user?: { name?: string; email?: string } }
}

export interface Documento {
  id: string
  terreno: string
  arquivo: string | string[]
  created: string
}

export interface HistoricoFase {
  id: string
  terreno?: string
  fase_anterior: string
  fase_nova: string
  created: string
}

export type TerrenoInput = Omit<
  Terreno,
  'id' | 'created' | 'updated' | 'descartado_em' | 'data_descarte'
> & {
  descartado_em?: string
  data_descarte?: string
}
