import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js/lib/common'
import 'highlight.js/styles/github-dark.css'

const md = new MarkdownIt({
  html: false,
  breaks: true,
  linkify: false,
  highlight(source, language) {
    if (!language || language.length > 40 || source.length > 50000 || !hljs.getLanguage(language))
      return ''
    return hljs.highlight(source, { language, ignoreIllegals: true }).value
  },
})
// Model and tool output must never trigger a request for remote media.
md.disable('image')
md.renderer.rules.link_open = () => '<span class="md-link">'
md.renderer.rules.link_close = () => '</span>'
export const markdown = (source: string) => md.render(source)
