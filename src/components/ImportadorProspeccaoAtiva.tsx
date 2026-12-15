import { useState, useRef, useId, useMemo } from 'react'
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ArrowRight,
  ArrowLeft,
  Settings2,
  Database,
  Building2,
  Layers,
  MapPin,
  CircleDollarSign,
  Ruler,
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
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { formatCurrencyBRL } from '@/lib/utils'
import {
  lerArquivoProspeccao,
  aplicarMapeamentoProspeccao,
  COLUNAS_MAPEAMENTO_PROSPECCAO,
} from '@/lib/prospeccaoAtivaParser'
import { formatarDataBR } from '@/lib/utils'
import {
  importarLoteProspeccaoAtiva,
  type ImportProspeccaoProgresso,
} from '@/services/prospeccao-ativa'
import type { NovoTerrenoProspeccaoAtivaInput } from '@/types/prospeccao-ativa'

interface ImportadorProspeccaoAtivaProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImportSuccess?: () => void
}

type Step = 'upload' | 'mapping' | 'preview' | 'importing' | 'result'

export default function ImportadorProspeccaoAtiva({
  open,
  onOpenChange,
  onImportSuccess,
}: ImportadorProspeccaoAtivaProps) {
  const { toast } = useToast()
  const fileInputId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [step, setStep] = useState<Step>('upload')
  const [file, setFile] = useState<File | null>(null)
  const [readingFile, setReadingFile] = useState(false)
  const [headers, setHeaders] = useState<string[]>([])
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([])
  const [sheetName, setSheetName] = useState<string>('')
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({})
  const [parsedRows, setParsedRows] = useState<NovoTerrenoProspeccaoAtivaInput[]>([])
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState<ImportProspeccaoProgresso | null>(null)
  const [result, setResult] = useState<{
    sucessos: number
    falhas: number
    erros: string[]
  } | null>(null)
  const [isDragOver, setIsDragOver] = useState(false)

  const resetState = () => {
    setStep('upload')
    setFile(null)
    setReadingFile(false)
    setHeaders([])
    setRawRows([])
    setSheetName('')
    setColumnMapping({})
    setParsedRows([])
    setImporting(false)
    setProgress(null)
    setResult(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleFileSelect = async (selectedFile: File) => {
    if (
      !selectedFile.name.endsWith('.xlsx') &&
      !selectedFile.name.endsWith('.xls') &&
      !selectedFile.name.endsWith('.csv')
    ) {
      toast({
        title: 'Formato não suportado',
        description: 'Envie um arquivo no formato Excel (.xlsx ou .xls) ou .csv.',
        variant: 'destructive',
      })
      return
    }

    setFile(selectedFile)
    setReadingFile(true)

    try {
      const data = await lerArquivoProspeccao(selectedFile)
      setHeaders(data.headers)
      setRawRows(data.rawRows)
      setSheetName(data.sheetName)
      setColumnMapping(data.suggestedMapping)

      if (data.rawRows.length === 0) {
        toast({
          title: 'Planilha sem dados',
          description: 'Nenhum registro encontrado no arquivo selecionado.',
          variant: 'destructive',
        })
        setReadingFile(false)
        return
      }

      setStep('mapping')
      toast({
        title: 'Arquivo carregado',
        description: `${data.rawRows.length} linhas e ${data.headers.length} colunas encontradas.`,
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao processar arquivo'
      toast({
        title: 'Erro ao abrir o arquivo',
        description: msg,
        variant: 'destructive',
      })
    } finally {
      setReadingFile(false)
    }
  }

  const [duplicatasDetectadas, setDuplicatasDetectadas] = useState(0)

  const handleProceedToPreview = () => {
    const { items: rows, duplicatasIgnoradas } = aplicarMapeamentoProspeccao(rawRows, columnMapping)
    if (!rows.length) {
      toast({
        title: 'Nenhum registro para importar',
        description: 'Verifique se as colunas estão corretamente mapeadas.',
        variant: 'destructive',
      })
      return
    }
    setDuplicatasDetectadas(duplicatasIgnoradas)
    setParsedRows(rows)
    setStep('preview')
  }

  const handleStartImport = async () => {
    if (!parsedRows.length) return

    setStep('importing')
    setImporting(true)
    setProgress({
      total: parsedRows.length,
      processados: 0,
      sucessos: 0,
      falhas: 0,
      atualTitulo: 'Iniciando gravação...',
    })

    try {
      const res = await importarLoteProspeccaoAtiva(parsedRows, (prog) => {
        setProgress(prog)
      })
      setResult(res)
      setStep('result')

      if (res.falhas === 0) {
        toast({
          title: 'Importação concluída!',
          description: `${res.sucessos} terrenos gravados com sucesso na Prospecção Ativa.`,
        })
      } else {
        toast({
          title: 'Importação finalizada com avisos',
          description: `${res.sucessos} gravados e ${res.falhas} erros encontrados.`,
          variant: 'destructive',
        })
      }

      if (onImportSuccess && res.sucessos > 0) {
        onImportSuccess()
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro na importação'
      toast({
        title: 'Falha durante importação',
        description: msg,
        variant: 'destructive',
      })
      setStep('preview')
    } finally {
      setImporting(false)
    }
  }

  // Estatísticas do preview
  const contagemPorFase = useMemo(() => {
    const mapa: Record<string, number> = {}
    for (const r of parsedRows) {
      const f = r.fase || 'Terreno Mapeado'
      mapa[f] = (mapa[f] || 0) + 1
    }
    return mapa
  }, [parsedRows])

  const totalValor = useMemo(
    () => parsedRows.reduce((acc, r) => acc + (r.valor_terreno || 0), 0),
    [parsedRows],
  )

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!importing) {
          onOpenChange(v)
          if (!v) resetState()
        }
      }}
    >
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-6 overflow-hidden">
        <DialogHeader className="space-y-1 shrink-0 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-lg bg-emerald-100 text-emerald-800">
              <FileSpreadsheet className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                Importar Terrenos — Prospecção Ativa
                <Badge
                  variant="outline"
                  className="text-[11px] font-normal border-emerald-200 text-emerald-800 bg-emerald-50"
                >
                  {step === 'upload' && 'Passo 1/3: Arquivo'}
                  {step === 'mapping' && 'Passo 2/3: Mapear Colunas'}
                  {step === 'preview' && 'Passo 3/3: Revisar Dados'}
                  {step === 'importing' && 'Gravando no banco...'}
                  {step === 'result' && 'Concluído'}
                </Badge>
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                {step === 'upload' &&
                  'Selecione uma planilha .xlsx, .xls ou .csv com seus terrenos de prospecção.'}
                {step === 'mapping' &&
                  'Confira o mapeamento das 10 colunas requeridas. Colunas irrelevantes são desconsideradas.'}
                {step === 'preview' &&
                  'Revise a distribuição dos terrenos pelas 6 colunas do Kanban antes de salvar.'}
                {step === 'importing' &&
                  'Gravando os registros na collection de Prospecção Ativa...'}
                {step === 'result' && 'Resultado final da importação em tempo de execução.'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto py-3 space-y-4">
          {/* PASSO 1: UPLOAD */}
          {step === 'upload' && (
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragOver(true)
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={(e) => {
                e.preventDefault()
                setIsDragOver(false)
                if (e.dataTransfer.files?.[0]) handleFileSelect(e.dataTransfer.files[0])
              }}
              className={`border-2 border-dashed rounded-xl p-8 text-center transition-all ${
                isDragOver
                  ? 'border-emerald-500 bg-emerald-50/50'
                  : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300'
              }`}
            >
              <input
                id={fileInputId}
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                disabled={readingFile}
                onChange={(e) => {
                  if (e.target.files?.[0]) handleFileSelect(e.target.files[0])
                }}
              />

              <div className="flex flex-col items-center justify-center space-y-3">
                <div className="grid size-12 place-items-center rounded-full bg-emerald-50 text-emerald-700">
                  {readingFile ? (
                    <Loader2 className="size-6 animate-spin" />
                  ) : (
                    <Upload className="size-6" />
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-800">
                    {file
                      ? file.name
                      : 'Clique para selecionar ou arraste o arquivo aqui (.xlsx ou .csv)'}
                  </p>
                  <p className="text-xs text-slate-500">
                    O arquivo é processado em tempo de execução e nenhum dado fica gravado em
                    código.
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="bg-white hover:bg-slate-100"
                  disabled={readingFile}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="mr-2 size-4 text-slate-600" />
                  {readingFile ? 'Processando arquivo...' : 'Escolher arquivo'}
                </Button>
              </div>
            </div>
          )}

          {/* PASSO 2: MAPEAMENTO DE COLUNAS */}
          {step === 'mapping' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                <div className="flex items-center gap-2 text-slate-700">
                  <Settings2 className="size-4 text-emerald-700 shrink-0" />
                  <span>
                    Planilha: <strong>{file?.name}</strong> ({rawRows.length} linhas detectadas)
                  </span>
                </div>
                <Badge variant="secondary" className="text-[10px]">
                  {Object.values(columnMapping).filter((v) => v !== 'ignorar').length} colunas
                  mapeadas
                </Badge>
              </div>

              <div className="rounded-lg border border-slate-200 overflow-hidden">
                <ScrollArea className="h-[360px]">
                  <Table>
                    <TableHeader className="bg-slate-50 sticky top-0 z-10">
                      <TableRow>
                        <TableHead className="w-1/2 text-xs font-semibold">
                          Coluna no Arquivo
                        </TableHead>
                        <TableHead className="w-1/2 text-xs font-semibold">
                          Campo no Sistema
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {headers.map((header) => {
                        const currentMapped = columnMapping[header] || 'ignorar'
                        const isIgnored = currentMapped === 'ignorar'

                        return (
                          <TableRow
                            key={header}
                            className={isIgnored ? 'opacity-60 bg-slate-50/40' : ''}
                          >
                            <TableCell className="text-xs font-medium text-slate-800 py-2.5">
                              {header}
                            </TableCell>
                            <TableCell className="py-2">
                              <Select
                                value={currentMapped}
                                onValueChange={(val) =>
                                  setColumnMapping((prev) => ({ ...prev, [header]: val }))
                                }
                              >
                                <SelectTrigger className="h-8 text-xs bg-white">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="ignorar" className="text-slate-400">
                                    (Desconsiderar / Ignorar)
                                  </SelectItem>
                                  {Object.entries(COLUNAS_MAPEAMENTO_PROSPECCAO).map(
                                    ([key, def]) => (
                                      <SelectItem key={key} value={key}>
                                        {def.label}
                                      </SelectItem>
                                    ),
                                  )}
                                </SelectContent>
                              </Select>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </ScrollArea>
              </div>

              <p className="text-[11px] text-slate-500">
                * As colunas como "Criador", "Criado em" e outras irrelevantes foram desconsideradas
                automaticamente. Quando a fase não corresponder a uma das 6 colunas, o terreno
                entrará como <strong>Terreno Mapeado</strong>.
              </p>
            </div>
          )}

          {/* PASSO 3: PREVIEW */}
          {step === 'preview' && (
            <div className="space-y-4">
              {/* Resumo por fase */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {Object.entries(contagemPorFase).map(([fase, qtd]) => (
                  <div key={fase} className="p-2.5 rounded-lg border bg-slate-50 text-xs">
                    <span className="text-slate-500 block text-[10px] font-medium uppercase truncate">
                      {fase}
                    </span>
                    <span className="text-sm font-bold text-slate-900">{qtd} terrenos</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between text-xs text-slate-600 px-1">
                <span>
                  Total a importar: <strong>{parsedRows.length} terrenos</strong>
                </span>
                {totalValor > 0 && (
                  <span>
                    Volume financeiro: <strong>{formatCurrencyBRL(totalValor)}</strong>
                  </span>
                )}
              </div>

              {duplicatasDetectadas > 0 && (
                <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800 flex items-center justify-between">
                  <span>Deduplicação ativada:</span>
                  <span className="font-semibold">
                    {duplicatasDetectadas} linhas duplicadas desconsideradas
                  </span>
                </div>
              )}

              {/* Tabela de amostra com conferência de Título e Parceiro 1 */}
              <div className="rounded-lg border border-slate-200 overflow-hidden bg-white">
                <div className="bg-emerald-50/70 border-b border-emerald-100 px-3 py-2 text-[11px] text-emerald-900 flex items-center justify-between">
                  <span className="font-semibold">
                    Pré-visualização: confira o Título do card e o Parceiro 1 mapeados
                  </span>
                  <span className="text-emerald-700">
                    Valores numéricos e preços são filtrados do título
                  </span>
                </div>
                <ScrollArea className="h-[280px]">
                  <Table>
                    <TableHeader className="bg-slate-50 sticky top-0 z-10">
                      <TableRow>
                        <TableHead className="text-xs font-semibold text-slate-700">
                          Título do Card
                        </TableHead>
                        <TableHead className="text-xs font-semibold text-slate-700">
                          Parceiro 1 (Nome / Celular)
                        </TableHead>
                        <TableHead className="text-xs font-semibold text-slate-700">
                          Empresa
                        </TableHead>
                        <TableHead className="text-xs font-semibold text-slate-700">
                          E-mail
                        </TableHead>
                        <TableHead className="text-xs font-semibold text-slate-700">Fase</TableHead>
                        <TableHead className="text-xs font-semibold text-slate-700">
                          Área (m²)
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {parsedRows.slice(0, 50).map((row, idx) => (
                        <TableRow key={idx} className="hover:bg-slate-50/80">
                          <TableCell className="text-xs font-semibold text-slate-900 max-w-[220px]">
                            <div className="truncate" title={row.titulo}>
                              {row.titulo}
                            </div>
                            {row.endereco && row.endereco !== row.titulo && (
                              <div
                                className="text-[10px] text-slate-400 truncate"
                                title={row.endereco}
                              >
                                {row.endereco}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-slate-800 max-w-[180px]">
                            {row.parceiro_1_nome ? (
                              <div className="space-y-0.5">
                                <span
                                  className="font-medium text-emerald-900 block truncate"
                                  title={row.parceiro_1_nome}
                                >
                                  {row.parceiro_1_nome}
                                </span>
                                {row.parceiro_1_celular && (
                                  <span className="text-[10px] text-slate-500 block truncate">
                                    {row.parceiro_1_celular}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400 italic font-normal text-[11px]">
                                (sem parceiro)
                              </span>
                            )}
                          </TableCell>
                          <TableCell
                            className="text-xs text-slate-600 max-w-[140px] truncate"
                            title={row.empresa || ''}
                          >
                            {row.empresa || '-'}
                          </TableCell>
                          <TableCell
                            className="text-xs text-slate-600 max-w-[150px] truncate"
                            title={row.email || ''}
                          >
                            {row.email || '-'}
                          </TableCell>
                          <TableCell className="text-xs">
                            <Badge
                              variant="outline"
                              className="text-[10px] bg-slate-50 font-normal"
                            >
                              {row.fase}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-slate-600 whitespace-nowrap">
                            {row.area_total_m2
                              ? `${row.area_total_m2.toLocaleString('pt-BR')} m²`
                              : '-'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              </div>
              {parsedRows.length > 30 && (
                <p className="text-[11px] text-slate-400 text-center">
                  Mostrando os 30 primeiros de {parsedRows.length} terrenos identificados.
                </p>
              )}
            </div>
          )}

          {/* PASSO 4: IMPORTANDO */}
          {step === 'importing' && (
            <div className="py-8 flex flex-col items-center justify-center space-y-4">
              <Loader2 className="size-10 animate-spin text-emerald-600" />
              <div className="text-center space-y-1">
                <p className="text-sm font-semibold text-slate-800">
                  Importando registros em tempo de execução...
                </p>
                <p className="text-xs text-slate-500">
                  {progress
                    ? `${progress.processados} de ${progress.total} terrenos gravados`
                    : 'Aguarde...'}
                </p>
              </div>

              {progress && (
                <div className="w-full max-w-md space-y-1">
                  <Progress
                    value={
                      progress.total > 0
                        ? Math.round((progress.processados / progress.total) * 100)
                        : 0
                    }
                    className="h-2"
                  />
                  <p className="text-[10px] text-slate-400 truncate text-center">
                    {progress.atualTitulo}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* PASSO 5: RESULTADO */}
          {step === 'result' && result && (
            <div className="py-6 flex flex-col items-center justify-center space-y-4">
              <div className="grid size-12 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="size-6" />
              </div>
              <div className="text-center space-y-1">
                <h3 className="text-base font-bold text-slate-900">Importação Concluída</h3>
                <p className="text-xs text-slate-500">
                  {result.sucessos} terrenos foram gravados com sucesso na Prospecção Ativa.
                </p>
                {result.falhas > 0 && (
                  <p className="text-xs text-red-600">
                    {result.falhas} terrenos falharam ao gravar.
                  </p>
                )}
              </div>

              {result.erros.length > 0 && (
                <div className="w-full max-h-32 overflow-y-auto rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 space-y-1">
                  {result.erros.map((e, idx) => (
                    <p key={idx}>{e}</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="border-t border-slate-100 pt-3 gap-2">
          {step === 'mapping' && (
            <>
              <Button variant="outline" size="sm" onClick={() => setStep('upload')}>
                <ArrowLeft className="mr-1.5 size-3.5" /> Voltar
              </Button>
              <Button
                size="sm"
                className="bg-emerald-700 hover:bg-emerald-800 text-white"
                onClick={handleProceedToPreview}
              >
                Revisar dados <ArrowRight className="ml-1.5 size-3.5" />
              </Button>
            </>
          )}

          {step === 'preview' && (
            <>
              <Button variant="outline" size="sm" onClick={() => setStep('mapping')}>
                <ArrowLeft className="mr-1.5 size-3.5" /> Ajustar mapeamento
              </Button>
              <Button
                size="sm"
                className="bg-emerald-700 hover:bg-emerald-800 text-white"
                onClick={handleStartImport}
              >
                Confirmar e Gravar ({parsedRows.length})
              </Button>
            </>
          )}

          {step === 'result' && (
            <Button
              size="sm"
              className="bg-emerald-700 hover:bg-emerald-800 text-white w-full sm:w-auto"
              onClick={() => {
                onOpenChange(false)
                resetState()
              }}
            >
              Fechar
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
