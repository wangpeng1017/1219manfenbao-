/** 可直接展示给用户的错误 */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status = 400,
    readonly data?: Record<string, unknown>,
  ) {
    super(message)
  }
}
