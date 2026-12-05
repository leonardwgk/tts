import logo from '../assets/clash-of-isg.webp'

export function Brand() {
  return (
    <div className="brand">
      <img className="brand-logo" src={logo} width={381} height={384} alt="Clash of ISG" />
      <div className="brand-caption">
        <span className="brand-year">2026</span>
        Grand Final TTS
      </div>
    </div>
  )
}
