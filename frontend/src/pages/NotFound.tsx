import { Link } from 'react-router-dom'
export default function NotFound() {
  return <div className="grid min-h-svh place-items-center p-6 text-center"><div><h1 className="text-3xl">This page does not exist</h1><Link className="btn mt-4" to="/app">Open overview</Link></div></div>
}
