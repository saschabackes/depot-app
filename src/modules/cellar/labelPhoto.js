// Etikett-Foto: verkleinern, per KI auslesen, Barcode suchen.
// Gemeinsam genutzt von „Neue Flasche“ (CellarForm) und „Wein bearbeiten“ (WineDetail).
import { supabase } from '../../lib/supabase'

// Bild auf max. 800 px verkleinern → { dataUrl, canvas }
export async function loadLabelPhoto(file) {
  const img = new Image()
  const url = URL.createObjectURL(file)
  try {
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url })
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 800 / Math.max(img.width, img.height))
    canvas.width = img.width * scale
    canvas.height = img.height * scale
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
    return { dataUrl: canvas.toDataURL('image/jpeg', 0.7), canvas }
  } finally {
    URL.revokeObjectURL(url)
  }
}

// Etikett auslesen → { ok: true, data } oder { ok: false, error }
export async function analyzeLabelPhoto(dataUrl) {
  try {
    const { data: { session } } = await supabase.auth.getSession()
    const res = await fetch('/.netlify/functions/analyze-label', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(session?.access_token && { Authorization: `Bearer ${session.access_token}` }),
      },
      body: JSON.stringify({ image: dataUrl }),
    })
    const json = await res.json()
    return json.ok ? { ok: true, data: json.data || {} } : { ok: false, error: json.error || 'unbekannt' }
  } catch {
    return { ok: false, error: null }
  }
}

// EAN im Foto suchen (nur wo der Browser BarcodeDetector kann) → Code oder null
export async function detectBarcode(canvas) {
  if (!('BarcodeDetector' in window)) return null
  try {
    const detector = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] })
    const results = await detector.detect(canvas)
    return results[0]?.rawValue || null
  } catch { return null }
}
