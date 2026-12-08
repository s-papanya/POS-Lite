export class ApiError extends Error {
  readonly status: number
  /** The response body, for errors that carry more than a message (e.g. possible duplicates). */
  readonly data: Record<string, unknown>

  constructor(status: number, message: string, data: Record<string, unknown> = {}) {
    super(message)
    this.status = status
    this.data = data
  }
}

/** Fired when the API answers 401 so the app can return to the login screen. */
export const UNAUTHORIZED_EVENT = 'pos-lite:unauthorized'

type Query = Record<string, string | number | undefined | null>

function buildUrl(path: string, query?: Query) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  const qs = params.toString()
  return `/api${path}${qs ? `?${qs}` : ''}`
}

async function request<T>(method: string, path: string, body?: unknown, query?: Query): Promise<T> {
  let response: Response
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      credentials: 'include',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้')
  }

  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (response.status === 401 && path !== '/auth/login') {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    }
    throw new ApiError(response.status, translateError(response.status, data?.error), data ?? {})
  }
  return data as T
}

function translateError(status: number, message?: string): string {
  if (status === 401) return message === 'Invalid username or password' ? 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' : 'กรุณาเข้าสู่ระบบ'
  if (status === 429) return 'ลองเข้าสู่ระบบหลายครั้งเกินไป กรุณารอสักครู่'
  if (status === 403) return 'เฉพาะผู้ดูแลเท่านั้น'
  if (status === 404) return 'ไม่พบข้อมูล'
  if (message === 'Ingredient is used in a recipe') return 'วัตถุดิบนี้ใช้อยู่ในสูตร ลบไม่ได้'
  if (message === 'Possible duplicate') return 'อาจเป็นรายการซ้ำ'
  if (status === 409) return 'มีข้อมูลนี้อยู่แล้ว'
  if (message === 'Current password is incorrect') return 'รหัสผ่านเดิมไม่ถูกต้อง'
  if (message === 'You cannot remove your own admin access') return 'ไม่สามารถลดสิทธิ์หรือปิดบัญชีของตัวเองได้'
  if (message === 'Subcategories cannot have their own subcategories') return 'หมวดย่อยเพิ่มหมวดย่อยซ้อนอีกไม่ได้'
  if (status === 400) return 'ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง'
  return 'เกิดข้อผิดพลาด กรุณาลองใหม่'
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>('GET', path, undefined, query),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: (path: string) => request<void>('DELETE', path),
}
