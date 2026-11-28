import { bearerToken, createOmnaraClient } from '@omnara/sdk'

import { omnaraBaseUrl } from './base-url'

export type StepBotClient = ReturnType<typeof createOmnaraClient>

export function createStepBotClient(token: string): StepBotClient {
  return createOmnaraClient({
    baseUrl: omnaraBaseUrl(),
    auth: bearerToken(token.trim()),
  })
}
