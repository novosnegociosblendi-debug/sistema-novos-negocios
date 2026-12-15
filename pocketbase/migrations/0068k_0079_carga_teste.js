migrate(
  (app) => {
    // 0079: Carga server-side da planilha Relatorio Skipe via URL pública
    const fileUrl =
      'https://dagtlwojkqyivnjgveda.supabase.co/storage/v1/object/public/message-attachments/2ba6a68a-e79d-495d-8583-b8706a8f8648/relatorio-skipe-f2632.xlsx'

    console.log('[0079_carga] Iniciando teste de download da planilha...')
    let res = null
    try {
      if (typeof $http !== 'undefined' && $http.send) {
        res = $http.send({
          url: fileUrl,
          method: 'GET',
          timeout: 60,
        })
        console.log('[0079_carga] Resposta HTTP status:', res.statusCode)
      } else {
        console.log('[0079_carga] $http não disponível neste contexto de migration.')
      }
    } catch (err) {
      console.log('[0079_carga] Falha no $http.send:', err)
    }
  },
  (_) => {},
)
