/** Usuwa jednorazowe tokeny (`?token=`) z adresu przed zapisem do logów. */
export function redactUrl(url: string): string {
  return url.replace(/([?&]token=)[^&]*/gi, '$1***');
}
