import { useCallback, useEffect, useRef, useState } from 'react'
import { FilesetResolver, HandLandmarker, type NormalizedLandmark } from '@mediapipe/tasks-vision'
import './App.css'

type GameId = 'mind' | 'memory' | 'mirror' | 'battle'
type Move = 'rock' | 'paper' | 'scissors'
type Game = { id: GameId; name: string; detail: string; color: string }
type Gesture = 'fist' | 'open' | 'point' | 'peace' | 'other'
type HandEvent = { id: number; gesture: Gesture }
type Vision = ReturnType<typeof useHandVision>
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const games: Game[] = [
  { id: 'mind', name: 'MindGame', detail: 'Rock · Paper · Scissors', color: 'rose' },
  { id: 'memory', name: 'Gesture Memory', detail: 'Repeat the pattern', color: 'violet' },
  { id: 'mirror', name: 'MirrorBot', detail: 'Copy the poses', color: 'yellow' },
  { id: 'battle', name: 'AirBattle', detail: 'A tiny spell duel', color: 'peach' },
]

const moves: Move[] = ['rock', 'paper', 'scissors']
const moveIcons: Record<Move, string> = { rock: '✊', paper: '✋', scissors: '✌' }
const poses = ['✋', '✊', '☝', '✌']
const gestureForPose: Gesture[] = ['open', 'fist', 'point', 'peace']
const melody = [392, 0, 523, 587, 659, 0, 587, 523, 440, 0, 523, 659, 784, 659, 587, 0, 523, 0, 440, 392, 330, 0, 392, 440, 523, 0, 440, 392, 330, 392, 440, 0]

function classifyHand(landmarks: NormalizedLandmark[]) {
  const wrist = landmarks[0]
  const fingerIsUp = (tip: number, pip: number) => {
    const tipDistance = Math.hypot(landmarks[tip].x - wrist.x, landmarks[tip].y - wrist.y)
    const pipDistance = Math.hypot(landmarks[pip].x - wrist.x, landmarks[pip].y - wrist.y)
    return tipDistance > pipDistance * 1.12
  }
  const up = [
    fingerIsUp(8, 6),
    fingerIsUp(12, 10),
    fingerIsUp(16, 14),
    fingerIsUp(20, 18),
  ]
  if (up.every(Boolean)) return 'open' as const
  if (!up.some(Boolean)) return 'fist' as const
  if (up[0] && up[1] && !up[2] && !up[3]) return 'peace' as const
  if (up[0] && !up[1] && !up[2] && !up[3]) return 'point' as const
  return 'other' as const
}

function GameIcon({ id }: { id: GameId }) {
  return (
    <svg className={`game-pixel-icon icon-${id}`} viewBox="0 0 64 64" aria-hidden="true" shapeRendering="crispEdges">
      {id === 'mind' && (
        <>
          <path d="M7 39h14v-7h14v7h7v14H7z" fill="#75869a" stroke="#29364a" strokeWidth="4" />
          <path d="M25 14h21v5h5v19H25z" fill="#fff8df" stroke="#29364a" strokeWidth="4" />
          <path d="M49 42l8 8m-8 0 8-8M47 44l-9-9m9 9-9 9" fill="none" stroke="#d65e7e" strokeWidth="5" />
        </>
      )}
      {id === 'memory' && (
        <>
          <rect x="7" y="7" width="50" height="50" fill="#fff8df" stroke="#29364a" strokeWidth="5" />
          <path d="M32 9v46M9 32h46" stroke="#29364a" strokeWidth="4" />
          <rect x="13" y="13" width="14" height="14" fill="#e97575" />
          <rect x="37" y="13" width="14" height="14" fill="#a9d8ed" />
          <rect x="13" y="37" width="14" height="14" fill="#c6b9e8" />
          <rect x="37" y="37" width="14" height="14" fill="#f5d477" />
          <path d="M18 18h4v4h-4zm24 0h4v4h-4z" fill="#fff8df" />
        </>
      )}
      {id === 'mirror' && (
        <>
          <rect x="8" y="8" width="48" height="48" fill="#fff8df" stroke="#29364a" strokeWidth="5" />
          <path d="M31 11v42" stroke="#29364a" strokeWidth="4" />
          <rect x="17" y="20" width="8" height="8" fill="#29364a" />
          <rect x="39" y="20" width="8" height="8" fill="#29364a" />
          <path d="M15 39h8v4h8v6H15zm18 0h8v4h8v6H33z" fill="#e97575" />
          <path d="M46 11h5v5h-5z" fill="#f5d477" />
        </>
      )}
      {id === 'battle' && (
        <>
          <path d="M28 7h8v10h8v10h-8v10h-8V27h-8V17h8z" fill="#f5d477" stroke="#29364a" strokeWidth="4" />
          <path d="M28 25h8v10h8v10H34v8h-8v-8h-8V35h10z" fill="#e97575" stroke="#29364a" strokeWidth="4" />
          <path d="M45 42h7v5h5v7h-5v5h-7v-5h-5v-7h5z" fill="#a9d8ed" stroke="#29364a" strokeWidth="3" />
        </>
      )}
    </svg>
  )
}

function useHandVision() {
  const videoElementRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const landmarkerRef = useRef<HandLandmarker | null>(null)
  const frameRef = useRef<number | null>(null)
  const mountedRef = useRef(true)
  const lastVideoTimeRef = useRef(-1)
  const candidateRef = useRef<Gesture | null>(null)
  const candidateSinceRef = useRef(0)
  const lastEventGestureRef = useRef<Gesture | null>(null)
  const eventIdRef = useRef(0)
  const [event, setEvent] = useState<HandEvent | null>(null)
  const [gesture, setGesture] = useState<Gesture | null>(null)
  const [status, setStatus] = useState('Camera is off')
  const [active, setActive] = useState(false)
  const [loading, setLoading] = useState(false)
  const videoRef = useCallback((video: HTMLVideoElement | null) => {
    videoElementRef.current = video
    if (video && streamRef.current) {
      video.srcObject = streamRef.current
      void video.play().catch(error => {
        const detail = error instanceof Error ? error.message : String(error)
        setStatus(`Camera preview failed: ${detail}`)
      })
    }
  }, [])

  const stop = () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    frameRef.current = null
    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null
    if (videoElementRef.current) videoElementRef.current.srcObject = null
    landmarkerRef.current?.close()
    landmarkerRef.current = null
    setActive(false)
    setLoading(false)
    setGesture(null)
    setEvent(null)
    setStatus('Camera is off')
    candidateRef.current = null
    lastEventGestureRef.current = null
  }

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('Camera access is not available in this browser. Use localhost or HTTPS.')
      return
    }
    setLoading(true)
    setStatus('Loading the hand tracker…')
    try {
      const visionFiles = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm',
      )
      if (!mountedRef.current) return
      const options = {
        baseOptions: {
          modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
        },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      } as const
      let landmarker: HandLandmarker
      try {
        landmarker = await HandLandmarker.createFromOptions(visionFiles, { ...options, baseOptions: { ...options.baseOptions, delegate: 'GPU' } })
      } catch {
        if (!mountedRef.current) return
        setStatus('GPU unavailable; switching to CPU…')
        landmarker = await HandLandmarker.createFromOptions(visionFiles, { ...options, baseOptions: { ...options.baseOptions, delegate: 'CPU' } })
      }
      if (!mountedRef.current) {
        landmarker.close()
        return
      }
      landmarkerRef.current = landmarker
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      })
      if (!mountedRef.current) {
        stream.getTracks().forEach(track => track.stop())
        landmarker.close()
        return
      }
      streamRef.current = stream
      const video = videoElementRef.current
      if (!video) throw new Error('Camera preview could not be initialized.')
      video.srcObject = stream
      await video.play()
      setLoading(false)
      setActive(true)
      setStatus('Show one hand to the camera')

      const processFrame = () => {
        const currentVideo = videoElementRef.current
        const currentLandmarker = landmarkerRef.current
        if (!mountedRef.current || !currentVideo || !currentLandmarker) return
        if (currentVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && currentVideo.currentTime !== lastVideoTimeRef.current) {
          lastVideoTimeRef.current = currentVideo.currentTime
          let result
          try {
            result = currentLandmarker.detectForVideo(currentVideo, performance.now())
          } catch (error) {
            stop()
            const detail = error instanceof Error ? error.message : String(error)
            setStatus(`Hand tracking stopped: ${detail}`)
            return
          }
          const hand = result.landmarks[0]
          const canvas = canvasRef.current
          const now = performance.now()
          if (hand) {
            const detected = classifyHand(hand)
            if (detected !== candidateRef.current) {
              candidateRef.current = detected
              candidateSinceRef.current = now
            } else if (now - candidateSinceRef.current >= 420 && detected !== lastEventGestureRef.current) {
              lastEventGestureRef.current = detected
              setGesture(detected)
              setEvent({ id: ++eventIdRef.current, gesture: detected })
              setStatus(`Hand found · ${detected.toUpperCase()}`)
            }
            if (canvas) {
              const context = canvas.getContext('2d')
              if (context) {
                canvas.width = currentVideo.videoWidth
                canvas.height = currentVideo.videoHeight
                context.clearRect(0, 0, canvas.width, canvas.height)
                const connections = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]]
                context.strokeStyle = '#ffe27a'
                context.lineWidth = 3
                for (const [from, to] of connections) {
                  context.beginPath()
                  context.moveTo(hand[from].x * canvas.width, hand[from].y * canvas.height)
                  context.lineTo(hand[to].x * canvas.width, hand[to].y * canvas.height)
                  context.stroke()
                }
                context.fillStyle = '#f2a0c3'
                for (const landmark of hand) {
                  context.beginPath()
                  context.arc(landmark.x * canvas.width, landmark.y * canvas.height, 4, 0, Math.PI * 2)
                  context.fill()
                }
              }
            }
          } else {
            candidateRef.current = null
            if (canvas) canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
            if (now - candidateSinceRef.current > 500) {
              candidateSinceRef.current = now
              lastEventGestureRef.current = null
              setGesture(null)
              setStatus('Show one hand to the camera')
            }
          }
        }
        frameRef.current = requestAnimationFrame(processFrame)
      }
      frameRef.current = requestAnimationFrame(processFrame)
    } catch (error) {
      if (!mountedRef.current) return
      stop()
      const detail = error instanceof Error ? error.message : String(error)
      setStatus(`Could not start camera/hand tracker: ${detail}`)
    }
  }

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
      streamRef.current?.getTracks().forEach(track => track.stop())
      landmarkerRef.current?.close()
    }
  }, [])

  return { videoRef, canvasRef, start, stop, event, gesture, status, active, loading }
}

function App() {
  const [selected, setSelected] = useState<GameId | null>(null)
  const [wins, setWins] = useState(() => Number(localStorage.getItem('bee-mindgames-wins') ?? localStorage.getItem('mindplay-wins') ?? 0))
  const vision = useHandVision()
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [installHint, setInstallHint] = useState('')
  const [musicOn, setMusicOn] = useState(false)
  const [musicBusy, setMusicBusy] = useState(false)
  const [musicError, setMusicError] = useState('')
  const audioContextRef = useRef<AudioContext | null>(null)
  const musicTimerRef = useRef<number | null>(null)
  const isDesktopApp = window.location.protocol === 'file:'

  useEffect(() => {
    const handleInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handleInstallPrompt)
    return () => window.removeEventListener('beforeinstallprompt', handleInstallPrompt)
  }, [])

  const recordWin = () => setWins(current => {
    const updated = current + 1
    localStorage.setItem('bee-mindgames-wins', String(updated))
    return updated
  })
  const installApp = async () => {
    if (!installPrompt) {
      setInstallHint('Use your browser menu and choose Install Bee MindGames to add it to your desktop.')
      return
    }
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }
  const toggleMusic = async () => {
    if (musicBusy) return
    setMusicBusy(true)
    setMusicError('')
    try {
      if (musicOn) {
        if (musicTimerRef.current !== null) window.clearInterval(musicTimerRef.current)
        musicTimerRef.current = null
        await audioContextRef.current?.close()
        audioContextRef.current = null
        setMusicOn(false)
        return
      }

      const context = new AudioContext()
      audioContextRef.current = context
      await context.resume()
      let step = 0
      const playNote = () => {
        const frequency = melody[step % melody.length]
        step += 1
        if (!frequency) return
        const oscillator = context.createOscillator()
        const volume = context.createGain()
        const start = context.currentTime + 0.01
        oscillator.type = 'square'
        oscillator.frequency.setValueAtTime(frequency, start)
        volume.gain.setValueAtTime(0.0001, start)
        volume.gain.exponentialRampToValueAtTime(0.025, start + 0.012)
        volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.14)
        oscillator.connect(volume)
        volume.connect(context.destination)
        oscillator.start(start)
        oscillator.stop(start + 0.15)
      }
      playNote()
      musicTimerRef.current = window.setInterval(playNote, 180)
      setMusicOn(true)
    } catch (error) {
      await audioContextRef.current?.close()
      audioContextRef.current = null
      const detail = error instanceof Error ? error.message : String(error)
      setMusicError(`Music could not start: ${detail}`)
    } finally {
      setMusicBusy(false)
    }
  }

  useEffect(() => () => {
    if (musicTimerRef.current !== null) window.clearInterval(musicTimerRef.current)
    void audioContextRef.current?.close()
  }, [])

  return (
    <div className="game-world">
      <header className="topbar">
        <button className="brand" onClick={() => setSelected(null)} aria-label="Bee MindGames arcade">
          <span className="brand-icon" aria-hidden="true">B</span><span>BEE MINDGAMES</span>
        </button>
        <div className="top-note">A PIXEL GARDEN ARCADE</div>
        <div className="header-actions">
          <div className="win-count">★ <b>{wins}</b> WINS</div>
          <button className="music-button" onClick={toggleMusic} disabled={musicBusy} aria-pressed={musicOn} aria-label={musicOn ? 'Turn music off' : 'Turn music on'}>
            <span aria-hidden="true">{musicOn ? '♫' : '♪'}</span> MUSIC {musicOn ? 'ON' : 'OFF'}
          </button>
          {!isDesktopApp && <button className="install-button" onClick={installApp}>▣ INSTALL APP</button>}
        </div>
      </header>
      {(installHint || musicError) && <div className="install-hint" role="status">{musicError || installHint}<button onClick={() => { setInstallHint(''); setMusicError('') }} aria-label="Dismiss message">×</button></div>}

      <main>
        {selected ? (
          <GameScreen id={selected} onBack={() => { vision.stop(); setSelected(null) }} onWin={recordWin} vision={vision} />
        ) : (
          <Arcade onSelect={setSelected} />
        )}
      </main>
      <footer className="ground-line"><span>BUILT FOR PLAY</span><span>MUSIC OPTIONAL · CAMERA STAYS LOCAL</span></footer>
    </div>
  )
}

function Arcade({ onSelect }: { onSelect: (id: GameId) => void }) {
  return (
    <section className="arcade">
      <div className="sky">
        <div className="cloud cloud-a" aria-hidden="true" /><div className="cloud cloud-b" aria-hidden="true" /><div className="cloud cloud-c" aria-hidden="true" />
        <div className="intro">
          <span className="intro-label">WELCOME TO THE GARDEN</span>
          <h1>Bee MindGames.<br /><span>Pick your play.</span></h1>
          <p>Four little games, one happy garden. Pick a game to begin.</p>
        </div>
        <div className="garden-art" aria-hidden="true">
          <div className="pixel-sun">✦</div>
          <svg className="flight-path" viewBox="0 0 260 125" aria-hidden="true"><path d="M8 90 C35 15 85 15 112 56 S177 112 205 50 S238 20 252 34" /></svg>
          <svg className="bee-sprite" viewBox="0 0 64 56" role="img" aria-label="Pixel bee">
            <g shapeRendering="crispEdges">
              <rect x="22" y="2" width="10" height="8" fill="#fff8df"/><rect x="38" y="4" width="10" height="8" fill="#fff8df"/>
              <rect x="20" y="12" width="28" height="8" fill="#29364a"/><rect x="14" y="20" width="40" height="20" fill="#f5d477"/>
              <rect x="20" y="20" width="7" height="20" fill="#29364a"/><rect x="34" y="20" width="7" height="20" fill="#29364a"/>
              <rect x="48" y="24" width="8" height="12" fill="#29364a"/><rect x="25" y="26" width="4" height="4" fill="#29364a"/>
              <rect x="15" y="40" width="9" height="7" fill="#29364a"/><rect x="43" y="40" width="9" height="7" fill="#29364a"/>
              <rect x="7" y="25" width="7" height="8" fill="#29364a"/><rect x="55" y="24" width="7" height="10" fill="#29364a"/>
            </g>
          </svg>
          <svg className="ladybug-sprite" viewBox="0 0 64 56" role="img" aria-label="Pixel ladybug">
            <g shapeRendering="crispEdges">
              <rect x="25" y="4" width="18" height="8" fill="#29364a"/><rect x="17" y="12" width="34" height="8" fill="#e97575"/>
              <rect x="11" y="20" width="46" height="22" fill="#e97575"/><rect x="31" y="20" width="6" height="22" fill="#29364a"/>
              <rect x="21" y="23" width="6" height="6" fill="#29364a"/><rect x="41" y="23" width="6" height="6" fill="#29364a"/>
              <rect x="20" y="34" width="6" height="5" fill="#29364a"/><rect x="42" y="34" width="6" height="5" fill="#29364a"/>
              <rect x="17" y="42" width="8" height="7" fill="#29364a"/><rect x="43" y="42" width="8" height="7" fill="#29364a"/>
              <rect x="5" y="25" width="7" height="9" fill="#29364a"/><rect x="56" y="25" width="7" height="9" fill="#29364a"/>
            </g>
          </svg>
          <div className="garden-flower flower-one">✿</div><div className="garden-flower flower-two">✿</div>
          <div className="pixel-mushroom mushroom-one"><i /></div>
          <div className="pixel-mushroom mushroom-two"><i /></div>
          <div className="pixel-firefly firefly-one" /><div className="pixel-firefly firefly-two" />
          <div className="grass-hill"></div>
        </div>
      </div>
      <div className="platform">
        <div className="platform-title"><span>CHOOSE YOUR GAME</span><span>{games.length} WORLDS</span></div>
        <div className="level-grid">
          {games.map((game, index) => (
            <button className={`level-card ${game.color}`} key={game.id} onClick={() => onSelect(game.id)}>
              <span className="level-number">0{index + 1}</span>
              <span className="level-art"><GameIcon id={game.id} /></span>
              <span className="level-name">{game.name}</span>
              <span className="level-detail">{game.detail}</span>
              <span className="start-label">ENTER WORLD →</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}

function GameScreen({ id, onBack, onWin, vision }: { id: GameId; onBack: () => void; onWin: () => void; vision: Vision }) {
  const game = games.find(item => item.id === id)!
  const [started, setStarted] = useState(false)
  return (
    <section className="game-screen">
      <button className="back-button" onClick={onBack}>← ARCADE</button>
      <div className="game-board">
        <div className="board-heading">
          <span className="level-number">WORLD 1 · LEVEL {games.findIndex(item => item.id === id) + 1}</span>
          <h1>{game.name}</h1>
          <p>{game.detail}</p>
        </div>
        {!started ? (
          <div className="start-game">
            <p>Ready to play? Start the game, then switch on your camera when you want.</p>
            <button className="pixel-button start-game-button" onClick={() => setStarted(true)}>▶ START GAME</button>
          </div>
        ) : (
          <>
            <CameraControls vision={vision} />
            {id === 'mind' && <MindGame onWin={onWin} event={vision.event} />}
            {id === 'memory' && <MemoryGame onWin={onWin} event={vision.event} />}
            {id === 'mirror' && <MirrorGame onWin={onWin} event={vision.event} />}
            {id === 'battle' && <AirBattle onWin={onWin} event={vision.event} />}
          </>
        )}
      </div>
      <p className="controls-note">Camera stays off until you start it for a game. Frames are processed on your device.</p>
    </section>
  )
}

function CameraControls({ vision }: { vision: Vision }) {
  return (
    <div className="vision-panel">
      <div className="vision-preview">
        <video ref={vision.videoRef} muted playsInline />
        <canvas ref={vision.canvasRef} />
        {!vision.active && <span className="camera-off">CAMERA OFF</span>}
      </div>
      <div className="vision-info">
        <span className={`vision-status ${vision.active ? 'ready' : ''}`}><i />{vision.status}</span>
        <p>✊ Fist · ✋ Open · ☝ Point · ✌ Peace</p>
      </div>
      <button className="pixel-button camera-button" onClick={vision.active ? vision.stop : vision.start} disabled={vision.loading}>
        {vision.loading ? 'LOADING…' : vision.active ? 'STOP CAMERA' : 'START CAMERA'}
      </button>
    </div>
  )
}

function MindGame({ onWin, event }: { onWin: () => void; event: HandEvent | null }) {
  const [history, setHistory] = useState<Move[]>([])
  const [player, setPlayer] = useState<Move | null>(null)
  const [bot, setBot] = useState<Move | null>(null)
  const [message, setMessage] = useState('Choose your move!')
  const [initialCommit] = useState(() => moves[Math.floor(Math.random() * moves.length)])
  const committedMove = useRef<Move>(initialCommit)
  const handledEventRef = useRef(event?.id ?? 0)
  const predictBotMove = (pastMoves: Move[]) => {
    if (!pastMoves.length) return moves[Math.floor(Math.random() * moves.length)]
    const counts = moves.map(move => pastMoves.filter(item => item === move).length)
    const favourite = moves[counts.indexOf(Math.max(...counts))]
    return favourite === 'rock' ? 'paper' : favourite === 'paper' ? 'scissors' : 'rock'
  }
  const play = useCallback((move: Move) => {
    const botMove = committedMove.current
    const nextHistory = [...history, move]
    committedMove.current = predictBotMove(nextHistory)
    setPlayer(move); setBot(botMove); setHistory(nextHistory)
    if (move === botMove) setMessage('A draw! Go again.')
    else if ((move === 'rock' && botMove === 'scissors') || (move === 'paper' && botMove === 'rock') || (move === 'scissors' && botMove === 'paper')) {
      setMessage('You got me! ⭐'); onWin()
    } else setMessage('Bot wins this one. Try again!')
  }, [history, onWin])
  useEffect(() => {
    if (!event || handledEventRef.current === event.id) return
    handledEventRef.current = event.id
    const gestureMove: Partial<Record<Gesture, Move>> = { fist: 'rock', open: 'paper', peace: 'scissors' }
    if (gestureMove[event.gesture]) play(gestureMove[event.gesture]!)
  }, [event, play])
  return <div className="play-area">
    <p className="game-message">{message}</p>
    <div className="duel"><div><small>YOU</small><strong>{player ? moveIcons[player] : '？'}</strong></div><b>VS</b><div><small>BOT</small><strong>{bot ? moveIcons[bot] : '？'}</strong></div></div>
    <p className="gesture-guide">Show a steady ✊ fist, ✋ open hand, or ✌ peace sign to play.</p>
    <p className="hint">The bot commits its move before your gesture, then adapts for the next round.</p>
  </div>
}

function MemoryGame({ onWin, event }: { onWin: () => void; event: HandEvent | null }) {
  const [pattern, setPattern] = useState<number[]>([])
  const [shown, setShown] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const [input, setInput] = useState<number[]>([])
  const [message, setMessage] = useState('Press START PATTERN, then copy the gestures.')
  const timers = useRef<number[]>([])
  const handledEventRef = useRef(event?.id ?? 0)
  useEffect(() => () => timers.current.forEach(window.clearTimeout), [])
  const begin = useCallback((next = [...pattern, Math.floor(Math.random() * poses.length)]) => {
    timers.current.forEach(window.clearTimeout); timers.current = []
    setPattern(next); setInput([]); setPlaying(true); setMessage('Watch the pattern!')
    next.forEach((value, index) => timers.current.push(window.setTimeout(() => setShown(value), 550 + index * 850)))
    timers.current.push(window.setTimeout(() => { setShown(null); setPlaying(false); setMessage('Your turn — repeat the pattern.') }, 550 + next.length * 850))
  }, [pattern])
  const answer = useCallback((value: number) => {
    if (playing || !pattern.length) return
    const position = input.length
    const nextInput = [...input, value]
    setInput(nextInput)
    if (pattern[position] !== value) {
      setMessage('Not quite! Start again and watch closely.')
      setPattern([]); setInput([])
      return
    }
    if (nextInput.length === pattern.length) {
      setMessage('Perfect! One more to remember.')
      onWin()
      timers.current.push(window.setTimeout(() => begin([...pattern, Math.floor(Math.random() * poses.length)]), 700))
    }
  }, [playing, input, pattern, onWin, begin])
  useEffect(() => {
    if (!event || handledEventRef.current === event.id || playing) return
    handledEventRef.current = event.id
    const index = gestureForPose.indexOf(event.gesture)
    if (index >= 0) answer(index)
  }, [event, playing, pattern.length, answer, begin])
  return <div className="play-area">
    <p className="game-message">{message}</p>
    <div className="pose-display">{shown === null ? (pattern.length ? '…' : '★') : poses[shown]}</div>
    {!pattern.length && <button className="pixel-button start-round-button" onClick={() => begin([Math.floor(Math.random() * poses.length)])}>▶ START PATTERN</button>}
    <p className="gesture-guide">Repeat with ✋ open · ✊ fist · ☝ point · ✌ peace</p>
    <p className="hint">Pattern length: {pattern.length || 0}</p>
  </div>
}

function MirrorGame({ onWin, event }: { onWin: () => void; event: HandEvent | null }) {
  const [sequence, setSequence] = useState<number[]>([])
  const [index, setIndex] = useState(0)
  const [message, setMessage] = useState('Copy each pose shown to you.')
  const [score, setScore] = useState(0)
  const handledEventRef = useRef(event?.id ?? 0)
  const nextRound = useCallback(() => {
    const next = Array.from({ length: Math.min(3 + Math.floor(score / 2), 6) }, () => Math.floor(Math.random() * poses.length))
    setSequence(next); setIndex(0); setMessage('Copy the poses in order.')
  }, [score])
  const copy = useCallback((pose: number) => {
    if (!sequence.length) return
    if (sequence[index] !== pose) { setMessage('Oops — wrong pose. Try a new round.'); setSequence([]); return }
    if (index + 1 === sequence.length) { setScore(score + 1); setSequence([]); setMessage('Pose perfect! ⭐ Start the next round.'); onWin() }
    else setIndex(index + 1)
  }, [sequence, index, score, onWin])
  useEffect(() => {
    if (!event || handledEventRef.current === event.id) return
    handledEventRef.current = event.id
    const pose = gestureForPose.indexOf(event.gesture)
    if (pose >= 0) copy(pose)
  }, [event, copy])
  return <div className="play-area">
    <p className="game-message">{message}</p>
    <div className="pose-display">{sequence.length ? poses[sequence[index]] : '🤖'}</div>
    <p className="hint">POSE {sequence.length ? `${index + 1} / ${sequence.length}` : '—'} · ROUNDS {score}</p>
    {!sequence.length && <button className="pixel-button start-round-button" onClick={nextRound}>▶ START POSES</button>}
    <p className="gesture-guide">Copy with ✋ open · ✊ fist · ☝ point · ✌ peace</p>
  </div>
}

type Spell = 'fire' | 'water' | 'leaf'
const spells: Spell[] = ['fire', 'water', 'leaf']
const spellIcon: Record<Spell, string> = { fire: '🔥', water: '💧', leaf: '🍃' }

function AirBattle({ onWin, event }: { onWin: () => void; event: HandEvent | null }) {
  const [health, setHealth] = useState([3, 3])
  const [message, setMessage] = useState('Choose a spell to begin!')
  const [over, setOver] = useState(false)
  const [history, setHistory] = useState<Spell[]>([])
  const handledEventRef = useRef(event?.id ?? 0)
  const cast = useCallback((spell: Spell) => {
    if (over) return
    const counts = spells.map(item => history.filter(value => value === item).length)
    const familiar = spells[counts.indexOf(Math.max(...counts))]
    const counters: Record<Spell, Spell> = { fire: 'water', water: 'leaf', leaf: 'fire' }
    const botSpell = history.length ? counters[familiar] : spells[Math.floor(Math.random() * spells.length)]
    setHistory([...history, spell])
    let next = [...health]
    if (spell !== botSpell) {
      const playerWins = counters[botSpell] === spell
      next[playerWins ? 1 : 0] = Math.max(0, next[playerWins ? 1 : 0] - 1)
      setMessage(playerWins ? `${spellIcon[spell]} beats ${spellIcon[botSpell]} — point to you!` : `${spellIcon[botSpell]} beats ${spellIcon[spell]} — bot scores!`)
    } else setMessage('Same spell! No damage this round.')
    setHealth(next)
    if (next[1] === 0) { setOver(true); setMessage('You won the spell duel! ⭐'); onWin() }
    else if (next[0] === 0) { setOver(true); setMessage('Bot won this duel. Try again!') }
  }, [over, history, health, onWin])
  const reset = useCallback(() => { setHealth([3, 3]); setMessage('Choose a spell to begin!'); setOver(false); setHistory([]) }, [])
  useEffect(() => {
    if (!event || handledEventRef.current === event.id) return
    handledEventRef.current = event.id
    if (over) return
    const spell: Partial<Record<Gesture, Spell>> = { fist: 'fire', open: 'water', peace: 'leaf' }
    const selectedSpell = spell[event.gesture]
    if (selectedSpell) cast(selectedSpell)
  }, [event, cast, over])
  return <div className="play-area">
    <p className="game-message">{message}</p>
    <div className="health-row"><span>YOU <b>{'♥'.repeat(health[0]) || '♡'}</b></span><span>BOT <b>{'♥'.repeat(health[1]) || '♡'}</b></span></div>
    <p className="gesture-guide">Cast: ✊ fist = fire · ✋ open = water · ✌ peace = leaf</p>
    {over && <button className="pixel-button start-round-button" onClick={reset}>▶ PLAY AGAIN</button>}
    <p className="hint">Fire beats leaf · leaf beats water · water beats fire. Bot learns what you cast.</p>
  </div>
}

export default App
