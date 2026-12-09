import { config } from './config.js'

const API = 'https://api.github.com'
const API_VERSION = '2022-11-28'

export class GitHubError extends Error {
  constructor(message, status = 0, kind = 'other') {
    super(message)
    this.name = 'GitHubError'
    this.status = status
    this.kind = kind
  }
}

function errorFor(status, detail) {
  const msg = String(detail?.message || '')
  if (status === 401) {
    return new GitHubError(
      'Ključ za pristup više ne važi. Napravite novi ključ (pogledajte „Pomoć”).',
      status,
      'auth'
    )
  }
  if (status === 403 || status === 429) {
    if (/rate limit/i.test(msg)) {
      return new GitHubError('Previše zahteva u kratkom roku. Sačekajte par minuta i pokušajte ponovo.', status)
    }
    return new GitHubError(
      'Ključ nema dozvolu za izmene. Pri pravljenju ključa izaberite „Contents: Read and write”.',
      status,
      'forbidden'
    )
  }
  if (status === 404) {
    return new GitHubError(
      'Sajt (repozitorijum) nije pronađen ili ključ nema pristup njemu.',
      status,
      'notfound'
    )
  }
  if (status === 409 || (status === 422 && /fast.?forward/i.test(msg))) {
    return new GitHubError(
      'Sajt je u međuvremenu izmenjen sa drugog uređaja. Osvežite stranicu pa ponovite izmenu.',
      status,
      'conflict'
    )
  }
  if (status >= 500) {
    return new GitHubError('GitHub trenutno ne odgovara. Pokušajte ponovo za nekoliko minuta.', status)
  }
  return new GitHubError(`Greška pri čuvanju (${status}). ${msg}`.trim(), status)
}

export function createClient(token) {
  const repoPath = `/repos/${config.owner}/${config.repo}`

  async function request(method, path, body) {
    let res
    try {
      res = await fetch(API + path, {
        method,
        cache: 'no-store',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          'X-GitHub-Api-Version': API_VERSION,
          ...(body ? { 'Content-Type': 'application/json' } : {})
        },
        body: body ? JSON.stringify(body) : undefined
      })
    } catch {
      throw new GitHubError('Nema internet veze. Proverite vezu i pokušajte ponovo.', 0, 'offline')
    }
    if (res.ok) return res.status === 204 ? null : res.json()
    const detail = await res.json().catch(() => ({}))
    throw errorFor(res.status, detail)
  }

  const get = (path) => request('GET', repoPath + path)
  const post = (path, body) => request('POST', repoPath + path, body)
  const patch = (path, body) => request('PATCH', repoPath + path, body)

  return {
    token,

    async checkAccess() {
      return request('GET', repoPath)
    },

    async headSha() {
      const ref = await get(`/git/ref/heads/${config.branch}`)
      return ref.object.sha
    },

    async readText(path, ref = config.branch) {
      try {
        const file = await get(`/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}`)
        return base64ToText(file.content || '')
      } catch (error) {
        if (error.kind === 'notfound') return null
        throw error
      }
    },

    async commit({ baseSha, files, message }) {
      const base = baseSha || (await this.headSha())
      const baseCommit = await get(`/git/commits/${base}`)

      const writes = []
      for (const file of files) {
        if (file.remove) continue
        if (file.blob) {
          const content = await blobToBase64(file.blob)
          const created = await post('/git/blobs', { content, encoding: 'base64' })
          writes.push({ path: file.path, mode: '100644', type: 'blob', sha: created.sha })
        } else {
          writes.push({ path: file.path, mode: '100644', type: 'blob', content: file.text })
        }
      }
      const removals = files
        .filter((file) => file.remove)
        .map((file) => ({ path: file.path, mode: '100644', type: 'blob', sha: null }))

      let tree
      try {
        tree = await post('/git/trees', { base_tree: baseCommit.tree.sha, tree: [...writes, ...removals] })
      } catch (error) {
        if (!removals.length || error.status !== 422) throw error
        tree = await post('/git/trees', { base_tree: baseCommit.tree.sha, tree: writes })
      }

      const commit = await post('/git/commits', { message, tree: tree.sha, parents: [base] })
      await patch(`/git/refs/heads/${config.branch}`, { sha: commit.sha, force: false })
      return commit.sha
    }
  }
}

function encodePath(path) {
  return path.split('/').map(encodeURIComponent).join('/')
}

function base64ToText(b64) {
  const binary = atob(b64.replace(/\s/g, ''))
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export function bytesToBase64(bytes) {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

export function base64ToBytes(b64) {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

async function blobToBase64(blob) {
  return bytesToBase64(new Uint8Array(await blob.arrayBuffer()))
}
