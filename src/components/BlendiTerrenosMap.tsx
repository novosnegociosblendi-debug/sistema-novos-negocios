import React, { useEffect, useRef, useState, useId } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Layers,
  Upload,
  PlusCircle,
  X,
  Check,
  Trash2,
  Maximize2,
  Minimize2,
  Compass,
  MapPin,
  Ruler,
  Info,
  Search,
  ExternalLink,
  ChevronRight,
  Eye,
  FileSpreadsheet,
  RefreshCw,
  FolderOpen,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet'
import { useToast } from '@/hooks/use-toast'
import type { GeoPolygonItem } from '@/types/terreno-geo'
import type { Terreno } from '@/types/terreno'
import {
  listarTerrenosGeo,
  criarTerrenoGeo,
  criarLoteTerrenosGeo,
  atualizarTerrenoGeo,
  excluirTerrenoGeo,
  observarTerrenosGeo,
} from '@/services/terrenos-geo'
import { listarTerrenos } from '@/services/terrenos'
import { listarEmpreendimentosMercado, localizarTerreno } from '@/services/mercado'
import { moeda, resumirEmpreendimento } from '@/lib/mercado'
import { BuscaLugarMapa } from '@/components/BuscaLugarMapa'
import type { EmpreendimentoMercado } from '@/types/mercado'
import {
  parseKmzOrKmlFile,
  calculatePolygonArea,
  calculatePerimeter,
  calculateCenter,
  type LatLng,
} from '@/lib/kmlParser'

declare global {
  interface Window {
    L: any
  }
}

/** Cor padrão das áreas demarcadas (amarelo) e opções para diferenciar áreas */
export const COR_PADRAO_AREA = '#ffff00'
const CORES_AREA = [
  COR_PADRAO_AREA,
  '#f97316',
  '#ef4444',
  '#ec4899',
  '#8b5cf6',
  '#3b82f6',
  '#06b6d4',
  '#10b981',
  '#ffffff',
]

interface BlendiTerrenosMapProps {
  onSelectPipelineTerreno?: (terreno: Terreno) => void
}

const BASEMAPS = [
  {
    id: 'esri-satellite',
    name: 'Satélite HD (Esri World Imagery)',
    subname: 'Imagens reais de satélite de alta resolução (Estilo Google Earth)',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution:
      'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
    maxZoom: 19,
  },
  {
    id: 'google-hybrid',
    name: 'Satélite Híbrido com Ruas e Cidades',
    subname: 'Satélite com nomes de ruas, avenidas e limites',
    url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    attribution: '&copy; Google Maps',
    maxZoom: 20,
  },
  {
    id: 'carto-dark',
    name: 'Topográfico Noturno (Dark)',
    subname: 'Contraste alto para análise de polígonos',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    maxZoom: 19,
  },
  {
    id: 'osm-streets',
    name: 'Vias e Urbanismo (OpenStreetMap)',
    subname: 'Mapa urbano de logradouros e bairros',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
]

export default function BlendiTerrenosMap({ onSelectPipelineTerreno }: BlendiTerrenosMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<any>(null)
  const tileLayerRef = useRef<any>(null)
  const polygonLayersGroupRef = useRef<any>(null)
  const drawLayerGroupRef = useRef<any>(null)
  const concorrentesGroupRef = useRef<any>(null)
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const demarcarId = params.get('demarcar')
  const [demarcarIniciado, setDemarcarIniciado] = useState(false)
  const [salvandoCor, setSalvandoCor] = useState(false)
  const [concorrentes, setConcorrentes] = useState<EmpreendimentoMercado[]>([])
  const [mostrarConcorrentes, setMostrarConcorrentes] = useState<boolean>(true)

  const { toast } = useToast()

  const [polygons, setPolygons] = useState<GeoPolygonItem[]>([])
  const [pipelineTerrenos, setPipelineTerrenos] = useState<Terreno[]>([])
  const [selectedPolygon, setSelectedPolygon] = useState<GeoPolygonItem | null>(null)
  const [activeBasemap, setActiveBasemap] = useState<string>('esri-satellite')
  const [loading, setLoading] = useState<boolean>(true)
  const [uploadingKmz, setUploadingKmz] = useState<boolean>(false)
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true)
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false)

  // Drawing mode states
  const [isDrawing, setIsDrawing] = useState<boolean>(false)
  const [currentVertices, setCurrentVertices] = useState<LatLng[]>([])
  const [drawArea, setDrawArea] = useState<number>(0)
  const [drawPerimeter, setDrawPerimeter] = useState<number>(0)

  // Save polygon modal dialog
  const [saveModalOpen, setSaveModalOpen] = useState<boolean>(false)
  const [newPolygonName, setNewPolygonName] = useState<string>('')
  const [newPolygonDesc, setNewPolygonDesc] = useState<string>('')
  const [newPolygonColor, setNewPolygonColor] = useState<string>(COR_PADRAO_AREA)
  const [associatedPipelineId, setAssociatedPipelineId] = useState<string>('')
  const [savingDraw, setSavingDraw] = useState<boolean>(false)

  const fileInputRef = useRef<HTMLInputElement>(null)

  // Format numbers nicely
  const formatArea = (m2?: number) => {
    if (!m2 || m2 <= 0) return '0 m²'
    if (m2 >= 10000) {
      const ha = m2 / 10000
      return `${ha.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ha (${m2.toLocaleString('pt-BR')} m²)`
    }
    return `${m2.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m²`
  }

  const formatPerimeter = (m?: number) => {
    if (!m || m <= 0) return '0 m'
    if (m >= 1000) {
      const km = m / 1000
      return `${km.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km`
    }
    return `${m.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m`
  }

  // Load Initial Data
  useEffect(() => {
    let unmounted = false

    const loadAll = async () => {
      setLoading(true)
      try {
        const [geoItems, pipItems] = await Promise.all([listarTerrenosGeo(), listarTerrenos()])
        if (!unmounted) {
          setPolygons(geoItems)
          setPipelineTerrenos(pipItems)
        }
      } catch (err) {
        console.error('Erro ao carregar dados geográficos:', err)
      } finally {
        if (!unmounted) setLoading(false)
      }
    }

    loadAll()
    // Concorrentes da Inteligência de Mercado (pins); falha aqui não impede o mapa
    listarEmpreendimentosMercado()
      .then((l) => !unmounted && setConcorrentes(l))
      .catch((err) => console.warn('Inteligência de Mercado indisponível no mapa:', err))

    // Realtime observer
    const unsub = observarTerrenosGeo(async () => {
      const items = await listarTerrenosGeo()
      if (!unmounted) setPolygons(items)
    })

    return () => {
      unmounted = true
      unsub()
    }
  }, [])

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return

    const L = window.L
    if (!L) {
      console.error('Leaflet global (window.L) não foi carregado.')
      return
    }

    // Default center in Paraná / Londrina / Curitiba region
    const defaultCenter = [-23.3045, -51.1696] // Londrina / PR
    const defaultZoom = 13

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: defaultCenter,
        zoom: defaultZoom,
        zoomControl: false,
        attributionControl: true,
      })

      // Add custom positioned controls
      L.control.zoom({ position: 'bottomright' }).addTo(map)

      // Layer groups
      const polyGroup = L.featureGroup().addTo(map)
      const drawGroup = L.featureGroup().addTo(map)

      polygonLayersGroupRef.current = polyGroup
      concorrentesGroupRef.current = L.featureGroup().addTo(map)
      drawLayerGroupRef.current = drawGroup
      mapInstanceRef.current = map

      // Initial base layer (Esri Satellite)
      const base = BASEMAPS[0]
      const tileLayer = L.tileLayer(base.url, {
        maxZoom: base.maxZoom,
        attribution: base.attribution,
        subdomains: ['a', 'b', 'c', 'd'],
      }).addTo(map)
      tileLayerRef.current = tileLayer

      // Map click handler for drawing
      map.on('click', (e: any) => {
        // Will be intercepted by isDrawing ref if drawing is active
      })
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
      }
    }
  }, [])

  // Vindo do cadastro/card do terreno (?demarcar=<id>): mostra a área já demarcada
  // ou abre o modo de demarcação centralizado no endereço do terreno
  useEffect(() => {
    if (!demarcarId || demarcarIniciado || loading || !mapInstanceRef.current) return
    setDemarcarIniciado(true)
    const existente = polygons.find((pg) => pg.terreno_id === demarcarId)
    if (existente) {
      setSelectedPolygon(existente)
      zoomToPolygon(existente)
      toast({ title: 'Este terreno já tem área demarcada', description: existente.nome })
      return
    }
    const t = pipelineTerrenos.find((x) => x.id === demarcarId)
    startDrawing()
    if (t) {
      localizarTerreno({ id: t.id, endereco: t.endereco, cidade: t.cidade }).then((loc) => {
        if (loc && mapInstanceRef.current) mapInstanceRef.current.setView([loc.lat, loc.lng], 17)
      })
      toast({
        title: `Demarque a área de "${t.titulo}"`,
        description:
          'Clique nos cantos do terreno no mapa. Se ele já estiver demarcado, clique na área e use "Usar esta área".',
      })
    }
  }, [demarcarId, demarcarIniciado, loading, polygons, pipelineTerrenos]) // eslint-disable-line react-hooks/exhaustive-deps

  // Terreno novo sendo demarcado (veio do cadastro / card) e ainda sem área própria
  const terrenoDemarcando = demarcarId
    ? pipelineTerrenos.find((t) => t.id === demarcarId)
    : undefined
  const demarcandoSemArea =
    Boolean(terrenoDemarcando) && !polygons.some((pg) => pg.terreno_id === demarcarId)
  const [copiandoArea, setCopiandoArea] = useState(false)

  /** "Usar esta área": copia o desenho de uma área existente para o terreno novo */
  const usarAreaExistente = async (origem: GeoPolygonItem) => {
    if (!terrenoDemarcando) return
    setCopiandoArea(true)
    try {
      const copia = await criarTerrenoGeo({
        nome: terrenoDemarcando.titulo || origem.nome,
        descricao: `Mesma área de "${origem.nome}" (copiada em ${new Date().toLocaleDateString('pt-BR')})`,
        tipo: 'manual',
        area_m2: origem.area_m2,
        perimetro_m: origem.perimetro_m,
        cor: COR_PADRAO_AREA,
        centro_lat: origem.centro_lat,
        centro_lng: origem.centro_lng,
        geojson: origem.geojson,
        terreno_id: terrenoDemarcando.id,
        arquivo_origem: `Cópia de ${origem.nome}`,
      })
      setPolygons((lista) => [copia, ...lista])
      cancelDrawing()
      setSelectedPolygon(copia)
      toast({
        title: 'Área vinculada ao terreno',
        description: `"${terrenoDemarcando.titulo}" agora usa o mesmo desenho de "${origem.nome}". A área antiga continua como estava.`,
      })
    } catch (err: any) {
      toast({ title: 'Erro ao usar a área', description: err?.message, variant: 'destructive' })
    } finally {
      setCopiandoArea(false)
    }
  }

  const trocarCorArea = async (cor: string) => {
    if (!selectedPolygon) return
    setSalvandoCor(true)
    try {
      const atualizado = await atualizarTerrenoGeo(selectedPolygon.id, { cor })
      setPolygons((lista) => lista.map((pg) => (pg.id === atualizado.id ? { ...pg, cor } : pg)))
      setSelectedPolygon({ ...selectedPolygon, cor })
    } catch (err: any) {
      toast({ title: 'Erro ao trocar a cor', description: err?.message, variant: 'destructive' })
    } finally {
      setSalvandoCor(false)
    }
  }

  // Pins dos empreendimentos concorrentes (Inteligência de Mercado): ícone de prédio,
  // resumo ao passar o mouse e, no clique, atalho para abrir o cadastro
  useEffect(() => {
    const L = window.L
    const grupo = concorrentesGroupRef.current
    if (!L || !grupo) return
    grupo.clearLayers()
    if (!mostrarConcorrentes) return
    const esc = (t: unknown) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
    const dataBR = (v?: string) => {
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || '')
      return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
    }
    const predio =
      '<svg width="34" height="42" viewBox="0 0 34 42" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.45))">' +
      '<path d="M17 41C17 41 32 26.5 32 16A15 15 0 0 0 2 16C2 26.5 17 41 17 41Z" fill="#0072ce" stroke="#fff" stroke-width="2"/>' +
      '<rect x="10" y="7" width="14" height="18" rx="1" fill="#fff"/>' +
      '<g fill="#0072ce"><rect x="12.5" y="9.5" width="3" height="3"/><rect x="18.5" y="9.5" width="3" height="3"/>' +
      '<rect x="12.5" y="14.5" width="3" height="3"/><rect x="18.5" y="14.5" width="3" height="3"/>' +
      '<rect x="15.5" y="20" width="3" height="5"/></g></svg>'
    const icone = L.divIcon({
      className: '',
      html: predio,
      iconSize: [34, 42],
      iconAnchor: [17, 41],
      popupAnchor: [0, -38],
      tooltipAnchor: [0, -38],
    })
    const linha = (k: string, v: string) =>
      `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:#64748b">${esc(k)}</span><strong>${esc(v)}</strong></div>`
    for (const e of concorrentes) {
      if (typeof e.latitude !== 'number' || typeof e.longitude !== 'number') continue
      const r = resumirEmpreendimento(e)
      const tipologias = [
        ...new Set((e.tabela_vendas || []).map((l) => l.tipologia?.trim()).filter(Boolean)),
      ]
      const valor =
        r.precoMin === null
          ? ''
          : r.precoMin === r.precoMax
            ? moeda(r.precoMin)
            : `${moeda(r.precoMin)} a ${moeda(r.precoMax)}`
      const resumo = [
        ['Unidades', e.total_unidades != null ? String(e.total_unidades) : ''],
        ['Tipologia', tipologias.slice(0, 3).join(', ') + (tipologias.length > 3 ? '…' : '')],
        ['Valor de venda', valor],
        ['Lançamento', dataBR(e.lancamento)],
        ['Previsão de entrega', dataBR(e.entrega)],
      ]
        .filter(([, v]) => v)
        .map(([k, v]) => linha(k, v))
        .join('')
      const titulo = `<div style="font-size:11px;font-weight:700;color:#0072ce;text-transform:uppercase;letter-spacing:.04em">Concorrente</div><div style="font-size:14px;font-weight:700;margin:2px 0 6px">${esc(e.nome)}</div>`
      const detalhes = [
        ['Construtora', e.construtora || ''],
        ['Local', [e.bairro, e.cidade].filter(Boolean).join(' · ')],
        ['Status', [e.status, e.padrao].filter(Boolean).join(' · ')],
        ['Ticket médio', r.ticketMedio !== null ? moeda(r.ticketMedio) : ''],
        ['R$/m² médio', r.m2Medio !== null ? moeda(r.m2Medio) : ''],
        ['Tabela de', dataBR(e.data_tabela)],
      ]
        .filter(([, v]) => v)
        .map(([k, v]) => linha(k, v))
        .join('')
      const link = `/inteligencia-mercado?abrir=${encodeURIComponent(e.id)}`
      const marcador = L.marker([e.latitude, e.longitude], { icon: icone })
        .bindTooltip(
          `<div style="font-size:12px;min-width:220px;color:#3c3c3b">${titulo}${resumo || '<span style="color:#64748b">Sem dados da tabela de vendas</span>'}<div style="margin-top:6px;font-size:11px;color:#64748b">Clique para mais detalhes</div></div>`,
          { direction: 'top', opacity: 1, className: 'leaflet-custom-tooltip' },
        )
        .bindPopup(
          `<div style="font-size:12px;min-width:240px;color:#3c3c3b">${titulo}${resumo}${detalhes ? `<div style="border-top:1px solid #e3e6eb;margin:6px 0"></div>${detalhes}` : ''}<a href="${link}" data-abrir-mercado="${esc(e.id)}" style="display:block;margin-top:10px;padding:7px 10px;border-radius:8px;background:#0a6821;color:#fff;font-weight:600;text-align:center;text-decoration:none">Abrir na Inteligência de Mercado →</a></div>`,
        )
      marcador.on('popupopen', (ev: any) => {
        marcador.closeTooltip()
        const a = ev.popup.getElement()?.querySelector('a[data-abrir-mercado]')
        a?.addEventListener('click', (clique: MouseEvent) => {
          clique.preventDefault()
          navigate(link)
        })
      })
      marcador.addTo(grupo)
    }
  }, [concorrentes, mostrarConcorrentes, navigate])

  // Switch Tile Basemap
  useEffect(() => {
    if (!mapInstanceRef.current || !window.L) return
    const L = window.L
    const map = mapInstanceRef.current

    const basemapConfig = BASEMAPS.find((b) => b.id === activeBasemap) || BASEMAPS[0]

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current)
    }

    const newLayer = L.tileLayer(basemapConfig.url, {
      maxZoom: basemapConfig.maxZoom,
      attribution: basemapConfig.attribution,
      subdomains: ['a', 'b', 'c', 'd'],
    }).addTo(map)

    tileLayerRef.current = newLayer
  }, [activeBasemap])

  // Render Polygons on Map
  useEffect(() => {
    if (!mapInstanceRef.current || !polygonLayersGroupRef.current || !window.L) return
    const L = window.L
    const polyGroup = polygonLayersGroupRef.current
    polyGroup.clearLayers()

    if (polygons.length === 0) return

    polygons.forEach((item) => {
      try {
        const color = item.cor || COR_PADRAO_AREA
        let geoData = item.geojson

        // Create Leaflet GeoJSON layer
        const layer = L.geoJSON(geoData, {
          style: {
            color: color,
            weight: 3,
            opacity: 0.9,
            fillColor: color,
            fillOpacity: 0.28,
          },
          onEachFeature: (feature: any, featureLayer: any) => {
            // Click to select
            featureLayer.on('click', (e: any) => {
              L.DomEvent.stopPropagation(e)
              setSelectedPolygon(item)
            })

            // Hover tooltip
            const tooltipHtml = `
              <div class="px-2 py-1 text-xs font-semibold text-slate-900 leading-tight">
                <div class="font-bold flex items-center gap-1.5">
                  <span class="inline-block size-2 rounded-full" style="background-color: ${color}"></span>
                  ${item.nome}
                </div>
                <div class="text-[11px] text-slate-600 mt-0.5">${formatArea(item.area_m2)}</div>
              </div>
            `
            featureLayer.bindTooltip(tooltipHtml, {
              sticky: true,
              direction: 'top',
              className:
                'leaflet-custom-tooltip shadow-lg border rounded-md bg-white/95 backdrop-blur',
            })
          },
        })

        // Also add a center marker or badge label
        if (item.centro_lat && item.centro_lng) {
          const customIcon = L.divIcon({
            className: 'custom-poly-label',
            html: `
              <div class="transform -translate-x-1/2 -translate-y-1/2 bg-slate-900/85 hover:bg-slate-950 text-white text-[11px] font-semibold px-2 py-0.5 rounded-full border border-white/40 shadow-md backdrop-blur whitespace-nowrap flex items-center gap-1 cursor-pointer transition-all hover:scale-105">
                <span class="size-1.5 rounded-full" style="background-color: ${color}"></span>
                ${item.nome}
              </div>
            `,
            iconSize: [0, 0],
          })

          const marker = L.marker([item.centro_lat, item.centro_lng], { icon: customIcon })
          marker.on('click', (e: any) => {
            L.DomEvent.stopPropagation(e)
            setSelectedPolygon(item)
          })
          marker.addTo(polyGroup)
        }

        layer.addTo(polyGroup)
      } catch (e) {
        console.warn('Erro ao renderizar polígono no mapa:', item.nome, e)
      }
    })

    // If first load and has polygons, fit bounds
    if (polygons.length > 0 && polyGroup.getBounds().isValid()) {
      mapInstanceRef.current.fitBounds(polyGroup.getBounds(), {
        padding: [50, 50],
        maxZoom: 16,
      })
    }
  }, [polygons])

  // Handle Drawing Mode Interactive Clicking
  useEffect(() => {
    if (!mapInstanceRef.current || !drawLayerGroupRef.current || !window.L) return
    const L = window.L
    const map = mapInstanceRef.current
    const drawGroup = drawLayerGroupRef.current

    if (!isDrawing) {
      drawGroup.clearLayers()
      return
    }

    // Update draw layer preview
    drawGroup.clearLayers()

    if (currentVertices.length > 0) {
      const latLngArray = currentVertices.map((v) => [v.lat, v.lng])

      // Render vertices points
      currentVertices.forEach((v, index) => {
        const isFirst = index === 0
        const marker = L.circleMarker([v.lat, v.lng], {
          radius: isFirst ? 7 : 5,
          color: '#ffffff',
          weight: 2,
          fillColor: isFirst ? '#22c55e' : '#f59e0b',
          fillOpacity: 1,
        })
        if (isFirst && currentVertices.length >= 3) {
          marker.bindTooltip('Clique para fechar o polígono', { permanent: true, direction: 'top' })
          marker.on('click', (e: any) => {
            L.DomEvent.stopPropagation(e)
            finishDrawing()
          })
        }
        marker.addTo(drawGroup)
      })

      // Render polyline / partial polygon
      if (currentVertices.length === 2) {
        L.polyline(latLngArray, {
          color: '#f59e0b',
          weight: 3,
          dashArray: '5, 5',
        }).addTo(drawGroup)
      } else if (currentVertices.length >= 3) {
        L.polygon(latLngArray, {
          color: '#f59e0b',
          weight: 3,
          fillColor: '#f59e0b',
          fillOpacity: 0.35,
          dashArray: '4, 4',
        }).addTo(drawGroup)
      }
    }

    // Click handler for adding vertices
    const handleMapClick = (e: any) => {
      const newPt: LatLng = { lat: e.latlng.lat, lng: e.latlng.lng }
      setCurrentVertices((prev) => {
        const next = [...prev, newPt]
        if (next.length >= 3) {
          setDrawArea(calculatePolygonArea(next))
          setDrawPerimeter(calculatePerimeter(next))
        } else if (next.length >= 2) {
          setDrawPerimeter(calculatePerimeter(next))
        }
        return next
      })
    }

    map.on('click', handleMapClick)

    return () => {
      map.off('click', handleMapClick)
    }
  }, [isDrawing, currentVertices])

  const startDrawing = () => {
    setIsDrawing(true)
    setCurrentVertices([])
    setDrawArea(0)
    setDrawPerimeter(0)
    setSelectedPolygon(null)
    toast({
      title: 'Modo de Demarcação Ativado',
      description:
        'Clique no mapa nos pontos do terreno para marcar os vértices. Com 3 ou mais pontos, conclua para salvar.',
    })
  }

  const cancelDrawing = () => {
    setIsDrawing(false)
    setCurrentVertices([])
    setDrawArea(0)
    setDrawPerimeter(0)
    if (drawLayerGroupRef.current) {
      drawLayerGroupRef.current.clearLayers()
    }
  }

  const undoLastVertex = () => {
    if (currentVertices.length <= 1) {
      cancelDrawing()
      return
    }
    const next = currentVertices.slice(0, -1)
    setCurrentVertices(next)
    setDrawArea(next.length >= 3 ? calculatePolygonArea(next) : 0)
    setDrawPerimeter(next.length >= 2 ? calculatePerimeter(next) : 0)
  }

  const finishDrawing = () => {
    if (currentVertices.length < 3) {
      toast({
        title: 'Polígono incompleto',
        description: 'É necessário marcar ao menos 3 pontos no mapa para formar um polígono.',
        variant: 'destructive',
      })
      return
    }

    const area = calculatePolygonArea(currentVertices)
    const perim = calculatePerimeter(currentVertices)
    setDrawArea(area)
    setDrawPerimeter(perim)

    // Pre-fill modal (vindo do cadastro do terreno: já vem com nome e vínculo)
    const vinculado = demarcarId ? pipelineTerrenos.find((t) => t.id === demarcarId) : undefined
    setNewPolygonName(vinculado?.titulo || `Nova Área Demarcada #${polygons.length + 1}`)
    setNewPolygonDesc(
      `Área demarcada manualmente via satélite em ${new Date().toLocaleDateString('pt-BR')}`,
    )
    setNewPolygonColor(COR_PADRAO_AREA)
    setAssociatedPipelineId(vinculado?.id || '')
    setSaveModalOpen(true)
  }

  const handleSaveDrawnPolygon = async () => {
    if (!newPolygonName.trim()) {
      toast({
        title: 'Nome obrigatório',
        description: 'Informe um nome ou identificador para este terreno.',
        variant: 'destructive',
      })
      return
    }

    setSavingDraw(true)
    try {
      // Build coordinates in GeoJSON format: [ [ [lng, lat], ... , [lng, lat] ] ]
      const closedVertices = [...currentVertices]
      const first = closedVertices[0]
      const last = closedVertices[closedVertices.length - 1]
      if (first.lat !== last.lat || first.lng !== last.lng) {
        closedVertices.push(first)
      }

      const geoJsonCoords = closedVertices.map((v) => [v.lng, v.lat])
      const center = calculateCenter(currentVertices)

      const geojsonFeature: Record<string, any> = {
        type: 'Feature',
        properties: {
          name: newPolygonName.trim(),
          description: newPolygonDesc.trim(),
        },
        geometry: {
          type: 'Polygon',
          coordinates: [geoJsonCoords],
        },
      }

      const created = await criarTerrenoGeo({
        nome: newPolygonName.trim(),
        descricao: newPolygonDesc.trim(),
        tipo: 'manual',
        area_m2: drawArea,
        perimetro_m: drawPerimeter,
        cor: newPolygonColor,
        centro_lat: center.lat,
        centro_lng: center.lng,
        geojson: geojsonFeature,
        terreno_id: associatedPipelineId || undefined,
        arquivo_origem: 'Desenho manual no mapa',
      })

      setPolygons((prev) => [created, ...prev])
      setSelectedPolygon(created)
      setSaveModalOpen(false)
      cancelDrawing()

      toast({
        title: 'Terreno Demarcado e Salvo com Sucesso!',
        description: `O polígono "${created.nome}" com ${formatArea(created.area_m2)} foi registrado no banco de dados.`,
      })
    } catch (err: any) {
      console.error('Erro ao salvar terreno desenhado:', err)
      toast({
        title: 'Erro ao salvar demarcação',
        description: err.message || 'Ocorreu um erro ao gravar o terreno.',
        variant: 'destructive',
      })
    } finally {
      setSavingDraw(false)
    }
  }

  // Handle KMZ / KML Upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadingKmz(true)
    try {
      const parsedList = await parseKmzOrKmlFile(file)

      if (!parsedList || parsedList.length === 0) {
        throw new Error('Nenhum polígono ou área demarcada foi encontrado dentro do arquivo KMZ.')
      }

      const itemsToCreate = parsedList.map((p) => {
        // Close coords if needed
        const coords = [...p.coordinates]
        const first = coords[0]
        const last = coords[coords.length - 1]
        if (first[0] !== last[0] || first[1] !== last[1]) {
          coords.push(first)
        }

        const geojsonFeature: Record<string, any> = {
          type: 'Feature',
          properties: {
            name: p.name,
            description: p.description || '',
          },
          geometry: {
            type: 'Polygon',
            coordinates: [coords],
          },
        }

        return {
          nome: p.name,
          descricao: p.description || `Importado de ${file.name}`,
          tipo: 'kmz' as const,
          area_m2: p.areaM2,
          perimetro_m: p.perimeterM,
          cor: COR_PADRAO_AREA,
          centro_lat: p.center.lat,
          centro_lng: p.center.lng,
          geojson: geojsonFeature,
          arquivo_origem: file.name,
        }
      })

      const { successful, failed } = await criarLoteTerrenosGeo(itemsToCreate)

      // Reload list
      const freshList = await listarTerrenosGeo()
      setPolygons(freshList)

      if (freshList.length > 0 && mapInstanceRef.current && polygonLayersGroupRef.current) {
        setTimeout(() => {
          if (polygonLayersGroupRef.current.getBounds().isValid()) {
            mapInstanceRef.current.fitBounds(polygonLayersGroupRef.current.getBounds(), {
              padding: [60, 60],
              maxZoom: 16,
            })
          }
        }, 200)
      }

      toast({
        title: 'KMZ Importado com Sucesso!',
        description: `${successful} ${successful === 1 ? 'polígono demarcado' : 'polígonos demarcados'} foram salvos e exibidos no mapa de satélite.${failed > 0 ? ` (${failed} falharam)` : ''}`,
      })
    } catch (err: any) {
      console.error('Erro no upload do KMZ:', err)
      toast({
        title: 'Falha ao processar arquivo KMZ',
        description:
          err.message || 'Verifique se o arquivo KMZ é válido e contém coordenadas de polígonos.',
        variant: 'destructive',
      })
    } finally {
      setUploadingKmz(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  // Delete Polygon
  const handleDeletePolygon = async (id: string, nome: string) => {
    if (!confirm(`Tem certeza que deseja excluir o terreno demarcado "${nome}"?`)) return

    const ok = await excluirTerrenoGeo(id)
    if (ok) {
      setPolygons((prev) => prev.filter((p) => p.id !== id))
      if (selectedPolygon?.id === id) setSelectedPolygon(null)
      toast({
        title: 'Terreno excluído',
        description: `O polígono "${nome}" foi removido do mapa.`,
      })
    } else {
      toast({
        title: 'Erro ao excluir',
        description: 'Não foi possível remover o terreno do banco de dados.',
        variant: 'destructive',
      })
    }
  }

  // Zoom to polygon
  const zoomToPolygon = (poly: GeoPolygonItem) => {
    if (!mapInstanceRef.current || !window.L) return
    const L = window.L
    try {
      const tempLayer = L.geoJSON(poly.geojson)
      if (tempLayer.getBounds().isValid()) {
        mapInstanceRef.current.fitBounds(tempLayer.getBounds(), {
          padding: [80, 80],
          maxZoom: 17,
        })
      } else if (poly.centro_lat && poly.centro_lng) {
        mapInstanceRef.current.setView([poly.centro_lat, poly.centro_lng], 16)
      }
      setSelectedPolygon(poly)
    } catch (e) {
      console.warn('Erro ao focar polígono:', e)
    }
  }

  // Filtered polygons for list search
  const filteredPolygons = polygons.filter((p) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase()
    return (
      p.nome.toLowerCase().includes(q) ||
      (p.descricao && p.descricao.toLowerCase().includes(q)) ||
      (p.arquivo_origem && p.arquivo_origem.toLowerCase().includes(q))
    )
  })

  return (
    <div className="relative h-[calc(100vh-80px)] w-full overflow-hidden bg-slate-950 font-sans">
      {/* MAP CANVAS */}
      <div ref={mapContainerRef} className="absolute inset-0 z-0 h-full w-full bg-slate-950" />

      {/* TOP HEADER CONTROLS BAR (Floating Google Earth Style) */}
      <div className="absolute left-4 right-4 top-4 z-20 flex flex-wrap lg:flex-nowrap items-center justify-between gap-3 pointer-events-none">
        {/* Left Section: Brand & Quick Actions */}
        <div className="flex items-center gap-2 pointer-events-auto bg-slate-900/90 backdrop-blur-md p-1.5 rounded-xl border border-white/10 shadow-2xl">
          <div className="flex items-center gap-2 px-3 py-1 bg-emerald-500/20 text-emerald-300 rounded-lg border border-emerald-500/30">
            <Compass className="size-4 animate-spin-slow text-emerald-400" />
            <span className="text-xs font-bold uppercase tracking-wider">Blendi Terrenos</span>
            <Badge
              variant="outline"
              className="text-[10px] bg-emerald-950/80 text-emerald-300 border-emerald-500/40"
            >
              Satélite HD
            </Badge>
          </div>

          <div className="h-6 w-px bg-white/10 mx-1" />

          {/* UPLOAD KMZ BUTTON */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".kmz,.kml"
            className="hidden"
            onChange={handleFileUpload}
          />
          <Button
            size="sm"
            disabled={uploadingKmz || isDrawing}
            onClick={() => fileInputRef.current?.click()}
            className="bg-emerald-500 hover:bg-emerald-600 text-emerald-950 font-semibold shadow-lg shadow-emerald-500/20 text-xs h-8 gap-1.5"
          >
            {uploadingKmz ? (
              <>
                <RefreshCw className="size-3.5 animate-spin" />
                <span>Processando KMZ...</span>
              </>
            ) : (
              <>
                <Upload className="size-3.5" />
                <span>Subir KMZ</span>
              </>
            )}
          </Button>

          {/* DRAW POLYGON BUTTON */}
          {!isDrawing ? (
            <Button
              size="sm"
              variant="outline"
              onClick={startDrawing}
              className="border-white/20 bg-white/5 hover:bg-white/15 text-white text-xs h-8 gap-1.5 font-medium"
            >
              <PlusCircle className="size-3.5 text-amber-400" />
              <span>Marcar Nova Área</span>
            </Button>
          ) : (
            <div className="flex items-center gap-1.5 bg-amber-500/20 border border-amber-500/40 px-2 py-1 rounded-lg">
              <span className="text-xs font-semibold text-amber-300 animate-pulse flex items-center gap-1">
                <span className="size-2 rounded-full bg-amber-400" />
                {currentVertices.length} {currentVertices.length === 1 ? 'ponto' : 'pontos'}
              </span>

              {currentVertices.length >= 2 && (
                <Badge
                  variant="outline"
                  className="text-[10px] bg-amber-950/60 text-amber-200 border-amber-500/30"
                >
                  {formatPerimeter(drawPerimeter)}
                </Badge>
              )}

              {currentVertices.length >= 3 && (
                <Badge
                  variant="outline"
                  className="text-[10px] bg-emerald-950/80 text-emerald-300 border-emerald-500/40"
                >
                  {formatArea(drawArea)}
                </Badge>
              )}

              <Button
                size="sm"
                onClick={finishDrawing}
                disabled={currentVertices.length < 3}
                className="bg-emerald-500 hover:bg-emerald-600 text-emerald-950 h-7 text-xs font-bold px-2.5 gap-1"
              >
                <Check className="size-3" /> Concluir
              </Button>

              <Button
                size="sm"
                variant="ghost"
                onClick={undoLastVertex}
                className="text-slate-300 hover:text-white h-7 px-2 text-xs"
                title="Desfazer último vértice"
              >
                Desfazer
              </Button>

              <Button
                size="sm"
                variant="ghost"
                onClick={cancelDrawing}
                className="text-red-400 hover:text-red-300 hover:bg-red-500/20 h-7 px-2 text-xs"
              >
                <X className="size-3.5" />
              </Button>
            </div>
          )}
        </div>

        {/* Busca de ruas, endereços, cidades e CEP */}
        <div className="order-last flex w-full justify-center lg:order-none lg:w-auto lg:min-w-0 lg:flex-1">
          <BuscaLugarMapa mapa={() => mapInstanceRef.current} />
        </div>

        {/* Right Section: Basemap Selector, Sidebar Toggle, Stats */}
        <div className="flex items-center gap-2 pointer-events-auto bg-slate-900/90 backdrop-blur-md p-1.5 rounded-xl border border-white/10 shadow-2xl">
          {/* BASEMAP DROPDOWN */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="sm"
                variant="outline"
                className="border-white/20 bg-white/5 hover:bg-white/15 text-white text-xs h-8 gap-1.5"
              >
                <Layers className="size-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Camadas de Satélite</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-64 bg-slate-900 border-white/10 text-white p-1"
            >
              <div className="px-2 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-white/10">
                Selecione o Tipo de Mapa
              </div>
              {BASEMAPS.map((bm) => (
                <DropdownMenuItem
                  key={bm.id}
                  onClick={() => setActiveBasemap(bm.id)}
                  className={`flex flex-col items-start px-2 py-2 cursor-pointer rounded-md ${
                    activeBasemap === bm.id
                      ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                      : 'hover:bg-white/10 text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs">{bm.name}</span>
                    {activeBasemap === bm.id && <Check className="size-3.5 text-emerald-400" />}
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5">{bm.subname}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* SIDEBAR TOGGLE */}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setSidebarOpen((v) => !v)}
            className={`border-white/20 text-xs h-8 gap-1.5 ${
              sidebarOpen
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-white/5 text-white hover:bg-white/15'
            }`}
          >
            <FolderOpen className="size-3.5" />
            <span className="hidden md:inline">Terrenos ({polygons.length})</span>
          </Button>

          {/* CONCORRENTES (ESTUDO DE MERCADO) */}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setMostrarConcorrentes((v) => !v)}
            aria-pressed={mostrarConcorrentes}
            className={`border-white/20 text-xs h-8 gap-1.5 ${
              mostrarConcorrentes
                ? 'bg-[#0072ce]/30 text-sky-200 border-[#0072ce]/60'
                : 'bg-white/5 text-white hover:bg-white/15'
            }`}
          >
            <MapPin className="size-3.5" />
            <span className="hidden md:inline">
              Concorrentes ({concorrentes.filter((c) => typeof c.latitude === 'number').length})
            </span>
          </Button>
        </div>
      </div>

      {/* DRAWING INSTRUCTION BANNER WHEN DRAWING */}
      {isDrawing && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 bg-slate-900/95 border border-amber-500/40 text-amber-200 px-4 py-2 rounded-full shadow-2xl backdrop-blur-md flex items-center gap-2 text-xs font-medium animate-bounce-subtle pointer-events-none">
          <MapPin className="size-3.5 text-amber-400" />
          <span>
            {currentVertices.length === 0
              ? 'Clique no mapa para marcar o primeiro ponto do terreno'
              : currentVertices.length < 3
                ? 'Continue clicando para desenhar o contorno do terreno (mínimo 3 pontos)'
                : 'Clique no primeiro ponto ou no botão "Concluir" para salvar o terreno demarcado'}
          </span>
        </div>
      )}

      {/* FLOATING SIDEBAR DRAWER: LIST OF DEMARCATED AREAS */}
      {sidebarOpen && (
        <div className="absolute left-4 top-20 bottom-6 z-20 w-80 md:w-96 bg-slate-900/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl flex flex-col overflow-hidden transition-all duration-300">
          {/* Header */}
          <div className="p-4 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400">
                <Layers className="size-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white leading-tight">Terrenos Demarcados</h3>
                <p className="text-[11px] text-slate-400">
                  {polygons.length} {polygons.length === 1 ? 'área no mapa' : 'áreas no mapa'}
                </p>
              </div>
            </div>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(false)}
              className="text-slate-400 hover:text-white size-7"
            >
              <X className="size-4" />
            </Button>
          </div>

          {/* Search Box */}
          <div className="p-3 border-b border-white/10">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrar por nome, KMZ ou local..."
                className="h-8 bg-slate-950/70 border-white/10 pl-8 text-xs text-white placeholder:text-slate-500 rounded-lg focus-visible:ring-emerald-500"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
          </div>

          {/* Polygons List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 scrollbar-thin">
            {loading ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                <RefreshCw className="size-5 animate-spin mx-auto mb-2 text-emerald-400" />
                Carregando áreas de satélite...
              </div>
            ) : filteredPolygons.length === 0 ? (
              <div className="py-12 text-center px-4">
                <Compass className="size-8 mx-auto mb-3 text-slate-600" />
                <p className="text-xs font-semibold text-slate-300">Nenhum terreno encontrado</p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Faça o upload de um arquivo KMZ ou clique em "Marcar Nova Área" para demarcar no
                  mapa.
                </p>
                <div className="mt-4 flex flex-col gap-2">
                  <Button
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    className="bg-emerald-500 hover:bg-emerald-600 text-emerald-950 text-xs h-8 font-semibold w-full"
                  >
                    <Upload className="size-3.5 mr-1.5" /> Subir Arquivo KMZ
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={startDrawing}
                    className="border-white/20 text-white text-xs h-8 w-full"
                  >
                    <PlusCircle className="size-3.5 mr-1.5 text-amber-400" /> Marcar com Desenho
                  </Button>
                </div>
              </div>
            ) : (
              filteredPolygons.map((poly) => {
                const isSelected = selectedPolygon?.id === poly.id
                return (
                  <div
                    key={poly.id}
                    onClick={() => zoomToPolygon(poly)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-emerald-950/60 border-emerald-500 text-white shadow-lg'
                        : 'bg-slate-950/60 border-white/5 hover:border-white/20 text-slate-200 hover:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="size-3 rounded-full shrink-0 shadow-sm"
                          style={{ backgroundColor: poly.cor || COR_PADRAO_AREA }}
                        />
                        <h4 className="text-xs font-bold truncate text-white">{poly.nome}</h4>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Badge
                          variant="outline"
                          className="text-[9px] px-1.5 py-0 border-white/10 text-slate-300 bg-white/5"
                        >
                          {poly.tipo === 'kmz' ? 'KMZ' : 'Manual'}
                        </Badge>
                      </div>
                    </div>

                    <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-slate-400 bg-black/20 p-2 rounded-lg">
                      <div className="flex items-center gap-1">
                        <MapPin className="size-3 text-emerald-400 shrink-0" />
                        <span className="truncate font-semibold text-slate-200">
                          {formatArea(poly.area_m2)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Ruler className="size-3 text-amber-400 shrink-0" />
                        <span className="truncate">{formatPerimeter(poly.perimetro_m)}</span>
                      </div>
                    </div>

                    {poly.arquivo_origem && (
                      <p className="mt-1.5 text-[10px] text-slate-500 truncate">
                        Origem: {poly.arquivo_origem}
                      </p>
                    )}

                    <div className="mt-2.5 flex items-center justify-between border-t border-white/5 pt-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation()
                          zoomToPolygon(poly)
                        }}
                        className="h-6 px-2 text-[10px] text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10"
                      >
                        <Eye className="size-3 mr-1" /> Visualizar
                      </Button>

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDeletePolygon(poly.id, poly.nome)
                        }}
                        className="h-6 px-2 text-[10px] text-red-400 hover:text-red-300 hover:bg-red-500/10"
                      >
                        <Trash2 className="size-3 mr-1" /> Excluir
                      </Button>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}

      {/* SELECTED POLYGON BOTTOM-RIGHT FLOATING CARD / DETAILS */}
      {selectedPolygon && (
        <div className="absolute right-4 bottom-6 z-20 w-80 md:w-96 bg-slate-900/95 backdrop-blur-xl border border-emerald-500/40 rounded-2xl p-4 shadow-2xl text-white">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className="size-4 rounded-full ring-2 ring-white/30 shrink-0"
                style={{ backgroundColor: selectedPolygon.cor || COR_PADRAO_AREA }}
              />
              <div>
                <h3 className="text-sm font-bold text-white leading-tight">
                  {selectedPolygon.nome}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {selectedPolygon.tipo === 'kmz'
                    ? 'Origem: Arquivo KMZ / KML'
                    : 'Demarcação Manual'}
                </p>
              </div>
            </div>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSelectedPolygon(null)}
              className="text-slate-400 hover:text-white size-6 -mr-1 -mt-1"
            >
              <X className="size-3.5" />
            </Button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 bg-slate-950/70 p-2.5 rounded-xl border border-white/5">
            <div>
              <span className="text-[10px] uppercase font-semibold text-slate-400">Área Total</span>
              <p className="text-xs font-bold text-emerald-300 mt-0.5">
                {formatArea(selectedPolygon.area_m2)}
              </p>
            </div>
            <div>
              <span className="text-[10px] uppercase font-semibold text-slate-400">Perímetro</span>
              <p className="text-xs font-bold text-amber-300 mt-0.5">
                {formatPerimeter(selectedPolygon.perimetro_m)}
              </p>
            </div>
          </div>

          {selectedPolygon.descricao && (
            <div className="mt-2.5 text-xs text-slate-300 bg-white/5 p-2 rounded-lg max-h-24 overflow-y-auto">
              {selectedPolygon.descricao}
            </div>
          )}

          {(() => {
            const card = selectedPolygon.terreno_id
              ? pipelineTerrenos.find((t) => t.id === selectedPolygon.terreno_id)
              : undefined
            if (!card) return null
            return (
              <div className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-2.5">
                <p className="text-[10px] font-semibold uppercase text-emerald-300">
                  Terreno vinculado
                </p>
                <p className="mt-0.5 truncate text-sm font-semibold text-white" title={card.titulo}>
                  {card.titulo}
                </p>
                <p className="text-[11px] text-slate-300">
                  {[card.cidade, card.fase].filter(Boolean).join(' · ')}
                </p>
                <Button
                  size="sm"
                  onClick={() => onSelectPipelineTerreno?.(card)}
                  disabled={!onSelectPipelineTerreno}
                  className="mt-2 h-8 w-full bg-emerald-500 text-xs font-bold text-white hover:bg-emerald-400"
                >
                  Abrir card do terreno
                </Button>
              </div>
            )
          })()}

          {demarcandoSemArea && selectedPolygon.terreno_id !== demarcarId && (
            <div className="mt-3 rounded-xl border border-yellow-300/40 bg-yellow-300/10 p-2.5">
              <p className="text-[11px] text-yellow-100">
                Esta área já está demarcada. Se for o mesmo terreno, use o desenho dela sem
                redesenhar.
              </p>
              <Button
                size="sm"
                disabled={copiandoArea}
                onClick={() => usarAreaExistente(selectedPolygon)}
                className="mt-2 h-8 w-full bg-yellow-300 text-xs font-bold text-slate-900 hover:bg-yellow-200"
              >
                {copiandoArea
                  ? 'Vinculando…'
                  : `Usar esta área para "${terrenoDemarcando?.titulo || 'este terreno'}"`}
              </Button>
            </div>
          )}

          <div className="mt-3">
            <span className="text-[10px] uppercase font-semibold text-slate-400">
              Cor da demarcação {salvandoCor && '· salvando…'}
            </span>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {CORES_AREA.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Usar a cor ${c}`}
                  disabled={salvandoCor}
                  onClick={() => trocarCorArea(c)}
                  className={`size-5 rounded-full border-2 transition-transform ${
                    (selectedPolygon.cor || COR_PADRAO_AREA).toLowerCase() === c
                      ? 'scale-125 border-white'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-white/10">
            <Button
              size="sm"
              variant="outline"
              onClick={() => zoomToPolygon(selectedPolygon)}
              className="border-white/20 text-white text-xs h-7 gap-1 font-medium bg-white/5"
            >
              <Compass className="size-3 text-emerald-400" /> Centralizar
            </Button>

            <Button
              size="sm"
              variant="ghost"
              onClick={() => handleDeletePolygon(selectedPolygon.id, selectedPolygon.nome)}
              className="text-red-400 hover:text-red-300 hover:bg-red-500/20 text-xs h-7 gap-1"
            >
              <Trash2 className="size-3" /> Excluir
            </Button>
          </div>
        </div>
      )}

      {/* MODAL: SAVE DRAWN POLYGON */}
      <Dialog open={saveModalOpen} onOpenChange={setSaveModalOpen}>
        <DialogContent className="bg-slate-900 border-white/15 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2 text-emerald-300">
              <Check className="size-4" /> Salvar Área Demarcada
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            <div className="grid grid-cols-2 gap-2 bg-slate-950 p-3 rounded-xl border border-white/10 text-center">
              <div>
                <span className="text-[10px] uppercase text-slate-400 font-bold">
                  Área Calculada
                </span>
                <p className="text-sm font-bold text-emerald-400 mt-0.5">{formatArea(drawArea)}</p>
              </div>
              <div>
                <span className="text-[10px] uppercase text-slate-400 font-bold">Perímetro</span>
                <p className="text-sm font-bold text-amber-400 mt-0.5">
                  {formatPerimeter(drawPerimeter)}
                </p>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 mb-1 block">
                Nome / Identificação do Terreno *
              </label>
              <Input
                value={newPolygonName}
                onChange={(e) => setNewPolygonName(e.target.value)}
                placeholder="Ex.: Terreno Gleba Palhano - Lote 04"
                className="bg-slate-950 border-white/15 text-white placeholder:text-slate-500 h-9"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 mb-1 block">
                Observações / Descrição
              </label>
              <Input
                value={newPolygonDesc}
                onChange={(e) => setNewPolygonDesc(e.target.value)}
                placeholder="Ex.: Topografia em declive suave, frente para avenida principal..."
                className="bg-slate-950 border-white/15 text-white placeholder:text-slate-500 h-9"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 mb-1 block">
                Cor de Destaque no Satélite
              </label>
              <div className="flex items-center gap-2">
                {CORES_AREA.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewPolygonColor(c)}
                    className={`size-6 rounded-full border-2 transition-transform ${
                      newPolygonColor === c
                        ? 'scale-125 border-white'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            {pipelineTerrenos.length > 0 && (
              <div>
                <label className="text-xs font-semibold text-slate-300 mb-1 block">
                  Vincular a um Terreno do Pipeline (Opcional)
                </label>
                <select
                  value={associatedPipelineId}
                  onChange={(e) => setAssociatedPipelineId(e.target.value)}
                  className="w-full h-9 rounded-md bg-slate-950 border border-white/15 text-xs text-white px-3 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="">Nenhum (Novo Terreno Avulso)</option>
                  {pipelineTerrenos.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.titulo} ({t.cidade || 'PR'}) - Fase: {t.fase}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="ghost"
              onClick={() => setSaveModalOpen(false)}
              className="text-slate-400 hover:text-white"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSaveDrawnPolygon}
              disabled={savingDraw || !newPolygonName.trim()}
              className="bg-emerald-500 hover:bg-emerald-600 text-emerald-950 font-bold"
            >
              {savingDraw ? 'Salvando...' : 'Salvar no Banco'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
