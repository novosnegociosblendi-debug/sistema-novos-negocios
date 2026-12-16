import * as XLSX from 'xlsx'

/**
 * Leitura da planilha de viabilidade da Blendi (modelo "V24.x").
 *
 * Os valores são localizados pelo TEXTO do rótulo (não por célula fixa), para
 * continuar funcionando quando o modelo ganha ou perde linhas:
 * - aba "RESUMO": rótulo na coluna B, valor na coluna C;
 *   margem, lucro e exposição na linha abaixo dos títulos "Margem", "Lucro", "Exp. Máx.";
 * - aba "0. Informações": DRE com rótulo na coluna E, valor (R$) na F e % do VGV na G;
 *   dados do terreno/produto com rótulo na coluna B e valor na C.
 * Usa os valores já calculados que o Excel grava no arquivo.
 */

export type TipoIndicador = 'moeda' | 'percentual' | 'numero' | 'area' | 'texto' | 'data' | 'meses'
/** Qual direção é boa para a Blendi (define verde/marrom na diferença) */
export type Sentido = 'maior' | 'menor' | 'neutro'

export interface Indicador {
  chave: string
  grupo: string
  rotulo: string
  tipo: TipoIndicador
  sentido: Sentido
  /** Nem toda viabilidade tem esse item: ausência não gera aviso */
  opcional?: boolean
}

export const INDICADORES: Indicador[] = [
  // Resultado
  {
    chave: 'margem_liquida',
    grupo: 'Resultado',
    rotulo: 'Margem líquida (% VGV)',
    tipo: 'percentual',
    sentido: 'maior',
  },
  {
    chave: 'lucro_liquido',
    grupo: 'Resultado',
    rotulo: 'Lucro líquido',
    tipo: 'moeda',
    sentido: 'maior',
  },
  {
    chave: 'margem_bruta_pct',
    grupo: 'Resultado',
    rotulo: 'Margem bruta (% VGV)',
    tipo: 'percentual',
    sentido: 'maior',
  },
  {
    chave: 'margem_operacional_pct',
    grupo: 'Resultado',
    rotulo: 'Margem operacional (% VGV)',
    tipo: 'percentual',
    sentido: 'maior',
  },
  {
    chave: 'margem_operacional_taxas_pct',
    grupo: 'Resultado',
    rotulo: 'Margem operacional com taxas (% VGV)',
    tipo: 'percentual',
    sentido: 'maior',
  },
  {
    chave: 'lucro_vgvl',
    grupo: 'Resultado',
    rotulo: 'Lucro % VGV líquido',
    tipo: 'percentual',
    sentido: 'maior',
  },
  {
    chave: 'exposicao_maxima',
    grupo: 'Resultado',
    rotulo: 'Exposição máxima de caixa',
    tipo: 'moeda',
    sentido: 'menor',
  },
  // Receita
  { chave: 'vgv', grupo: 'Receita', rotulo: 'VGV', tipo: 'moeda', sentido: 'maior' },
  {
    chave: 'vgv_liquido',
    grupo: 'Receita',
    rotulo: 'VGV líquido - próprio',
    tipo: 'moeda',
    sentido: 'maior',
  },
  {
    chave: 'receita_liquida',
    grupo: 'Receita',
    rotulo: 'Receita líquida',
    tipo: 'moeda',
    sentido: 'maior',
  },
  {
    chave: 'ticket_medio',
    grupo: 'Receita',
    rotulo: 'Ticket médio (valor de venda)',
    tipo: 'moeda',
    sentido: 'maior',
  },
  {
    chave: 'ticket_m2',
    grupo: 'Receita',
    rotulo: 'Ticket médio (R$/m²)',
    tipo: 'moeda',
    sentido: 'maior',
  },
  {
    chave: 'avaliacao_media',
    grupo: 'Receita',
    rotulo: 'Avaliação média',
    tipo: 'moeda',
    sentido: 'maior',
  },
  // Produto
  {
    chave: 'unidades',
    grupo: 'Produto',
    rotulo: 'Nº de unidades',
    tipo: 'numero',
    sentido: 'neutro',
  },
  { chave: 'tipologia', grupo: 'Produto', rotulo: 'Tipologia', tipo: 'texto', sentido: 'neutro' },
  {
    chave: 'area_privativa_media',
    grupo: 'Produto',
    rotulo: 'Área privativa média',
    tipo: 'area',
    sentido: 'neutro',
  },
  {
    chave: 'area_construida',
    grupo: 'Produto',
    rotulo: 'Área total construída',
    tipo: 'area',
    sentido: 'neutro',
  },
  {
    chave: 'area_terreno',
    grupo: 'Produto',
    rotulo: 'Área total do terreno',
    tipo: 'area',
    sentido: 'neutro',
  },
  {
    chave: 'prazo_obra',
    grupo: 'Produto',
    rotulo: 'Prazo de obra',
    tipo: 'meses',
    sentido: 'neutro',
  },
  {
    chave: 'prazo_venda',
    grupo: 'Produto',
    rotulo: 'Prazo de venda',
    tipo: 'meses',
    sentido: 'neutro',
  },
  // Custos
  {
    chave: 'custo_construcao_m2',
    grupo: 'Custos',
    rotulo: 'Custo de construção (R$/m²)',
    tipo: 'moeda',
    sentido: 'menor',
  },
  {
    chave: 'custo_construcao_total_m2',
    grupo: 'Custos',
    rotulo: 'Total custo de construção (R$/m²)',
    tipo: 'moeda',
    sentido: 'menor',
  },
  {
    chave: 'custo_obra',
    grupo: 'Custos',
    rotulo: 'Custo de obra',
    tipo: 'moeda',
    sentido: 'menor',
  },
  {
    chave: 'custo_obra_pct',
    grupo: 'Custos',
    rotulo: 'Custo de obra (% VGV)',
    tipo: 'percentual',
    sentido: 'menor',
  },
  {
    chave: 'custo_incorporacao',
    grupo: 'Custos',
    rotulo: 'Custo de incorporação',
    tipo: 'moeda',
    sentido: 'menor',
  },
  {
    chave: 'infra_nao_incidente',
    grupo: 'Custos',
    rotulo: 'Infra não incidente (concessionárias)',
    tipo: 'moeda',
    sentido: 'menor',
    opcional: true,
  },
  {
    chave: 'pavimentacao',
    grupo: 'Custos',
    rotulo: 'Pavimentação e/ou EDG',
    tipo: 'moeda',
    sentido: 'menor',
    opcional: true,
  },
  // Terreno
  {
    chave: 'valor_total_terreno',
    grupo: 'Terreno',
    rotulo: 'Valor total do terreno',
    tipo: 'moeda',
    sentido: 'menor',
  },
  {
    chave: 'pagamento_terreno',
    grupo: 'Terreno',
    rotulo: 'Pagamento do terreno',
    tipo: 'moeda',
    sentido: 'menor',
  },
  {
    chave: 'custo_terreno_pct',
    grupo: 'Terreno',
    rotulo: 'Total custo do terreno (% VGV)',
    tipo: 'percentual',
    sentido: 'menor',
  },
  {
    chave: 'permuta_fisica_pct',
    grupo: 'Terreno',
    rotulo: 'Permuta física (% VGV)',
    tipo: 'percentual',
    sentido: 'menor',
  },
  {
    chave: 'permuta_financeira_pct',
    grupo: 'Terreno',
    rotulo: 'Permuta financeira (% VGV)',
    tipo: 'percentual',
    sentido: 'menor',
  },
  {
    chave: 'cash_terreno_pct',
    grupo: 'Terreno',
    rotulo: 'Cash terreno (% VGV)',
    tipo: 'percentual',
    sentido: 'menor',
  },
]

export type ValorIndicador = number | string | null

export interface ResultadoViabilidade {
  titulo: string
  dataViabilidade: string
  valores: Record<string, ValorIndicador>
  /** Indicadores não encontrados no arquivo */
  faltando: string[]
}

const norm = (s: unknown) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9%²]+/g, ' ')
    .trim()

type Aba = XLSX.WorkSheet

function acharAba(wb: XLSX.WorkBook, ...nomes: string[]): Aba | null {
  for (const nome of nomes) {
    const achado = wb.SheetNames.find((n) => norm(n) === norm(nome))
    if (achado) return wb.Sheets[achado]
  }
  for (const nome of nomes) {
    const achado = wb.SheetNames.find((n) => norm(n).includes(norm(nome)))
    if (achado) return wb.Sheets[achado]
  }
  return null
}

function celula(aba: Aba, linha: number, coluna: number) {
  return aba[XLSX.utils.encode_cell({ r: linha, c: coluna })] as XLSX.CellObject | undefined
}

/** Procura o rótulo na coluna indicada (texto começando igual) e devolve a linha */
function linhaDoRotulo(aba: Aba, coluna: number, rotulo: string, exato = false): number | null {
  if (!aba['!ref']) return null
  const faixa = XLSX.utils.decode_range(aba['!ref'])
  const alvo = norm(rotulo)
  for (let r = faixa.s.r; r <= faixa.e.r; r++) {
    const v = norm(celula(aba, r, coluna)?.v)
    if (!v) continue
    if (exato ? v === alvo : v === alvo || v.startsWith(alvo)) return r
  }
  return null
}

function numero(c?: XLSX.CellObject): number | null {
  if (!c) return null
  if (typeof c.v === 'number' && Number.isFinite(c.v)) return c.v
  return null
}

function dataCelula(c?: XLSX.CellObject): string {
  if (!c) return ''
  if (c.v instanceof Date)
    return `${c.v.getFullYear()}-${String(c.v.getMonth() + 1).padStart(2, '0')}-${String(c.v.getDate()).padStart(2, '0')}`
  if (typeof c.v === 'number') {
    const d = XLSX.SSF.parse_date_code(c.v)
    if (d) return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`
  }
  return ''
}

const ABSOLUTOS = [
  'infra_nao_incidente',
  'pavimentacao',
  'pagamento_terreno',
  'custo_obra',
  'custo_obra_pct',
  'custo_incorporacao',
  'exposicao_maxima',
]

const COL = { B: 1, C: 2, D: 3, E: 4, F: 5, G: 6 }

export function lerViabilidade(dados: ArrayBuffer): ResultadoViabilidade {
  const wb = XLSX.read(dados, { type: 'array' })
  const resumo = acharAba(wb, 'RESUMO')
  const info = acharAba(wb, '0. Informações', 'Informações')
  if (!resumo && !info) {
    throw new Error(
      'A planilha não tem as abas "RESUMO" e "0. Informações" do modelo de viabilidade da Blendi.',
    )
  }
  const v: Record<string, ValorIndicador> = {}

  // ---------- RESUMO (B → C) ----------
  const r = (rotulo: string, coluna = COL.C) => {
    if (!resumo) return null
    const l = linhaDoRotulo(resumo, COL.B, rotulo)
    return l === null ? null : celula(resumo, l, coluna)
  }
  let titulo = ''
  let dataViabilidade = ''
  if (resumo) {
    titulo = String(celula(resumo, 0, COL.C)?.v ?? '').trim()
    dataViabilidade = dataCelula(r('Data da Viabilidade') ?? undefined)
    v.unidades = numero(r('Nº de unidades') ?? undefined)
    const tip = r('Tipologia')
    v.tipologia = tip?.v !== undefined && tip?.v !== null ? String(tip.v) : null
    v.area_privativa_media = numero(r('Área privativa média') ?? undefined)
    v.ticket_medio = numero(r('Ticket Médio:') ?? undefined)
    v.ticket_m2 = numero(r('Ticket Médio (R$/m²)') ?? undefined)
    v.avaliacao_media = numero(r('Avaliação Média') ?? undefined)
    v.area_construida = numero(r('Área Total Construída') ?? undefined)
    v.custo_construcao_m2 = numero(r('Custo Construção (R$/m²)') ?? undefined)
    v.custo_construcao_total_m2 = numero(r('Total Custo Construção') ?? undefined)
    v.permuta_fisica_pct = numero(r('Permuta Física (% VGV)') ?? undefined)
    v.permuta_financeira_pct = numero(r('Permuta Financeira (% VGV)') ?? undefined)
    v.cash_terreno_pct = numero(r('Cash Terreno') ?? undefined)
    v.custo_terreno_pct = numero(r('TOTAL Custo Terreno') ?? undefined)

    // "Margem" | "Lucro" | "Exp. Máx." — títulos numa linha, valores na linha de baixo
    if (resumo['!ref']) {
      const faixa = XLSX.utils.decode_range(resumo['!ref'])
      for (let l = faixa.s.r; l <= faixa.e.r; l++) {
        for (let c = faixa.s.c; c <= faixa.e.c; c++) {
          const t = norm(celula(resumo, l, c)?.v)
          if (t === 'margem' && v.margem_liquida === undefined)
            v.margem_liquida = numero(celula(resumo, l + 1, c))
          if (t === 'lucro' && v.lucro_liquido === undefined)
            v.lucro_liquido = numero(celula(resumo, l + 1, c))
          if (t.startsWith('exp max') && v.exposicao_maxima === undefined)
            v.exposicao_maxima = numero(celula(resumo, l + 1, c))
        }
      }
    }
  }

  // ---------- 0. Informações: DRE (E → F valor, G % VGV) ----------
  const dre = (rotulo: string, coluna: number, exato = true) => {
    if (!info) return null
    const l = linhaDoRotulo(info, COL.E, rotulo, exato)
    return l === null ? null : numero(celula(info, l, coluna))
  }
  const b = (rotulo: string) => {
    if (!info) return null
    const l = linhaDoRotulo(info, COL.B, rotulo)
    return l === null ? null : numero(celula(info, l, COL.C))
  }
  if (info) {
    v.vgv = dre('VGV', COL.F)
    v.vgv_liquido = dre('VGV Líquido - Próprio', COL.F)
    v.receita_liquida = dre('Receita Líquida', COL.F)
    v.pagamento_terreno = dre('Pagamento Terreno', COL.F)
    v.custo_obra = dre('Custo Obra', COL.F)
    v.custo_obra_pct = dre('Custo Obra', COL.G)
    v.custo_incorporacao = dre('Custo Incorporação', COL.F)
    v.infra_nao_incidente = dre('Infra não incidente', COL.F, false)
    v.pavimentacao = dre('Pavimentação', COL.F, false)
    v.margem_bruta_pct = dre('Margem Bruta', COL.G)
    v.margem_operacional_pct = dre('Margem Operacional', COL.G)
    v.margem_operacional_taxas_pct = dre('Margem Operacional com Taxas', COL.G)
    v.lucro_vgvl = dre('Lucro %VGVL', COL.F)
    if (v.lucro_liquido === undefined || v.lucro_liquido === null)
      v.lucro_liquido = dre('Lucro Líquido', COL.F)
    if (v.margem_liquida === undefined || v.margem_liquida === null)
      v.margem_liquida = dre('Lucro Líquido', COL.G)
    if (v.exposicao_maxima === undefined || v.exposicao_maxima === null)
      v.exposicao_maxima = dre('Exposição Máx', COL.F, false)
    v.area_terreno = b('Área total do terreno')
    v.valor_total_terreno = b('Valor Total Terreno')
    v.prazo_obra = b('Prazo de Obra')
    v.prazo_venda = b('Prazo de Venda')
    if (v.unidades === undefined || v.unidades === null) v.unidades = b('Total Unidades')
    if (v.ticket_medio === undefined || v.ticket_medio === null)
      v.ticket_medio = b('Valor Venda Médio')
  }

  // Na planilha, custos e exposição vêm negativos (saídas de caixa): compara em valor absoluto
  for (const chave of ABSOLUTOS) {
    const n = v[chave]
    if (typeof n === 'number') v[chave] = Math.abs(n)
  }
  for (const ind of INDICADORES) if (v[ind.chave] === undefined) v[ind.chave] = null
  const faltando = INDICADORES.filter((i) => !i.opcional && v[i.chave] === null).map(
    (i) => i.rotulo,
  )
  return { titulo, dataViabilidade, valores: v, faltando }
}

// ---------- Formatação e diferença ----------
const fmtNum = (n: number, max = 2) =>
  n.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: max })

export function formatarIndicador(valor: ValorIndicador, tipo: TipoIndicador): string {
  if (valor === null || valor === '') return '—'
  if (typeof valor === 'string') return valor
  switch (tipo) {
    case 'moeda':
      return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
    case 'percentual':
      return `${fmtNum(valor * 100)}%`
    case 'area':
      return `${fmtNum(valor)} m²`
    case 'meses':
      return `${fmtNum(valor, 0)} meses`
    default:
      return fmtNum(valor)
  }
}

export interface Diferenca {
  texto: string
  /** true = bom para a Blendi, false = ruim, null = neutro */
  favoravel: boolean | null
  sobe: boolean
}

/** Diferença de "depois" em relação a "antes" */
export function diferenca(
  antes: ValorIndicador,
  depois: ValorIndicador,
  ind: Indicador,
): Diferenca | null {
  if (typeof antes !== 'number' || typeof depois !== 'number' || antes === depois) return null
  const d = depois - antes
  const sinal = d > 0 ? '+' : '−'
  const favoravel = ind.sentido === 'neutro' ? null : ind.sentido === 'maior' ? d > 0 : d < 0
  let texto: string
  if (ind.tipo === 'percentual') {
    texto = `${sinal}${fmtNum(Math.abs(d) * 100)} p.p.`
  } else if (ind.tipo === 'moeda') {
    const rel = antes !== 0 ? ` (${sinal}${fmtNum(Math.abs(d / antes) * 100, 1)}%)` : ''
    texto = `${sinal}${Math.abs(d).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}${rel}`
  } else {
    const un = ind.tipo === 'area' ? ' m²' : ind.tipo === 'meses' ? ' meses' : ''
    texto = `${sinal}${fmtNum(Math.abs(d))}${un}`
  }
  return { texto, favoravel, sobe: d > 0 }
}
