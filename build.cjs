const fs = require('node:fs')
process.chdir(__dirname)
const read = (file) => fs.readFileSync(file, 'utf8')
const modules = [
  'progress',
  'world',
  'landscape',
  'hide',
  'dragons',
  'houses',
  'isles',
  'airflow',
  'play',
  'activities',
  'menu',
  'input',
]
const js = modules.map((file) => read('src/' + file + '.js')).join('\n')
new Function(js)
const bundled = js.replace(/__ASSET_(surfaces|trees|lodge)__/g, (_, name) =>
  fs.readFileSync('src/' + name + '.png').toString('base64'),
)
const page = read('src/shell.html.in')
  .replace('/*style*/', () => read('src/style.css'))
  .replace('COVER', fs.readFileSync('src/cover.png').toString('base64'))
  .replace('/*three*/', () => '/*\n' + read('vendor/LICENSE') + '*/\n' + read('vendor/three.min.js'))
  .replace('/*game*/', () => '(()=>{\n"use strict"\n' + bundled + '\n})()')
fs.writeFileSync('Skyrift II.html', page)
console.log('Skyrift II.html', Buffer.byteLength(page), 'bytes')
