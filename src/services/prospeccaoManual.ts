import pb from '@/lib/pocketbase/client'
import { listarPaginado } from '@/lib/pocketbase/paginate'
import { isLinkAnuncioSuspeito, type TerrenoProspectado } from '@/services/prospeccao'

export interface CadastroManualAnuncioInput {
  titulo: string
  cidade: string
  estado?: string
  fonte: string
  link_anuncio?: string
  preco?: number
  area_m2?: number
  bairro?: string
  observacoes?: string
}

export class LinkDuplicadoError extends Error {
  idExistente: string
  tituloExistente: string

  constructor(idExistente: string, tituloExistente: string) {
    super('Já existe um anúncio cadastrado com este link.')
    this.name = 'LinkDuplicadoError'
    this.idExistente = idExistente
    this.tituloExistente = tituloExistente
  }
}

/** Normaliza uma URL para comparação: minúsculas, sem trailing slash e sem query string. */
export function normalizarLinkParaDedupe(link: string): string {
  const limpo = String(link || '').trim()
  if (!limpo) return ''
  try {
    const parsed = new URL(limpo)
    return (parsed.origin + parsed.pathname).toLowerCase().replace(/\/+$/, '')
  } catch {
    return limpo.toLowerCase().replace(/\/+$/, '')
  }
}

/**
 * Busca um anúncio na coleção terrenos_prospeccao cujo link seja o mesmo
 * (comparação por origem + path, ignorando query string e caixa).
 * Retorna o registro existente ou null.
 */
export async function buscarDuplicadoPorLink(
  link: string,
  ignorarId?: string,
): Promise<TerrenoProspectado | null> {
  const normalizado = normalizarLinkParaDedupe(link)
  if (!normalizado) return null

  const registros = await listarPaginado<TerrenoProspectado>('terrenos_prospeccao', {
    filter: 'link_anuncio != ""',
  })

  for (const reg of registros) {
    if (ignorarId && reg.id === ignorarId) continue
    if (normalizarLinkParaDedupe(reg.link_anuncio) === normalizado) {
      return reg
    }
  }
  return null
}

/**
 * Cadastra manualmente um anúncio na coleção terrenos_prospeccao com status "Disponivel",
 * seguindo o mesmo ciclo dos anúncios capturados pela varredura automática.
 * Marca origem_cadastro = 'manual' (opção do select) para a varredura não tocar no registro.
 */
export async function cadastrarAnuncioManual(
  input: CadastroManualAnuncioInput,
): Promise<TerrenoProspectado> {
  const titulo = input.titulo.trim()
  const cidade = input.cidade.trim()
  const fonte = input.fonte.trim() || 'Cadastro Manual'
  const link = (input.link_anuncio || '').trim()

  if (!titulo) throw new Error('Título é obrigatório.')
  if (!cidade) throw new Error('Cidade é obrigatória.')

  const duplicado = await buscarDuplicadoPorLink(link)
  if (duplicado) {
    throw new LinkDuplicadoError(duplicado.id, duplicado.titulo)
  }

  const agora = new Date().toISOString()
  const suspeito = link ? isLinkAnuncioSuspeito(link) : true

  try {
    return await pb.collection('terrenos_prospeccao').create<TerrenoProspectado>({
      titulo,
      preco: input.preco && input.preco > 0 ? input.preco : null,
      area_m2: input.area_m2 && input.area_m2 > 0 ? input.area_m2 : null,
      cidade,
      estado: input.estado?.trim() || 'PR',
      link_anuncio: link,
      link_suspeito: suspeito,
      link_motivo_suspeito: link && suspeito ? 'URL com formato de busca ou listagem geral' : '',
      fonte,
      data_captura: agora,
      status: 'disponivel',
      origem_cadastro: 'manual',
      observacoes: (input.observacoes || '').trim(),
      bairro: (input.bairro || '').trim(),
    })
  } catch (err: unknown) {
    // Campo bairro/observacoes pode não existir ainda em algum backend: retry sem eles
    const msg = String((err as { message?: string })?.message || '')
    if (/bairro|observacoes/i.test(msg)) {
      return await pb.collection('terrenos_prospeccao').create<TerrenoProspectado>({
        titulo,
        preco: input.preco && input.preco > 0 ? input.preco : null,
        area_m2: input.area_m2 && input.area_m2 > 0 ? input.area_m2 : null,
        cidade,
        estado: input.estado?.trim() || 'PR',
        link_anuncio: link,
        link_suspeito: suspeito,
        link_motivo_suspeito: link && suspeito ? 'URL com formato de busca ou listagem geral' : '',
        fonte,
        data_captura: agora,
        status: 'disponivel',
        origem_cadastro: 'manual',
      })
    }
    throw err
  }
}
