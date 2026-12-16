import { useEffect, useMemo, useState } from 'react'
import { ChartNoAxesCombined } from 'lucide-react'
import { Link } from 'react-router-dom'
import { moeda, normalizarCidade, pct, resumirPorRegiao } from '@/lib/mercado'
import { listarEmpreendimentosMercado } from '@/services/mercado'
import type { EmpreendimentoMercado } from '@/types/mercado'

/** Resumo da Inteligência de Mercado da cidade do terreno (coluna da direita do card) */
export default function MercadoDaCidade({ cidade }: { cidade?: string }) {
  const [lista, setLista] = useState<EmpreendimentoMercado[] | null>(null)

  useEffect(() => {
    let ativo = true
    listarEmpreendimentosMercado()
      .then((l) => ativo && setLista(l))
      .catch(() => ativo && setLista([]))
    return () => {
      ativo = false
    }
  }, [])

  const daCidade = useMemo(
    () =>
      (lista || []).filter(
        (e) => cidade && normalizarCidade(e.cidade) === normalizarCidade(cidade),
      ),
    [lista, cidade],
  )
  const r = useMemo(
    () => (daCidade.length ? resumirPorRegiao(daCidade, 'cidade')[0] : null),
    [daCidade],
  )

  if (!cidade) return null

  return (
    <section>
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
        <ChartNoAxesCombined className="size-4 text-emerald-600" />
        Mercado em {cidade}
      </h3>
      {lista === null ? (
        <p className="text-sm text-slate-500">Carregando…</p>
      ) : !r ? (
        <p className="text-sm text-slate-500">
          Nenhum concorrente cadastrado nesta cidade.{' '}
          <Link to="/inteligencia-mercado" className="font-medium text-emerald-700 hover:underline">
            Cadastrar
          </Link>
        </p>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
          <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 text-slate-600">
            <dt>Concorrentes</dt>
            <dd className="text-right font-medium text-slate-800">{r.empreendimentos}</dd>
            <dt>Ticket médio</dt>
            <dd className="text-right font-medium text-slate-800">{moeda(r.ticketMedio)}</dd>
            <dt>R$/m² médio</dt>
            <dd className="text-right font-medium text-slate-800">{moeda(r.m2Medio)}</dd>
            <dt>Faixa R$/m²</dt>
            <dd className="text-right font-medium text-slate-800">
              {r.m2Min === null ? '—' : `${moeda(r.m2Min)} a ${moeda(r.m2Max)}`}
            </dd>
            <dt>Vendido</dt>
            <dd className="text-right font-medium text-slate-800">{pct(r.percentualVendido)}</dd>
          </dl>
          <Link
            to={`/inteligencia-mercado?cidade=${encodeURIComponent(r.cidade)}`}
            className="mt-2 inline-block font-medium text-emerald-700 hover:underline"
          >
            Ver concorrentes →
          </Link>
        </div>
      )}
    </section>
  )
}
