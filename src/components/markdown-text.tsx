import type { Components } from 'react-markdown'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

function safeUrl(url: string) {
  const value = url.trim()
  if (value.startsWith('https://') || value.startsWith('http://') || value.startsWith('mailto:')) return value
  return ''
}

const components: Components = {
  h1: ({ children }) => <h2 className="mt-3 mb-1 text-base font-semibold">{children}</h2>,
  h2: ({ children }) => <h3 className="mt-3 mb-1 text-[15px] font-semibold">{children}</h3>,
  h3: ({ children }) => <h4 className="mt-3 mb-1 text-[15px] font-semibold">{children}</h4>,
  p: ({ children }) => <p className="my-2 first:mt-0 last:mb-0">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  em: ({ children }) => <em>{children}</em>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer noopener" className="underline underline-offset-2">
      {children}
    </a>
  ),
  ul: ({ children }) => <ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>,
  li: ({ children }) => <li className="pl-0.5">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="my-2 border-l-2 border-neutral-200 pl-3 text-neutral-600">{children}</blockquote>
  ),
  code: ({ className, children }) => {
    const block = Boolean(className)
    if (block) {
      return <code className="font-mono text-[13px] leading-5">{children}</code>
    }
    return <code className="rounded bg-[#f2f2f4] px-1 py-0.5 font-mono text-[13px]">{children}</code>
  },
  pre: ({ children }) => (
    <pre className="my-2 max-w-full overflow-x-auto rounded-2xl bg-[#f6f6f7] px-3 py-2">{children}</pre>
  ),
  table: ({ children }) => (
    <div className="my-2 max-w-full overflow-x-auto">
      <table className="w-max min-w-full border-collapse text-left text-[13px] leading-5">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-[#f6f6f7]">{children}</thead>,
  th: ({ children }) => (
    <th className="border-b border-neutral-200 px-2 py-1.5 font-medium whitespace-nowrap">{children}</th>
  ),
  td: ({ children }) => (
    <td className="border-b border-neutral-100 px-2 py-1.5 align-top whitespace-nowrap">{children}</td>
  ),
  hr: () => <hr className="my-3 border-neutral-200" />,
}

export function MarkdownText({ text, compact = false }: { text: string; compact?: boolean }) {
  return (
    <div className={compact ? 'min-w-0 text-[13px] leading-5 break-words' : 'min-w-0 text-[15px] leading-7 break-words'}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components} urlTransform={safeUrl}>
        {text}
      </ReactMarkdown>
    </div>
  )
}
