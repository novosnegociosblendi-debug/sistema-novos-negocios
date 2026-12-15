migrate(
  (app) => {
    // 0082: Disparo da carga real a partir da planilha Excel remota
    // URL: https://dagtlwojkqyivnjgveda.supabase.co/storage/v1/object/public/message-attachments/2ba6a68a-e79d-495d-8583-b8706a8f8648/relatorio-skipe-6fba8.xlsx

    // Registra início na tabela audit_relatorio
    try {
      const auditRec = app.findFirstRecordByFilter('audit_relatorio', '')
      auditRec.set(
        'resultado',
        JSON.stringify({ status: 'iniciando_0082', time: new Date().toISOString() }),
      )
      app.save(auditRec)
    } catch (_) {}
  },
  (_) => {},
)
