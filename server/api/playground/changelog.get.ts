import type { ElementNode, Node } from 'comark'
import { parseMarkdown } from 'comark'
import { renderHtmlFromDocument } from 'comark/render/html'
import { defineHandler } from 'nuxt/server'

// Nitro inlines `raw:` imports as strings, so the docs ship with the build
import changelogMarkdown from 'raw:../../../packages/UI/CHANGELOG.md'
import migrationMarkdown from 'raw:../../../packages/UI/docs/en-US/migration-3.0.md'

type ChangelogDocId = 'changes' | 'upgrade'

const GITHUB_DOCS: Record<string, string> = {
  'popups.md': 'https://github.com/gentlsro/ui/blob/3.0/docs/en-US/popups.md',
  'icons.md': 'https://github.com/gentlsro/ui/blob/3.0/docs/en-US/icons.md',
  'date-migration.md': 'https://github.com/gentlsro/utilities/blob/3.0/docs/date-migration.md',
}

/**
 * Links between the two documents become `#<doc>:<heading>` so the drawer can
 * switch tabs; links to the other docs open on GitHub
 */
function resolveHref(href: string) {
  const [path = '', hash = ''] = href.split('#')

  if (path.endsWith('migration-3.0.md')) {
    return `#upgrade:${hash}`
  }

  if (path.endsWith('CHANGELOG.md')) {
    return `#changes:${hash}`
  }

  const fileName = path.split('/').at(-1) ?? ''
  const githubUrl = GITHUB_DOCS[fileName]

  if (githubUrl) {
    return hash ? `${githubUrl}#${hash}` : githubUrl
  }

  return href
}

function transformNodes(nodes: Node[], docId: ChangelogDocId) {
  for (const node of nodes) {
    // Text and comment nodes have nothing to rewrite
    if (!Array.isArray(node) || node[0] === null) {
      continue
    }

    const [tag, attrs, ...children] = node as ElementNode

    // Both documents render in one page, so their heading ids get a prefix
    if (/^h[1-6]$/.test(tag) && typeof attrs.id === 'string') {
      attrs.id = `${docId}-${attrs.id}`
    }

    if (tag === 'a' && typeof attrs.href === 'string') {
      const href = resolveHref(attrs.href)
      attrs.href = href

      if (/^https?:/.test(href)) {
        attrs.target = '_blank'
        attrs.rel = 'noopener noreferrer'
      }
    }

    transformNodes(children, docId)
  }
}

async function renderDoc(markdown: string, docId: ChangelogDocId) {
  const document = await parseMarkdown(markdown)
  transformNodes(document.nodes, docId)

  return renderHtmlFromDocument(document)
}

export default defineHandler(async () => {
  const [changes, upgrade] = await Promise.all([
    renderDoc(changelogMarkdown, 'changes'),
    renderDoc(migrationMarkdown, 'upgrade'),
  ])

  return { changes, upgrade } satisfies Record<ChangelogDocId, string>
})
