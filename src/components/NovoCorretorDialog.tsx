import { useState } from 'react'
import { UserPlus, Loader2, Calendar } from 'lucide-react'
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
import { salvarCorretorDeduplicado } from '@/services/crm-parceiros-contato'
import type {
  NovoParceiroCadastroInput,
  ParceiroCadastroItem,
  NivelCorretor,
  StatusContatoCorretor,
  TeveResposta,
} from '@/types/parceiros-cadastro'

interface NovoCorretorDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: (parceiro: ParceiroCadastroItem, novo: boolean) => void
}

export default function NovoCorretorDialog({
  open,
  onOpenChange,
  onSuccess,
}: NovoCorretorDialogProps) {
  const { toast } = useToast()
  const hoje = new Date().toISOString().slice(0, 10)
  const hojeBR = formatarDataBR(hoje)

  const [nome, setNome] = useState('')
  const [empresa, setEmpresa] = useState('')
  const [municipio, setMunicipio] = useState('')
  const [telefone, setTelefone] = useState('')
  const [email, setEmail] = useState('')
  const [nivel, setNivel] = useState<NivelCorretor>('2')
  const [statusContato, setStatusContato] = useState<StatusContatoCorretor>('Ativo')
  const [teveResposta, setTeveResposta] = useState<TeveResposta>('Sim')
  const [dataUltimoContatoIso, setDataUltimoContatoIso] = useState(hoje)
  const [dataUltimoContatoBR, setDataUltimoContatoBR] = useState(hojeBR)
  const [anotacao, setAnotacao] = useState('')
  const [salvando, setSalvando] = useState(false)

  const resetForm = () => {
    setNome('')
    setEmpresa('')
    setMunicipio('')
    setTelefone('')
    setEmail('')
    setNivel('2')
    setStatusContato('Ativo')
    setTeveResposta('Sim')
    setDataUltimoContatoIso(hoje)
    setDataUltimoContatoBR(hojeBR)
    setAnotacao('')
  }

  const handleDataBRChange = (val: string) => {
    setDataUltimoContatoBR(val)
    const convertido = converterBRparaISO(val)
    if (convertido) {
      setDataUltimoContatoIso(convertido)
    }
  }

  const handleDatePickerChange = (isoVal: string) => {
    if (isoVal) {
      setDataUltimoContatoIso(isoVal)
      setDataUltimoContatoBR(formatarDataBR(isoVal))
    }
  }

  const handleSalvar = async () => {
    if (!nome.trim()) {
      toast({
        title: 'Nome obrigatório',
        description: 'Informe o nome do corretor ou imobiliária.',
        variant: 'destructive',
      })
      return
    }

    setSalvando(true)
    try {
      const finalIso = converterBRparaISO(dataUltimoContatoBR) || dataUltimoContatoIso || hoje
      const payload: NovoParceiroCadastroInput = {
        nome: nome.trim(),
        empresa: empresa.trim(),
        municipio: municipio.trim(),
        telefone: telefone.trim(),
        email: email.trim(),
        nivel,
        status_do_contato: statusContato,
        teve_resposta: teveResposta,
        data_ultimo_contato: finalIso,
        anotacao_ultimo_contato: anotacao.trim(),
      }

      const res = await salvarCorretorDeduplicado(payload)
      if (res.novo) {
        toast({
          title: 'Corretor cadastrado!',
          description: `${res.record.nome} foi cadastrado com sucesso no CRM.`,
        })
      } else {
        toast({
          title: 'Corretor existente mesclado!',
          description: `Um corretor com mesmo telefone ou e-mail já existia. Os dados foram atualizados sem duplicar cadastro.`,
        })
      }

      onSuccess(res.record, res.novo)
      resetForm()
      onOpenChange(false)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha ao salvar corretor'
      toast({
        title: 'Erro ao cadastrar',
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
          if (!v) resetForm()
        }
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="grid size-9 place-items-center rounded-lg bg-emerald-100 text-emerald-800">
              <UserPlus className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-slate-900">
                Cadastrar Novo Corretor / Parceiro
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Adicione um corretor diretamente ao CRM com controle de contato. Deduplicação por
                telefone e e-mail.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">Nome Completo *</Label>
            <Input
              placeholder="Ex: Carlos Silva"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="h-9 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">Empresa / Imobiliária</Label>
              <Input
                placeholder="Ex: Silva Imóveis"
                value={empresa}
                onChange={(e) => setEmpresa(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">Município</Label>
              <Input
                placeholder="Ex: Curitiba"
                value={municipio}
                onChange={(e) => setMunicipio(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">Telefone / WhatsApp</Label>
              <Input
                placeholder="(41) 99999-9999"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">E-mail</Label>
              <Input
                type="email"
                placeholder="contato@imoveis.com.br"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">Nível</Label>
              <Select value={nivel} onValueChange={(val: NivelCorretor) => setNivel(val)}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Nível 1 (Top)</SelectItem>
                  <SelectItem value="2">Nível 2 (Regular)</SelectItem>
                  <SelectItem value="3">Nível 3 (Esporádico)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">Status Contato</Label>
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
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">Teve Resposta?</Label>
              <Select
                value={teveResposta}
                onValueChange={(val: TeveResposta) => setTeveResposta(val)}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Sim">Sim</SelectItem>
                  <SelectItem value="Não">Não</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
              <span>Data Último Contato (DD/MM/AAAA)</span>
              <span className="text-[10px] text-slate-500 font-normal">Ex: 20/09/2026</span>
            </Label>
            <div className="relative flex items-center gap-2">
              <Input
                type="text"
                placeholder="DD/MM/AAAA (ex: 20/09/2026)"
                value={dataUltimoContatoBR}
                onChange={(e) => handleDataBRChange(e.target.value)}
                className="h-9 text-xs font-medium flex-1 tracking-wider"
              />
              <div className="relative">
                <input
                  type="date"
                  value={dataUltimoContatoIso}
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
            {dataUltimoContatoBR && !converterBRparaISO(dataUltimoContatoBR) && (
              <p className="text-[11px] text-amber-600 font-medium">
                Digite a data no formato brasileiro DD/MM/AAAA
              </p>
            )}
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold text-slate-700">Anotação / Observações</Label>
            <Textarea
              placeholder="Histórico, afinidades, tipos de terrenos que atua..."
              value={anotacao}
              onChange={(e) => setAnotacao(e.target.value)}
              className="text-xs min-h-[70px] resize-none"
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
            Cadastrar Corretor
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
