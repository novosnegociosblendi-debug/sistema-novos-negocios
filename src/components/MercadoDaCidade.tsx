import { useEffect, useMemo, useState } from 'react'
import { ChartNoAxesCombined } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  distanciaKm,
  moeda,
  normalizarCidade,
  pct,
  resumirEmpreendimento,
  resumirPorRegiao,
} from '@/lib/mercado'
import { listarEmpreendimentosMercado, localizarTerreno } from '@/services/mercado'
import type { EmpreendimentoMercado } from '@/types/mercado'

const RAIO_KM = 5

/**
 * Resumo da Inteligência de Mercado perto do terreno (coluna da direita do card):
 * concorrentes em até 5 km. Sem localização do terreno, usa a cidade.
 */
export default function MercadoDaCidade({
  terreno,
}: {
  terreno: { id: string; endereco?: string; cidade?: string }
}) {
  const [lista, setLista] = useState<EmpreendimentoMercado[] | null>(null)
  const [local, setLocal] = useState<
    { lat: number; lng: number; fonte: string } | null | undefined
  >(undefined)

  useEffect(() => {
    let ativo = true
    listarEmpreendimentosMercado()
      .then((l) => ativo && setLista(l))
      .catch(() => ativo && setLista([]))
    return () => {
      ativo = false
    }
  }, [])

  useEffect(() => {
    let ativo = true
    setLocal(undefined)
    // espera a digitação do endereço terminar antes de localizar
    const t = setTimeout(() => localizarTerreno(terreno).then((r) => ativo && setLocal(r)), 1200)
    return () => {
      ativo = false
      clearTimeout(t)
    }
  }, [terreno.id, terreno.endereco, terreno.cidade]) // eslint-disable-line react-hooks/exhaustive-deps

  const proximos = useMemo(() => {
    if (!lista || !local) return []
    return lista
      .filter((e) => typeof e.latitude === 'number' && typeof e.longitude === 'number')
      .map((e) => ({
        e,
        km: distanciaKm(local, { lat: e.latitude as number, lng: e.longitude as number }),
      }))
      .filter((x) => x.km <= RAIO_KM)
      .sort((a, b) => a.km - b.km)
  }, [lista, local])

  const daCidade = useMemo(
    () =>
      (lista || []).filter(
        (e) => terreno.cidade && normalizarCidade(e.cidade) === normalizarCidade(terreno.cidade),
      ),
    [lista, terreno.cidade],
  )

  const usarRaio = proximos.length > 0
  const base = usarRaio ? proximos.map((x) => x.e) : daCidade
  const r = useMemo(
    () =>
      base.length
        ? resumirPorRegiao(
            base.map((e) => ({ ...e, cidade: 'x' })),
            'cidade',
          )[0]
        : null,
    [base],
  )

  if (!terreno.cidade && !terreno.endereco) return null
  const carregando = lista === null || local === undefined
  const km = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`

  return (
    <section>
      <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold text-slate-800">
        <ChartNoAxesCombined className="size-4 text-emerald-600" />
        Mercado próximo
      </h3>
      <p className="mb-3 text-xs text-slate-500">
        {carregando
          ? 'Localizando o terreno…'
          : usarRaio
            ? `Concorrentes em até ${RAIO_KM} km do terreno (localizado ${local?.fonte}).`
            : local
              ? `Nenhum concorrente em até ${RAIO_KM} km. ${daCidade.length ? `Mostrando ${terreno.cidade} inteira.` : ''}`
              : `Não foi possível localizar o terreno no mapa. ${daCidade.length ? `Mostrando ${terreno.cidade} inteira.` : ''}`}
      </p>
      {carregando ? null : !r ? (
        <p className="text-sm text-slate-500">
          Nenhum concorrente cadastrado {terreno.cidade ? `em ${terreno.cidade}` : 'por perto'}.{' '}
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
          {usarRaio && (
            <ul className="scrollbar-filtro mt-2 max-h-48 space-y-1 overflow-y-auto border-t pt-2 pr-1">
              {proximos.map(({ e, km: d }) => (
                <li key={e.id} className="flex items-center justify-between gap-2">
                  <Link
                    to={`/inteligencia-mercado?abrir=${encodeURIComponent(e.id)}`}
                    className="truncate font-medium text-slate-700 hover:text-emerald-700 hover:underline"
                  >
                    {e.nome}
                  </Link>
                  <span className="shrink-0 text-slate-500">
                    {km(d)} · {moeda(resumirEmpreendimento(e).ticketMedio)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link
            to={
              usarRaio || !terreno.cidade
                ? '/inteligencia-mercado'
                : `/inteligencia-mercado?cidade=${encodeURIComponent(r.cidade === 'x' ? terreno.cidade : r.cidade)}`
            }
            className="mt-2 inline-block font-medium text-emerald-700 hover:underline"
          >
            Ver na Inteligência de Mercado →
          </Link>
        </div>
      )}
    </section>
  )
}
