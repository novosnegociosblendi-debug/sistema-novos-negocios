import type { EmpreendimentoMercado, LinhaTabelaVendas } from '@/types/mercado'

const num = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null

/** Linhas válidas da tabela de vendas (com preço) */
export function linhasValidas(tabela: LinhaTabelaVendas[] | undefined) {
  return (tabela || []).filter((l) => num(l.preco) !== null)
}

export interface ResumoEmpreendimento {
  precoMin: number | null
  precoMax: number | null
  ticketMedio: number | null
  m2Min: number | null
  m2Max: number | null
  m2Medio: number | null
  areaMin: number | null
  areaMax: number | null
  percentualVendido: number | null
}

/**
 * Ticket médio e R$/m² médio ponderados pela quantidade de unidades de cada linha
 * (sem quantidade, cada linha vale 1).
 */
export function resumirEmpreendimento(
  e: Pick<EmpreendimentoMercado, 'tabela_vendas' | 'total_unidades' | 'unidades_disponiveis'>,
): ResumoEmpreendimento {
  const linhas = linhasValidas(e.tabela_vendas)
  const precos = linhas.map((l) => l.preco as number)
  let somaPreco = 0
  let somaQtd = 0
  let somaPrecoComArea = 0
  let somaArea = 0
  const m2s: number[] = []
  const areas: number[] = []
  for (const l of linhas) {
    const q = num(l.quantidade) ?? 1
    somaPreco += (l.preco as number) * q
    somaQtd += q
    const a = num(l.area_privativa)
    if (a !== null) {
      somaPrecoComArea += (l.preco as number) * q
      somaArea += a * q
      m2s.push((l.preco as number) / a)
      areas.push(a)
    }
  }
  const total = num(e.total_unidades)
  const disp = typeof e.unidades_disponiveis === 'number' ? e.unidades_disponiveis : null
  return {
    precoMin: precos.length ? Math.min(...precos) : null,
    precoMax: precos.length ? Math.max(...precos) : null,
    ticketMedio: somaQtd ? somaPreco / somaQtd : null,
    m2Min: m2s.length ? Math.min(...m2s) : null,
    m2Max: m2s.length ? Math.max(...m2s) : null,
    m2Medio: somaArea ? somaPrecoComArea / somaArea : null,
    areaMin: areas.length ? Math.min(...areas) : null,
    areaMax: areas.length ? Math.max(...areas) : null,
    percentualVendido:
      total !== null && disp !== null && disp <= total ? (total - disp) / total : null,
  }
}

export interface ResumoRegiao {
  regiao: string
  cidade: string
  empreendimentos: number
  unidades: number
  disponiveis: number
  ticketMedio: number | null
  m2Medio: number | null
  m2Min: number | null
  m2Max: number | null
  percentualVendido: number | null
}

export const normalizarCidade = (c?: string) =>
  (c || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()

/** Resumo por cidade (ou por cidade + bairro) — médias simples entre empreendimentos */
export function resumirPorRegiao(
  lista: EmpreendimentoMercado[],
  nivel: 'cidade' | 'bairro',
): ResumoRegiao[] {
  const grupos = new Map<string, EmpreendimentoMercado[]>()
  for (const e of lista) {
    const cidade = (e.cidade || 'Sem cidade').trim()
    const bairro = (e.bairro || 'Sem bairro').trim()
    const chave =
      nivel === 'cidade'
        ? normalizarCidade(cidade)
        : `${normalizarCidade(cidade)}|${normalizarCidade(bairro)}`
    grupos.set(chave, [...(grupos.get(chave) || []), e])
  }
  const media = (v: (number | null)[]) => {
    const ok = v.filter((x): x is number => x !== null)
    return ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null
  }
  return [...grupos.values()]
    .map((itens) => {
      const resumos = itens.map(resumirEmpreendimento)
      const unidades = itens.reduce((s, e) => s + (num(e.total_unidades) ?? 0), 0)
      const disponiveis = itens.reduce(
        (s, e) => s + (typeof e.unidades_disponiveis === 'number' ? e.unidades_disponiveis : 0),
        0,
      )
      const comEstoque = itens.filter(
        (e) => num(e.total_unidades) !== null && typeof e.unidades_disponiveis === 'number',
      )
      const totalComEstoque = comEstoque.reduce((s, e) => s + (e.total_unidades as number), 0)
      const dispComEstoque = comEstoque.reduce((s, e) => s + (e.unidades_disponiveis as number), 0)
      const cidade = itens[0].cidade?.trim() || 'Sem cidade'
      return {
        cidade,
        regiao:
          nivel === 'cidade' ? cidade : `${itens[0].bairro?.trim() || 'Sem bairro'} · ${cidade}`,
        empreendimentos: itens.length,
        unidades,
        disponiveis,
        ticketMedio: media(resumos.map((r) => r.ticketMedio)),
        m2Medio: media(resumos.map((r) => r.m2Medio)),
        m2Min: resumos.some((r) => r.m2Min !== null)
          ? Math.min(...resumos.filter((r) => r.m2Min !== null).map((r) => r.m2Min as number))
          : null,
        m2Max: resumos.some((r) => r.m2Max !== null)
          ? Math.max(...resumos.filter((r) => r.m2Max !== null).map((r) => r.m2Max as number))
          : null,
        percentualVendido: totalComEstoque
          ? (totalComEstoque - dispComEstoque) / totalComEstoque
          : null,
      }
    })
    .sort((a, b) => b.empreendimentos - a.empreendimentos || a.regiao.localeCompare(b.regiao))
}

export const moeda = (v: number | null | undefined) =>
  typeof v === 'number'
    ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
    : '—'
export const pct = (v: number | null | undefined) =>
  typeof v === 'number'
    ? `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
    : '—'
export const area = (v: number | null | undefined) =>
  typeof v === 'number' ? `${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} m²` : '—'

/** Distância em km entre dois pontos (fórmula de Haversine) */
export function distanciaKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371
  const rad = (g: number) => (g * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}
