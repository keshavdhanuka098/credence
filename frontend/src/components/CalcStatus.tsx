export default function CalcStatus({ error, retry }: { error?: string; retry: () => void }) {
  return error
    ? <div role="alert" className="p-6"><p className="mb-3">{error}</p><button className="btn" onClick={retry}>Retry</button></div>
    : <p role="status" className="p-6 text-mute">Calculating…</p>
}
