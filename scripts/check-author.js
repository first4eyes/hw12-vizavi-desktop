// Не даём собрать установщик, пока в package.json не указан автор
import { readFileSync } from 'node:fs'

const { author } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
if (!author || author === 'ВАШЕ ИМЯ') {
  console.error('Укажите своё имя в поле "author" файла package.json')
  process.exit(1)
}
console.log(`Автор: ${author}`)
