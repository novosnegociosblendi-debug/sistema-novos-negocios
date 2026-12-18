import { useRef } from 'react'
import { File, FileText, Paperclip, X } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

const MAX_ARQUIVOS = 8
const MAX_TAMANHO_BYTES = 20 * 1024 * 1024 // 20 MB
const ACCEPT = 'image/*,.pdf,.kmz,.kml'

interface SelecaoAnexosNovoTerrenoProps {
  arquivos: File[]
  onChange: (arquivos: File[]) => void
  disabled?: boolean
}

/**
 * Seção de anexos do formulário interno de novo terreno.
 * Apenas seleciona/remove arquivos localmente — o envio para a coleção
 * `documentos` acontece somente após a criação do terreno (mesmo mecanismo
 * da aba Anexos do painel: serviço `enviarDocumentos`).
 */
export default function SelecaoAnexosNovoTerreno({
  arquivos,
  onChange,
  disabled,
}: SelecaoAnexosNovoTerrenoProps) {
  const { toast } = useToast()
  const inputRef = useRef<HTMLInputElement>(null)

  const adicionar = (lista: FileList | null) => {
    if (!lista || lista.length === 0) return
    const novos: File[] = []
    for (const file of Array.from(lista)) {
      if (file.size > MAX_TAMANHO_BYTES) {
        toast({
          variant: 'destructive',
          title: 'Arquivo muito grande',
          description: `"${file.name}" passa de 20 MB e não foi incluído.`,
        })
        continue
      }
      if (arquivos.length + novos.length >= MAX_ARQUIVOS) {
        toast({
          variant: 'destructive',
          title: 'Limite de arquivos',
          description: `É possível anexar até ${MAX_ARQUIVOS} arquivos por terreno.`,
        })
        break
      }
      novos.push(file)
    }
    if (novos.length) onChange([...arquivos, ...novos])
    if (inputRef.current) inputRef.current.value = ''
  }

  const remover = (indice: number) => {
    onChange(arquivos.filter((_, i) => i !== indice))
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/40 p-3.5 sm:col-span-2">
      <div className="mb-2 flex items-center justify-between">
        <label className="flex items-center gap-1 text-xs font-semibold text-slate-700">
          <Paperclip className="size-3.5 text-[#5DB334]" />
          <span>Anexos (fotos, PDFs, KMZ/KML)</span>
        </label>
        <span className="text-[11px] font-medium text-slate-400">
          {arquivos.length}/{MAX_ARQUIVOS} arquivo{arquivos.length === 1 ? '' : 's'}
        </span>
      </div>
      <p className="mb-3 text-[11px] text-slate-500">
        Opcional. Os arquivos são gravados junto ao terreno após a criação — imagens, PDF, KMZ ou
        KML de até 20 MB.
      </p>

      <label
        className={cn(
          'relative flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed bg-white px-4 py-5 text-center transition-colors',
          disabled
            ? 'cursor-not-allowed border-slate-200 opacity-60'
            : 'border-slate-300 hover:border-[#5DB334] hover:bg-[#F2F9ED]/60',
        )}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT}
          disabled={disabled}
          className="sr-only"
          onChange={(e) => adicionar(e.target.files)}
        />
        <div className="grid size-9 place-items-center rounded-full bg-[#E4F4DA] text-[#3A7822]">
          <Paperclip className="size-4" />
        </div>
        <p className="mt-2 text-xs font-semibold text-slate-800">Selecionar arquivos para anexar</p>
        <p className="mt-0.5 text-[11px] text-slate-400">Imagens, PDF, KMZ ou KML • até 20 MB</p>
      </label>

      {arquivos.length > 0 && (
        <div className="mt-3 space-y-2">
          {arquivos.map((file, indice) => (
            <div
              key={`${file.name}-${indice}-${file.lastModified}`}
              className="flex items-center gap-3 rounded-lg border bg-white p-2.5"
            >
              <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
                {file.name.toLowerCase().endsWith('.pdf') ? (
                  <FileText className="size-4" />
                ) : (
                  <File className="size-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-slate-700" title={file.name}>
                  {file.name}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-400">
                  {(file.size / (1024 * 1024)).toFixed(1).replace('.', ',')} MB
                </p>
              </div>
              <button
                type="button"
                onClick={() => remover(indice)}
                disabled={disabled}
                className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed"
                title="Remover anexo"
              >
                <X className="size-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
