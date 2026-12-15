import { useState, useEffect } from 'react'
import {
  Bell,
  Mail,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Send,
  ShieldAlert,
} from 'lucide-react'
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
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { formatarDataBR } from '@/lib/utils'
import {
  obterConfiguracoesAlerta,
  salvarDestinatariosAlerta,
  dispararAlertaManual,
} from '@/services/crm-parceiros-contato'
import type { CrmConfiguracoesAlerta } from '@/types/parceiros-cadastro'

interface ConfiguracaoAlertaDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  isAdmin: boolean
}

export default function ConfiguracaoAlertaDialog({
  open,
  onOpenChange,
  isAdmin,
}: ConfiguracaoAlertaDialogProps) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [disparando, setDisparando] = useState(false)
  const [config, setConfig] = useState<CrmConfiguracoesAlerta | null>(null)
  const [emails, setEmails] = useState<string[]>(['novosnegociosblendi@gmail.com'])
  const [novoEmail, setNovoEmail] = useState('')

  useEffect(() => {
    if (open) {
      carregarConfig()
    }
  }, [open])

  const carregarConfig = async () => {
    setLoading(true)
    try {
      const c = await obterConfiguracoesAlerta()
      setConfig(c)
      setEmails(c.destinatarios || ['novosnegociosblendi@gmail.com'])
    } catch (err) {
      console.error('Erro ao carregar config de alerta:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleAdicionarEmail = () => {
    const limpo = novoEmail.trim().toLowerCase()
    if (!limpo || !limpo.includes('@') || !limpo.includes('.')) {
      toast({
        title: 'E-mail inválido',
        description: 'Informe um endereço de e-mail válido.',
        variant: 'destructive',
      })
      return
    }

    if (emails.includes(limpo)) {
      toast({
        title: 'E-mail já adicionado',
        description: 'Este endereço já está na lista de destinatários.',
        variant: 'destructive',
      })
      return
    }

    setEmails([...emails, limpo])
    setNovoEmail('')
  }

  const handleRemoverEmail = (emailRemover: string) => {
    if (emails.length <= 1) {
      toast({
        title: 'Mínimo de 1 destinatário',
        description: 'É necessário manter ao menos um e-mail cadastrado.',
        variant: 'destructive',
      })
      return
    }
    setEmails(emails.filter((e) => e !== emailRemover))
  }

  const handleSalvar = async () => {
    if (!isAdmin) {
      toast({
        title: 'Acesso restrito',
        description: 'Apenas administradores podem alterar as configurações de alerta.',
        variant: 'destructive',
      })
      return
    }

    setSalvando(true)
    try {
      const atualizado = await salvarDestinatariosAlerta(emails)
      setConfig(atualizado)
      toast({
        title: 'Configurações salvas!',
        description: 'A lista de destinatários do alerta diário foi atualizada.',
      })
      onOpenChange(false)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha ao salvar'
      toast({
        title: 'Erro ao salvar',
        description: msg,
        variant: 'destructive',
      })
    } finally {
      setSalvando(false)
    }
  }

  const handleDispararManual = async () => {
    setDisparando(true)
    try {
      const res = await dispararAlertaManual(true)
      if (res.enviado) {
        toast({
          title: 'Alerta enviado!',
          description: res.mensagem,
        })
      } else {
        toast({
          title: 'Aviso',
          description: res.mensagem,
        })
      }
      carregarConfig()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha ao disparar'
      toast({
        title: 'Erro no envio manual',
        description: msg,
        variant: 'destructive',
      })
    } finally {
      setDisparando(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="grid size-9 place-items-center rounded-lg bg-emerald-100 text-emerald-800">
              <Bell className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-slate-900">
                Alerta Diário aos 7 Dias Sem Contato
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Configuração de destinatários para a rotina diária às 08:00 (Brasília).
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {loading ? (
          <div className="py-8 flex justify-center items-center">
            <Loader2 className="size-6 animate-spin text-emerald-600" />
          </div>
        ) : (
          <div className="space-y-4 py-2">
            {!isAdmin && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                <ShieldAlert className="size-4 shrink-0 mt-0.5" />
                <span>
                  Você está em modo de visualização. Apenas <strong>administradores</strong> podem
                  alterar os destinatários do alerta.
                </span>
              </div>
            )}

            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1.5 text-slate-600">
              <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5 text-emerald-700" />
                Regra do Alerta Diário:
              </p>
              <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                <li>
                  Dispara 1 e-mail diário com corretores <strong>Ativos</strong> com &gt; 7 dias sem
                  contato.
                </li>
                <li>
                  Exibe nome, empresa, município, telefone, dias sem contato e última anotação.
                </li>
                <li>
                  Corretores <strong>Inativos</strong> ficam automaticamente fora do alerta.
                </li>
                <li>Não envia se não houver corretores vencidos no dia.</li>
              </ul>
              {config?.ultimo_envio_data && (
                <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-200">
                  Último disparo realizado em:{' '}
                  <strong>{formatarDataBR(config.ultimo_envio_data)}</strong> (
                  {config.ultimo_envio_total || 0} corretores vencidos).
                </p>
              )}
            </div>

            {/* Lista de Destinatários */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-slate-700">
                Destinatários do E-mail ({emails.length})
              </Label>

              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {emails.map((email) => {
                  const isPadrao = email === 'novosnegociosblendi@gmail.com'
                  return (
                    <div
                      key={email}
                      className="flex items-center justify-between p-2 rounded-md bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Mail className="size-3.5 text-slate-500" />
                        <span className="font-medium text-slate-800">{email}</span>
                        {isPadrao && (
                          <Badge variant="secondary" className="text-[10px] bg-slate-200">
                            Padrão
                          </Badge>
                        )}
                      </div>
                      {isAdmin && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-slate-400 hover:text-red-600"
                          onClick={() => handleRemoverEmail(email)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  )
                })}
              </div>

              {isAdmin && (
                <div className="flex gap-2 pt-1">
                  <Input
                    placeholder="novo.destinatario@blendi.com.br"
                    value={novoEmail}
                    onChange={(e) => setNovoEmail(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleAdicionarEmail()
                      }
                    }}
                    className="h-8 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    onClick={handleAdicionarEmail}
                  >
                    <Plus className="mr-1 size-3.5" /> Adicionar
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-between border-t border-slate-100 pt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disparando || loading}
            onClick={handleDispararManual}
            className="text-xs"
          >
            {disparando ? (
              <Loader2 className="mr-1.5 size-3.5 animate-spin" />
            ) : (
              <Send className="mr-1.5 size-3.5 text-emerald-700" />
            )}
            Disparar Teste Agora
          </Button>

          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            {isAdmin && (
              <Button
                type="button"
                size="sm"
                className="bg-emerald-700 hover:bg-emerald-800 text-white"
                disabled={salvando || loading}
                onClick={handleSalvar}
              >
                {salvando ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
                Salvar Destinatários
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
