import { HOUR } from './model'

// One rolling history per server instance. Leave room for variable weighting,
// other instances and traffic sharing the egress IP. Hosted instances cannot
// enforce an account-wide limit without a shared store.
export class UpstreamBudget {
  private readonly sent: number[] = []
  private pausedUntil = 0

  take(now = Date.now()) {
    if (now < this.pausedUntil) return false
    while (this.sent.length && this.sent[0] <= now - 24 * HOUR) this.sent.shift()
    if (
      this.sent.length >= 4_500 ||
      (this.sent.at(-2_000) ?? -Infinity) > now - HOUR ||
      (this.sent.at(-250) ?? -Infinity) > now - 60_000
    )
      return false
    this.sent.push(now)
    return true
  }

  pause(header: string | null, now = Date.now()) {
    const retryAt = header && /^\d+$/.test(header) ? now + Number(header) * 1000 : Date.parse(header ?? '')
    const until = Number.isFinite(retryAt) && retryAt > now ? retryAt : now + 120_000
    this.pausedUntil = Math.max(this.pausedUntil, until)
  }
}
