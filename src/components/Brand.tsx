import logo from '../assets/clash-of-isg.webp'

export function Brand() {
  return (
    <div className="brand">
      <img className="brand-logo" src={logo} width={381} height={384} alt="Clash of ISG" />
      <div className="brand-caption">
        <span className="brand-year">Clash of ISG 2026</span>
        Teka-Teki Silang
      </div>
    </div>
  )
}
