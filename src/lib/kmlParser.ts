// Helper functions to calculate spherical polygon area and parse KML/KMZ files into GeoJSON

export interface LatLng {
  lat: number
  lng: number
}

const EARTH_RADIUS = 6378137 // meters (WGS84)

/**
 * Calculates polygon area in square meters using spherical excess formula (Haversine/Spherical)
 */
export function calculatePolygonArea(latLngs: LatLng[]): number {
  if (!latLngs || latLngs.length < 3) return 0

  let area = 0
  const points = [...latLngs]
  // ensure closed
  const first = points[0]
  const last = points[points.length - 1]
  if (first.lat !== last.lat || first.lng !== last.lng) {
    points.push(first)
  }

  const rad = Math.PI / 180
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i]
    const p2 = points[i + 1]
    const p1Lat = p1.lat * rad
    const p2Lat = p2.lat * rad
    const p1Lng = p1.lng * rad
    const p2Lng = p2.lng * rad
    area += (p2Lng - p1Lng) * (2 + Math.sin(p1Lat) + Math.sin(p2Lat))
  }

  area = (Math.abs(area) * EARTH_RADIUS * EARTH_RADIUS) / 2
  return Math.round(area * 100) / 100
}

/**
 * Calculates perimeter in meters
 */
export function calculatePerimeter(latLngs: LatLng[]): number {
  if (!latLngs || latLngs.length < 2) return 0
  let total = 0
  const rad = Math.PI / 180

  for (let i = 0; i < latLngs.length; i++) {
    const nextIdx = (i + 1) % latLngs.length
    const p1 = latLngs[i]
    const p2 = latLngs[nextIdx]

    const dLat = (p2.lat - p1.lat) * rad
    const dLng = (p2.lng - p1.lng) * rad
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(p1.lat * rad) * Math.cos(p2.lat * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    total += EARTH_RADIUS * c
  }

  return Math.round(total * 100) / 100
}

export function calculateCenter(latLngs: LatLng[]): { lat: number; lng: number } {
  if (!latLngs.length) return { lat: -23.3045, lng: -51.1696 }
  let sumLat = 0
  let sumLng = 0
  for (const pt of latLngs) {
    sumLat += pt.lat
    sumLng += pt.lng
  }
  return {
    lat: sumLat / latLngs.length,
    lng: sumLng / latLngs.length,
  }
}

export interface ParsedPolygon {
  name: string
  description?: string
  coordinates: [number, number][] // [lng, lat]
  latLngs: LatLng[]
  areaM2: number
  perimeterM: number
  center: LatLng
  color?: string
}

function parseKmlCoordinates(coordText: string): [number, number][] {
  const result: [number, number][] = []
  const clean = coordText.trim().replace(/\s+/g, ' ')
  const tuples = clean.split(' ')

  for (const tuple of tuples) {
    const parts = tuple.split(',')
    if (parts.length >= 2) {
      const lng = parseFloat(parts[0])
      const lat = parseFloat(parts[1])
      if (!isNaN(lng) && !isNaN(lat)) {
        result.push([lng, lat])
      }
    }
  }
  return result
}

export function parseKmlString(kmlString: string): ParsedPolygon[] {
  const parser = new DOMParser()
  const xml = parser.parseFromString(kmlString, 'text/xml')
  const placemarks = xml.querySelectorAll('Placemark')
  const results: ParsedPolygon[] = []

  // Color palette for visual differentiation
  const defaultColors = [
    '#10b981', // emerald
    '#06b6d4', // cyan
    '#f59e0b', // amber
    '#8b5cf6', // purple
    '#ec4899', // pink
    '#3b82f6', // blue
    '#14b8a6', // teal
    '#f97316', // orange
  ]

  let colorIdx = 0

  placemarks.forEach((pm, index) => {
    const name = pm.querySelector('name')?.textContent?.trim() || `Terreno KMZ #${index + 1}`
    const description = pm.querySelector('description')?.textContent?.trim() || ''

    // Look for Polygon coordinates first
    let coordText = ''
    const outerBoundary = pm.querySelector('outerBoundaryIs coordinates')
    if (outerBoundary?.textContent) {
      coordText = outerBoundary.textContent
    } else {
      const polygonCoords = pm.querySelector('Polygon coordinates')
      if (polygonCoords?.textContent) {
        coordText = polygonCoords.textContent
      } else {
        const anyCoords = pm.querySelector('coordinates')
        if (anyCoords?.textContent) {
          coordText = anyCoords.textContent
        }
      }
    }

    if (!coordText) return

    const coords = parseKmlCoordinates(coordText)
    if (coords.length < 3) return

    const latLngs: LatLng[] = coords.map(([lng, lat]) => ({ lat, lng }))
    const areaM2 = calculatePolygonArea(latLngs)
    const perimeterM = calculatePerimeter(latLngs)
    const center = calculateCenter(latLngs)
    const color = defaultColors[colorIdx % defaultColors.length]
    colorIdx++

    results.push({
      name,
      description,
      coordinates: coords,
      latLngs,
      areaM2,
      perimeterM,
      center,
      color,
    })
  })

  return results
}

declare global {
  interface Window {
    JSZip?: any
  }
}

export async function parseKmzOrKmlFile(file: File): Promise<ParsedPolygon[]> {
  const fileName = file.name.toLowerCase()

  if (fileName.endsWith('.kml')) {
    const text = await file.text()
    return parseKmlString(text)
  }

  if (fileName.endsWith('.kmz')) {
    // If JSZip is not on window, attempt to load it dynamically
    let JSZip = window.JSZip
    if (!JSZip) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement('script')
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'
        script.onload = () => {
          JSZip = window.JSZip
          resolve()
        }
        script.onerror = () =>
          reject(new Error('Falha ao carregar biblioteca JSZip para descompactar KMZ'))
        document.head.appendChild(script)
      })
    }

    if (!JSZip) {
      throw new Error('JSZip indisponível no navegador')
    }

    const zip = new JSZip()
    const arrayBuffer = await file.arrayBuffer()
    const loadedZip = await zip.loadAsync(arrayBuffer)

    // Find the main .kml file inside
    let kmlContent = ''
    for (const relativePath in loadedZip.files) {
      if (relativePath.toLowerCase().endsWith('.kml') && !loadedZip.files[relativePath].dir) {
        kmlContent = await loadedZip.files[relativePath].async('string')
        break
      }
    }

    if (!kmlContent) {
      throw new Error('Nenhum arquivo KML válido encontrado dentro do pacote KMZ')
    }

    return parseKmlString(kmlContent)
  }

  throw new Error('Formato de arquivo não suportado. Envie um arquivo .kmz ou .kml.')
}
