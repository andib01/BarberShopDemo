// A small set of accent colours the owner can pick from.
// `ink` is the text colour that sits on top of the accent (for contrast).
export const accents = [
  { id: 'gold', name: 'Zlatna', value: '#c9a24b', ink: '#151410' },
  { id: 'copper', name: 'Bakar', value: '#bf7a4c', ink: '#171210' },
  { id: 'olive', name: 'Maslinasta', value: '#8b9a6b', ink: '#141510' },
  { id: 'wine', name: 'Bordo', value: '#a54848', ink: '#fff8f2' }
]

export function getAccent(id) {
  return accents.find((a) => a.id === id) || accents[0]
}

export function applyAccent(id) {
  const accent = getAccent(id)
  const root = document.documentElement
  root.style.setProperty('--accent', accent.value)
  root.style.setProperty('--accent-ink', accent.ink)
}
