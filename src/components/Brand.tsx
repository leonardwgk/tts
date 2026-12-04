import { Swords } from 'lucide-react'

export function Brand() {
  return (
    <div className="brand">
      <div className="brand-icon"><Swords size={24} strokeWidth={1.8} aria-hidden="true" /></div>
      <div><div className="brand-name">CLASH OF <span>ISG</span></div><div className="brand-caption">2026 <span>·</span> GRAND FINAL TTS</div></div>
    </div>
  )
}
