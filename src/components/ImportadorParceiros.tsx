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
  Users,
  CopyCheck,
  Filter,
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
import { formatarDataBR } from '@/lib/utils'
import {
  lerArquivoPlanilhaParceiros,
  processarEDeduplicarLinhas,
  CAMPOS_MAPEAMENTO_PARCEIRO,
} from '@/lib/parceirosImportadorParser'
import {
  salvarCorretorDeduplicado,
  listarParceirosCadastrados,
} from '@/services/crm-parceiros-contato'
import type { NovoParceiroCadastroInput, ParceiroCadastroItem } from '@/types/parceiros-cadastro'

interface ImportadorParceirosProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImportSuccess?: () => void
}

type Step = 'upload' | 'mapping' | 'preview' | 'importing' | 'result'

export default function ImportadorParceiros({
  open,
  onOpenChange,
  onImportSuccess,
}: ImportadorParceirosProps) {
  const { toast } = useToast()
  const fileInputId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [step, setStep] = useState<Step>('upload')
  const [file, setFile] = useState<File | null>(null)
  const [readingFile, setReadingFile] = useState(false)
  const [headers, setHeaders] = useState<string[]>([])
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([])
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({})
  const [parsedRows, setParsedRows] = useState<NovoParceiroCadastroInput[]>([])
  const [duplicatasDetectadas, setDuplicatasDetectadas] = useState(0)
  const [linhasVaziasIgnoradas, setLinhasVaziasIgnoradas] = useState(0)

  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState<{
    total: number
    processados: number
    sucessos: number
    novos: number
    mesclados: number
    falhas: number
    atualNome: string
  } | null>(null)

  const [result, setResult] = useState<{
    total: number
    novos: number
    mesclados: number
    falhas: number
  } | null>(null)

  const [isDragOver, setIsDragOver] = useState(false)

  const resetState = () => {
    setStep('upload')
    setFile(null)
    setReadingFile(false)
    setHeaders([])
    setRawRows([])
    setColumnMapping({})
    setParsedRows([])
    setDuplicatasDetectadas(0)
    setLinhasVaziasIgnoradas(0)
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
        description: 'Envie um arquivo no formato Excel (.xlsx, .xls) ou .csv.',
        variant: 'destructive',
      })
      return
    }

    setFile(selectedFile)
    setReadingFile(true)

    try {
      const data = await lerArquivoPlanilhaParceiros(selectedFile)
      setHeaders(data.headers)
      setRawRows(data.rawRows)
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
        description: `${data.rawRows.length} linhas detectadas na planilha.`,
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao processar arquivo'
      toast({
        title: 'Erro ao abrir arquivo',
        description: msg,
        variant: 'destructive',
      })
    } finally {
      setReadingFile(false)
    }
  }

  const handleProceedToPreview = () => {
    const { registrosValidos, duplicatasMescladas, linhasIgnoradasVazias } =
      processarEDeduplicarLinhas(rawRows, columnMapping)

    if (!registrosValidos.length) {
      toast({
        title: 'Nenhum corretor identificado',
        description: 'Verifique se ao menos a coluna de Nome ou Telefone foi mapeada.',
        variant: 'destructive',
      })
      return
    }

    setParsedRows(registrosValidos)
    setDuplicatasDetectadas(duplicatasMescladas)
    setLinhasVaziasIgnoradas(linhasIgnoradasVazias)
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
      novos: 0,
      mesclados: 0,
      falhas: 0,
      atualNome: 'Carregando base existente para deduplicação cruzada...',
    })

    try {
      // Carregar corretores já existentes no banco para deduplicar contra eles
      const baseExistente: ParceiroCadastroItem[] = await listarParceirosCadastrados()

      let novosCount = 0
      let mescladosCount = 0
      let falhasCount = 0

      for (let i = 0; i < parsedRows.length; i++) {
        const item = parsedRows[i]
        setProgress({
          total: parsedRows.length,
          processados: i,
          sucessos: novosCount + mescladosCount,
          novos: novosCount,
          mesclados: mescladosCount,
          falhas: falhasCount,
          atualNome: item.nome || 'Processando...',
        })

        try {
          const res = await salvarCorretorDeduplicado(item, baseExistente)
          if (res.novo) {
            novosCount++
            baseExistente.push(res.record)
          } else {
            mescladosCount++
            // Atualizar na base em memória
            const idx = baseExistente.findIndex((b) => b.id === res.record.id)
            if (idx >= 0) baseExistente[idx] = res.record
          }
        } catch (itemErr) {
          console.error('Falha ao salvar corretor:', item.nome, itemErr)
          falhasCount++
        }
      }

      setResult({
        total: parsedRows.length,
        novos: novosCount,
        mesclados: mescladosCount + duplicatasDetectadas,
        falhas: falhasCount,
      })
      setStep('result')

      toast({
        title: 'Importação concluída com sucesso!',
        description: `${novosCount} novos corretores cadastrados e ${mescladosCount + duplicatasDetectadas} duplicatas mescladas com segurança.`,
      })

      if (onImportSuccess) {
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
  const contagemPorStatus = useMemo(() => {
    const mapa: Record<string, number> = {}
    for (const r of parsedRows) {
      const s = r.status_do_contato || 'Ativo'
      mapa[s] = (mapa[s] || 0) + 1
    }
    return mapa
  }, [parsedRows])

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
                Importar Parceiros & Controle de Contato
                <Badge
                  variant="outline"
                  className="text-[11px] font-normal border-emerald-200 text-emerald-800 bg-emerald-50"
                >
                  {step === 'upload' && 'Passo 1/3: Arquivo'}
                  {step === 'mapping' && 'Passo 2/3: Mapear Colunas'}
                  {step === 'preview' && 'Passo 3/3: Revisar Deduplicação'}
                  {step === 'importing' && 'Gravando no banco...'}
                  {step === 'result' && 'Concluído'}
                </Badge>
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                {step === 'upload' &&
                  'Selecione a planilha de parceiros (.xlsx, .xls ou .csv) inspirada no controle de contatos.'}
                {step === 'mapping' &&
                  'Mapeie as colunas da sua planilha. O contador de dias sem contato e semáforo serão calculados em tempo real.'}
                {step === 'preview' &&
                  'Revise a deduplicação automática: corretores com mesmo telefone ou e-mail são mesclados para evitar alertas duplicados.'}
                {step === 'importing' && 'Gravando corretores na base PocketBase...'}
                {step === 'result' && 'Resultado final da importação e consolidação.'}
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
                      : 'Clique para selecionar ou arraste o arquivo da planilha aqui (.xlsx ou .csv)'}
                  </p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Compatível com a planilha "Parceiros e controle contato" (Nível, Nome, Empresa,
                    Município, E-mail, Telefone, Status do Contato, Teve Resposta?, Data Último
                    Contato, Anotações).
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
                  {readingFile ? 'Lendo planilha...' : 'Escolher arquivo'}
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
                          Coluna na Planilha
                        </TableHead>
                        <TableHead className="w-1/2 text-xs font-semibold">
                          Campo no CRM de Parceiros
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
                                  {Object.entries(CAMPOS_MAPEAMENTO_PARCEIRO).map(([key, def]) => (
                                    <SelectItem key={key} value={key}>
                                      {def.label}
                                    </SelectItem>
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

              <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-lg text-[11px] text-emerald-900 space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5 text-emerald-700" />
                  Deduplicação automática ativada:
                </p>
                <p>
                  Colunas calculadas como "Dias Sem Contato" e "Status de Inatividade" são ignoradas
                  da planilha porque o sistema calcula em tempo real pela data. Cadastros com mesmo
                  telefone ou e-mail serão mesclados em um único corretor.
                </p>
              </div>
            </div>
          )}

          {/* PASSO 3: PREVIEW */}
          {step === 'preview' && (
            <div className="space-y-4">
              {/* Destaque de Deduplicação */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/70 text-xs">
                  <span className="text-emerald-800 block text-[10px] font-bold uppercase">
                    Corretores Consolidados
                  </span>
                  <span className="text-xl font-bold text-emerald-950">
                    {parsedRows.length} parceiros
                  </span>
                </div>
                <div className="p-3 rounded-lg border border-blue-200 bg-blue-50/70 text-xs">
                  <span className="text-blue-800 block text-[10px] font-bold uppercase flex items-center gap-1">
                    <CopyCheck className="size-3 text-blue-700" />
                    Duplicatas Mescladas
                  </span>
                  <span className="text-xl font-bold text-blue-950">
                    {duplicatasDetectadas} mescladas
                  </span>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs">
                  <span className="text-slate-500 block text-[10px] font-bold uppercase">
                    Linhas Vazias Ignoradas
                  </span>
                  <span className="text-xl font-bold text-slate-800">
                    {linhasVaziasIgnoradas} linhas
                  </span>
                </div>
              </div>

              {/* Status do Contato */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                <span className="font-semibold text-slate-700">Status dos Contatos:</span>
                {Object.entries(contagemPorStatus).map(([status, qtd]) => (
                  <Badge key={status} variant="outline" className="text-[11px] bg-white">
                    {status}: {qtd}
                  </Badge>
                ))}
              </div>

              {/* Tabela de amostra */}
              <div className="rounded-lg border border-slate-200 overflow-hidden">
                <ScrollArea className="h-[280px]">
                  <Table>
                    <TableHeader className="bg-slate-50 sticky top-0 z-10">
                      <TableRow>
                        <TableHead className="text-xs">Nível</TableHead>
                        <TableHead className="text-xs">Corretor</TableHead>
                        <TableHead className="text-xs">Empresa</TableHead>
                        <TableHead className="text-xs">Telefone</TableHead>
                        <TableHead className="text-xs">Status Contato</TableHead>
                        <TableHead className="text-xs">Último Contato</TableHead>
                        <TableHead className="text-xs">Anotação</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {parsedRows.slice(0, 30).map((row, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="text-xs font-bold text-slate-700">
                            Nível {row.nivel || '2'}
                          </TableCell>
                          <TableCell className="text-xs font-semibold text-slate-900 max-w-[160px] truncate">
                            {row.nome}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600 max-w-[140px] truncate">
                            {row.empresa || '-'}
                          </TableCell>
                          <TableCell className="text-xs text-slate-700 font-mono">
                            {row.telefone || '-'}
                          </TableCell>
                          <TableCell className="text-xs">
                            <Badge
                              variant="outline"
                              className={`text-[10px] ${
                                row.status_do_contato === 'Ativo'
                                  ? 'border-emerald-300 text-emerald-800 bg-emerald-50'
                                  : 'border-slate-200 text-slate-600 bg-slate-50'
                              }`}
                            >
                              {row.status_do_contato}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-slate-600 whitespace-nowrap">
                            {row.data_ultimo_contato
                              ? formatarDataBR(row.data_ultimo_contato)
                              : 'Nunca contatado'}
                          </TableCell>
                          <TableCell className="text-xs text-slate-500 max-w-[200px] truncate">
                            {row.anotacao_ultimo_contato || '-'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              </div>

              {parsedRows.length > 30 && (
                <p className="text-[11px] text-slate-400 text-center">
                  Mostrando os 30 primeiros de {parsedRows.length} corretores consolidados.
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
                  Importando corretores e deduplicando...
                </p>
                <p className="text-xs text-slate-500">
                  {progress
                    ? `${progress.processados} de ${progress.total} processados`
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
                  <p className="text-[11px] text-slate-500 truncate text-center">
                    Corretor atual: <strong>{progress.atualNome}</strong>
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
                <h3 className="text-base font-bold text-slate-900">
                  Base de Corretores Atualizada com Sucesso!
                </h3>
                <p className="text-xs text-slate-600 max-w-md">
                  Foram cadastrados <strong>{result.novos} novos corretores</strong> e consolidadas{' '}
                  <strong>{result.mesclados} duplicatas</strong> (por telefone ou e-mail).
                </p>
                {result.falhas > 0 && (
                  <p className="text-xs text-red-600 font-semibold">
                    {result.falhas} corretores apresentaram erro na gravação.
                  </p>
                )}
              </div>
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
                Revisar deduplicação <ArrowRight className="ml-1.5 size-3.5" />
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
