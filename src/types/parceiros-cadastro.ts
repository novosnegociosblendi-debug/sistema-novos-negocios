export type NivelCorretor = '1' | '2' | '3'

export type StatusContatoCorretor =
  | 'Ativo'
  | 'Inativo'
  | 'Aguardando resposta'
  | 'Sem resposta'
  | 'Contato não realizado'

export type TeveResposta = 'Sim' | 'Não'

export type SemaforoContato = 'verde' | 'amarelo' | 'vermelho'

export interface ContagemTerrenosParceiro {
  pipeline: number
  prospeccaoAtiva: number
  total: number
  descartadosProspeccao: number
}

export interface ParceiroCadastroItem {
  id: string
  nome: string
  empresa: string
  municipio: string
  email: string
  telefone: string
  nivel: NivelCorretor
  status_do_contato: StatusContatoCorretor
  teve_resposta?: TeveResposta
  data_ultimo_contato?: string // YYYY-MM-DD
  anotacao_ultimo_contato?: string
  quantidade_terrenos?: number
  created: string
  updated: string
  // Campos calculados em tempo real (NÃO persistidos no banco)
  diasSemContato: number // null ou número de dias
  semaforo: SemaforoContato
  nuncaContatado: boolean
  contagemTerrenos?: ContagemTerrenosParceiro
}

export interface NovoParceiroCadastroInput {
  nome: string
  empresa?: string
  municipio?: string
  email?: string
  telefone?: string
  nivel?: NivelCorretor
  status_do_contato?: StatusContatoCorretor
  teve_resposta?: TeveResposta
  data_ultimo_contato?: string
  anotacao_ultimo_contato?: string
  quantidade_terrenos?: number
}

export interface CrmConfiguracoesAlerta {
  id: string
  chave: string
  destinatarios: string[]
  ultimo_envio_data?: string
  ultimo_envio_status?: string
  ultimo_envio_total?: number
  created: string
  updated: string
}
