/** Calls one of the app's endpoints and returns what went wrong, if anything. */
export const post = async (path: string, body: object = {}): Promise<string | null> => {
  try {
    const response = await fetch(`/api${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (response.ok) return null
    const { error } = await response.json()
    return typeof error === 'string' ? error : 'Щось пішло не так. Спробуйте ще раз.'
  } catch {
    return 'Немає зв’язку. Спробуйте ще раз.'
  }
}
