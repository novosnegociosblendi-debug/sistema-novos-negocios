import { useState } from 'react'
import { PhoneCall, Calendar, CheckCircle2, Loader2, FileText } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { formatarDataBR, converterBRparaISO } from '@/lib/utils'
import { registrarContatoHoje, registrarContatoManual } from '@/services/crm-parceiros-contato'
import type { ParceiroCadastroItem, StatusContatoCorretor } from '@/types/parceiros-cadastro'

interface RegistrarContatoDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  parceiro: ParceiroCadastroItem | null
  onSuccess: (parceiroAtualizado: ParceiroCadastroItem) => void
}

export default function RegistrarContatoDialog({
  open,
  onOpenChange,
  parceiro,
  onSuccess,
}: RegistrarContatoDialogProps) {
  const { toast } = useToast()
  const hoje = new Date().toISOString().slice(0, 10)
  const hojeBR = formatarDataBR(hoje)

  const [modo, setModo] = useState<'hoje' | 'manual'>('hoje')
  const [dataContatoIso, setDataContatoIso] = useState(hoje)
  const [dataContatoInputBR, setDataContatoInputBR] = useState(hojeBR)
  const [teveResposta, setTeveResposta] = useState<'Sim' | 'Não'>('Sim')
  const [statusContato, setStatusContato] = useState<StatusContatoCorretor>('Ativo')
  const [anotacao, setAnotacao] = useState('')
  const [salvando, setSalvando] = useState(false)

  // Atualizar valores ao abrir para o corretor selecionado
  const initFromParceiro = () => {
    if (parceiro) {
      const dataExistente = parceiro.data_ultimo_contato
        ? parceiro.data_ultimo_contato.split('T')[0].split(' ')[0]
        : hoje
      setModo('manual') // Já abre permitindo visualizar/alterar a data ou clicar em Hoje
      const isoVal = dataExistente || hoje
      setDataContatoIso(isoVal)
      setDataContatoInputBR(formatarDataBR(isoVal))
      setTeveResposta(parceiro.teve_resposta || 'Sim')
      setStatusContato(parceiro.status_do_contato || 'Ativo')
      setAnotacao(parceiro.anotacao_ultimo_contato || '')
    }
  }

  // Sincroniza input de texto BR com o valor ISO
  const handleDataBRChange = (valorDigitado: string) => {
    setDataContatoInputBR(valorDigitado)
    setModo('manual')
    const convertido = converterBRparaISO(valorDigitado)
    if (convertido) {
      setDataContatoIso(convertido)
    }
  }

  // Sincroniza picker nativo com input de texto BR
  const handleDatePickerChange = (isoVal: string) => {
    if (isoVal) {
      setDataContatoIso(isoVal)
      setDataContatoInputBR(formatarDataBR(isoVal))
      setModo('manual')
    }
  }

  const handleSalvar = async () => {
    if (!parceiro) return

    setSalvando(true)
    try {
      let atualizado: ParceiroCadastroItem
      if (modo === 'hoje') {
        atualizado = await registrarContatoHoje(parceiro.id, {
          anotacao,
          teve_resposta: teveResposta,
        })
        // Atualizar status caso tenha mudado
        if (statusContato !== parceiro.status_do_contato) {
          atualizado = await registrarContatoManual(parceiro.id, {
            data_ultimo_contato: hoje,
            status_do_contato: statusContato,
            anotacao,
            teve_resposta: teveResposta,
          })
        }
      } else {
        // Resolver a data ISO final a partir do input BR ou fallback para o ISO atual
        const isoFinal = converterBRparaISO(dataContatoInputBR) || dataContatoIso || hoje
        atualizado = await registrarContatoManual(parceiro.id, {
          data_ultimo_contato: isoFinal,
          status_do_contato: statusContato,
          anotacao,
          teve_resposta: teveResposta,
        })
      }

      const dataExibicaoFinal = formatarDataBR(atualizado.data_ultimo_contato)
      toast({
        title: 'Contato registrado!',
        description: `Último contato com ${parceiro.nome} gravado em ${dataExibicaoFinal}.`,
      })
      onSuccess(atualizado)
      onOpenChange(false)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha ao gravar contato'
      toast({
        title: 'Erro ao registrar contato',
        description: msg,
        variant: 'destructive',
      })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!salvando) {
          onOpenChange(v)
          if (v) initFromParceiro()
        }
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="grid size-9 place-items-center rounded-lg bg-emerald-100 text-emerald-800">
              <PhoneCall className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-slate-900">
                Registrar Contato com Corretor
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                {parceiro?.nome} {parceiro?.empresa ? `• ${parceiro.empresa}` : ''}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Alternância Rápida: Hoje vs Escolher Data */}
          <div className="flex gap-2 p-1 bg-slate-100 rounded-lg">
            <Button
              type="button"
              variant={modo === 'hoje' ? 'default' : 'ghost'}
              size="sm"
              className={`flex-1 text-xs ${modo === 'hoje' ? 'bg-emerald-700 text-white shadow-xs font-semibold' : 'text-slate-600'}`}
              onClick={() => {
                setModo('hoje')
                setDataContatoIso(hoje)
                setDataContatoInputBR(hojeBR)
              }}
            >
              <CheckCircle2 className="mr-1.5 size-3.5 text-emerald-200" /> Liguei Hoje ({hojeBR})
            </Button>
            <Button
              type="button"
              variant={modo === 'manual' ? 'default' : 'ghost'}
              size="sm"
              className={`flex-1 text-xs ${modo === 'manual' ? 'bg-emerald-700 text-white shadow-xs font-semibold' : 'text-slate-600'}`}
              onClick={() => setModo('manual')}
            >
              <Calendar className="mr-1.5 size-3.5" /> Escolher Data
            </Button>
          </div>

          {/* Campo de Data com Formato Brasileiro DD/MM/AAAA visível e seletor auxiliar */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
              <span>Data do Último Contato (DD/MM/AAAA)</span>
              {modo === 'hoje' ? (
                <span className="text-[10px] text-emerald-700 font-normal">
                  Gravando data de hoje ({hojeBR})
                </span>
              ) : (
                <span className="text-[10px] text-slate-500 font-normal">
                  Formato brasileiro DD/MM/AAAA
                </span>
              )}
            </Label>
            <div className="relative flex items-center gap-2">
              <Input
                type="text"
                placeholder="DD/MM/AAAA (ex: 20/09/2026)"
                value={dataContatoInputBR}
                onChange={(e) => handleDataBRChange(e.target.value)}
                className="h-9 text-xs font-medium flex-1 tracking-wider"
              />
              {/* Seletor de calendário nativo que sincroniza com o input BR */}
              <div className="relative">
                <input
                  type="date"
                  value={dataContatoIso}
                  onChange={(e) => handleDatePickerChange(e.target.value)}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  title="Abrir calendário"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 px-2.5 text-slate-600 hover:text-emerald-700 border-slate-200"
                >
                  <Calendar className="size-4" />
                </Button>
              </div>
            </div>
            {dataContatoInputBR && !converterBRparaISO(dataContatoInputBR) && (
              <p className="text-[11px] text-amber-600 font-medium">
                Digite a data no formato DD/MM/AAAA (ex: 20/09/2026)
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Teve Resposta?</Label>
              <Select
                value={teveResposta}
                onValueChange={(val: 'Sim' | 'Não') => setTeveResposta(val)}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Sim">Sim (Respondeu)</SelectItem>
                  <SelectItem value="Não">Não (Sem retorno)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Status do Contato</Label>
              <Select
                value={statusContato}
                onValueChange={(val: StatusContatoCorretor) => setStatusContato(val)}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Ativo">Ativo</SelectItem>
                  <SelectItem value="Aguardando resposta">Aguardando resposta</SelectItem>
                  <SelectItem value="Sem resposta">Sem resposta</SelectItem>
                  <SelectItem value="Contato não realizado">Contato não realizado</SelectItem>
                  <SelectItem value="Inativo">Inativo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
              <span>Anotação / Resumo da Conversa</span>
              <span className="text-[10px] text-slate-400 font-normal">Opcional</span>
            </Label>
            <Textarea
              placeholder="Ex: Liguei hoje, parceiro comentou sobre nova área na Rodovia dos Minérios, aguarda retorno..."
              value={anotacao}
              onChange={(e) => setAnotacao(e.target.value)}
              className="text-xs min-h-[90px] resize-none"
            />
          </div>
        </div>

        <DialogFooter className="gap-2 border-t border-slate-100 pt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={salvando}
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            size="sm"
            className="bg-emerald-700 hover:bg-emerald-800 text-white"
            disabled={salvando}
            onClick={handleSalvar}
          >
            {salvando ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
            Gravar Contato
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
