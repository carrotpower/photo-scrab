// Generate tiny solid-colour JPEG fixtures for tests: tests/fixtures/{landscape,portrait}.jpg
import { encode } from 'jpeg-js'
import { mkdirSync, writeFileSync } from 'node:fs'

function solid(width, height, [r, g, b]) {
  const data = Buffer.alloc(width * height * 4)
  for (let i = 0; i < width * height; i++) data.set([r, g, b, 255], i * 4)
  return encode({ data, width, height }, 80).data
}

mkdirSync('tests/fixtures', { recursive: true })
writeFileSync('tests/fixtures/landscape.jpg', solid(40, 30, [120, 160, 200]))
writeFileSync('tests/fixtures/portrait.jpg', solid(30, 40, [200, 150, 120]))
console.log('fixtures written')
