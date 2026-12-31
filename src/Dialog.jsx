import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

export default function Dialog({ title, close, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section className="modal-body">
        <button className="close" onClick={close} aria-label="Cerrar">
          <X />
        </button>
        <h2 id="modal-title">{title}</h2>
        {children}
      </section>
    </dialog>
  )
}
