import { ApiError } from '@omnara/sdk'
import { describe, expect, it } from 'vitest'

import { toStepBotError } from './errors'

describe('toStepBotError', () => {
  it('explains an invalid key without repeating the token', () => {
    const error = toStepBotError(new ApiError(401, 'unauthorized', 'unauthorized'))
    expect(error.code).toBe('unauthorized')
    expect(error.message).toContain('密钥')
    expect(error.message).not.toContain('omnara_pat')
  })

  it('explains a payload that the proxy refused', () => {
    const error = toStepBotError(new ApiError(413, 'payload too large', 'payload_too_large'))
    expect(error.code).toBe('validation')
    expect(error.message).toContain('文件太大')
  })

  it('surfaces config validation text from Omnara', () => {
    const error = toStepBotError(
      new ApiError(400, 'agent config source does not match JSON schema: /model: required', 'validation_failed'),
    )
    expect(error.code).toBe('validation')
    expect(error.message).toContain('/model')
  })
})
