import pb from '@/lib/pocketbase/client'
import { listarPaginado } from '@/lib/pocketbase/paginate'
import type { EmpreendimentoMercado, EmpreendimentoMercadoInput } from '@/types/mercado'

const COLECAO = 'empreendimentos_mercado'

/**
 * Números opcionais: no schema do cliente estão como texto para que "vazio" volte
 * como vazio, e não como 0 (0 unidades disponíveis significa esgotado).
 */
const numeroOpcional = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

export function normalizar(e: EmpreendimentoMercado): EmpreendimentoMercado {
  return {
    ...e,
    latitude: numeroOpcional(e.latitude),
    longitude: numeroOpcional(e.longitude),
    total_unidades: numeroOpcional(e.total_unidades),
    unidades_disponiveis: numeroOpcional(e.unidades_disponiveis),
    tabela_vendas: Array.isArray(e.tabela_vendas) ? e.tabela_vendas : [],
    anexos: Array.isArray(e.anexos) ? e.anexos : [],
  }
}

export async function listarEmpreendimentosMercado(): Promise<EmpreendimentoMercado[]> {
  const itens = await listarPaginado<EmpreendimentoMercado>(COLECAO, {
    sort: 'cidade,nome',
    expand: 'criado_por',
  })
  return itens.map(normalizar)
}

export async function salvarEmpreendimentoMercado(
  dados: EmpreendimentoMercadoInput,
  id?: string,
): Promise<EmpreendimentoMercado> {
  if (id) return normalizar(await pb.collection(COLECAO).update<EmpreendimentoMercado>(id, dados))
  const userId = pb.authStore.record?.id
  return normalizar(
    await pb.collection(COLECAO).create<EmpreendimentoMercado>({ ...dados, criado_por: userId }),
  )
}

export async function excluirEmpreendimentoMercado(id: string): Promise<void> {
  await pb.collection(COLECAO).delete(id)
}

export async function anexarArquivosMercado(id: string, arquivos: File[]) {
  const dados = new FormData()
  arquivos.forEach((a) => dados.append('anexos+', a))
  return normalizar(await pb.collection(COLECAO).update<EmpreendimentoMercado>(id, dados))
}

export async function removerAnexoMercado(id: string, nome: string) {
  return normalizar(
    await pb.collection(COLECAO).update<EmpreendimentoMercado>(id, { 'anexos-': nome }),
  )
}

export function urlAnexoMercado(e: EmpreendimentoMercado, nome: string) {
  return pb.files.getURL({ ...e, collectionName: COLECAO } as never, nome)
}

/** CEP → rua, bairro e cidade (ViaCEP, serviço público dos Correios) */
export async function buscarCep(
  cep: string,
): Promise<{ logradouro: string; bairro: string; cidade: string; uf: string } | null> {
  const digitos = cep.replace(/\D/g, '')
  if (digitos.length !== 8) return null
  const resp = await fetch(`https://viacep.com.br/ws/${digitos}/json/`)
  if (!resp.ok) throw new Error('Consulta de CEP indisponível no momento.')
  const d = (await resp.json()) as {
    erro?: boolean
    logradouro?: string
    bairro?: string
    localidade?: string
    uf?: string
  }
  if (d.erro) return null
  return {
    logradouro: d.logradouro || '',
    bairro: d.bairro || '',
    cidade: d.localidade || '',
    uf: d.uf || '',
  }
}

export interface EnderecoBusca {
  cep?: string
  logradouro?: string
  numero?: string
  bairro?: string
  cidade?: string
}

/**
 * Endereço → coordenadas pelo OpenStreetMap (Nominatim).
 * Tenta do mais preciso ao menos preciso: rua + número; rua; CEP; bairro.
 * Retorna null quando não encontra; o usuário pode colar as coordenadas.
 */
export async function buscarCoordenadas(
  e: EnderecoBusca,
): Promise<{ lat: number; lng: number; descricao: string; precisao: string } | null> {
  const cep = (e.cep || '').replace(/\D/g, '')
  const cepFmt = cep.length === 8 ? `${cep.slice(0, 5)}-${cep.slice(5)}` : ''
  const rua = (e.logradouro || '').trim()
  const tentativas: { precisao: string; params: Record<string, string> }[] = []
  if (rua && e.cidade)
    tentativas.push({
      precisao: e.numero ? 'endereço com número' : 'rua',
      params: {
        street: [e.numero, rua].filter(Boolean).join(' '),
        city: e.cidade,
        state: 'Paraná',
        country: 'Brasil',
        ...(cepFmt ? { postalcode: cepFmt } : {}),
      },
    })
  if (rua && e.cidade && e.numero)
    tentativas.push({
      precisao: 'rua',
      params: { street: rua, city: e.cidade, state: 'Paraná', country: 'Brasil' },
    })
  if (cepFmt)
    tentativas.push({ precisao: 'CEP', params: { postalcode: cepFmt, country: 'Brasil' } })
  if (e.bairro && e.cidade)
    tentativas.push({
      precisao: 'bairro',
      params: { q: `${e.bairro}, ${e.cidade}, Paraná, Brasil` },
    })
  for (const t of tentativas) {
    const qs = new URLSearchParams({ format: 'json', limit: '1', countrycodes: 'br', ...t.params })
    const resp = await fetch(`https://nominatim.openstreetmap.org/search?${qs}`, {
      headers: { 'Accept-Language': 'pt-BR' },
    })
    if (!resp.ok) throw new Error('Serviço de mapas indisponível no momento.')
    const dados = (await resp.json()) as { lat: string; lon: string; display_name: string }[]
    if (dados.length)
      return {
        lat: Number(dados[0].lat),
        lng: Number(dados[0].lon),
        descricao: dados[0].display_name,
        precisao: t.precisao,
      }
  }
  return null
}

/** Atualização ao vivo da lista */
export function observarEmpreendimentosMercado(aoMudar: () => void): () => void {
  let cancelado = false
  let desinscrever: (() => void) | undefined
  pb.collection(COLECAO)
    .subscribe('*', () => aoMudar())
    .then((fn) => {
      if (cancelado) fn()
      else desinscrever = fn
    })
    .catch(() => undefined)
  return () => {
    cancelado = true
    desinscrever?.()
  }
}

const cacheLocalTerreno = new Map<string, { lat: number; lng: number; fonte: string } | null>()

/**
 * Onde o terreno fica no mapa: centro da área demarcada no Blendi Terrenos (se houver);
 * senão, o endereço do Formulário Inicial localizado pelo OpenStreetMap.
 */
export async function localizarTerreno(t: {
  id: string
  endereco?: string
  cidade?: string
}): Promise<{ lat: number; lng: number; fonte: string } | null> {
  const chave = `${t.id}|${t.endereco || ''}|${t.cidade || ''}`
  if (cacheLocalTerreno.has(chave)) return cacheLocalTerreno.get(chave) ?? null
  let r: { lat: number; lng: number; fonte: string } | null = null
  try {
    const geo = await pb
      .collection('terrenos_geo')
      .getList<{ centro_lat?: number; centro_lng?: number }>(1, 1, {
        filter: pb.filter('terreno_id = {:id}', { id: t.id }),
      })
    const g = geo.items[0]
    if (g && g.centro_lat && g.centro_lng)
      r = { lat: g.centro_lat, lng: g.centro_lng, fonte: 'pela área demarcada no mapa' }
  } catch {
    /* segue para o endereço */
  }
  if (!r && t.endereco?.trim() && t.cidade?.trim()) {
    const qs = new URLSearchParams({
      format: 'json',
      limit: '1',
      countrycodes: 'br',
      q: `${t.endereco}, ${t.cidade}, Paraná, Brasil`,
    })
    try {
      const resp = await fetch(`https://nominatim.openstreetmap.org/search?${qs}`, {
        headers: { 'Accept-Language': 'pt-BR' },
      })
      const d = resp.ok ? ((await resp.json()) as { lat: string; lon: string }[]) : []
      if (d.length)
        r = { lat: Number(d[0].lat), lng: Number(d[0].lon), fonte: 'pelo endereço do terreno' }
    } catch {
      /* sem localização */
    }
  }
  cacheLocalTerreno.set(chave, r)
  return r
}

export interface LugarEncontrado {
  lat: number
  lng: number
  titulo: string
  detalhe: string
  zoom: number
  /** Retângulo do lugar [sul, norte, oeste, leste], quando o serviço informa */
  limites?: [number, number, number, number]
}

/**
 * Busca livre de endereço, rua, bairro, cidade ou CEP pelo OpenStreetMap (Nominatim),
 * como a caixa de busca dos mapas comuns. Coordenadas coladas ("-23.31, -51.16") vão direto.
 * Dá preferência à região que está na tela (viewbox), sem se limitar a ela.
 * Pela política de uso do Nominatim, chamar só ao confirmar a busca (não a cada tecla).
 */
export async function buscarLugares(
  texto: string,
  regiao?: { sul: number; oeste: number; norte: number; leste: number },
): Promise<LugarEncontrado[]> {
  const q = texto.trim()
  if (!q) return []
  const coord = q.match(/^\s*(-?\d{1,2}(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:[.,]\d+)?)\s*$/)
  if (coord) {
    const lat = Number(coord[1].replace(',', '.'))
    const lng = Number(coord[2].replace(',', '.'))
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180)
      return [{ lat, lng, titulo: 'Coordenadas', detalhe: `${lat}, ${lng}`, zoom: 18 }]
  }
  const cep = q.replace(/\D/g, '')
  const soCep = /^\d{5}-?\d{3}$/.test(q)
  const params: Record<string, string> = {
    format: 'jsonv2',
    limit: '6',
    countrycodes: 'br',
    addressdetails: '1',
    ...(soCep ? { postalcode: `${cep.slice(0, 5)}-${cep.slice(5)}` } : { q }),
  }
  if (regiao)
    params.viewbox = [regiao.oeste, regiao.norte, regiao.leste, regiao.sul]
      .map((n) => n.toFixed(4))
      .join(',')
  const resp = await fetch(
    `https://nominatim.openstreetmap.org/search?${new URLSearchParams(params)}`,
    { headers: { 'Accept-Language': 'pt-BR' } },
  )
  if (!resp.ok) throw new Error('Serviço de mapas indisponível no momento.')
  const dados = (await resp.json()) as {
    lat: string
    lon: string
    name?: string
    display_name: string
    addresstype?: string
    boundingbox?: string[]
    address?: Record<string, string>
  }[]
  const zoomPorTipo: Record<string, number> = {
    state: 8,
    municipality: 12,
    city: 13,
    town: 14,
    village: 15,
    suburb: 15,
    neighbourhood: 16,
    quarter: 16,
    road: 17,
    postcode: 16,
  }
  return dados.map((d) => {
    const a = d.address || {}
    const cidade = a.city || a.town || a.village || a.municipality || ''
    const rua = [a.road, a.house_number].filter(Boolean).join(', ')
    const titulo = d.name || rua || d.display_name.split(',')[0]
    const detalhe = [rua && rua !== titulo ? rua : '', a.suburb, cidade, a.state]
      .filter(Boolean)
      .join(' · ')
    const bb = d.boundingbox?.map(Number)
    return {
      lat: Number(d.lat),
      lng: Number(d.lon),
      titulo,
      detalhe: detalhe || d.display_name,
      zoom: zoomPorTipo[d.addresstype || ''] ?? 18,
      limites:
        bb && bb.length === 4 && bb.every(Number.isFinite)
          ? (bb as [number, number, number, number])
          : undefined,
    }
  })
}
