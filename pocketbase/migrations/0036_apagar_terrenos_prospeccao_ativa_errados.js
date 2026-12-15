migrate(
  (app) => {
    // 0036_apagar_terrenos_prospeccao_ativa_errados.js
    // O usuário importou por engano uma planilha errada na Prospecção Ativa (/prospeccao-ativa)
    // Pedido: "Apague esses últimos terrenos que cadastrei, foi a planilha errada".
    // Apaga os 9 registros cadastrados por engano na coleção terrenos_prospeccao_ativa por ID específico.
    // Preserva intactas todas as demais coleções (terrenos, terrenos_prospeccao, parceiros, crm_configuracoes_alerta)
    // e mantém a estrutura de campos e fases da coleção terrenos_prospeccao_ativa.

    const idsParaApagar = [
      'e00ig40r75kcdel', // FRANCISCO CILIÃO TORRESFRANCISCO CILIÃO TORRES
      'lxtcldkadcnjchp', // Mauricio Mocellin
      '7kz8j6o45ltb27o', // Ricardo Vercesi
      '9fwufeyxy98clfd', // Prospecção
      '2s08pmzzm954xlz', // Marcelo Pimentel
      'rpm9inmfqmqsn5a', // SILVIO IWATA
      '5uylnzx9q2ast8d', // GT Real State
      'ubcodsbp987mape', // Marcel Antunes Gomes
      'xhoa0osh185ip1q', // FRANCISCO CILIÃO TORRES
    ]

    let apagados = 0
    for (let i = 0; i < idsParaApagar.length; i++) {
      const id = idsParaApagar[i]
      try {
        const record = app.findFirstRecordByData('terrenos_prospeccao_ativa', 'id', id)
        if (record) {
          app.delete(record)
          apagados++
          console.log(`[0036_apagar_terrenos_prospeccao_ativa_errados] Registro apagado: ${id}`)
        }
      } catch (err) {
        // Fallback via SQL caso findFirstRecordByData lance ou falhe
        try {
          app
            .db()
            .newQuery('DELETE FROM terrenos_prospeccao_ativa WHERE id = {:id}')
            .bind({ id: id })
            .execute()
          apagados++
          console.log(
            `[0036_apagar_terrenos_prospeccao_ativa_errados] Registro apagado via SQL fallback: ${id}`,
          )
        } catch (innerErr) {
          console.warn(
            `[0036_apagar_terrenos_prospeccao_ativa_errados] Não foi possível apagar ${id}:`,
            innerErr,
          )
        }
      }
    }

    console.log(
      `[0036_apagar_terrenos_prospeccao_ativa_errados] Total de registros apagados: ${apagados} de ${idsParaApagar.length}`,
    )
  },
  (_) => {
    // Reversão no-op: registros apagados intencionalmente a pedido do usuário
  },
)
