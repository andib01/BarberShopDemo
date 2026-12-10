import { loadPublicContent } from './store.js'
import { renderSite } from './site.js'

start()

async function start() {
  const content = await loadPublicContent()
  if (!content) {
    document.documentElement.classList.remove('js')
    return
  }
  renderSite(content)
  document.documentElement.classList.remove('js')
}
