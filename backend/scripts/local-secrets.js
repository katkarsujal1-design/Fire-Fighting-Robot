import { randomBytes } from 'node:crypto'
import { appendFile, readFile } from 'node:fs/promises'
import { parse } from 'dotenv'

const file = new URL('../.env', import.meta.url)
const contents = await readFile(file, 'utf8')
const current = parse(contents)
const database = new URL(process.env.DATABASE_URL || current.DATABASE_URL)
if (!['localhost', '127.0.0.1', '[::1]'].includes(database.hostname)) {
  throw new Error('This command only configures local development.')
}
const keys = ['JWT_SECRET', 'BOOTSTRAP_TOKEN', 'DEVICE_API_KEY'].filter(key =>
  !current[key] && !Object.hasOwn(process.env, key))
if (keys.length) {
  // dotenv takes the last value for a repeated name, including an empty template entry.
  await appendFile(file, '\n' + keys.map(key => key + '=' + randomBytes(32).toString('hex')).join('\n') + '\n')
}
console.log(keys.length ? 'Generated missing values in backend/.env.' : 'No keys were added. Existing values are preserved.')
