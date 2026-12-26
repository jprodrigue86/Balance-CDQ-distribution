// Un lecteur par photo. La fin, l’annulation et le délai libèrent aussi
// la mémoire WebAssembly, sans conserver la photo dans un cache ou un journal.
export async function lirePhoto(photo, { signal } = {}) {
  const annulation = () => new DOMException('Lecture annulée.', 'AbortError')
  if (signal?.aborted) throw annulation()
  if (typeof photo !== 'string' || photo.length > 8 * 1024 * 1024 + 24 ||
      !/^data:image\/(jpeg|png);base64,/i.test(photo))
    throw Error('Utilise une photo JPEG ou PNG de 6 Mo ou moins.')
  let image
  try {
    const data = atob(photo.slice(photo.indexOf(',') + 1))
    if (!data || data.length > 6 * 1024 * 1024) throw Error()
    image = new Uint8Array(data.length)
    for (let i=0; i<data.length; i++) image[i] = data.charCodeAt(i)
  } catch {
    throw Error('La photo ne peut pas être lue. Choisis une autre image.')
  }
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./ocr/lecture.js', import.meta.url))
    const stop = () => fin(annulation())
    const timer = setTimeout(() => fin(Error('Lecture trop longue. Réessaie avec une photo plus nette.')), 45000)
    let ended = false
    function fin(error, text) {
      if (ended) return
      ended = true
      clearTimeout(timer)
      signal?.removeEventListener('abort', stop)
      worker.terminate()
      if (error) reject(error)
      else resolve({ok:true, text})
    }
    signal?.addEventListener('abort', stop, {once:true})
    worker.onerror = worker.onmessageerror = () => fin(Error('Lecture locale indisponible. Tu peux remplir les champs à la main.'))
    worker.onmessage = ({data}) => {
      if (data?.ok && typeof data.text === 'string' && data.text.trim()) fin(null, data.text)
      else if (data?.vide) fin(Error('Aucun texte lisible. Vérifie la netteté de la photo.'))
      else worker.onerror()
    }
    try { worker.postMessage(image.buffer, [image.buffer]) } catch (e) { fin(e) }
  })
}
