export interface GeoPolygonItem {
  id: string
  nome: string
  descricao?: string
  tipo: 'kmz' | 'manual' | 'pipeline'
  area_m2?: number
  perimetro_m?: number
  cor?: string
  centro_lat?: number
  centro_lng?: number
  geojson: Record<string, any>
  terreno_id?: string
  arquivo_origem?: string
  created?: string
  updated?: string
}

export type GeoPolygonInput = Omit<GeoPolygonItem, 'id' | 'created' | 'updated'>
