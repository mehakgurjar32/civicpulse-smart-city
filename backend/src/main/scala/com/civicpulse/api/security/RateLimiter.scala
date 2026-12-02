package com.civicpulse.api.security

import cats.effect.{IO, Ref}
import java.time.Instant
import scala.collection.concurrent.TrieMap

final case class RateLimitDecision(allowed: Boolean, remaining: Int, retryAfterSeconds: Long)

class RateLimiter(maxRequests: Int, windowSeconds: Long) {
  private case class Bucket(count: Int, windowStartEpoch: Long)
  private val buckets = new TrieMap[String, Bucket]()

  def check(key: String): IO[RateLimitDecision] = IO.delay {
    val now = Instant.now().getEpochSecond
    // Periodic cleanup of expired buckets to prevent unbounded memory growth
    if (buckets.size > 10000) {
      buckets.filterInPlace((_, b) => now - b.windowStartEpoch < windowSeconds)
    }
    val updated = buckets.updateWith(key) {
      case Some(b) if now - b.windowStartEpoch < windowSeconds =>
        Some(b.copy(count = b.count + 1))
      case _ =>
        Some(Bucket(1, now))
    }.get

    if (updated.count <= maxRequests) {
      RateLimitDecision(allowed = true, remaining = math.max(0, maxRequests - updated.count), retryAfterSeconds = 0L)
    } else {
      val retryAfter = math.max(1L, windowSeconds - (now - updated.windowStartEpoch))
      RateLimitDecision(allowed = false, remaining = 0, retryAfterSeconds = retryAfter)
    }
  }
}
