migrate(
  (app) => {
    console.log('Analista de Terrenos incluído na migração de estrutura', app.hasTable('terrenos'))
  },
  (app) => {
    console.log('Reversão controlada pela migração de estrutura', app.hasTable('terrenos'))
  },
)
