import { useEffect, useRef, useState } from 'react'
import { MapPin, RefreshCw, Search, X } from 'lucide-react'
import { buscarLugares, type LugarEncontrado } from '@/services/mercado'

/**
 * Caixa de busca do Blendi Terrenos: rua, endereço, bairro, cidade, CEP ou coordenadas.
 * Busca ao apertar Enter (regra de uso do OpenStreetMap), leva o mapa até o lugar e marca um pino.
 */
export function BuscaLugarMapa({ mapa }: { mapa: () => any }) {
  const [texto, setTexto] = useState('')
  const [buscando, setBuscando] = useState(false)
  const [resultados, setResultados] = useState<LugarEncontrado[] | null>(null)
  const [erro, setErro] = useState('')
  const pinoRef = useRef<any>(null)
  const caixaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const fora = (e: MouseEvent) => {
      if (caixaRef.current && !caixaRef.current.contains(e.target as Node)) setResultados(null)
    }
    document.addEventListener('mousedown', fora)
    return () => document.removeEventListener('mousedown', fora)
  }, [])

  useEffect(() => () => pinoRef.current?.remove(), [])

  const buscar = async () => {
    const m = mapa()
    if (!texto.trim()) return
    setBuscando(true)
    setErro('')
    try {
      const b = m?.getBounds?.()
      const lista = await buscarLugares(
        texto,
        b
          ? { sul: b.getSouth(), norte: b.getNorth(), oeste: b.getWest(), leste: b.getEast() }
          : undefined,
      )
      if (lista.length === 1) irPara(lista[0])
      else if (!lista.length) {
        setResultados([])
        setErro('Nada encontrado. Tente incluir a cidade, ex.: "Rua Pernambuco, Londrina".')
      } else setResultados(lista)
    } catch (e) {
      setResultados([])
      setErro(e instanceof Error ? e.message : 'Não foi possível buscar agora.')
    } finally {
      setBuscando(false)
    }
  }

  const irPara = (l: LugarEncontrado) => {
    const m = mapa()
    const L = window.L
    setResultados(null)
    if (!m || !L) return
    const [s, n, o, lst] = l.limites || []
    if (l.limites && l.zoom <= 16)
      m.flyToBounds(
        [
          [s, o],
          [n, lst],
        ],
        { maxZoom: l.zoom, duration: 1 },
      )
    else m.flyTo([l.lat, l.lng], l.zoom, { duration: 1 })
    pinoRef.current?.remove()
    const icone = L.divIcon({
      className: '',
      html: '<div style="width:22px;height:22px;border-radius:50% 50% 50% 0;background:#ef4444;border:3px solid #fff;transform:rotate(-45deg);box-shadow:0 2px 6px rgba(0,0,0,.5)"></div>',
      iconSize: [22, 22],
      iconAnchor: [11, 22],
    })
    pinoRef.current = L.marker([l.lat, l.lng], { icon: icone, interactive: true })
      .addTo(m)
      .bindTooltip(l.titulo, { direction: 'top', offset: [0, -22], permanent: true })
  }

  const limpar = () => {
    setTexto('')
    setResultados(null)
    setErro('')
    pinoRef.current?.remove()
    pinoRef.current = null
  }

  return (
    <div ref={caixaRef} className="relative pointer-events-auto w-full max-w-md">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void buscar()
        }}
        className="flex items-center gap-2 rounded-xl border border-white/10 bg-slate-900/90 px-3 h-11 shadow-2xl backdrop-blur-md"
      >
        <Search className="size-4 shrink-0 text-emerald-400" />
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Buscar rua, endereço, bairro, cidade ou CEP"
          aria-label="Buscar lugar no mapa"
          className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-slate-400 outline-none"
        />
        {buscando ? (
          <RefreshCw className="size-4 animate-spin text-slate-400" />
        ) : texto || pinoRef.current ? (
          <button
            type="button"
            onClick={limpar}
            aria-label="Limpar busca"
            className="text-slate-400 hover:text-white"
          >
            <X className="size-4" />
          </button>
        ) : null}
        <button
          type="submit"
          disabled={buscando || !texto.trim()}
          className="rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-semibold text-emerald-950 hover:bg-emerald-600 disabled:opacity-50"
        >
          Buscar
        </button>
      </form>
      {resultados && (
        <div className="absolute left-0 right-0 top-12 max-h-80 overflow-y-auto rounded-xl border border-white/10 bg-slate-900/95 p-1 shadow-2xl backdrop-blur-md">
          {erro && <p className="px-3 py-2 text-xs text-slate-300">{erro}</p>}
          {resultados.map((l, i) => (
            <button
              key={`${l.lat},${l.lng},${i}`}
              type="button"
              onClick={() => irPara(l)}
              className="flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left hover:bg-white/10"
            >
              <MapPin className="mt-0.5 size-4 shrink-0 text-emerald-400" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-white">{l.titulo}</span>
                <span className="block truncate text-xs text-slate-400">{l.detalhe}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
