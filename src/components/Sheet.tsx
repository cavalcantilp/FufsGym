import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconClose } from './icons'

/** Nombre de feuilles ouvertes : le défilement n'est rendu qu'à la fermeture de la dernière. */
let openSheets = 0
let savedOverflow = ''

interface SheetProps {
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
  /** Centrée à l'écran façon boîte de dialogue, plutôt qu'ancrée en bas (par défaut). */
  centered?: boolean
}

/** Feuille modale ancrée en bas d'écran (ou centrée si `centered`), fermable par Échap ou par l'arrière-plan. */
export function Sheet({ title, subtitle, onClose, children, centered = false }: SheetProps) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', onKey)
    if (openSheets === 0) savedOverflow = document.body.style.overflow
    openSheets += 1
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      openSheets = Math.max(0, openSheets - 1)
      if (openSheets === 0) document.body.style.overflow = savedOverflow
    }
  }, [])

  // Portail : une feuille ouverte depuis une autre feuille ne doit pas hériter de son cadre.
  return createPortal(
    <div
      className={`sheet-backdrop${centered ? ' centered' : ''}`}
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className={`sheet${centered ? ' centered' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-head">
          <div>
            <h2>{title}</h2>
            {subtitle ? <span className="sub">{subtitle}</span> : null}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={title}>
            <IconClose />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
