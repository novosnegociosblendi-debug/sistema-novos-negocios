import http from 'node:https'
import fs from 'node:fs'

const url =
  'https://dagtlwojkqyivnjgveda.supabase.co/storage/v1/object/public/message-attachments/2ba6a68a-e79d-495d-8583-b8706a8f8648/imagem-7cc49.jpeg'
const dest = 'public/blendi-logo.jpeg'

const file = fs.createWriteStream(dest)
http
  .get(url, (res) => {
    res.pipe(file)
    file.on('finish', () => {
      file.close()
      console.log('Baixado com sucesso para ' + dest + ', tamanho: ' + fs.statSync(dest).size)
    })
  })
  .on('error', (err) => {
    console.error('Erro:', err.message)
  })
