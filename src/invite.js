export function inviteUrl(code) {
  const url = new URL('/', location.origin)
  if (__LOCAL_LAN__ && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
    url.hostname = __LOCAL_LAN__
  url.searchParams.set('sala', code)
  return url.href
}
