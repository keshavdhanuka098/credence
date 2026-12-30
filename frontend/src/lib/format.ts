export const inr = (v: number) => {
  const a = Math.abs(v), s = v < 0 ? '−' : ''
  if (a >= 1e7) return `${s}₹${(a / 1e7).toFixed(2)} Cr`
  if (a >= 1e5) return `${s}₹${(a / 1e5).toFixed(1)} L`
  return `${s}₹${Math.round(a).toLocaleString('en-IN')}`
}
export const pct = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`
type Host = { use(name: 'downloads'): Promise<{ save(o: { filename: string; data: string }): Promise<unknown> } | null> }
const host = () => (window as unknown as { claude?: Host }).claude
export const hosted = () => !!host()

export async function download(name: string, body: string, type = 'text/csv') {
  const saver = await host()?.use('downloads')
  if (saver) return void saver.save({ filename: name, data: body }).catch(() => { })
  const url = URL.createObjectURL(new Blob([body], { type }))
  const a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export const csv = (rows: (string | number)[][]) =>
  rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
