import React, { useState, useEffect, useRef } from 'react'
import {
  Check,
  CheckCircle2,
  Loader2,
  Sparkles,
  UserPlus,
  Users,
  AlertTriangle,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  buscarParceirosPorTelefone,
  salvarCorretorDeduplicado,
  limparDigitosTelefone,
} from '@/services/crm-parceiros-contato'
import { type ParceiroCadastroItem } from '@/types/parceiros-cadastro'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

export interface DadosParceiroAutopreenchimento {
  nome: string
  empresa?: string
  email?: string
  telefone?: string
  municipio?: string
  record?: ParceiroCadastroItem
}

export interface CampoCelularParceiroProps {
  /** Valor atual do telefone/celular */
  value: string
  /** Callback para atualizar o valor do telefone/celular */
  onChange: (value: string) => void
  /**
   * Valores atuais dos outros campos associados para comparação e preenchimento
   */
  currentValues?: {
    nome?: string
    empresa?: string
    email?: string
  }
  /**
   * Callback invocado quando o autopreenchimento seleciona ou confirma dados do parceiro.
   */
  onParceiroEncontrado: (dados: DadosParceiroAutopreenchimento) => void
  /**
   * Label opcional caso o componente renderize o rótulo
   */
  label?: string
  id?: string
  name?: string
  placeholder?: string
  className?: string
  inputClassName?: string
  disabled?: boolean
  required?: boolean
  /** Se deve desabilitar a máscara automática */
  desativarMascara?: boolean
}

/**
 * Aplica máscara brasileira (DD) 99999-9999 ou (DD) 9999-9999
 */
export function formatarMascaraTelefone(val: string): string {
  const digits = val.replace(/\D/g, '').slice(0, 11)
  if (!digits) return ''
  if (digits.length <= 2) return `(${digits}`
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`
}

export default function CampoCelularParceiro({
  value,
  onChange,
  currentValues,
  onParceiroEncontrado,
  id,
  name,
  placeholder = '(99) 99999-9999',
  className,
  inputClassName,
  disabled = false,
  required = false,
  desativarMascara = false,
}: CampoCelularParceiroProps) {
  const { toast } = useToast()

  const [buscando, setBuscando] = useState(false)
  const [cadastrando, setCadastrando] = useState(false)
  const [candidatos, setCandidatos] = useState<ParceiroCadastroItem[]>([])
  const [parceiroSelecionado, setParceiroSelecionado] = useState<ParceiroCadastroItem | null>(null)
  const [dropdownOpen, setDropdownOpen] = useState(false)

  // Diálogo para confirmação antes de sobrescrever nome diferente digitado pelo usuário
  const [confirmSobrescreverOpen, setConfirmSobrescreverOpen] = useState(false)
  const [parceiroPendenteSobrescrita, setParceiroPendenteSobrescrita] =
    useState<ParceiroCadastroItem | null>(null)

  // Guarda o último telefone pesquisado para não disparar busca repetida
  const ultimoTelefonePesquisadoRef = useRef<string>('')

  // Efeito para sincronizar parceiroSelecionado quando o input for limpo
  useEffect(() => {
    if (!value || limparDigitosTelefone(value).length < 8) {
      setParceiroSelecionado(null)
      setCandidatos([])
      ultimoTelefonePesquisadoRef.current = ''
    }
  }, [value])

  const executarBusca = async (telParaBuscar: string) => {
    const digitos = limparDigitosTelefone(telParaBuscar)
    if (!digitos || digitos.length < 8) {
      setCandidatos([])
      setParceiroSelecionado(null)
      return
    }

    // Se já pesquisou o mesmo número recentemente
    if (ultimoTelefonePesquisadoRef.current === digitos) {
      return
    }

    ultimoTelefonePesquisadoRef.current = digitos
    setBuscando(true)

    try {
      const resultados = await buscarParceirosPorTelefone(telParaBuscar)
      setCandidatos(resultados)

      if (resultados.length === 0) {
        setParceiroSelecionado(null)
      } else if (resultados.length === 1) {
        // Encontrou exatamente um corretor
        tratarSelecaoParceiro(resultados[0])
      } else {
        // Mais de um corretor com o mesmo telefone: abre dropdown para o usuário escolher
        setDropdownOpen(true)
      }
    } catch (err) {
      console.error('Erro na busca de parceiro por celular:', err)
    } finally {
      setBuscando(false)
    }
  }

  const tratarSelecaoParceiro = (parceiro: ParceiroCadastroItem) => {
    const nomeAtual = (currentValues?.nome || '').trim()
    const nomeParceiro = (parceiro.nome || '').trim()

    // Se o usuário já tiver digitado um nome diferente, perguntar antes de sobrescrever
    const temNomeDiferente =
      Boolean(nomeAtual) &&
      Boolean(nomeParceiro) &&
      nomeAtual.toLowerCase() !== nomeParceiro.toLowerCase() &&
      !nomeAtual.toLowerCase().includes(nomeParceiro.toLowerCase()) &&
      !nomeParceiro.toLowerCase().includes(nomeAtual.toLowerCase())

    if (temNomeDiferente) {
      setParceiroPendenteSobrescrita(parceiro)
      setConfirmSobrescreverOpen(true)
      return
    }

    aplicarParceiro(parceiro)
  }

  const aplicarParceiro = (parceiro: ParceiroCadastroItem) => {
    setParceiroSelecionado(parceiro)
    setConfirmSobrescreverOpen(false)
    setParceiroPendenteSobrescrita(null)

    onParceiroEncontrado({
      nome: parceiro.nome,
      empresa: parceiro.empresa || undefined,
      email: parceiro.email || undefined,
      telefone: parceiro.telefone || value,
      municipio: parceiro.municipio || undefined,
      record: parceiro,
    })

    toast({
      title: '✓ Encontrado no CRM de Corretores',
      description: `Dados de ${parceiro.nome}${parceiro.empresa ? ` (${parceiro.empresa})` : ''} preenchidos automaticamente.`,
      className: 'bg-emerald-50 border-emerald-300 text-emerald-900',
    })
  }

  const handleCadastrarNoCrm = async () => {
    const digitos = limparDigitosTelefone(value)
    if (!digitos || digitos.length < 8) {
      toast({
        variant: 'destructive',
        title: 'Telefone incompleto',
        description: 'Digite o telefone completo para cadastrar o parceiro no CRM.',
      })
      return
    }

    setCadastrando(true)
    try {
      const nomeParaCadastrar =
        (currentValues?.nome || '').trim() || `Corretor ${formatarMascaraTelefone(value)}`
      const res = await salvarCorretorDeduplicado({
        nome: nomeParaCadastrar,
        empresa: (currentValues?.empresa || '').trim(),
        email: (currentValues?.email || '').trim(),
        telefone: value.trim(),
        nivel: '2',
        status_do_contato: 'Ativo',
        teve_resposta: 'Sim',
      })

      setParceiroSelecionado(res.record)
      setCandidatos([res.record])
      onParceiroEncontrado({
        nome: res.record.nome,
        empresa: res.record.empresa || undefined,
        email: res.record.email || undefined,
        telefone: res.record.telefone || value,
        record: res.record,
      })

      toast({
        title: res.novo ? '✓ Cadastrado no CRM de Corretores' : '✓ Corretor já existente vinculado',
        description: `${res.record.nome} foi ${res.novo ? 'adicionado com sucesso' : 'sincronizado com o CRM'}.`,
        className: 'bg-emerald-50 border-emerald-300 text-emerald-900',
      })
    } catch (err) {
      console.error('Erro ao cadastrar parceiro no CRM:', err)
      toast({
        variant: 'destructive',
        title: 'Erro ao cadastrar no CRM',
        description: 'Não foi possível salvar o parceiro. Tente novamente.',
      })
    } finally {
      setCadastrando(false)
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    const finalVal = desativarMascara ? raw : formatarMascaraTelefone(raw)
    onChange(finalVal)

    // Se o usuário completou a máscara (10 ou 11 dígitos: DDD + 8 ou 9 dígitos), já dispara busca automática
    const digitos = limparDigitosTelefone(finalVal)
    if (digitos.length >= 10) {
      executarBusca(finalVal)
    }
  }

  const handleBlur = () => {
    // Ao perder o foco, se houver ao menos 8 dígitos, garante a verificação
    const digitos = limparDigitosTelefone(value)
    if (digitos.length >= 8) {
      executarBusca(value)
    }
  }

  const isPreenchidoCRM = Boolean(parceiroSelecionado)
  const digitosAtuais = limparDigitosTelefone(value)
  const telefoneValidoSemCRM = !isPreenchidoCRM && digitosAtuais.length >= 8 && !buscando

  return (
    <div className={cn('relative flex flex-col gap-1.5', className)}>
      <div className="relative flex items-center">
        <Input
          id={id}
          name={name}
          type="text"
          value={value}
          onChange={handleInputChange}
          onBlur={handleBlur}
          placeholder={placeholder}
          disabled={disabled || cadastrando}
          required={required}
          className={cn(
            'pr-10 transition-colors',
            isPreenchidoCRM &&
              'border-emerald-500 bg-emerald-50/40 text-emerald-950 font-medium ring-1 ring-emerald-400 focus-visible:ring-emerald-500',
            inputClassName,
          )}
        />

        <div className="absolute right-2.5 flex items-center gap-1">
          {buscando && <Loader2 className="size-4 animate-spin text-slate-400" />}

          {!buscando && isPreenchidoCRM && (
            <span
              title={`✓ Encontrado no CRM: ${parceiroSelecionado?.nome}`}
              className="flex items-center text-emerald-600"
            >
              <Check className="size-4 stroke-[3]" />
            </span>
          )}

          {/* Mini-dropdown quando há múltiplos corretores cadastrados com o mesmo telefone */}
          {candidatos.length > 1 && (
            <DropdownMenu open={dropdownOpen} onOpenChange={setDropdownOpen}>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-100 hover:bg-emerald-200"
                  title="Múltiplos parceiros encontrados com este telefone. Clique para escolher."
                >
                  <Users className="size-3 mr-1" />
                  {candidatos.length} no CRM
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuLabel className="text-xs font-bold text-slate-700">
                  {candidatos.length} corretores com este telefone
                </DropdownMenuLabel>
                <p className="text-[11px] text-slate-500 px-2 pb-1.5">
                  Selecione quem você deseja vincular a este terreno:
                </p>
                <DropdownMenuSeparator />
                {candidatos.map((c) => (
                  <DropdownMenuItem
                    key={c.id}
                    onClick={() => tratarSelecaoParceiro(c)}
                    className="flex flex-col items-start py-2 cursor-pointer focus:bg-emerald-50"
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-semibold text-xs text-slate-900 truncate">
                        {c.nome}
                      </span>
                      {parceiroSelecionado?.id === c.id && (
                        <Check className="size-3.5 text-emerald-600 shrink-0" />
                      )}
                    </div>
                    {c.empresa && (
                      <span className="text-[11px] text-slate-500 truncate w-full">
                        {c.empresa} {c.municipio ? `• ${c.municipio}` : ''}
                      </span>
                    )}
                    {c.email && (
                      <span className="text-[10px] text-slate-400 truncate w-full">{c.email}</span>
                    )}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* Tag de destaque verde com aviso de encontrado no CRM */}
      {isPreenchidoCRM && parceiroSelecionado && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-2.5 py-1">
          <div className="flex items-center gap-1.5 font-medium truncate">
            <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
            <span className="font-semibold text-emerald-900">✓ Encontrado no CRM:</span>
            <span className="truncate">{parceiroSelecionado.nome}</span>
            {parceiroSelecionado.empresa && (
              <span className="text-emerald-700/80 hidden sm:inline">
                ({parceiroSelecionado.empresa})
              </span>
            )}
          </div>
          {candidatos.length > 1 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setDropdownOpen(true)}
              className="h-5 px-1.5 text-[10px] text-emerald-700 hover:text-emerald-900 hover:bg-emerald-100"
            >
              Trocar ({candidatos.length})
            </Button>
          )}
        </div>
      )}

      {/* Se o telefone for válido e NÃO foi encontrado no CRM: oferece 'Cadastrar no CRM' sem bloquear */}
      {telefoneValidoSemCRM && (
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 bg-slate-50/80 border border-slate-200/80 rounded-md px-2.5 py-1">
          <span className="truncate">Não encontrado no CRM de Corretores</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleCadastrarNoCrm}
            disabled={cadastrando}
            className="h-5 px-2 text-[10px] font-semibold text-emerald-700 hover:text-emerald-800 hover:bg-emerald-100/60"
          >
            {cadastrando ? (
              <Loader2 className="size-3 animate-spin mr-1" />
            ) : (
              <UserPlus className="size-3 mr-1" />
            )}
            Cadastrar no CRM
          </Button>
        </div>
      )}

      {/* Diálogo de confirmação se o usuário já havia digitado um nome diferente */}
      <AlertDialog open={confirmSobrescreverOpen} onOpenChange={setConfirmSobrescreverOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-amber-700">
              <AlertTriangle className="size-5 text-amber-600 shrink-0" />
              Sobrescrever nome digitado?
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2 text-xs text-slate-600">
              <p>
                O telefone digitado pertence ao corretor{' '}
                <strong className="text-slate-900">{parceiroPendenteSobrescrita?.nome}</strong> no
                CRM de Corretores
                {parceiroPendenteSobrescrita?.empresa
                  ? ` (${parceiroPendenteSobrescrita.empresa})`
                  : ''}
                .
              </p>
              <p>
                No entanto, você já havia digitado o nome{' '}
                <strong className="text-slate-900">"{currentValues?.nome}"</strong>. Deseja
                substituir pelo cadastro do CRM?
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel
              onClick={() => {
                setConfirmSobrescreverOpen(false)
                setParceiroPendenteSobrescrita(null)
              }}
            >
              Manter o que digitei
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-emerald-700 hover:bg-emerald-800 text-white font-semibold"
              onClick={() => {
                if (parceiroPendenteSobrescrita) {
                  aplicarParceiro(parceiroPendenteSobrescrita)
                }
              }}
            >
              Sobrescrever com dados do CRM
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/**
 * Componente visual auxiliar para exibir o badge '✓ Encontrado no CRM'
 * em outros campos preenchidos automaticamente (como Nome, Empresa, E-mail)
 */
export function BadgePreenchidoCRM({
  nomeParceiro,
  className,
}: {
  nomeParceiro?: string
  className?: string
}) {
  if (!nomeParceiro) return null

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5',
        className,
      )}
      title={`Preenchido automaticamente a partir do CRM: ${nomeParceiro}`}
    >
      <CheckCircle2 className="size-3 text-emerald-600" />✓ CRM ({nomeParceiro})
    </span>
  )
}
