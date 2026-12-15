import pb from '@/lib/pocketbase/client'

/**
 * Tamanho máximo de página para as listagens grandes do app.
 * Consultas de 1.000+ registros de uma vez travam o backend (30s+ / 400),
 * então todas as listagens grandes buscam no máximo esta quantidade por
 * requisição e paginam em sequência até completar.
 */
export const TAMANHO_PAGINA_LISTAGENS = 300

/**
 * Retry curto com backoff para uma única requisição de página:
 * uma falha momentânea (timeout/400 passageiro) não pode derrubar a listagem.
 */
export async function comRetry<T>(fn: () => Promise<T>, tentativas = 3): Promise<T> {
  let ultimoErro: unknown
  for (let i = 0; i < tentativas; i++) {
    try {
      return await fn()
    } catch (err) {
      ultimoErro = err
      if (i < tentativas - 1) {
        await new Promise((resolve) => setTimeout(resolve, 500 * Math.pow(2, i)))
      }
    }
  }
  throw ultimoErro
}

export interface OpcoesListagemPaginada {
  sort?: string
  filter?: string
  fields?: string
  expand?: string
  pageSize?: number
  tentativas?: number
}

/**
 * Lista TODOS os registros de uma coleção buscando em páginas sequenciais
 * (carregamento progressivo) de no máximo `pageSize` registros, com retry
 * curto por página. Equivale ao getFullList, mas sem pedidos gigantes ao
 * servidor. Propaga o erro se uma página falhar após os retries — a tela
 * decide avisar (banner "Tentar novamente"), nunca mostra dados zerados.
 */
export async function listarPaginado<T>(
  colecao: string,
  opcoes: OpcoesListagemPaginada = {},
): Promise<T[]> {
  const pageSize = Math.min(opcoes.pageSize ?? TAMANHO_PAGINA_LISTAGENS, TAMANHO_PAGINA_LISTAGENS)
  const tentativas = opcoes.tentativas ?? 3

  const itens: T[] = []
  let page = 1

  while (true) {
    const resultado = await comRetry(
      () =>
        pb.collection(colecao).getList<T>(page, pageSize, {
          sort: opcoes.sort,
          filter: opcoes.filter,
          fields: opcoes.fields,
          expand: opcoes.expand,
        }),
      tentativas,
    )

    itens.push(...resultado.items)

    const acabou = resultado.items.length === 0 || page >= resultado.totalPages
    if (acabou) break
    page += 1
  }

  return itens
}
