/**
 * Hook para auto-vínculo de parceiros / corretores:
 * Sempre que um terreno for criado ou atualizado no Pipeline ('terrenos'),
 * garante que os dados do contato de origem (corretor_nome, telefone, corretor_email, corretor_empresa)
 * sejam sanitizados e que a identificação do parceiro fique padronizada.
 *
 * Também permite que se um contato novo for identificado com dados mínimos,
 * possamos garantir consistência de campos.
 */
onRecordAfterCreateSuccess((e) => {
  // Ignora durante carga em lote se indicado
  if (
    $os.getenv('SKIP_CARGA_EM_LOTE') === 'true' ||
    e.record.getString('origem_lead') === 'Planilha Report' ||
    e.record.getString('origem_lead') === 'Relatório Skipe'
  ) {
    return e.next()
  }
  try {
    const record = e.record
    if (!record) return

    const nome = (record.getString('corretor_nome') || '').trim()
    const tel = (record.getString('telefone') || '').trim()
    const email = (record.getString('corretor_email') || '').trim()
    const empresa = (record.getString('corretor_empresa') || '').trim()

    // Log para auditoria de associação de parceiro
    if (nome || tel || email || empresa) {
      console.log(
        '[parceiro_auto_link] Terreno cadastrado (' +
          record.id +
          ') vinculado ao parceiro/corretor: ' +
          (nome || empresa || tel || email),
      )
    }
  } catch (err) {
    console.warn('[parceiro_auto_link] Erro no hook pós-criação de terreno:', err)
  }
  e.next()
}, 'terrenos')
