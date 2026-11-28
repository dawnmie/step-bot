import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { MarkdownText } from './markdown-text'

const sample = `这台电脑在**美国俄勒冈州**。

| 层级 | 结论 | 把握 |
| --- | --- | --- |
| 国家 | 美国 | 很高 |
| 州 | 俄勒冈州 | 很高 |

依据有三方面：

- **AWS 官方 IP 段**
- \`curl\` 查到的地址

\`\`\`
ip -4 addr
\`\`\`

详见 [说明](https://example.com/ip)。`

describe('MarkdownText', () => {
  const html = renderToStaticMarkup(<MarkdownText text={sample} />)

  it('renders bold instead of literal asterisks', () => {
    expect(html).toContain('<strong')
    expect(html).toContain('美国俄勒冈州')
    expect(html).toContain('AWS 官方 IP 段')
    expect(html).not.toContain('**美国俄勒冈州**')
    expect(html).not.toContain('**AWS 官方 IP 段**')
  })

  it('renders a table that can scroll instead of raw pipes', () => {
    expect(html).toContain('<table')
    expect(html).toContain('overflow-x-auto')
    expect(html).toContain('俄勒冈州')
    expect(html).not.toContain('| 层级 |')
  })

  it('renders lists, inline code, code blocks, and links', () => {
    expect(html).toContain('<li')
    expect(html).toContain('curl')
    expect(html).toContain('<pre')
    expect(html).toContain('ip -4 addr')
    expect(html).toContain('href="https://example.com/ip"')
  })

  it('does not turn javascript links into clickable urls', () => {
    const unsafe = renderToStaticMarkup(<MarkdownText text={'[点我](javascript:alert(1))'} />)
    expect(unsafe).not.toContain('javascript:')
  })
})
