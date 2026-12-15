migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('terrenos_prospeccao_ativa')

    // 1. Campo 'anexos': campo de arquivos múltiplos (até 30 arquivos, 50MB cada)
    // aceitando PDF, KMZ/KML, imagens, Excel, Word, texto, etc.
    let anexosField = col.fields.getByName('anexos')
    if (!anexosField) {
      col.fields.add(
        new FileField({
          name: 'anexos',
          maxSelect: 30,
          maxSize: 52428800, // 50MB
        }),
      )
    } else {
      // Ajustar capacidade se necessário mantendo compatibilidade
      anexosField.maxSelect = 30
      anexosField.maxSize = 52428800
    }

    // 2. Campo 'anexos_metadata': armazena metadados dos arquivos (rotulo/tipo, tamanho, nomeOriginal, uploadedAt, etc.)
    if (!col.fields.getByName('anexos_metadata')) {
      col.fields.add(
        new JSONField({
          name: 'anexos_metadata',
          maxSize: 1048576, // 1MB
        }),
      )
    }

    app.save(col)
  },
  (app) => {
    // Reversão segura
    try {
      const col = app.findCollectionByNameOrId('terrenos_prospeccao_ativa')
      const meta = col.fields.getByName('anexos_metadata')
      if (meta) {
        col.fields.removeByName('anexos_metadata')
        app.save(col)
      }
    } catch (_) {}
  },
)
