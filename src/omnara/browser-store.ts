const TOKEN_KEY = 'step-bot.omnara-token'
const SCOPE_KEY = 'step-bot.scope'
const ROLES_KEY = 'step-bot.subagent-roles'
const PREVIEWS_KEY = 'step-bot.previews'
const LAST_AGENT_KEY = 'step-bot.last-agent'

export interface ScopePreference {
  orgId: string
  projectId: string
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string) {
  localStorage.setItem(key, value)
}

function remove(key: string) {
  localStorage.removeItem(key)
}

export const tokenStore = {
  get(): string | null {
    const value = read(TOKEN_KEY)?.trim()
    return value ? value : null
  },
  set(token: string) {
    write(TOKEN_KEY, token.trim())
  },
  clear() {
    remove(TOKEN_KEY)
  },
}

export function maskToken(token: string): string {
  const trimmed = token.trim()
  if (trimmed.length <= 8) return '••••••••'
  return `${trimmed.slice(0, 4)}…${trimmed.slice(-4)}`
}

export function readScopePreference(): ScopePreference | null {
  const raw = read(SCOPE_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<ScopePreference>
    if (!parsed.orgId || !parsed.projectId) return null
    return { orgId: parsed.orgId, projectId: parsed.projectId }
  } catch {
    return null
  }
}

export function writeScopePreference(scope: ScopePreference) {
  write(SCOPE_KEY, JSON.stringify(scope))
}

export function readLastAgent(projectId: string): string | null {
  const raw = read(LAST_AGENT_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Record<string, string>
    return parsed[projectId] ?? null
  } catch {
    return null
  }
}

export function writeLastAgent(projectId: string, agentId: string | null) {
  const raw = read(LAST_AGENT_KEY)
  let parsed: Record<string, string> = {}
  if (raw) {
    try {
      parsed = JSON.parse(raw) as Record<string, string>
    } catch {
      parsed = {}
    }
  }
  if (agentId) parsed[projectId] = agentId
  else delete parsed[projectId]
  write(LAST_AGENT_KEY, JSON.stringify(parsed))
}

export function readSubagentRole(agentId: string): string | null {
  const raw = read(ROLES_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Record<string, string>
    return parsed[agentId] ?? null
  } catch {
    return null
  }
}

export function readPreview(agentId: string): string | null {
  const raw = read(PREVIEWS_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Record<string, string>
    return parsed[agentId] ?? null
  } catch {
    return null
  }
}

export function writePreview(agentId: string, text: string) {
  const raw = read(PREVIEWS_KEY)
  let parsed: Record<string, string> = {}
  if (raw) {
    try {
      parsed = JSON.parse(raw) as Record<string, string>
    } catch {
      parsed = {}
    }
  }
  parsed[agentId] = text
  write(PREVIEWS_KEY, JSON.stringify(parsed))
}

export function writeSubagentRole(agentId: string, role: string) {
  const raw = read(ROLES_KEY)
  let parsed: Record<string, string> = {}
  if (raw) {
    try {
      parsed = JSON.parse(raw) as Record<string, string>
    } catch {
      parsed = {}
    }
  }
  parsed[agentId] = role
  write(ROLES_KEY, JSON.stringify(parsed))
}
