migrate(
  (app) => {
    console.log('Dados iniciais incluídos na migração de estrutura', app.hasTable('terrenos'))
  },
  (app) => {
    console.log('Reversão controlada pela migração de estrutura', app.hasTable('terrenos'))
  },
)
