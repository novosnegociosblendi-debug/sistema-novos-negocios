import { beforeEach, describe, expect, it, vi } from 'vitest'

// ---- mock do Supabase que registra as chamadas -------------------------
type Chamada = [string, ...unknown[]]
const estado: {
  chamadas: Chamada[]
  resposta: { data: unknown; error: unknown; count?: number }
  uploads: string[]
  removidos: string[]
} = { chamadas: [], resposta: { data: [], error: null, count: 0 }, uploads: [], removidos: [] }

function builder(tabela: string) {
  estado.chamadas.push(['from', tabela])
  const b: Record<string, unknown> = {}
  const metodos = ['select', 'eq', 'neq', 'gt', 'lt', 'gte', 'lte', 'ilike', 'not', 'or', 'in', 'order', 'range', 'limit', 'insert', 'update', 'delete']
  for (const m of metodos) {
    b[m] = (...args: unknown[]) => {
      estado.chamadas.push([m, ...args])
      return b
    }
  }
  b.single = () => Promise.resolve(estado.resposta)
  b.maybeSingle = () => Promise.resolve(estado.resposta)
  b.then = (ok: (v: unknown) => unknown, falha: (e: unknown) => unknown) =>
    Promise.resolve(estado.resposta).then(ok, falha)
  return b
}

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: builder,
    auth: {
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: async () => ({}),
    },
    storage: {
      from: () => ({
        upload: async (caminho: string) => {
          estado.uploads.push(caminho)
          return { error: null }
        },
        remove: async (caminhos: string[]) => {
          estado.removidos.push(...caminhos)
          return { error: null }
        },
        list: async () => ({ data: [] }),
      }),
    },
    channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
    removeChannel: async () => {},
  }),
}))

const { default: pb } = await import('./client')

const usadas = (metodo: string) => estado.chamadas.filter((c) => c[0] === metodo).map((c) => c.slice(1))

beforeEach(() => {
  estado.chamadas = []
  estado.uploads = []
  estado.removidos = []
  estado.resposta = { data: [], error: null, count: 0 }
  pb.authStore.save('token', { id: 'u1', role: 'admin', ativo: true })
})

describe('cliente Supabase compatível com PocketBase', () => {
  it('traduz filtros, ordenação e paginação', async () => {
    estado.resposta = { data: [], error: null, count: 650 }
    const r = await pb.collection('terrenos').getList(2, 300, {
      filter: `origem_lead = 'Prospecção Web' && titulo = 'Lote d\\'água'`,
      sort: '-created,titulo',
    })
    expect(usadas('eq')).toEqual([
      ['origem_lead', 'Prospecção Web'],
      ['titulo', "Lote d'água"],
    ])
    expect(usadas('order')).toEqual([
      ['created', { ascending: false, nullsFirst: false }],
      ['titulo', { ascending: true, nullsFirst: true }],
    ])
    expect(usadas('range')).toEqual([[300, 599]])
    expect(r.totalPages).toBe(3)
  })

  it('trata vazio, contém e pb.filter', async () => {
    await pb.collection('terrenos_prospeccao').getList(1, 10, { filter: 'link_anuncio != ""' })
    expect(usadas('not')).toEqual([['link_anuncio', 'is', null]])
    expect(usadas('neq')).toEqual([['link_anuncio', '']])

    estado.chamadas = []
    await pb.collection('parceiros').getList(1, 10, { filter: "telefone ~ '99887766'" })
    expect(usadas('ilike')).toEqual([['telefone', '%99887766%']])

    expect(pb.filter('terreno = {:terreno}', { terreno: "a'b" })).toBe("terreno = 'a\\'b'")
  })

  it('devolve valores vazios e datas no formato do PocketBase', async () => {
    estado.resposta = {
      data: [{ id: 't1', titulo: 'T', cidade: null, preco: null, reciclado: null, descartado_em: '2026-03-04T05:06:07.089+00:00', formato_pagamento: null, historico_reciclagem: null }],
      error: null,
      count: 1,
    }
    const { items } = await pb.collection('terrenos').getList(1, 1)
    expect(items[0]).toMatchObject({
      cidade: '',
      preco: 0,
      reciclado: false,
      descartado_em: '2026-03-04 05:06:07.089Z',
      formato_pagamento: [],
      historico_reciclagem: null,
    })
  })

  it('grava sem campos inexistentes e converte vazio para null', async () => {
    estado.resposta = { data: { id: 'x' }, error: null }
    await pb.collection('terrenos').update('x', {
      titulo: 'Novo',
      preco: '',
      descartado_em: '',
      expand: { user: {} },
      campo_que_nao_existe: 1,
      condicao_negociacao: 'Outro',
    })
    expect(usadas('update')[0][0]).toEqual({
      titulo: 'Novo',
      preco: null,
      descartado_em: null,
      condicao_negociacao: ['Outro'],
    })
  })

  it('envia arquivos do FormData para o Storage e guarda os nomes', async () => {
    estado.resposta = { data: { id: 'doc1', terreno: 't1', arquivo: ['a'] }, error: null }
    const fd = new FormData()
    fd.append('terreno', 't1')
    fd.append('arquivo', new File(['x'], 'Matrícula Nº 1.pdf', { type: 'application/pdf' }))
    fd.append('arquivo', new File(['y'], 'foto.JPG'))
    await pb.collection('documentos').create(fd)
    const linha = usadas('insert')[0][0] as { id: string; terreno: string; arquivo: string[] }
    expect(linha.terreno).toBe('t1')
    expect(linha.arquivo).toHaveLength(2)
    expect(linha.arquivo[0]).toMatch(/^Matricula_N_1_[a-z0-9]{10}\.pdf$/)
    expect(estado.uploads[0]).toBe(`documentos/${linha.id}/${linha.arquivo[0]}`)
  })

  it('remove anexo com "anexos-" e mantém os demais', async () => {
    estado.resposta = { data: { id: 'p1', anexos: ['a.pdf', 'b.pdf'] }, error: null }
    const fd = new FormData()
    fd.append('anexos-', 'a.pdf')
    fd.append('anexos_metadata', JSON.stringify([{ nome: 'b.pdf' }]))
    await pb.collection('terrenos_prospeccao_ativa').update('p1', fd)
    expect(estado.removidos).toEqual(['terrenos_prospeccao_ativa/p1/a.pdf'])
    expect(usadas('update')[0][0]).toEqual({ anexos: ['b.pdf'], anexos_metadata: [{ nome: 'b.pdf' }] })
  })

  it('formulário público insere sem ler de volta', async () => {
    pb.authStore.save('', null)
    await pb.collection('terrenos').create({ titulo: 'T', corretor_nome: 'C', endereco: 'R', fase: 'Recebimento' })
    expect(usadas('insert')).toHaveLength(1)
    expect(usadas('select')).toHaveLength(0)
  })

  it('getFirstListItem sem resultado devolve 404', async () => {
    await expect(
      pb.collection('crm_configuracoes_alerta').getFirstListItem('chave = "alerta_inatividade_7dias"'),
    ).rejects.toMatchObject({ status: 404 })
  })
})
