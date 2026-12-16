import type { LinhaTabelaVendas } from '@/types/mercado'

/**
 * Importação da tabela de vendas de um concorrente a partir de PDF, Excel/CSV ou imagem.
 *
 * Cada construtora usa um layout diferente, então a leitura é heurística:
 * - Excel/CSV: procura a linha de cabeçalho (área, valor/preço, tipologia, unidade);
 *   sem cabeçalho, trata cada linha como texto.
 * - PDF: extrai o texto e remonta as linhas pela posição na página.
 * - Imagem: reconhecimento de texto (OCR) em português.
 * Em texto, cada linha com um valor de unidade (R$) vira uma unidade: o MAIOR valor
 * monetário da linha é o preço (as demais colunas costumam ser entrada/parcelas) e a
 * área é o número com "m²" ou com casas decimais entre 15 e 1.000.
 * As unidades são agrupadas por tipologia + área (quantidade = nº de unidades,
 * preço = média). O usuário sempre confere antes de salvar.
 */

export interface UnidadeLida {
  unidade?: string
  tipologia?: string
  area: number | null
  preco: number
  /** colunas extras de planilhas exportadas por sistemas de vendas */
  status?: string
  cidade?: string
  empreendimento?: string
}

export interface MetaImportacao {
  cidade?: string
  empreendimento?: string
  /** unidades com status "Disponível" (quando a planilha tem a coluna de status) */
  disponiveis?: number
}

export interface ResultadoImportacao {
  unidades: UnidadeLida[]
  linhas: LinhaTabelaVendas[]
  meta: MetaImportacao
  /** só para Excel/CSV: colunas usadas, para o usuário conferir e corrigir */
  planilha: PlanilhaLida | null
  origem: 'excel' | 'pdf' | 'imagem' | 'texto'
}

const PRECO_MIN = 30_000
const PRECO_MAX = 50_000_000
const AREA_MIN = 15
const AREA_MAX = 1_000

/** "1.234.567,89" | "289.900" | "45,32" | "45.32" | "289900" → número */
export function numeroBR(texto: string): number | null {
  let t = texto.replace(/[R$\s]/g, '').replace(/[^\d.,-]/g, '')
  if (!t || !/\d/.test(t)) return null
  if (t.includes(',')) {
    t = t.replace(/\./g, '').replace(',', '.')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
    t = t.replace(/\./g, '')
  }
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

const RE_NUMERO = /R\$\s*[\d.,]+|\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?(?:\s*m[²2])?/gi

const RE_TIPOLOGIA =
  /(\d)\s*(?:quartos?|qts?\.?|q\b|dorm(?:it[oó]rios?|s)?\.?|su[ií]tes?)(?:\s*(?:\+|c\/|com)\s*(?:1\s*)?su[ií]te)?|studio|est[uú]dio|kitnet|loft|cobertura|garden/i

export function tipologiaDoTexto(texto: string): string | undefined {
  const m = RE_TIPOLOGIA.exec(texto)
  if (!m) return undefined
  if (!m[1]) return m[0].charAt(0).toUpperCase() + m[0].slice(1).toLowerCase()
  const suite = /su[ií]te/i.test(m[0]) && !/^\d\s*su[ií]tes?/i.test(m[0])
  const base = /^\d\s*su[ií]tes?/i.test(m[0])
    ? `${m[1]} suíte${m[1] === '1' ? '' : 's'}`
    : `${m[1]} quarto${m[1] === '1' ? '' : 's'}`
  return suite ? `${base} (1 suíte)` : base
}

/** Tipologia de uma coluna: padroniza ("2 Q" → "2 quartos") sem perder variações ("2 Q R") */
export function tipologiaDaColuna(bruto: string): string | undefined {
  const t = bruto.trim()
  if (!t) return undefined
  const padrao = tipologiaDoTexto(t)
  if (!padrao) return t
  const casado = RE_TIPOLOGIA.exec(t)?.[0] ?? ''
  const resto = t
    .replace(casado, '')
    .replace(/[\s\-–]+/g, ' ')
    .trim()
  return resto ? `${padrao} (${t})` : padrao
}

/** Lê uma linha de texto da tabela. Retorna null se não parecer uma unidade. */
export function unidadeDaLinha(linha: string): UnidadeLida | null {
  const tokens = [...linha.matchAll(RE_NUMERO)].map((m) => m[0])
  if (!tokens.length) return null
  const valores = tokens
    .map((t) => ({ t, n: numeroBR(t.replace(/m[²2]/i, '')) }))
    .filter((x): x is { t: string; n: number } => x.n !== null)

  const precos = valores
    .filter(
      (x) =>
        x.n >= PRECO_MIN &&
        x.n <= PRECO_MAX &&
        (/R\$/.test(x.t) || /\d\.\d{3}/.test(x.t) || /,\d{2}$/.test(x.t) || x.n >= 100_000),
    )
    .map((x) => x.n)
  if (!precos.length) return null
  const preco = Math.max(...precos)

  const comM2 = valores.find((x) => /m[²2]/i.test(x.t) && x.n >= AREA_MIN && x.n <= AREA_MAX)
  const decimal = valores.find(
    (x) => /^\d{1,3}[.,]\d{1,2}$/.test(x.t.trim()) && x.n >= AREA_MIN && x.n <= AREA_MAX,
  )
  const area = (comM2 || decimal)?.n ?? null

  const unidade =
    /(?:^|\s)(?:ap(?:to|artamento)?\.?|unid(?:ade)?\.?|casa|lote)?\s*(\d{2,4}[A-Z]?)\b/i.exec(
      linha,
    )?.[1]
  return { unidade, tipologia: tipologiaDoTexto(linha), area, preco }
}

export function unidadesDoTexto(linhas: string[]): UnidadeLida[] {
  const out: UnidadeLida[] = []
  for (const l of linhas) {
    if (/\b(total geral|totais?|subtotal|soma)\b/i.test(l) && !/m[²2]/i.test(l)) continue
    const u = unidadeDaLinha(l)
    if (u) out.push(u)
  }
  return out
}

/** Agrupa as unidades em linhas da tabela (tipologia + área) */
export function agruparUnidades(unidades: UnidadeLida[]): LinhaTabelaVendas[] {
  const grupos = new Map<string, UnidadeLida[]>()
  for (const u of unidades) {
    const chave = `${u.tipologia || ''}|${u.area === null ? '' : u.area.toFixed(2)}`
    grupos.set(chave, [...(grupos.get(chave) || []), u])
  }
  // Muitas áreas diferentes (ex.: decimais por unidade): agrupa pela área inteira
  let lista = [...grupos.values()]
  if (lista.length > 20) {
    const g2 = new Map<string, UnidadeLida[]>()
    for (const u of unidades) {
      const chave = `${u.tipologia || ''}|${u.area === null ? '' : Math.round(u.area)}`
      g2.set(chave, [...(g2.get(chave) || []), u])
    }
    lista = [...g2.values()]
  }
  return lista
    .map((us) => {
      const areas = us.map((u) => u.area).filter((a): a is number => a !== null)
      const area = areas.length ? areas.reduce((s, a) => s + a, 0) / areas.length : null
      const preco = us.reduce((s, u) => s + u.preco, 0) / us.length
      return {
        tipologia: us[0].tipologia || (area !== null ? `Planta ${arred(area, 2)} m²` : 'Sem área'),
        area_privativa: area === null ? null : arred(area, 2),
        preco: arred(preco, 0),
        quantidade: us.length,
      }
    })
    .sort((a, b) => (a.area_privativa ?? 0) - (b.area_privativa ?? 0))
}

const arred = (n: number, casas: number) => Math.round(n * 10 ** casas) / 10 ** casas

// ------------------------------------------------------------------ Excel / CSV
const norm = (s: unknown) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

/** Qual coluna da planilha é cada informação (-1 = não tem) */
export interface MapaColunas {
  area: number
  preco: number
  tipologia: number
  unidade: number
  status: number
  cidade: number
}

export interface PlanilhaLida {
  linhas: unknown[][]
  linhaCabecalho: number
  cabecalho: string[]
  mapa: MapaColunas
}

const RE_PRECO_RUIM =
  /avalia|bonus|bom pagador|entrada|sinal|\bato\b|parcela|mensa|financ|fgts|subsid|desconto|smart|condominio|iptu|itbi/
const RE_PRECO_BOM =
  /(valor|preco).*(imovel|unidade|venda|total|tabela|vista)|valor total|preco total|preco de venda|^valor$|^preco$|^total$/

function mediana(corpo: unknown[][], j: number) {
  const v = corpo
    .map((l) => valorCelula(l[j]))
    .filter((n): n is number => n !== null && n >= PRECO_MIN && n <= PRECO_MAX)
    .sort((a, b) => a - b)
  return v.length ? v[Math.floor(v.length / 2)] : 0
}

/**
 * Procura a linha de cabeçalho e descobre as colunas pelo nome.
 * Cada construtora usa nomes diferentes; o usuário pode corrigir o mapa na tela.
 */
export function detectarColunas(linhas: unknown[][]): PlanilhaLida | null {
  for (let i = 0; i < Math.min(linhas.length, 40); i++) {
    const cab = (linhas[i] || []).map(norm)
    if (cab.filter(Boolean).length < 2) continue
    const corpo = linhas.slice(i + 1)
    // área: prioriza privativa/interna/útil; evita quintal, varanda, terreno, total construída
    const areas = cab
      .map((c, j) => ({ c, j }))
      .filter(({ c }) => /area|m2|m²|privativ|metragem/.test(c) && !/r\$|valor|preco/.test(c))
    const pesoArea = (c: string) =>
      /privativ|intern|util|apto|unidade/.test(c)
        ? 2
        : /quintal|varanda|garden|terreno|comum|construid|total|vaga/.test(c)
          ? 0
          : 1
    const area = areas.sort((a, b) => pesoArea(b.c) - pesoArea(a.c))[0]?.j ?? -1
    const precos = cab
      .map((c, j) => ({ c, j }))
      .filter(
        ({ c }) =>
          /preco|valor|total|tabela|venda|r\$|vista/.test(c) &&
          !/m2|m²|metro|versao|data|validade/.test(c),
      )
      .map(({ c, j }) => ({
        j,
        p: RE_PRECO_RUIM.test(c) ? 0 : RE_PRECO_BOM.test(c) ? 2 : 1,
        m: mediana(corpo, j),
      }))
      .filter((x) => x.m > 0)
      .sort((a, b) => b.p - a.p || b.m - a.m)
    if (!precos.length) continue
    return {
      linhas,
      linhaCabecalho: i,
      cabecalho: (linhas[i] || []).map((c) => String(c ?? '').trim()),
      mapa: {
        area,
        preco: precos[0].j,
        tipologia: cab.findIndex((c) => /tipolog|planta|dorm|quarto|^tipo/.test(c)),
        unidade: cab.findIndex((c) => /unid|apto|apart|^ap$|casa|lote/.test(c)),
        status: cab.findIndex((c) => /status|situacao|disponib/.test(c)),
        cidade: cab.findIndex((c) => /^cidade|municipio/.test(c)),
      },
    }
  }
  return null
}

/** Lê as unidades com um mapa de colunas (detectado ou corrigido pelo usuário) */
export function unidadesComMapa(p: PlanilhaLida, mapa: MapaColunas = p.mapa): UnidadeLida[] {
  const out: UnidadeLida[] = []
  const txt = (l: unknown[], j: number) =>
    j >= 0 ? String(l[j] ?? '').trim() || undefined : undefined
  for (const l of p.linhas.slice(p.linhaCabecalho + 1)) {
    if (!l) continue
    const preco = valorCelula(l[mapa.preco])
    if (preco === null || preco < PRECO_MIN || preco > PRECO_MAX) continue
    const area = mapa.area >= 0 ? valorCelula(l[mapa.area]) : null
    const unidade = txt(l, mapa.unidade)
    out.push({
      unidade,
      tipologia:
        (mapa.tipologia >= 0 ? tipologiaDaColuna(String(l[mapa.tipologia] ?? '')) : undefined) ||
        tipologiaDoTexto(l.map((c) => String(c ?? '')).join(' ')) ||
        undefined,
      area: area !== null && area >= AREA_MIN && area <= AREA_MAX ? area : null,
      preco,
      status: txt(l, mapa.status),
      cidade: txt(l, mapa.cidade),
      empreendimento: unidade && / - /.test(unidade) ? unidade.split(' - ')[0].trim() : undefined,
    })
  }
  return out
}

export function unidadesDaPlanilha(linhas: unknown[][]): UnidadeLida[] {
  const p = detectarColunas(linhas)
  if (p) {
    const us = unidadesComMapa(p)
    if (us.length) return us
  }
  // sem cabeçalho reconhecível: cada linha como texto
  return unidadesDoTexto(
    linhas.map((l) =>
      (l || [])
        .map((c) =>
          typeof c === 'number'
            ? c.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
            : String(c ?? ''),
        )
        .join('  '),
    ),
  )
}

function valorCelula(c: unknown): number | null {
  if (typeof c === 'number') return Number.isFinite(c) ? c : null
  if (typeof c === 'string') return numeroBR(c)
  return null
}

// ------------------------------------------------------------------ leitores de arquivo
export async function lerExcel(
  dados: ArrayBuffer,
): Promise<{ unidades: UnidadeLida[]; planilha: PlanilhaLida | null }> {
  const XLSX = await import('xlsx')
  const wb = XLSX.read(dados, { type: 'array' })
  let melhor: { unidades: UnidadeLida[]; planilha: PlanilhaLida | null } = {
    unidades: [],
    planilha: null,
  }
  for (const nome of wb.SheetNames) {
    const linhas = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[nome], {
      header: 1,
      raw: true,
      defval: null,
    })
    const unidades = unidadesDaPlanilha(linhas)
    if (unidades.length > melhor.unidades.length)
      melhor = { unidades, planilha: detectarColunas(linhas) }
  }
  return melhor
}

/** Remonta as linhas do PDF agrupando os textos pela altura na página */
export async function textoDoPdf(dados: ArrayBuffer): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist')
  if (typeof window !== 'undefined' && !pdfjs.GlobalWorkerOptions.workerSrc) {
    const { default: url } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
    pdfjs.GlobalWorkerOptions.workerSrc = url
  }
  const doc = await pdfjs.getDocument({ data: new Uint8Array(dados) }).promise
  const linhas: string[] = []
  for (let p = 1; p <= doc.numPages; p++) {
    const pagina = await doc.getPage(p)
    const conteudo = await pagina.getTextContent()
    const porY = new Map<number, { x: number; s: string }[]>()
    for (const item of conteudo.items as { str: string; transform: number[] }[]) {
      if (!item.str?.trim()) continue
      const y = Math.round(item.transform[5] / 3) * 3
      porY.set(y, [...(porY.get(y) || []), { x: item.transform[4], s: item.str }])
    }
    ;[...porY.entries()]
      .sort((a, b) => b[0] - a[0])
      .forEach(([, itens]) =>
        linhas.push(
          itens
            .sort((a, b) => a.x - b.x)
            .map((i) => i.s)
            .join('  '),
        ),
      )
  }
  return linhas
}

/**
 * Prepara a imagem para o OCR: amplia prints pequenos e passa para tons de cinza
 * com contraste alto (melhora muito a leitura de tabelas com linhas de grade).
 */
async function prepararImagem(arquivo: Blob): Promise<Blob> {
  if (typeof document === 'undefined' || typeof createImageBitmap === 'undefined') return arquivo
  const img = await createImageBitmap(arquivo)
  const escala = Math.min(3, Math.max(1, 2000 / img.width))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * escala)
  canvas.height = Math.round(img.height * escala)
  const ctx = canvas.getContext('2d')
  if (!ctx) return arquivo
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  const px = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const d = px.data
  for (let i = 0; i < d.length; i += 4) {
    const cinza = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
    const v = cinza > 165 ? 255 : cinza < 90 ? 0 : cinza
    d[i] = d[i + 1] = d[i + 2] = v
  }
  apagarLinhasDeGrade(d, canvas.width, canvas.height)
  ctx.putImageData(px, 0, 0)
  return new Promise((ok) => canvas.toBlob((b) => ok(b || arquivo), 'image/png'))
}

/** Remove as linhas da grade (traços longos e contínuos), que confundem o OCR */
function apagarLinhasDeGrade(d: Uint8ClampedArray, w: number, h: number) {
  const escuro = (x: number, y: number) => d[(y * w + x) * 4] < 128
  const branco = (x: number, y: number) => {
    const i = (y * w + x) * 4
    d[i] = d[i + 1] = d[i + 2] = 255
  }
  const minH = Math.max(80, Math.round(w * 0.2))
  for (let y = 0; y < h; y++) {
    let ini = -1
    for (let x = 0; x <= w; x++) {
      if (x < w && escuro(x, y)) {
        if (ini < 0) ini = x
      } else if (ini >= 0) {
        if (x - ini >= minH) for (let k = ini; k < x; k++) branco(k, y)
        ini = -1
      }
    }
  }
  const minV = Math.max(40, Math.round(h * 0.05))
  for (let x = 0; x < w; x++) {
    let ini = -1
    for (let y = 0; y <= h; y++) {
      if (y < h && escuro(x, y)) {
        if (ini < 0) ini = y
      } else if (ini >= 0) {
        if (y - ini >= minV) for (let k = ini; k < y; k++) branco(x, k)
        ini = -1
      }
    }
  }
}

export async function textoDaImagem(arquivo: Blob): Promise<string[]> {
  const { createWorker, PSM } = await import('tesseract.js')
  const worker = await createWorker('por')
  try {
    // "bloco uniforme de texto": lê a tabela linha a linha, com as colunas lado a lado
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
      preserve_interword_spaces: '1',
    })
    const { data } = await worker.recognize(await prepararImagem(arquivo))
    return data.text.split('\n').filter((l) => l.trim())
  } finally {
    await worker.terminate()
  }
}

export async function importarTabelaVendas(arquivo: File): Promise<ResultadoImportacao> {
  const nome = arquivo.name.toLowerCase()
  let unidades: UnidadeLida[]
  let origem: ResultadoImportacao['origem']
  let planilha: PlanilhaLida | null = null
  if (/\.(xlsx|xlsm|xls|xlsb|csv|ods)$/.test(nome)) {
    ;({ unidades, planilha } = await lerExcel(await arquivo.arrayBuffer()))
    origem = 'excel'
  } else if (nome.endsWith('.pdf') || arquivo.type === 'application/pdf') {
    unidades = unidadesDoTexto(await textoDoPdf(await arquivo.arrayBuffer()))
    origem = 'pdf'
  } else if (arquivo.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp|gif)$/.test(nome)) {
    unidades = unidadesDoTexto(await textoDaImagem(arquivo))
    origem = 'imagem'
  } else {
    throw new Error('Formato não suportado. Use PDF, Excel/CSV ou imagem (PNG, JPG).')
  }
  return {
    unidades,
    linhas: agruparUnidades(unidades),
    origem,
    meta: metaDasUnidades(unidades),
    planilha,
  }
}

/** Cidade e nome do empreendimento (quando únicos no arquivo) e nº de disponíveis */
export function metaDasUnidades(unidades: UnidadeLida[]): MetaImportacao {
  const unico = (vals: (string | undefined)[]) => {
    const s = [...new Set(vals.filter(Boolean))]
    return s.length === 1 ? s[0] : undefined
  }
  const comStatus = unidades.filter((u) => u.status)
  return {
    cidade: unico(unidades.map((u) => u.cidade)),
    empreendimento: unico(unidades.map((u) => u.empreendimento)),
    disponiveis: comStatus.length
      ? comStatus.filter((u) => /dispon/i.test(norm(u.status))).length
      : undefined,
  }
}
