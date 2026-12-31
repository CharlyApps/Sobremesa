import { useEffect, useState } from 'react'
import { Check, Copy, Share2 } from 'lucide-react'
import QRCode from 'qrcode'

function inviteUrl(code) {
  const url = new URL(location.href)
  if (__LOCAL_LAN__ && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
    url.hostname = __LOCAL_LAN__
  url.searchParams.set('sala', code)
  return url.href
}

async function copy(text) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text)
  const field = document.createElement('textarea')
  field.value = text
  const parent = document.querySelector('dialog[open]') || document.body
  parent.appendChild(field)
  field.select()
  const copied = document.execCommand('copy')
  field.remove()
  if (!copied) throw new Error()
}

export default function Share({ code }) {
  const [qr, setQr] = useState('')
  const [notice, setNotice] = useState('')
  const url = inviteUrl(code)
  useEffect(() => {
    QRCode.toDataURL(url, { margin: 2, width: 360, color: { dark: '#133b2c', light: '#fffdF6' } })
      .then(setQr)
      .catch(() => setNotice('Invita con el código o el enlace.'))
  }, [url])
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(''), 3000)
    return () => clearTimeout(t)
  }, [notice])

  async function share(codeOnly) {
    if (!codeOnly && navigator.share) {
      try {
        await navigator.share({ title: 'Sobremesa', text: '¡A la mesa! Entra a la sala ' + code, url })
        return
      } catch (e) {
        if (e.name === 'AbortError') return
      }
    }
    try {
      await copy(codeOnly ? code : url)
      setNotice(codeOnly ? 'Código copiado' : 'Enlace copiado')
    } catch {
      setNotice(codeOnly ? code : url)
    }
  }

  return (
    <div className="share">
      <button className="room-code" aria-label={'Copiar código ' + code} onClick={() => share(true)}>
        {code}
        <Copy size={21} />
      </button>
      <div className="qr">
        {qr && <img src={qr} width="180" height="180" alt={'QR para entrar a ' + code} />}
      </div>
      <p>Escanea el QR o usa el código de la sala.</p>
      <button className="btn outline" onClick={() => share(false)}>
        {notice.endsWith('copiado') ? (
          <>
            <Check />
            {notice}
          </>
        ) : (
          <>
            <Share2 />
            Compartir enlace
          </>
        )}
      </button>
      {notice && !notice.endsWith('copiado') && (
        <p className="error" role="status">
          {notice}
        </p>
      )}
    </div>
  )
}
