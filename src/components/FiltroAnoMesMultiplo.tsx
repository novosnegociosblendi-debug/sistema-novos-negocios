import { useMemo } from 'react'
import { Calendar, ChevronDown, Filter, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'

export const MESES_OPCOES = [
  { value: '01', label: 'Janeiro' },
  { value: '02', label: 'Fevereiro' },
  { value: '03', label: 'Março' },
  { value: '04', label: 'Abril' },
  { value: '05', label: 'Maio' },
  { value: '06', label: 'Junho' },
  { value: '07', label: 'Julho' },
  { value: '08', label: 'Agosto' },
  { value: '09', label: 'Setembro' },
  { value: '10', label: 'Outubro' },
  { value: '11', label: 'Novembro' },
  { value: '12', label: 'Dezembro' },
] as const

export interface FiltroAnoMesMultiploProps {
  anosDisponiveis: string[]
  selectedAnos: string[]
  onAnosChange: (anos: string[]) => void
  selectedMeses: string[]
  onMesesChange: (meses: string[]) => void
  onLimpar?: () => void
  className?: string
  totalRegistrosFiltrados?: number
  totalRegistrosBase?: number
  titulo?: string
  tituloAno?: string
  tituloMes?: string
}

export function FiltroAnoMesMultiplo({
  anosDisponiveis,
  selectedAnos,
  onAnosChange,
  selectedMeses,
  onMesesChange,
  onLimpar,
  className,
  totalRegistrosFiltrados,
  totalRegistrosBase,
  titulo = 'Filtrar Pipeline:',
  tituloAno = 'Ano de Movimentação',
  tituloMes = 'Mês de Movimentação',
}: FiltroAnoMesMultiploProps) {
  const toggleAno = (ano: string) => {
    if (selectedAnos.includes(ano)) {
      onAnosChange(selectedAnos.filter((a) => a !== ano))
    } else {
      onAnosChange([...selectedAnos, ano])
    }
  }

  const toggleMes = (mesVal: string) => {
    if (selectedMeses.includes(mesVal)) {
      onMesesChange(selectedMeses.filter((m) => m !== mesVal))
    } else {
      onMesesChange([...selectedMeses, mesVal])
    }
  }

  const rotuloAno = useMemo(() => {
    if (selectedAnos.length === 0) return 'Todos os anos'
    if (selectedAnos.length === 1) return selectedAnos[0]
    if (selectedAnos.length === 2) return selectedAnos.join(', ')
    return `${selectedAnos.length} anos selecionados`
  }, [selectedAnos])

  const rotuloMes = useMemo(() => {
    if (selectedMeses.length === 0) return 'Todos os meses'
    if (selectedMeses.length === 1) {
      const found = MESES_OPCOES.find((m) => m.value === selectedMeses[0])
      return found ? found.label : selectedMeses[0]
    }
    if (selectedMeses.length === 2) {
      const nomes = selectedMeses.map((val) => {
        const found = MESES_OPCOES.find((m) => m.value === val)
        return found ? found.label.slice(0, 3) : val
      })
      return nomes.join(', ')
    }
    return `${selectedMeses.length} meses selecionados`
  }, [selectedMeses])

  const temFiltroAtivo = selectedAnos.length > 0 || selectedMeses.length > 0

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 p-2.5 rounded-xl bg-white border border-emerald-200/90 shadow-2xs',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-950 px-1.5">
          <Filter className="size-3.5 text-emerald-700" />
          <span>{titulo}</span>
        </div>

        {/* Dropdown Ano (Múltipla Seleção) */}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={cn(
                'h-8 px-2.5 text-xs font-medium border-emerald-300 bg-white text-slate-800 hover:bg-emerald-50/50 hover:text-emerald-950 focus:ring-emerald-500 shadow-2xs gap-1.5 justify-between min-w-[130px]',
                selectedAnos.length > 0 &&
                  'border-emerald-600 bg-emerald-50/50 font-semibold text-emerald-950',
              )}
            >
              <span className="flex items-center gap-1.5 truncate">
                <Calendar className="size-3 text-emerald-700 shrink-0" />
                <span className="truncate">{rotuloAno}</span>
              </span>
              <ChevronDown className="size-3 text-slate-500 shrink-0 opacity-70" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-56 p-0 shadow-lg border-emerald-200 bg-white">
            <div className="p-2 border-b border-slate-100 bg-emerald-50/40 flex items-center justify-between">
              <span className="text-[11px] font-bold text-emerald-950 uppercase tracking-wider">
                {tituloAno}
              </span>
              {selectedAnos.length > 0 && (
                <Badge
                  variant="secondary"
                  className="text-[10px] bg-white border-emerald-200 text-emerald-800 font-semibold px-1.5 py-0"
                >
                  {selectedAnos.length} selecionado{selectedAnos.length > 1 ? 's' : ''}
                </Badge>
              )}
            </div>

            <ScrollArea className="max-h-56 p-1.5">
              <div className="space-y-0.5">
                {anosDisponiveis.map((ano) => {
                  const isChecked = selectedAnos.includes(ano)
                  return (
                    <div
                      key={ano}
                      onClick={(e) => {
                        e.preventDefault()
                        toggleAno(ano)
                      }}
                      className={cn(
                        'flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs cursor-pointer select-none transition-colors',
                        isChecked
                          ? 'bg-emerald-50 text-emerald-950 font-medium'
                          : 'text-slate-700 hover:bg-slate-100/80',
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={isChecked}
                          className="data-[state=checked]:bg-emerald-700 data-[state=checked]:border-emerald-700 size-4 pointer-events-none"
                        />
                        <span>{ano}</span>
                      </div>
                      {isChecked && (
                        <span className="text-[10px] text-emerald-700 font-bold">Marcado</span>
                      )}
                    </div>
                  )
                })}
              </div>
            </ScrollArea>

            <div className="p-2 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between text-[11px] text-slate-500">
              <button
                type="button"
                onClick={() => onAnosChange([])}
                className="text-[10px] text-slate-500 hover:text-slate-800 hover:underline"
              >
                Limpar ano
              </button>
              {selectedAnos.length < anosDisponiveis.length && (
                <button
                  type="button"
                  onClick={() => onAnosChange([...anosDisponiveis])}
                  className="text-[10px] font-semibold text-emerald-700 hover:text-emerald-900 hover:underline"
                >
                  Marcar todos
                </button>
              )}
            </div>
          </PopoverContent>
        </Popover>

        {/* Dropdown Mês (Múltipla Seleção) */}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={cn(
                'h-8 px-2.5 text-xs font-medium border-emerald-300 bg-white text-slate-800 hover:bg-emerald-50/50 hover:text-emerald-950 focus:ring-emerald-500 shadow-2xs gap-1.5 justify-between min-w-[145px]',
                selectedMeses.length > 0 &&
                  'border-emerald-600 bg-emerald-50/50 font-semibold text-emerald-950',
              )}
            >
              <span className="flex items-center gap-1.5 truncate">
                <Calendar className="size-3 text-emerald-700 shrink-0" />
                <span className="truncate">{rotuloMes}</span>
              </span>
              <ChevronDown className="size-3 text-slate-500 shrink-0 opacity-70" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-56 p-0 shadow-lg border-emerald-200 bg-white">
            <div className="p-2 border-b border-slate-100 bg-emerald-50/40 flex items-center justify-between">
              <span className="text-[11px] font-bold text-emerald-950 uppercase tracking-wider">
                {tituloMes}
              </span>
              {selectedMeses.length > 0 && (
                <Badge
                  variant="secondary"
                  className="text-[10px] bg-white border-emerald-200 text-emerald-800 font-semibold px-1.5 py-0"
                >
                  {selectedMeses.length} selecionado{selectedMeses.length > 1 ? 's' : ''}
                </Badge>
              )}
            </div>

            {/* Rolagem nativa: o ScrollArea com max-h cortava a lista sem mostrar a barra */}
            <div className="max-h-56 overflow-y-auto overscroll-contain p-1.5 scrollbar-filtro">
              <div className="space-y-0.5">
                {MESES_OPCOES.map((m) => {
                  const isChecked = selectedMeses.includes(m.value)
                  return (
                    <div
                      key={m.value}
                      onClick={(e) => {
                        e.preventDefault()
                        toggleMes(m.value)
                      }}
                      className={cn(
                        'flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs cursor-pointer select-none transition-colors',
                        isChecked
                          ? 'bg-emerald-50 text-emerald-950 font-medium'
                          : 'text-slate-700 hover:bg-slate-100/80',
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={isChecked}
                          className="data-[state=checked]:bg-emerald-700 data-[state=checked]:border-emerald-700 size-4 pointer-events-none"
                        />
                        <span>{m.label}</span>
                      </div>
                      {isChecked && (
                        <span className="text-[10px] text-emerald-700 font-bold">Marcado</span>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="p-2 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between text-[11px] text-slate-500">
              <button
                type="button"
                onClick={() => onMesesChange([])}
                className="text-[10px] text-slate-500 hover:text-slate-800 hover:underline"
              >
                Limpar mês
              </button>
              {selectedMeses.length < MESES_OPCOES.length && (
                <button
                  type="button"
                  onClick={() => onMesesChange(MESES_OPCOES.map((m) => m.value))}
                  className="text-[10px] font-semibold text-emerald-700 hover:text-emerald-900 hover:underline"
                >
                  Marcar todos
                </button>
              )}
            </div>
          </PopoverContent>
        </Popover>

        {/* Botão para limpar a seleção rapidamente */}
        {temFiltroAtivo && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              onAnosChange([])
              onMesesChange([])
              onLimpar?.()
            }}
            className="h-8 px-2.5 text-xs text-rose-700 hover:text-rose-900 hover:bg-rose-50 font-medium flex items-center gap-1"
          >
            <X className="size-3.5" />
            Limpar filtros
          </Button>
        )}
      </div>

      {totalRegistrosBase !== undefined && (
        <div className="text-[11px] text-slate-600 pr-1">
          {temFiltroAtivo ? (
            <span>
              Filtrado: <strong className="text-emerald-900">{totalRegistrosFiltrados}</strong> de{' '}
              {totalRegistrosBase} terrenos
            </span>
          ) : (
            <span>
              Mostrando todos os <strong className="text-slate-800">{totalRegistrosBase}</strong>{' '}
              terrenos
            </span>
          )}
        </div>
      )}
    </div>
  )
}
