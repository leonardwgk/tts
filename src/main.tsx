import { createRoot } from 'react-dom/client'
import { GameProvider } from './context/GameContext'
import { ControlView } from './pages/ControlView'
import { StageView } from './pages/StageView'
import './styles.css'

const isControl = window.location.pathname.replace(/\/$/, '') === '/control'
document.title = isControl ? 'Panel Operator — Clash of ISG 2026' : 'Layar Panggung — Clash of ISG 2026'

createRoot(document.getElementById('root')!).render(
  <GameProvider isOperator={isControl}>{isControl ? <ControlView /> : <StageView />}</GameProvider>,
)
