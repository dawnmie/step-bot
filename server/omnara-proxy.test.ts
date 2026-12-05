import { spawn } from 'node:child_process'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'

import handler from '../api/omnara/[...path].js'
import { omnaraUpstreamUrl, proxyOmnaraRequest } from './omnara-proxy.mjs'

describe('omnara proxy', () => {
  it('rewrites only the local proxy prefix onto the hosted API', () => {
    expect(omnaraUpstreamUrl('/omnara-api/me', '')).toBe('https://api.omnara.com/v1/me')
    expect(omnaraUpstreamUrl('/omnara-api/orgs/org_x/events/stream', '?stream_deltas=true')).toBe(
      'https://api.omnara.com/v1/orgs/org_x/events/stream?stream_deltas=true',
    )
    expect(omnaraUpstreamUrl('/api/omnara/me', '')).toBe('https://api.omnara.com/v1/me')
    expect(omnaraUpstreamUrl('/api/omnara/orgs/org_x/events/stream', '?stream_deltas=true')).toBe(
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

  it('forwards a POST body from the Vercel function path', async () => {
    const token = 'omnara_pat_v1_unit-test-token'
    let seen: { url: string; method: string; authorization: string | null; contentType: string | null; body: string } | null = null
    const response = await proxyOmnaraRequest(
      new Request('https://preview.example/api/omnara/orgs/org_x/agents/agent_x/inputs?stream_deltas=true', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
          'idempotency-key': 'step-1',
          cookie: 'session=secret',
        },
        body: JSON.stringify({
          content_blocks: [
            { type: 'text', text: '看看' },
            { type: 'media', media_type: 'text/plain', filename: 'note.txt', data: 'aGVsbG8=' },
          ],
        }),
      }),
      async (input, init) => {
        const headers = new Headers(init?.headers)
        seen = {
          url: String(input),
          method: init?.method ?? '',
          authorization: headers.get('authorization'),
          contentType: headers.get('content-type'),
          body: await new Response(init?.body).text(),
        }
        expect(headers.get('cookie')).toBeNull()
        expect(headers.get('idempotency-key')).toBe('step-1')
        return new Response('{}', { status: 201, headers: { 'content-type': 'application/json' } })
      },
    )
    expect(seen).toEqual({
      url: 'https://api.omnara.com/v1/orgs/org_x/agents/agent_x/inputs?stream_deltas=true',
      method: 'POST',
      authorization: `Bearer ${token}`,
      contentType: 'application/json',
      body: JSON.stringify({
        content_blocks: [
          { type: 'text', text: '看看' },
          { type: 'media', media_type: 'text/plain', filename: 'note.txt', data: 'aGVsbG8=' },
        ],
      }),
    })
    expect(response?.status).toBe(201)
  })

  it('reaches Omnara from the Vercel function path without logging the token', async () => {
    const token = 'omnara_pat_v1_vercel-path-check'
    const lines: string[] = []
    const spy = vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
      lines.push(args.map(String).join(' '))
    })
    try {
      const response = await handler.fetch(
        new Request('https://preview.example/api/omnara/me', {
          headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
        }),
      )
      expect(response.status).toBe(401)
      expect(await response.json()).toMatchObject({ code: 'unauthorized' })
      expect(lines.join('\n')).not.toContain(token)
    } finally {
      spy.mockRestore()
    }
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
