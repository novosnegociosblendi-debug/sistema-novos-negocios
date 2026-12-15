import pb from '@/lib/pocketbase/client'
import { listarPaginado } from '@/lib/pocketbase/paginate'
import type { GeoPolygonItem, GeoPolygonInput } from '@/types/terreno-geo'

export async function listarTerrenosGeo(): Promise<GeoPolygonItem[]> {
  try {
    return await listarPaginado<GeoPolygonItem>('terrenos_geo', { sort: '-created' })
  } catch (err) {
    console.warn('Erro ao listar terrenos_geo:', err)
    return []
  }
}

export async function criarTerrenoGeo(data: GeoPolygonInput): Promise<GeoPolygonItem> {
  return pb.collection('terrenos_geo').create<GeoPolygonItem>({
    nome: data.nome || 'Terreno Demarcado',
    descricao: data.descricao || '',
    tipo: data.tipo || 'manual',
    area_m2: typeof data.area_m2 === 'number' ? data.area_m2 : 0,
    perimetro_m: typeof data.perimetro_m === 'number' ? data.perimetro_m : 0,
    cor: data.cor || '#10b981',
    centro_lat: typeof data.centro_lat === 'number' ? data.centro_lat : null,
    centro_lng: typeof data.centro_lng === 'number' ? data.centro_lng : null,
    geojson: data.geojson,
    terreno_id: data.terreno_id || '',
    arquivo_origem: data.arquivo_origem || '',
  })
}

export async function criarLoteTerrenosGeo(
  itens: GeoPolygonInput[],
): Promise<{ successful: number; failed: number }> {
  let successful = 0
  let failed = 0

  for (const item of itens) {
    try {
      await pb.collection('terrenos_geo').create<GeoPolygonItem>({
        nome: item.nome || 'Área KMZ',
        descricao: item.descricao || '',
        tipo: item.tipo || 'kmz',
        area_m2: typeof item.area_m2 === 'number' ? item.area_m2 : 0,
        perimetro_m: typeof item.perimetro_m === 'number' ? item.perimetro_m : 0,
        cor: item.cor || '#10b981',
        centro_lat: typeof item.centro_lat === 'number' ? item.centro_lat : null,
        centro_lng: typeof item.centro_lng === 'number' ? item.centro_lng : null,
        geojson: item.geojson,
        terreno_id: item.terreno_id || '',
        arquivo_origem: item.arquivo_origem || '',
      })
      successful++
    } catch (e) {
      console.error('Erro ao salvar polígono:', e)
      failed++
    }
  }

  return { successful, failed }
}

export async function atualizarTerrenoGeo(
  id: string,
  data: Partial<GeoPolygonInput>,
): Promise<GeoPolygonItem> {
  return pb.collection('terrenos_geo').update<GeoPolygonItem>(id, data)
}

export async function excluirTerrenoGeo(id: string): Promise<boolean> {
  try {
    await pb.collection('terrenos_geo').delete(id)
    return true
  } catch (e) {
    console.error('Erro ao excluir terreno_geo:', e)
    return false
  }
}

export function observarTerrenosGeo(onChange: () => void): () => void {
  let unsubscribeFn: (() => Promise<void>) | undefined
  let cancelled = false
  let retryTimeout: ReturnType<typeof setTimeout> | undefined

  const connect = (attempt = 0) => {
    if (cancelled) return
    pb.collection('terrenos_geo')
      .subscribe('*', () => {
        onChange()
      })
      .then((unsub) => {
        if (cancelled) {
          unsub().catch(() => {})
        } else {
          unsubscribeFn = unsub
        }
      })
      .catch((err) => {
        if (cancelled) return
        const delay = Math.min(1000 * Math.pow(2, attempt), 10000)
        console.warn('[observarTerrenosGeo] Erro no realtime, retentando em ' + delay + 'ms:', err)
        retryTimeout = setTimeout(() => connect(attempt + 1), delay)
      })
  }

  connect()

  return () => {
    cancelled = true
    if (retryTimeout) clearTimeout(retryTimeout)
    if (unsubscribeFn) {
      unsubscribeFn().catch(() => {})
    } else {
      pb.collection('terrenos_geo')
        .unsubscribe('*')
        .catch(() => {})
    }
  }
}
