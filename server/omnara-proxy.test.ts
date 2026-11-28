import { spawn } from 'node:child_process'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { omnaraUpstreamUrl, proxyOmnaraRequest } from './omnara-proxy.mjs'

describe('omnara proxy', () => {
  it('rewrites only the local proxy prefix onto the hosted API', () => {
    expect(omnaraUpstreamUrl('/omnara-api/me', '')).toBe('https://api.omnara.com/v1/me')
    expect(omnaraUpstreamUrl('/omnara-api/orgs/org_x/events/stream', '?stream_deltas=true')).toBe(
      'https://api.omnara.com/v1/orgs/org_x/events/stream?stream_deltas=true',
    )
    expect(omnaraUpstreamUrl('/other', '')).toBeNull()
    expect(omnaraUpstreamUrl('/omnara-api/https://evil.example', '')).toBeNull()
  })

  it('forwards the bearer token and drops upstream cookies', async () => {
    const token = 'omnara_pat_v1_unit-test-token'
    let seen: { url: string; authorization: string | null } | null = null
    const response = await proxyOmnaraRequest(
      new Request('http://demo.local/omnara-api/me', {
        headers: { authorization: `Bearer ${token}`, cookie: 'session=secret' },
      }),
      async (input, init) => {
        const headers = new Headers(init?.headers)
        seen = { url: String(input), authorization: headers.get('authorization') }
        expect(headers.get('cookie')).toBeNull()
        return new Response(JSON.stringify({ code: 'unauthorized', error: 'unauthorized' }), {
          status: 401,
          headers: {
            'content-type': 'application/json',
            'set-cookie': 'leaked=1',
          },
        })
      },
    )

    expect(seen).toEqual({
      url: 'https://api.omnara.com/v1/me',
      authorization: `Bearer ${token}`,
    })
    expect(response?.status).toBe(401)
    expect(response?.headers.get('set-cookie')).toBeNull()
    expect(await response?.text()).toContain('unauthorized')
  })
})

describe('demo server', () => {
  it('serves the gate and proxies a token check without writing the token to the log', async () => {
    const root = await mkdtemp(join(tmpdir(), 'step-bot-'))
    await writeFile(join(root, 'index.html'), '<!doctype html><title>Step Bot</title><h1>把事情一步一步做完。</h1>')
    const token = 'omnara_pat_v1_log-check-token'
    const child = spawn(process.execPath, ['demo-server.mjs'], {
      cwd: fileURLToPath(new URL('..', import.meta.url)),
      env: { ...process.env, PORT: '0', HOST: '127.0.0.1', STEP_BOT_DIST: root },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let output = ''
    child.stdout.on('data', (chunk: Buffer) => {
      output += chunk.toString()
    })
    child.stderr.on('data', (chunk: Buffer) => {
      output += chunk.toString()
    })

    try {
      const port = await new Promise<number>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`server did not listen\n${output}`)), 8000)
        const watch = () => {
          const match = output.match(/listening (\d+)/)
          if (!match) return
          clearTimeout(timer)
          resolve(Number(match[1]))
        }
        child.stdout.on('data', watch)
        child.on('exit', () => {
          clearTimeout(timer)
          reject(new Error(`server exited\n${output}`))
        })
        watch()
      })

      const page = await fetch(`http://127.0.0.1:${port}/`)
      expect(await page.text()).toContain('Step Bot')

      const check = await fetch(`http://127.0.0.1:${port}/omnara-api/me`, {
        headers: { authorization: `Bearer ${token}` },
      })
      expect(check.status).toBe(401)
      expect(await check.json()).toMatchObject({ code: 'unauthorized' })
      expect(output).not.toContain(token)
      expect(output).not.toContain('Bearer')
    } finally {
      child.kill('SIGTERM')
    }
  })
})
