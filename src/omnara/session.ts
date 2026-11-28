import { sdk } from '@omnara/sdk'

import { findSelfActorId } from './actors'
import type { StepBotClient } from './client'
import { StepBotError } from './errors'

export interface NamedId {
  id: string
  name: string
}

export interface AccountSession {
  user: {
    id: string
    email: string
    displayName: string
  }
  orgs: NamedId[]
  projects: NamedId[]
  orgId: string
  projectId: string
  /** Omnara actor for this user in the selected project, when one already exists. */
  selfActorId?: string
}

export interface ScopePreference {
  orgId?: string
  projectId?: string
}

async function listProjects(client: StepBotClient, orgId: string): Promise<NamedId[]> {
  const projects: NamedId[] = []
  let cursor: string | undefined
  for (let page = 0; page < 10; page += 1) {
    const response = await sdk.listVisibleProjects({
      client,
      path: { orgID: orgId },
      query: { limit: 50, cursor },
    })
    for (const project of response.data.data) {
      projects.push({ id: project.id, name: project.name })
    }
    const next = response.data.next_cursor
    if (!next) break
    cursor = next
  }
  return projects
}

export async function connectAccount(
  client: StepBotClient,
  preference?: ScopePreference,
): Promise<AccountSession> {
  const me = await sdk.getCurrentUser({ client })
  const orgs = me.data.orgs.map((org) => ({ id: org.id, name: org.name }))
  if (orgs.length === 0) {
    throw new StepBotError('no_org', '这个账号还没有组织。请先在 Omnara 里登录一次。')
  }

  const orgId = orgs.some((org) => org.id === preference?.orgId) ? preference?.orgId ?? orgs[0].id : orgs[0].id
  const projects = await listProjects(client, orgId)
  if (projects.length === 0) {
    throw new StepBotError(
      'no_project',
      '这个账号还没有可用的项目。请先打开一次 Omnara，它会准备好默认项目。',
    )
  }

  const projectId = projects.some((project) => project.id === preference?.projectId)
    ? preference?.projectId ?? projects[0].id
    : projects[0].id
  const selfActorId = await findSelfActorId(client, { orgId, projectId }, me.data.user.id).catch(() => undefined)

  return {
    user: {
      id: me.data.user.id,
      email: me.data.user.email,
      displayName: me.data.user.display_name || me.data.user.email || '你',
    },
    orgs,
    projects,
    orgId,
    projectId,
    selfActorId,
  }
}

export async function listProjectsForOrg(client: StepBotClient, orgId: string): Promise<NamedId[]> {
  const projects = await listProjects(client, orgId)
  if (projects.length === 0) {
    throw new StepBotError(
      'no_project',
      '这个组织里还没有可用的项目。请先打开一次 Omnara。',
    )
  }
  return projects
}
