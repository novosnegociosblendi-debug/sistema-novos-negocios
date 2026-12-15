import { useMemo, useState } from 'react'
import { History, Calendar } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { HistoricoFase, Terreno } from '@/types/terreno'
import type { TerrenoProspectado } from '@/services/prospeccao'
import type { TerrenoProspeccaoAtiva } from '@/types/prospeccao-ativa'
import { extrairAnosDisponiveis } from '@/lib/pipelineRelatorio'
import { calcularHistoricoFunilMensal } from '@/lib/historicoFunilCalculo'

export interface HistoricoFunilEvolucaoProps {
  terrenosPipeline: Terreno[]
  terrenosProspeccaoWeb?: TerrenoProspectado[]
  terrenosProspeccaoAtiva?: TerrenoProspeccaoAtiva[]
  historicoFases?: HistoricoFase[]
  selectedAno?: string
}

export function HistoricoFunilEvolucao({
  terrenosPipeline,
  terrenosProspeccaoWeb = [],
  terrenosProspeccaoAtiva = [],
  historicoFases = [],
  selectedAno = 'all',
}: HistoricoFunilEvolucaoProps) {
  // Anos disponíveis extraídos dos dados
  const anosDisponiveis = useMemo(() => {
    const anosSet = new Set<string>()

    extrairAnosDisponiveis(terrenosPipeline).forEach((ano) => {
      if (ano !== 'all') anosSet.add(ano)
    })

    historicoFases.forEach((hf) => {
      if (hf.created) {
        const year = new Date(hf.created).getFullYear()
        if (!isNaN(year) && year > 1990 && year < 2100) {
          anosSet.add(year.toString())
        }
      }
    })

    terrenosProspeccaoWeb.forEach((pw) => {
      const d = pw.data_captura || pw.created
      if (d) {
        const year = new Date(d).getFullYear()
        if (!isNaN(year) && year > 1990 && year < 2100) {
          anosSet.add(year.toString())
        }
      }
    })

    terrenosProspeccaoAtiva.forEach((pa) => {
      const d = pa.created
      if (d) {
        const year = new Date(d).getFullYear()
        if (!isNaN(year) && year > 1990 && year < 2100) {
          anosSet.add(year.toString())
        }
      }
    })

    const anoAtualStr = new Date().getFullYear().toString()
    anosSet.add(anoAtualStr)

    return Array.from(anosSet).sort((a, b) => Number(b) - Number(a))
  }, [terrenosPipeline, historicoFases, terrenosProspeccaoWeb, terrenosProspeccaoAtiva])

  // Ano de referência para a evolução mensal
  const [anoRef, setAnoRef] = useState<string>(() => {
    if (selectedAno && selectedAno !== 'all') return selectedAno
    return anosDisponiveis[0] || '2026'
  })

  // Sincroniza quando selectedAno mudar externamente para um ano concreto
  useMemo(() => {
    if (selectedAno && selectedAno !== 'all' && anosDisponiveis.includes(selectedAno)) {
      setAnoRef(selectedAno)
    }
  }, [selectedAno, anosDisponiveis])

  // Cálculo da movimentação mensal do funil (transições por mês do ano selecionado)
  const historicoPeriodos = useMemo(() => {
    return calcularHistoricoFunilMensal({
      anoRef,
      terrenos: terrenosPipeline,
      historicoFases,
    })
  }, [anoRef, terrenosPipeline, historicoFases])

  return (
    <Card className="border-emerald-200/90 bg-white overflow-hidden shadow-2xs">
      <div className="bg-emerald-50/60 px-4 py-3 border-b border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <History className="size-4 text-emerald-700" />
          <span className="text-xs sm:text-sm font-bold text-emerald-950 uppercase tracking-wide">
            Histórico do Funil (Evolução Mensal ({anoRef}))
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-[11px] text-slate-500 hidden md:inline">
            Base: movimentação mensal de fases e criação de terrenos
          </span>

          <div className="flex items-center gap-1.5">
            <Calendar className="size-3.5 text-emerald-700" />
            <Select value={anoRef} onValueChange={setAnoRef}>
              <SelectTrigger
                aria-label="Selecionar ano do histórico do funil"
                className="h-7 w-24 bg-white border-emerald-300 text-xs font-semibold text-emerald-950 shadow-2xs focus:ring-emerald-500"
              >
                <SelectValue placeholder="Ano" />
              </SelectTrigger>
              <SelectContent align="end" className="text-xs">
                {anosDisponiveis.map((ano) => (
                  <SelectItem key={ano} value={ano}>
                    {ano}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-slate-50/70 text-slate-600 font-semibold">
              <tr>
                <th className="px-4 py-2.5 whitespace-nowrap">Período</th>
                <th className="px-3 py-2.5 text-center whitespace-nowrap">Criados</th>
                <th className="px-3 py-2.5 text-center whitespace-nowrap text-emerald-900 bg-emerald-50/40">
                  1. Recebidos
                </th>
                <th className="px-3 py-2.5 text-center whitespace-nowrap text-emerald-900 bg-emerald-50/40">
                  2. Qualificados
                </th>
                <th className="px-3 py-2.5 text-center whitespace-nowrap text-emerald-900 bg-emerald-50/40">
                  3. Estudo
                </th>
                <th className="px-3 py-2.5 text-center whitespace-nowrap text-emerald-900 bg-emerald-50/40">
                  4. Proposta
                </th>
                <th className="px-3 py-2.5 text-center whitespace-nowrap text-teal-900 bg-teal-50/50">
                  5. Contrato/Fechado
                </th>
                <th className="px-3 py-2.5 text-center whitespace-nowrap text-slate-500">
                  Descartados
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {historicoPeriodos.length > 0 ? (
                historicoPeriodos.map((item) => (
                  <tr key={item.chave} className="transition-colors hover:bg-slate-50/60">
                    <td className="px-4 py-2.5 whitespace-nowrap font-medium text-slate-900 flex items-center gap-1.5">
                      <span>{item.label}</span>
                    </td>
                    <td className="px-3 py-2.5 text-center font-bold text-slate-900 whitespace-nowrap">
                      {item.criadosTotal}
                    </td>
                    <td className="px-3 py-2.5 text-center font-medium text-emerald-950 bg-emerald-50/20 whitespace-nowrap">
                      {item.recebidos}
                    </td>
                    <td className="px-3 py-2.5 text-center font-medium text-emerald-950 bg-emerald-50/20 whitespace-nowrap">
                      {item.qualificados}
                    </td>
                    <td className="px-3 py-2.5 text-center font-medium text-emerald-950 bg-emerald-50/20 whitespace-nowrap">
                      {item.estudo}
                    </td>
                    <td className="px-3 py-2.5 text-center font-medium text-emerald-950 bg-emerald-50/20 whitespace-nowrap">
                      {item.proposta}
                    </td>
                    <td className="px-3 py-2.5 text-center font-bold text-teal-900 bg-teal-50/30 whitespace-nowrap">
                      {item.contrato}
                    </td>
                    <td className="px-3 py-2.5 text-center text-slate-400 whitespace-nowrap">
                      {item.descartados}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 text-xs">
                    Nenhum registro para o ano de {anoRef}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}
