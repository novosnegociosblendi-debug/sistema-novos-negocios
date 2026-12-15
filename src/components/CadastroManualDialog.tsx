import { useState } from 'react'
import { Loader2, MapPin, Plus, Info, AlertTriangle } from 'lucide-react'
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
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import {
  cadastrarAnuncioManual,
  LinkDuplicadoError,
  buscarDuplicadoPorLink,
  type CadastroManualAnuncioInput,
} from '@/services/prospeccaoManual'
import { isLinkAnuncioSuspeito } from '@/services/prospeccao'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { formatCurrencyBRL } from '@/lib/utils'

const CIDADES_OPCOES = [
  { value: 'londrina', label: 'Londrina', estado: 'PR' },
  { value: 'maringa', label: 'Maringá', estado: 'PR' },
  { value: 'araucaria', label: 'Araucária', estado: 'PR' },
  { value: 'rolandia', label: 'Rolândia', estado: 'PR' },
  { value: 'marialva', label: 'Marialva', estado: 'PR' },
]

function cidadeParaValor(cidade?: string): string {
  const v = (cidade || '').trim().toLowerCase()
  if (v.startsWith('londr')) return 'londrina'
  if (v.startsWith('maring')) return 'maringa'
  if (v.startsWith('arauc')) return 'araucaria'
  if (v.startsWith('rolan')) return 'rolandia'
  if (v.startsWith('maria')) return 'marialva'
  return 'londrina'
}

const PREMISSA_AREA_POR_CIDADE: Record<string, string> = {
  londrina: '≥ 5.000 m²',
  maringa: '≥ 3.500 m²',
  araucaria: '≥ 3.500 m²',
  rolandia: '≥ 3.500 m²',
  marialva: '≥ 3.500 m²',
}

export interface CadastroManualDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCadastrado: (terreno: { id: string; titulo: string }) => void
}

export function CadastroManualDialog({
  open,
  onOpenChange,
  onCadastrado,
}: CadastroManualDialogProps) {
  const { toast } = useToast()

  const [titulo, setTitulo] = useState('')
  const [cidade, setCidade] = useState('londrina')
  const [fonte, setFonte] = useState('')
  const [link, setLink] = useState('')
  const [preco, setPreco] = useState('')
  const [area, setArea] = useState('')
  const [bairro, setBairro] = useState('')
  const [observacoes, setObservacoes] = useState('')
  const [verificandoDuplicidade, setVerificandoDuplicidade] = useState(false)
  const [salvando, setSalvando] = useState(false)

  const cidadeEscolhida = CIDADES_OPCOES.find((c) => c.value === cidade)

  const limpar = () => {
    setTitulo('')
    setCidade('londrina')
    setFonte('')
    setLink('')
    setPreco('')
    setArea('')
    setBairro('')
    setObservacoes('')
    setVerificandoDuplicidade(false)
  }

  const handleOpenChange = (next: boolean) => {
    if (!next) limpar()
    onOpenChange(next)
  }

  const parsePreco = (valor: string): number => {
    const digits = valor
      .replace(/[^\d,.-]/g, '')
      .replace(/\./g, '')
      .replace(',', '.')
    const n = Number(digits)
    return Number.isFinite(n) ? n : 0
  }

  const parseArea = (valor: string): number => {
    const digits = valor.replace(/[^\d,.-]/g, '').replace(',', '.')
    const n = Number(digits)
    return Number.isFinite(n) ? n : 0
  }

  const handleVerificarDuplicidade = async () => {
    if (!link.trim()) {
      toast({
        title: 'Informe o link',
        description: 'Preencha a URL do anúncio antes de verificar duplicidade.',
        variant: 'destructive',
      })
      return
    }
    setVerificandoDuplicidade(true)
    try {
      const dup = await buscarDuplicadoPorLink(link.trim())
      if (dup) {
        toast({
          title: 'Anúncio já cadastrado',
          description: `Este link já existe na vitrine: "${dup.titulo}".`,
          variant: 'destructive',
        })
      } else {
        toast({
          title: 'Link livre',
          description: 'Nenhum anúncio com este link na vitrine. Pode cadastrar.',
        })
      }
    } catch (err) {
      console.error('Erro ao verificar duplicidade:', err)
      toast({
        title: 'Erro na verificação',
        description: 'Não foi possível verificar duplicidade agora. Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setVerificandoDuplicidade(false)
    }
  }

  const handleSalvar = async () => {
    if (!titulo.trim()) {
      toast({
        title: 'Título obrigatório',
        description: 'Informe o título do terreno.',
        variant: 'destructive',
      })
      return
    }
    if (!fonte.trim()) {
      toast({
        title: 'Origem obrigatória',
        description: 'Informe a imobiliária/portal de origem.',
        variant: 'destructive',
      })
      return
    }

    setSalvando(true)
    try {
      const payload: CadastroManualAnuncioInput = {
        titulo: titulo.trim(),
        cidade: cidadeEscolhida?.label || 'Londrina',
        estado: cidadeEscolhida?.estado || 'PR',
        fonte: fonte.trim(),
        link_anuncio: link.trim(),
        preco: parsePreco(preco),
        area_m2: parseArea(area),
        bairro: bairro.trim(),
        observacoes: observacoes.trim(),
      }
      const criado = await cadastrarAnuncioManual(payload)
      toast({
        title: 'Terreno cadastrado!',
        description: `"${criado.titulo}" agora aparece na vitrine como Disponível.`,
      })
      limpar()
      onOpenChange(false)
      onCadastrado({ id: criado.id, titulo: criado.titulo })
    } catch (err: unknown) {
      if (err instanceof LinkDuplicadoError) {
        toast({
          title: 'Anúncio duplicado',
          description: `Já existe um terreno com este link: "${err.tituloExistente}". Nenhum registro duplicado foi criado.`,
          variant: 'destructive',
        })
        return
      }
      console.error('Erro ao cadastrar terreno manualmente:', err)
      const motivoReal = getErrorMessage(err)
      toast({
        title: 'Erro ao cadastrar',
        description: motivoReal
          ? `Não foi possível salvar o terreno: ${motivoReal}`
          : 'Não foi possível salvar o terreno. Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Plus className="size-4 text-emerald-600" />
            Cadastrar Terreno Manualmente
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Lance um anúncio que você monitora manualmente. Ele entra na vitrine como
            <strong> Disponível</strong> e segue o mesmo ciclo dos terrenos da varredura automática.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">
              Título <span className="text-rose-500">*</span>
            </Label>
            <Input
              placeholder="Ex.: Terreno à venda 6.200 m² em Londrina"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              className="text-xs h-9"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">
                Cidade <span className="text-rose-500">*</span>
              </Label>
              <Select value={cidade} onValueChange={setCidade}>
                <SelectTrigger className="h-9 w-full text-xs border-slate-200">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="size-3.5 text-slate-400" />
                    <SelectValue placeholder="Cidade" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  {CIDADES_OPCOES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">
                Imobiliária / Portal de origem <span className="text-rose-500">*</span>
              </Label>
              <Input
                placeholder="Ex.: Imobiliária Inglater"
                value={fonte}
                onChange={(e) => setFonte(e.target.value)}
                className="text-xs h-9"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-xs font-medium text-slate-700">
                Link do anúncio{' '}
                <span className="text-slate-400 font-normal">(opcional, recomendado)</span>
              </Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleVerificarDuplicidade}
                disabled={verificandoDuplicidade || !link.trim()}
                className="h-6 px-2 text-[10px] border-slate-300 text-slate-700 hover:bg-slate-50 gap-1"
              >
                {verificandoDuplicidade ? (
                  <>
                    <Loader2 className="size-3 animate-spin" />
                    <span>Verificando...</span>
                  </>
                ) : (
                  <span>Verificar duplicidade</span>
                )}
              </Button>
            </div>
            <Input
              type="url"
              placeholder="https://portal.com.br/imovel/terreno-12345"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              className="text-xs h-9"
            />
            {link.trim() && isLinkAnuncioSuspeito(link.trim()) && (
              <div className="flex items-start gap-2 p-2 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 text-[11px]">
                <AlertTriangle className="size-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Essa URL parece ser de busca/listagem genérica. Cadastre o link direto da página
                  do imóvel quando possível — é a chave de dedupe.
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">
                Preço <span className="text-slate-400 font-normal">(R$)</span>
              </Label>
              <Input
                placeholder="Ex.: 850.000"
                value={preco}
                onChange={(e) => setPreco(e.target.value)}
                className="text-xs h-9"
                inputMode="decimal"
              />
              {parsePreco(preco) > 0 && (
                <p className="text-[11px] text-emerald-700">
                  {formatCurrencyBRL(parsePreco(preco))}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-slate-700">
                Área total <span className="text-slate-400 font-normal">(m²)</span>
              </Label>
              <Input
                placeholder="Ex.: 6.200"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="text-xs h-9"
                inputMode="decimal"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">Bairro / Endereço</Label>
            <Input
              placeholder="Ex.: Gleba Palhano"
              value={bairro}
              onChange={(e) => setBairro(e.target.value)}
              className="text-xs h-9"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700">Observações</Label>
            <Textarea
              placeholder="Ex.: proprietário aceita permuta, estudo na praça, documentação ok..."
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              className="text-xs min-h-[70px]"
            />
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-emerald-100 bg-emerald-50/60 p-2.5 text-[11px] text-emerald-900">
            <Info className="size-3.5 shrink-0 mt-0.5 text-emerald-600" />
            <span>
              Premissa de área da cidade:{' '}
              <strong>Londrina {PREMISSA_AREA_POR_CIDADE[cidade]}</strong>
              {cidade !== 'londrina' && <> (referência: Londrina ≥ 5.000 m²)</>}. Sem preço mínimo.
            </span>
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row sm:justify-end gap-2 border-t pt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleOpenChange(false)}
            disabled={salvando}
            className="text-xs"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSalvar}
            disabled={salvando || !titulo.trim() || !fonte.trim()}
            className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium gap-1.5"
          >
            {salvando ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Salvando...</span>
              </>
            ) : (
              <>
                <Plus className="size-3.5" />
                <span>Cadastrar Terreno</span>
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default CadastroManualDialog
