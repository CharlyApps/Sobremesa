export function inviteUrl(code, game) {
  const url = new URL('/', location.origin)
  if (__LOCAL_LAN__ && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
    url.hostname = __LOCAL_LAN__
  url.searchParams.set('sala', code)
  if (game === 'loteria') url.searchParams.set('juego', game)
  return url.href
}
