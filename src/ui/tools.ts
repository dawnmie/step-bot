const TITLES: Record<string, string> = {
  web_search: '搜索网页',
  web_fetch: '打开网页',
  run_command: '使用电脑',
  read_process: '查看程序输出',
  write_process: '向程序输入',
  watch_process: '留意程序',
  stop_process: '停止程序',
  list_processes: '查看正在运行的程序',
  create_machine: '准备一台电脑',
  delete_machine: '关掉电脑',
  list_machines: '查看电脑',
  inspect_machine: '检查电脑',
  spawn_agent: '请小助手',
  read_agent: '查看小助手',
  send_agent_message: '给小助手捎话',
  stop_agent: '让小助手停下',
  list_agents: '看看小助手们',
  ask_question: '准备问你',
  storage_list: '查看文件',
  storage_read: '阅读文件',
  storage_search: '查找文件',
  storage_write: '写下文件',
  storage_upload: '收下文件',
  storage_download: '把文件放到电脑上',
}

export function toolTitle(name: string): string {
  if (!name) return '正在处理'
  return TITLES[name] ?? '处理一步'
}

export function toolDetail(name: string, input: Record<string, unknown> | null): string {
  if (!input) return ''
  const pick = (key: string) => {
    const value = input[key]
    return typeof value === 'string' ? value.trim() : ''
  }
  if (name === 'web_search') return pick('query')
  if (name === 'web_fetch') return pick('url')
  if (name === 'run_command') return pick('command')
  if (name === 'spawn_agent') return pick('name') || pick('task')
  if (name === 'send_agent_message') return pick('message')
  if (name === 'stop_agent' || name === 'read_agent') return ''
  if (name === 'ask_question') return ''
  return pick('command') || pick('query') || pick('url') || pick('path') || pick('message')
}

export function outcomeLabel(outcome: 'running' | 'succeeded' | 'failed' | 'denied' | 'canceled'): string {
  if (outcome === 'running') return '进行中'
  if (outcome === 'succeeded') return '完成'
  if (outcome === 'denied') return '没有同意'
  if (outcome === 'canceled') return '已取消'
  return '没有完成'
}
