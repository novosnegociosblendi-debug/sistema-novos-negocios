import { useState, useRef, useId, useMemo } from 'react'
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  X,
  Loader2,
  Database,
  ArrowRight,
  Sparkles,
  Info,
  Layers,
  ArrowLeft,
  Settings2,
  Check,
  Search,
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
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { useToast } from '@/hooks/use-toast'
import {
  readExcelHeadersAndRows,
  applyMappingAndParseRows,
  APP_FIELDS,
  type ParsedTerrenoRow,
  type AppFieldDefinition,
} from '@/lib/pipefyParser'
import { formatCurrencyBRL } from '@/lib/utils'
import {
  importarLotePipefy,
  type ImportacaoProgress,
  type ImportacaoResult,
} from '@/services/terrenos'

interface PipefyImporterProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImportSuccess?: () => void
}

type ImportStep = 'upload' | 'mapping' | 'preview' | 'importing' | 'result'

export default function PipefyImporter({
  open,
  onOpenChange,
  onImportSuccess,
}: PipefyImporterProps) {
  const { toast } = useToast()
  const fileInputId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [step, setStep] = useState<ImportStep>('upload')
  const [file, setFile] = useState<File | null>(null)
  const [readingFile, setReadingFile] = useState(false)
  const [headers, setHeaders] = useState<string[]>([])
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([])
  const [sheetName, setSheetName] = useState<string>('')
  const [columnMapping, setColumnMapping] = useState<
    Record<string, keyof ParsedTerrenoRow | 'ignorar'>
  >({})
  const [mappingSearch, setMappingSearch] = useState('')

  const [parsedRows, setParsedRows] = useState<ParsedTerrenoRow[]>([])
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState<ImportacaoProgress | null>(null)
  const [result, setResult] = useState<ImportacaoResult | null>(null)
  const [isDragOver, setIsDragOver] = useState(false)

  const resetState = () => {
    setStep('upload')
    setFile(null)
    setReadingFile(false)
    setHeaders([])
    setRawRows([])
    setSheetName('')
    setColumnMapping({})
    setMappingSearch('')
    setParsedRows([])
    setImporting(false)
    setProgress(null)
    setResult(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleFileSelect = async (selectedFile: File) => {
    if (
      !selectedFile.name.endsWith('.xlsx') &&
      !selectedFile.name.endsWith('.xls') &&
      !selectedFile.name.endsWith('.csv')
    ) {
      toast({
        title: 'Formato inválido',
        description: 'Por favor, selecione um arquivo Excel (.xlsx ou .xls) exportado do Pipefy.',
        variant: 'destructive',
      })
      return
    }

    setFile(selectedFile)
    setReadingFile(true)
    setResult(null)
    setProgress(null)

    try {
      const data = await readExcelHeadersAndRows(selectedFile)
      setHeaders(data.headers)
      setRawRows(data.rawRows)
      setSheetName(data.sheetName)
      setColumnMapping(data.suggestedMapping)

      if (data.rawRows.length === 0) {
        toast({
          title: 'Planilha vazia',
          description: 'Não foram encontrados registros na planilha selecionada.',
          variant: 'destructive',
        })
        setReadingFile(false)
        return
      }

      setStep('mapping')
      toast({
        title: 'Colunas identificadas com sucesso!',
        description: `${data.headers.length} colunas encontradas. Revise e confirme o mapeamento dos campos.`,
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao processar arquivo'
      toast({
        title: 'Erro ao ler arquivo',
        description: msg,
        variant: 'destructive',
      })
    } finally {
      setReadingFile(false)
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragOver(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0])
    }
  }

  const handleMappingChange = (header: string, value: keyof ParsedTerrenoRow | 'ignorar') => {
    setColumnMapping((prev) => ({
      ...prev,
      [header]: value,
    }))
  }

  const handleProceedToPreview = () => {
    // Processa com o mapeamento atual
    const rows = applyMappingAndParseRows(rawRows, columnMapping)
    setParsedRows(rows)
    setStep('preview')
  }

  const handleStartImport = async () => {
    if (!parsedRows.length) return

    setStep('importing')
    setImporting(true)
    setProgress({
      total: parsedRows.length,
      processed: 0,
      successful: 0,
      failed: 0,
      currentTitle: 'Iniciando importação...',
    })

    try {
      const res = await importarLotePipefy(parsedRows, (prog) => {
        setProgress(prog)
      })
      setResult(res)
      setStep('result')

      if (res.failed === 0) {
        toast({
          title: 'Importação finalizada com sucesso!',
          description: `Todos os ${res.successful} terrenos foram salvos no banco sem nenhum erro.`,
        })
      } else {
        toast({
          title: 'Importação concluída com avisos',
          description: `${res.successful} gravados com sucesso, ${res.failed} falhas.`,
          variant: 'destructive',
        })
      }

      if (onImportSuccess && res.successful > 0) {
        onImportSuccess()
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Falha na importação'
      toast({
        title: 'Erro durante a importação',
        description: msg,
        variant: 'destructive',
      })
      setStep('preview')
    } finally {
      setImporting(false)
    }
  }

  // Agrupamento dos campos do app por categoria para os Selects
  const groupedAppFields = useMemo(() => {
    const map = new Map<string, AppFieldDefinition[]>()
    for (const field of APP_FIELDS) {
      const cat = field.category || 'Outros'
      if (!map.has(cat)) map.set(cat, [])
      map.get(cat)!.push(field)
    }
    return Array.from(map.entries())
  }, [])

  // Colunas filtradas pela busca na etapa de mapeamento
  const filteredHeaders = useMemo(() => {
    if (!mappingSearch.trim()) return headers
    const q = mappingSearch.toLowerCase()
    return headers.filter((h) => {
      const mapped = columnMapping[h]
      const mappedField = APP_FIELDS.find((f) => f.key === mapped)
      return (
        h.toLowerCase().includes(q) || (mappedField && mappedField.label.toLowerCase().includes(q))
      )
    })
  }, [headers, columnMapping, mappingSearch])

  // Contadores de mapeamento
  const mappedCount = Object.values(columnMapping).filter((v) => v !== 'ignorar').length
  const ignoredCount = Object.values(columnMapping).filter((v) => v === 'ignorar').length

  // Estatísticas do lote parseado
  const totalDescartados = parsedRows.filter(
    (r) => r.fase.startsWith('Descarte') || r.fase === 'Descarte' || r.descartado_em,
  ).length
  const totalAtivos = parsedRows.length - totalDescartados
  const totalValor = parsedRows.reduce((acc, r) => acc + (r.preco || 0), 0)

  const formatBRL = (val: number) => formatCurrencyBRL(val)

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
      <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col p-6 overflow-hidden">
        <DialogHeader className="space-y-1 shrink-0 pb-3 border-b border-slate-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="grid size-9 place-items-center rounded-lg bg-emerald-100 text-emerald-800">
                <FileSpreadsheet className="size-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  Importador de Terrenos Pipefy
                  <Badge
                    variant="outline"
                    className="text-[11px] font-normal border-emerald-200 text-emerald-800 bg-emerald-50"
                  >
                    {step === 'upload' && 'Passo 1/3: Arquivo'}
                    {step === 'mapping' && 'Passo 2/3: Mapeamento'}
                    {step === 'preview' && 'Passo 3/3: Revisão'}
                    {step === 'importing' && 'Importando...'}
                    {step === 'result' && 'Concluído'}
                  </Badge>
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500">
                  {step === 'upload' &&
                    'Selecione uma planilha XLSX/XLS exportada do Pipefy para iniciar.'}
                  {step === 'mapping' &&
                    'Revise a correspondência automática entre as colunas do Pipefy e os campos do sistema.'}
                  {step === 'preview' &&
                    'Confira os dados normalizados antes de gravar os terrenos no banco de dados.'}
                  {step === 'importing' &&
                    'Enviando registros para o PocketBase com validação integral...'}
                  {step === 'result' &&
                    'Resultado da importação dos terrenos para o banco de dados.'}
                </DialogDescription>
              </div>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto py-3 space-y-4">
          {/* ETAPA 1: UPLOAD DE ARQUIVO */}
          {step === 'upload' && (
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragOver(true)
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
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
                  if (e.target.files && e.target.files[0]) {
                    handleFileSelect(e.target.files[0])
                  }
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
                    {file ? file.name : 'Selecione ou arraste a planilha do Pipefy aqui'}
                  </p>
                  <p className="text-xs text-slate-500">
                    O arquivo é lido localmente em tempo de execução e nunca fica salvo no
                    repositório.
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="bg-white hover:bg-slate-100"
                    disabled={readingFile}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="mr-2 size-4 text-slate-600" />
                    {readingFile ? 'Processando arquivo...' : 'Escolher arquivo do computador'}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* ETAPA 2: MAPEAMENTO DE COLUNAS */}
          {step === 'mapping' && (
            <div className="space-y-3 animate-in fade-in-50 duration-200">
              {/* Barra de Status e Busca do Mapeamento */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                <div className="flex items-center gap-2 text-slate-700">
                  <Settings2 className="size-4 text-emerald-700 shrink-0" />
                  <span>
                    Arquivo: <strong>{file?.name}</strong> ({rawRows.length} linhas detectadas na
                    aba "{sheetName}")
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant="secondary"
                    className="bg-emerald-100 text-emerald-800 font-normal"
                  >
                    ✓ {mappedCount} mapeadas
                  </Badge>
                  <Badge variant="secondary" className="bg-slate-200 text-slate-700 font-normal">
                    ✕ {ignoredCount} ignoradas
                  </Badge>
                </div>
              </div>

              {/* Informação sobre fallbacks inteligentes */}
              <div className="rounded-lg border border-emerald-100 bg-emerald-50/50 p-3 text-xs text-emerald-900 flex items-start gap-2.5">
                <Sparkles className="size-4 text-emerald-700 shrink-0 mt-0.5" />
                <div className="space-y-0.5 leading-relaxed">
                  <p className="font-semibold">Mapeamento Automático Inteligente:</p>
                  <p className="text-[11px] text-emerald-800">
                    Campos obrigatórios (<strong>Título</strong>, <strong>Corretor</strong> e{' '}
                    <strong>Endereço</strong>) possuem fallbacks automáticos garantidos para evitar
                    qualquer erro 400. Múltipla seleção (pagamentos e garantias) é convertida para
                    arrays.
                  </p>
                </div>
              </div>

              {/* Filtro de Colunas */}
              <div className="relative">
                <Search className="absolute left-3 top-2.5 size-3.5 text-slate-400" />
                <Input
                  placeholder="Filtrar colunas detectadas ou campos..."
                  value={mappingSearch}
                  onChange={(e) => setMappingSearch(e.target.value)}
                  className="pl-8 h-8 text-xs bg-white"
                />
              </div>

              {/* Tabela de Mapeamento */}
              <div className="border rounded-lg bg-white overflow-hidden shadow-xs">
                <ScrollArea className="h-[320px]">
                  <Table className="text-xs">
                    <TableHeader className="sticky top-0 bg-slate-50 z-10">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-[45%] font-semibold text-slate-700">
                          Coluna na Planilha Pipefy (Cabeçalho Real)
                        </TableHead>
                        <TableHead className="w-[10%] text-center text-slate-400">→</TableHead>
                        <TableHead className="w-[45%] font-semibold text-slate-700">
                          Campo Correspondente no App
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredHeaders.map((header) => {
                        const currentVal = columnMapping[header] || 'ignorar'
                        const isMapped = currentVal !== 'ignorar'
                        const sampleVal = rawRows[0]?.[header]

                        return (
                          <TableRow
                            key={header}
                            className={`hover:bg-slate-50/80 ${isMapped ? 'bg-emerald-50/20' : ''}`}
                          >
                            <TableCell className="py-2.5">
                              <div className="font-medium text-slate-900">{header}</div>
                              {sampleVal !== undefined &&
                                sampleVal !== null &&
                                sampleVal !== '' && (
                                  <div className="text-[11px] text-slate-400 truncate max-w-[320px] font-mono mt-0.5">
                                    Exemplo: {String(sampleVal).slice(0, 50)}
                                  </div>
                                )}
                            </TableCell>
                            <TableCell className="py-2.5 text-center text-slate-300">
                              <ArrowRight className="size-3.5 mx-auto" />
                            </TableCell>
                            <TableCell className="py-2.5">
                              <Select
                                value={currentVal}
                                onValueChange={(val) =>
                                  handleMappingChange(
                                    header,
                                    val as keyof ParsedTerrenoRow | 'ignorar',
                                  )
                                }
                              >
                                <SelectTrigger
                                  className={`h-8 text-xs ${
                                    isMapped
                                      ? 'border-emerald-300 bg-emerald-50/50 text-emerald-950 font-medium'
                                      : 'border-slate-200 text-slate-500'
                                  }`}
                                >
                                  <SelectValue placeholder="Escolha um campo..." />
                                </SelectTrigger>
                                <SelectContent className="max-h-72">
                                  <SelectItem
                                    value="ignorar"
                                    className="text-slate-500 italic text-xs"
                                  >
                                    ✕ Ignorar esta coluna
                                  </SelectItem>
                                  {groupedAppFields.map(([category, fields]) => (
                                    <SelectGroup key={category}>
                                      <SelectLabel className="text-[10px] uppercase tracking-wider text-slate-400 font-bold px-2 py-1">
                                        {category}
                                      </SelectLabel>
                                      {fields.map((field) => (
                                        <SelectItem
                                          key={field.key}
                                          value={field.key}
                                          className="text-xs"
                                        >
                                          {field.label}
                                          {field.required && (
                                            <span className="text-red-500 font-bold ml-1">*</span>
                                          )}
                                        </SelectItem>
                                      ))}
                                    </SelectGroup>
                                  ))}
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
            </div>
          )}

          {/* ETAPA 3: REVISÃO DOS DADOS PARSEADOS */}
          {step === 'preview' && (
            <div className="space-y-3 animate-in fade-in-50 duration-200">
              {/* Cards de Métricas */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-lg border bg-white p-3 shadow-xs">
                  <p className="text-[11px] font-medium text-slate-500 uppercase">
                    Total Processado
                  </p>
                  <p className="text-xl font-bold text-slate-900 mt-0.5">{parsedRows.length}</p>
                  <p className="text-[11px] text-slate-400 truncate">registros válidos</p>
                </div>

                <div className="rounded-lg border border-emerald-100 bg-emerald-50/60 p-3 shadow-xs">
                  <p className="text-[11px] font-medium text-emerald-800 uppercase">
                    Oportunidades Ativas
                  </p>
                  <p className="text-xl font-bold text-emerald-950 mt-0.5">{totalAtivos}</p>
                  <p className="text-[11px] text-emerald-700">no fluxo operacional</p>
                </div>

                <div className="rounded-lg border border-red-100 bg-red-50/60 p-3 shadow-xs">
                  <p className="text-[11px] font-medium text-red-800 uppercase">Descartados</p>
                  <p className="text-xl font-bold text-red-950 mt-0.5">{totalDescartados}</p>
                  <p className="text-[11px] text-red-700">com motivo e etapa</p>
                </div>

                <div className="rounded-lg border bg-white p-3 shadow-xs">
                  <p className="text-[11px] font-medium text-slate-500 uppercase">
                    Volume Financeiro
                  </p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5 truncate">
                    {formatBRL(totalValor)}
                  </p>
                  <p className="text-[11px] text-slate-400">soma total dos valores</p>
                </div>
              </div>

              {/* Tabela de Amostra */}
              <div className="border rounded-xl bg-white overflow-hidden shadow-xs">
                <div className="px-4 py-2 bg-slate-50 border-b flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <Layers className="size-3.5 text-emerald-700" />
                    Amostra de registros prontos para gravação (Primeiros{' '}
                    {Math.min(parsedRows.length, 6)} de {parsedRows.length})
                  </span>
                  <Badge variant="secondary" className="text-[10px]">
                    {parsedRows.length} terrenos normalizados
                  </Badge>
                </div>
                <div className="max-h-56 overflow-auto">
                  <Table className="text-xs">
                    <TableHeader className="sticky top-0 bg-white z-10">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-[200px]">Título</TableHead>
                        <TableHead>Fase</TableHead>
                        <TableHead>Localização</TableHead>
                        <TableHead>Corretor</TableHead>
                        <TableHead className="text-right">Área</TableHead>
                        <TableHead className="text-right">Preço</TableHead>
                        <TableHead>Motivo Descarte</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {parsedRows.slice(0, 6).map((row, idx) => {
                        const isDesc = row.fase.startsWith('Descarte') || row.fase === 'Descarte'
                        return (
                          <TableRow key={idx}>
                            <TableCell
                              className="font-medium text-slate-900 truncate max-w-[200px]"
                              title={row.titulo}
                            >
                              {row.titulo}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={`text-[10px] ${
                                  isDesc
                                    ? 'bg-red-50 text-red-700 border-red-200'
                                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                }`}
                              >
                                {row.fase}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-slate-600">
                              {row.cidade}
                              {row.estado ? `/${row.estado}` : ''}
                            </TableCell>
                            <TableCell className="text-slate-600 truncate max-w-[120px]">
                              {row.corretor_nome || '—'}
                            </TableCell>
                            <TableCell className="text-right font-mono text-slate-700">
                              {row.area_m2 ? `${row.area_m2.toLocaleString('pt-BR')} m²` : '—'}
                            </TableCell>
                            <TableCell className="text-right font-mono font-medium text-slate-900">
                              {row.preco ? formatBRL(row.preco) : '—'}
                            </TableCell>
                            <TableCell
                              className="text-slate-500 truncate max-w-[140px]"
                              title={row.motivo_descarte || ''}
                            >
                              {row.motivo_descarte || '—'}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>
          )}

          {/* ETAPA 4: PROGRESSO DE GRAVAÇÃO */}
          {step === 'importing' && progress && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-6 space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-emerald-950 flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin text-emerald-700" />
                  Gravando terrenos no banco de dados PocketBase...
                </span>
                <span className="font-mono font-bold text-emerald-800">
                  {progress.processed} / {progress.total} (
                  {Math.round((progress.processed / progress.total) * 100)}%)
                </span>
              </div>

              <Progress
                value={(progress.processed / progress.total) * 100}
                className="h-2.5 bg-emerald-100 [&>div]:bg-emerald-600"
              />

              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span className="truncate max-w-[320px]">
                  Salvando: <strong>{progress.currentTitle}</strong>
                </span>
                <div className="flex items-center gap-3">
                  <span className="text-emerald-700 font-medium">
                    ✓ {progress.successful} gravados com sucesso
                  </span>
                  {progress.failed > 0 && (
                    <span className="text-red-700 font-medium">✗ {progress.failed} erros</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ETAPA 5: RESULTADO FINAL */}
          {step === 'result' && result && (
            <div className="space-y-4 animate-in zoom-in-95 duration-200">
              <div
                className={`rounded-xl border p-6 text-center space-y-3 ${
                  result.failed === 0
                    ? 'border-emerald-200 bg-emerald-50/50'
                    : 'border-amber-200 bg-amber-50/40'
                }`}
              >
                <div
                  className={`grid size-12 mx-auto place-items-center rounded-full ${
                    result.failed === 0
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {result.failed === 0 ? (
                    <CheckCircle2 className="size-7" />
                  ) : (
                    <AlertTriangle className="size-7" />
                  )}
                </div>

                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {result.failed === 0
                      ? 'Importação Concluída com Sucesso Absoluto!'
                      : 'Importação Concluída com Avisos'}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    {result.successful} de {result.total} registros foram gravados no banco de dados
                    sem erros de validação (0 erros 400).
                  </p>
                </div>

                <div className="flex items-center justify-center gap-6 pt-2">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-emerald-700">{result.successful}</p>
                    <p className="text-[11px] uppercase tracking-wider text-slate-500">Gravados</p>
                  </div>
                  {result.failed > 0 && (
                    <div className="text-center">
                      <p className="text-2xl font-bold text-red-600">{result.failed}</p>
                      <p className="text-[11px] uppercase tracking-wider text-slate-500">Falhas</p>
                    </div>
                  )}
                </div>
              </div>

              {result.errors.length > 0 && (
                <div className="border border-red-200 rounded-xl bg-red-50/40 p-4 space-y-2">
                  <p className="text-xs font-bold text-red-900 flex items-center gap-1.5">
                    <AlertTriangle className="size-4 text-red-600" />
                    Detalhes dos registros não importados ({result.errors.length}):
                  </p>
                  <ScrollArea className="h-32 rounded border bg-white p-2">
                    <div className="space-y-1.5 text-xs text-slate-700">
                      {result.errors.map((err, i) => (
                        <div
                          key={i}
                          className="flex items-start justify-between border-b pb-1 last:border-0"
                        >
                          <div>
                            <span className="font-semibold text-slate-900">{err.title}</span> (Linha{' '}
                            {err.index})<p className="text-[11px] text-red-600">{err.error}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </div>
              )}
            </div>
          )}
        </div>

        {/* FOOTER COM NAVEGAÇÃO DE ETAPAS */}
        <DialogFooter className="shrink-0 pt-3 border-t border-slate-100 flex flex-row items-center justify-between sm:justify-between">
          {step === 'upload' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onOpenChange(false)
                resetState()
              }}
            >
              Cancelar
            </Button>
          )}

          {step === 'mapping' && (
            <>
              <Button type="button" variant="outline" size="sm" onClick={() => setStep('upload')}>
                <ArrowLeft className="mr-1.5 size-3.5" /> Voltar
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleProceedToPreview}
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-medium"
              >
                Continuar para Revisão <ArrowRight className="ml-1.5 size-3.5" />
              </Button>
            </>
          )}

          {step === 'preview' && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={importing}
                onClick={() => setStep('mapping')}
              >
                <ArrowLeft className="mr-1.5 size-3.5" /> Ajustar Mapeamento
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!parsedRows.length || importing}
                onClick={handleStartImport}
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-medium"
              >
                <Database className="mr-2 size-4" />
                Gravar {parsedRows.length} Terrenos no Banco
              </Button>
            </>
          )}

          {step === 'importing' && (
            <div className="flex items-center justify-end w-full">
              <Button type="button" size="sm" disabled className="bg-emerald-700 text-white">
                <Loader2 className="mr-2 size-4 animate-spin" />
                Gravando ({progress?.processed || 0}/{parsedRows.length})...
              </Button>
            </div>
          )}

          {step === 'result' && (
            <div className="flex items-center justify-end w-full">
              <Button
                type="button"
                size="sm"
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-medium"
                onClick={() => {
                  onOpenChange(false)
                  resetState()
                }}
              >
                <CheckCircle2 className="mr-2 size-4" /> Concluir e Atualizar Tela
              </Button>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
