export const FASES_PROSPECCAO_ATIVA = [
  'Terreno Mapeado',
  'Enviado - Parceiro',
  'Enviado - Parceiro 2',
  'Qualificação',
  'Qualificado',
  'Descartado',
] as const

export type FaseProspeccaoAtiva = (typeof FASES_PROSPECCAO_ATIVA)[number]

export const MOTIVOS_DESCARTE_PROSPECCAO_ATIVA = [
  'Forma de pagamento',
  'Valor do terreno',
  'Geometria do terreno',
  'Área líquida',
  'Topografia',
  'Infra Não Incidente',
  'Documentação/Restrição Jurídica',
  'VGV < R$50MI',
  'Outros',
] as const

export type MotivoDescarteProspeccaoAtiva = (typeof MOTIVOS_DESCARTE_PROSPECCAO_ATIVA)[number]

export const TIPOS_DOCUMENTO_PROSPECCAO = ['KMZ', 'Ficha Técnica', 'Matrícula', 'Outro'] as const

export type TipoDocumentoProspeccao = (typeof TIPOS_DOCUMENTO_PROSPECCAO)[number]

export interface ItemAnexoMetadata {
  nomeArquivoPocketbase: string
  nomeOriginal: string
  tipo: TipoDocumentoProspeccao
  outroDescricao?: string
  tamanhoBytes?: number
  criadoEm?: string
}

export interface TerrenoProspeccaoAtiva {
  id: string
  titulo: string
  fase: FaseProspeccaoAtiva
  etiquetas?: string[]

  // Mapeado
  endereco?: string
  municipio?: string
  bairro?: string
  area_total_m2?: number | null
  data_mapeamento?: string
  arquivo_kmz?: string

  // Legados mantidos para compatibilidade com outros módulos/filtros
  area_m2?: number | null
  valor_terreno?: number | null
  valor_m2?: number | null
  link_anuncio?: string
  origem?: string
  nome_completo?: string
  empresa?: string
  email?: string
  telefone?: string
  observacoes?: string

  // Parceiro 1
  parceiro_1_nome?: string
  parceiro_1_celular?: string
  parceiro_1_data_envio?: string
  parceiro_1_data_limite_retorno?: string
  parceiro_1_retornou?: 'Sim' | 'Não' | string
  parceiro_1_data_retorno?: string

  // Parceiro 2
  parceiro_2_nome?: string
  parceiro_2_celular?: string
  parceiro_2_data_envio?: string
  parceiro_2_data_limite_retorno?: string
  parceiro_2_retornou?: 'Sim' | 'Não' | string
  parceiro_2_data_retorno?: string

  // Parceiro que deu retorno ('parceiro_1' | 'parceiro_2')
  parceiro_que_retornou?: 'parceiro_1' | 'parceiro_2' | ''

  // Qualificação (Pipefy)
  quantidade_unidades?: string
  entorno_terreno?: string
  documentacao_completa?: 'Sim' | 'Não' | string
  documentacao_observacoes?: string
  viabilidade?: string
  anexos?: string[] | string
  anexos_metadata?: ItemAnexoMetadata[]
  terreno_qualificado?: 'Sim' | 'Não' | string
  observacoes_terreno?: string

  // Descarte
  motivo_descarte?: string
  motivo_descarte_detalhe?: string
  descartado_em?: string

  // Promoção ao Pipeline
  promovido_pipeline_id?: string
  promovido_pipeline_em?: string

  // Reciclagem e rastreio
  fase_anterior?: string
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
  }>
  recuperado_em?: string
  recuperado_motivo?: string

  created: string
  updated: string
}

export interface NovoTerrenoProspeccaoAtivaInput {
  titulo: string
  fase?: FaseProspeccaoAtiva
  etiquetas?: string[]

  // Mapeado
  endereco?: string
  municipio?: string
  bairro?: string
  area_total_m2?: number | null
  data_mapeamento?: string
  arquivo_kmz?: string

  // Legados / gerais
  area_m2?: number | null
  valor_terreno?: number | null
  valor_m2?: number | null
  link_anuncio?: string
  origem?: string
  nome_completo?: string
  empresa?: string
  email?: string
  telefone?: string
  observacoes?: string

  // Parceiro 1
  parceiro_1_nome?: string
  parceiro_1_celular?: string
  parceiro_1_data_envio?: string
  parceiro_1_data_limite_retorno?: string
  parceiro_1_retornou?: 'Sim' | 'Não' | string
  parceiro_1_data_retorno?: string

  // Parceiro 2
  parceiro_2_nome?: string
  parceiro_2_celular?: string
  parceiro_2_data_envio?: string
  parceiro_2_data_limite_retorno?: string
  parceiro_2_retornou?: 'Sim' | 'Não' | string
  parceiro_2_data_retorno?: string

  // Parceiro que deu retorno ('parceiro_1' | 'parceiro_2')
  parceiro_que_retornou?: 'parceiro_1' | 'parceiro_2' | ''

  // Qualificação
  quantidade_unidades?: string
  entorno_terreno?: string
  documentacao_completa?: 'Sim' | 'Não' | string
  documentacao_observacoes?: string
  viabilidade?: string
  anexos?: string[] | string
  anexos_metadata?: ItemAnexoMetadata[]
  terreno_qualificado?: 'Sim' | 'Não' | string
  observacoes_terreno?: string

  // Descarte
  motivo_descarte?: string
  motivo_descarte_detalhe?: string
}
