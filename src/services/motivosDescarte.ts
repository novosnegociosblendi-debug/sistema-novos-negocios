import pb from '@/lib/pocketbase/client'

export interface MotivoDescarte {
  id: string
  nome: string
  ordem: number
  created: string
  updated: string
}

export const COLECAO_MOTIVOS_DESCARTE = 'motivos_descarte'

/** Motivos fixos originais — fallback caso a coleção ainda não exista ou falhe a leitura. */
export const MOTIVOS_DESCARTE_PADRAO = [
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
]

const normalizar = (texto: string) => texto.trim().toLocaleLowerCase('pt-BR')

/** Lista os motivos do banco ordenados por "ordem" e depois alfabeticamente. */
export async function listarMotivosDescarte(): Promise<MotivoDescarte[]> {
  const registros = await pb.collection(COLECAO_MOTIVOS_DESCARTE).getFullList({
    sort: 'ordem,nome',
    $autoCancel: false,
  })
  return registros.map((r) => ({
    id: r.id,
    nome: String(r.get('nome') ?? ''),
    ordem: Number(r.get('ordem') ?? 0),
    created: String(r.get('created') ?? ''),
    updated: String(r.get('updated') ?? ''),
  }))
}

/**
 * Cadastra um novo motivo (somente admin no banco). Rejeita duplicata
 * case-insensitive sem gravar (verificação local + índice UNIQUE no banco).
 */
export async function criarMotivoDescarte(
  nome: string,
  existentes: MotivoDescarte[],
  criadoPor?: string,
): Promise<MotivoDescarte> {
  const nomeLimpo = nome.trim()
  if (!nomeLimpo) throw new Error('Informe o texto do novo motivo.')

  const duplicado = existentes.find((m) => normalizar(m.nome) === normalizar(nomeLimpo))
  if (duplicado) {
    throw new Error(`O motivo "${duplicado.nome}" já existe na lista.`)
  }

  const maiorOrdem = existentes.reduce((max, m) => Math.max(max, m.ordem || 0), 0)
  const rec = await pb.collection(COLECAO_MOTIVOS_DESCARTE).create({
    nome: nomeLimpo,
    ordem: maiorOrdem + 1,
    criado_por: criadoPor || '',
  })
  return {
    id: rec.id,
    nome: String(rec.get('nome') ?? nomeLimpo),
    ordem: Number(rec.get('ordem') ?? maiorOrdem + 1),
    created: String(rec.get('created') ?? ''),
    updated: String(rec.get('updated') ?? ''),
  }
}
