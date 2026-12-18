import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import postgres from 'postgres'
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'

const REQUIRED = ['DATABASE_URL', 'R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET']

function loadEnv(path) {
  const text = readFileSync(path, 'utf8')
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq < 1) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    process.env[key] = value
  }
}

function directDatabaseUrl(url) {
  const parsed = new URL(url)
  const directHost = parsed.hostname.replace('-pooler', '')
  const usedPooler = directHost !== parsed.hostname
  parsed.hostname = directHost
  if (!parsed.searchParams.has('sslmode')) parsed.searchParams.set('sslmode', 'require')
  return { url: parsed.toString(), usedPooler }
}

loadEnv(resolve(process.cwd(), '.env'))
const missing = REQUIRED.filter(key => !String(process.env[key] || '').trim())
if (missing.length) {
  console.error('Missing or empty values in .env: ' + missing.join(', '))
  process.exit(1)
}

const database = directDatabaseUrl(process.env.DATABASE_URL)
const sql = postgres(database.url, { ssl: 'require', max: 1, onnotice: () => {} })

try {
  const version = await sql`SELECT current_setting('server_version') AS version`
  console.log('Neon connected. Postgres ' + version[0].version + (database.usedPooler ? ' (direct host used for the migration).' : '.'))

  const schema = readFileSync(resolve(process.cwd(), 'db/schema.sql'), 'utf8')
  await sql.unsafe(schema)

  const tables = await sql`
    SELECT c.relname AS name
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
    ORDER BY c.relname
  `
  const settings = await sql`SELECT id, default_capacity, enforce_seat_capacity FROM institution_settings`
  console.log('Schema applied. Public tables: ' + tables.length + '. Settings row: ' + settings.length + '.')
  if (tables.length !== 42 || settings.length !== 1) {
    console.error('Expected 42 tables and 1 settings row.')
    process.exitCode = 1
  }
} finally {
  await sql.end({ timeout: 5 })
}

if (process.exitCode) process.exit(process.exitCode)

const r2 = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY
  }
})
const key = `_health/connection-test-${Date.now()}.txt`
const bucket = process.env.R2_BUCKET
await r2.send(new PutObjectCommand({
  Bucket: bucket,
  Key: key,
  Body: 'ok',
  ContentType: 'text/plain'
}))
await r2.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
console.log('R2 connected. Wrote and deleted a test object in ' + bucket + '.')
