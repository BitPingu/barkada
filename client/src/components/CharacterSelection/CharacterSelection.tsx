import type { CharacterType } from '../../game/objects/PlayerCharacter'
import CharacterPreview from '../../game/CharacterPreview'
import { useEffect, useRef, useState } from 'react'
import Turnstile from '../Turnstile/Turnstile'
import useScaledStage from '../../hooks/useScaledStage'
import './CharacterSelection.css'

type CharacterSelectionProps = {
  characterType: CharacterType | null
  setCharacterType: (type: CharacterType | null) => void
  displayName: string
  setDisplayName: (name: string) => void
  isJoining: boolean
  canJoin: boolean
  joinError: string | null
  onJoin: (token: string) => Promise<void>
}

function CharacterSelection({
  characterType,
  setCharacterType,
  displayName,
  setDisplayName,
  isJoining,
  canJoin,
  joinError,
  onJoin,
}: CharacterSelectionProps) {
  const isDevelopment = import.meta.env.DEV

  // Scale the character-selection layout to fit the available space.
  const { containerRef: selectionViewportRef, scale } =
    useScaledStage<HTMLElement>()

  // Reference the display-name input.
  const nameInputRef = useRef<HTMLInputElement>(null)

  // Stores the verification token returned by Cloudflare.
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const [turnstileError, setTurnstileError] = useState(false)

  // Forces Turnstile to create a fresh widget after each join attempt.
  const [turnstileKey, setTurnstileKey] = useState(0)

  // Handles successful Turnstile verification.
  function handleTurnstileVerify(token: string) {
    setTurnstileToken(token)
    setTurnstileError(false)
  }

  // Clears the token when it expires.
  function handleTurnstileExpire() {
    setTurnstileToken(null)
  }

  // Handles errors loading or completing verification.
  function handleTurnstileError() {
    setTurnstileToken(null)
    setTurnstileError(true)
  }

  // Join the game and reset Turnstile after the attempt finishes.
  async function handleJoin() {
    if (!isDevelopment && !turnstileToken) {
      return
    }

    try {
      await onJoin(turnstileToken ?? '')
    } finally {
      setTurnstileToken(null)
      setTurnstileError(false)
      setTurnstileKey((key) => key + 1)
    }
  }

  // Clear any existing text selection when joining begins.
  useEffect(() => {
    if (isJoining) {
      window.getSelection()?.removeAllRanges()
      nameInputRef.current?.blur()
    }
  }, [isJoining])

  return (
    <section
      className="character-selection"
      ref={selectionViewportRef}
      aria-busy={isJoining}
    >
      <div
        className="character-selection-stage"
        style={{
          transform: `translate(-50%, -50%) scale(${scale * 0.94})`,
        }}
      >
        <div className="character-selection-group">
          <div className="character-selection-content">
            <h2>Welcome to barkada!</h2>

            {/* Character selection */}
            <div className="character-selection-field">
              <p>Choose a character</p>
              <div
                className="character-options"
                role="group"
                aria-label="Choose your character"
                onContextMenu={(event) => event.preventDefault()}
              >
                <button
                  type="button"
                  className={`character-option ${
                    characterType === 'boy' ? 'selected' : ''
                  }`}
                  onClick={() =>
                    setCharacterType(characterType === 'boy' ? null : 'boy')
                  }
                  aria-label="Boy character"
                  aria-pressed={characterType === 'boy'}
                  disabled={isJoining}
                >
                  <CharacterPreview characterType="boy" />
                </button>

                <button
                  type="button"
                  className={`character-option ${
                    characterType === 'girl' ? 'selected' : ''
                  }`}
                  onClick={() =>
                    setCharacterType(characterType === 'girl' ? null : 'girl')
                  }
                  aria-label="Girl character"
                  aria-pressed={characterType === 'girl'}
                  disabled={isJoining}
                >
                  <CharacterPreview characterType="girl" />
                </button>
              </div>
            </div>

            {/* Display name field */}
            <div className="display-name-field">
              <label htmlFor="display-name">
                Choose a name for your character
              </label>
              <input
                ref={nameInputRef}
                id="display-name"
                type="text"
                autoComplete="off"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="Enter a name"
                maxLength={16}
                disabled={isJoining}
              />
            </div>

            {!isDevelopment && (
              <div className="turnstile-field">
                <Turnstile
                  key={turnstileKey}
                  onVerify={handleTurnstileVerify}
                  onExpire={handleTurnstileExpire}
                  onError={handleTurnstileError}
                />

                {turnstileError && (
                  <p className="turnstile-error" role="alert">
                    Verification unavailable. Please try again.
                  </p>
                )}
              </div>
            )}

            {/* Join Game button */}
            <button
              type="button"
              className="join-button"
              onClick={handleJoin}
              disabled={
                !canJoin ||
                !characterType ||
                !displayName.trim() ||
                (!isDevelopment && !turnstileToken) ||
                isJoining
              }
            >
              {isJoining ? 'Joining...' : 'Join Game'}
            </button>
          </div>

          {/* Display join errors independently of the main content. */}
          <p
            className={`join-error ${joinError ? 'visible' : ''}`}
            role="alert"
          >
            {joinError || ''}
          </p>
        </div>
      </div>
    </section>
  )
}

export default CharacterSelection
