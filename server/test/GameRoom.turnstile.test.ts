import assert from 'assert'
import { afterEach, beforeEach, describe, it } from 'mocha'

import { verifyTurnstileToken } from '../src/rooms/GameRoom.js'

describe('Turnstile verification', () => {
  const originalFetch = globalThis.fetch
  const originalSecretKey = process.env.TURNSTILE_SECRET_KEY
  const originalHostname = process.env.TURNSTILE_EXPECTED_HOSTNAME

  beforeEach(() => {
    process.env.TURNSTILE_SECRET_KEY = 'test-secret'
    process.env.TURNSTILE_EXPECTED_HOSTNAME = 'barkada.onrender.com'
  })

  afterEach(() => {
    globalThis.fetch = originalFetch

    if (originalSecretKey === undefined) {
      delete process.env.TURNSTILE_SECRET_KEY
    } else {
      process.env.TURNSTILE_SECRET_KEY = originalSecretKey
    }

    if (originalHostname === undefined) {
      delete process.env.TURNSTILE_EXPECTED_HOSTNAME
    } else {
      process.env.TURNSTILE_EXPECTED_HOSTNAME = originalHostname
    }
  })

  it('accepts a valid token from the expected hostname', async () => {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          success: true,
          hostname: 'barkada.onrender.com',
        }),
        { status: 200 },
      )

    assert.strictEqual(await verifyTurnstileToken('valid-token'), true)
  })

  it('rejects an invalid token', async () => {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          success: false,
        }),
        { status: 200 },
      )

    assert.strictEqual(await verifyTurnstileToken('invalid-token'), false)
  })

  it('rejects a token from an unexpected hostname', async () => {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          success: true,
          hostname: 'example.com',
        }),
        { status: 200 },
      )

    assert.strictEqual(await verifyTurnstileToken('valid-token'), false)
  })

  it('rejects an unsuccessful HTTP response', async () => {
    globalThis.fetch = async () => new Response(null, { status: 500 })

    assert.strictEqual(await verifyTurnstileToken('valid-token'), false)
  })

  it('rejects verification when the request fails', async () => {
    globalThis.fetch = async () => {
      throw new Error('Network error')
    }

    assert.strictEqual(await verifyTurnstileToken('valid-token'), false)
  })

  it('rejects a missing token', async () => {
    assert.strictEqual(await verifyTurnstileToken(undefined), false)
  })

  it('rejects a missing secret key', async () => {
    delete process.env.TURNSTILE_SECRET_KEY

    assert.strictEqual(await verifyTurnstileToken('valid-token'), false)
  })
})
