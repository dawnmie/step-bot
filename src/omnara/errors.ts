import { AgentEventStreamError, ApiError } from '@omnara/sdk'

export type StepBotErrorCode =
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'validation'
  | 'network'
  | 'no_org'
  | 'no_project'
  | 'backlog_full'
  | 'conflict'
  | 'unknown'

export class StepBotError extends Error {
  readonly code: StepBotErrorCode
  readonly status?: number

  constructor(code: StepBotErrorCode, message: string, status?: number) {
    super(message)
    this.name = 'StepBotError'
    this.code = code
    this.status = status
  }
}

export function toStepBotError(error: unknown): StepBotError {
  if (error instanceof StepBotError) return error

  if (error instanceof ApiError) {
    const status = error.status
    if (status === 401 || error.code === 'unauthorized') {
      return new StepBotError(
        'unauthorized',
        '这把密钥无效，或已经被撤销。请换一把新的个人令牌。',
        status,
      )
    }
    if (status === 403 || error.code === 'forbidden') {
      return new StepBotError(
        'forbidden',
        '这把密钥没有使用 Step Bot 的权限。请在 Omnara 里创建一个个人令牌。',
        status,
      )
    }
    if (status === 404 || error.code === 'not_found') {
      return new StepBotError('not_found', '没有找到这场对话，它可能已经结束了。', status)
    }
    if (status === 413) {
      return new StepBotError('validation', '文件太大，这次没能送出。请换成更小的文件。', status)
    }
    if (error.code === 'validation_failed') {
      return new StepBotError('validation', `没能完成：${error.message}`, status)
    }
    if (error.code === 'agent_backlog_full') {
      return new StepBotError('backlog_full', '助手那边还排着很多话，等它处理一些再发。', status)
    }
    if (status === 409 || error.code === 'conflict' || error.code === 'idempotency_key_conflict') {
      return new StepBotError('conflict', '这个请求已经处理过了，刷新一下就能看到最新结果。', status)
    }
    if (status === 429 || error.code === 'rate_limited') {
      return new StepBotError('unknown', '请求有点太密了，稍等几秒再试。', status)
    }
    return new StepBotError('unknown', 'Omnara 暂时没有完成这个请求，请再试一次。', status)
  }

  if (error instanceof AgentEventStreamError) {
    if (error.status === 401 || error.code === 'unauthorized') {
      return new StepBotError(
        'unauthorized',
        '这把密钥无效，或已经被撤销。请换一把新的个人令牌。',
        error.status,
      )
    }
    if (error.kind === 'transport' || error.kind === 'http') {
      return new StepBotError('network', '实时连接中断了。可以重试接上。', error.status)
    }
    return new StepBotError('unknown', '实时连接中断了。可以重试接上。', error.status)
  }

  if (error instanceof TypeError || (error instanceof DOMException && error.name === 'NetworkError')) {
    return new StepBotError('network', '连不上 Omnara。请确认网络正常，并且本地开发服务正在运行。')
  }

  return new StepBotError('unknown', '出了点问题，请再试一次。')
}
