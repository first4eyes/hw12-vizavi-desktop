// Звонок 1 на 1. Сервер только пересылает сообщения второму участнику,
// а видео и звук идут напрямую между браузерами через WebRTC.
const SIGNALING_URL = import.meta.env.VITE_SIGNALING_URL ?? 'wss://inai-col3.fishrungames.com/signaling/'
const RTC_CONFIG: RTCConfiguration = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }

type Signal =
  | { type: 'join'; from: string }
  | { type: 'description'; from: string; description: RTCSessionDescriptionInit }
  | { type: 'candidate'; from: string; candidate: RTCIceCandidateInit }
  | { type: 'peer-left' } // присылает сам сервер

export type CallState = 'connecting' | 'waiting' | 'talking' | 'closed'

interface Handlers {
  onState: (state: CallState) => void
  onRemoteStream: (stream: MediaStream | null) => void
}

/** Начинает звонок и возвращает функцию, которая его завершает. */
export function startCall(localStream: MediaStream | null, handlers: Handlers): () => void {
  const myId = Math.random().toString(36).slice(2)
  const socket = new WebSocket(SIGNALING_URL)
  let peer: RTCPeerConnection | null = null
  let ended = false

  const send = (signal: Signal) => {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(signal))
  }

  const dropPeer = () => {
    peer?.close()
    peer = null
    handlers.onRemoteStream(null)
  }

  const createPeer = () => {
    dropPeer()
    const connection = new RTCPeerConnection(RTC_CONFIG)
    peer = connection

    // Если своей камеры или микрофона нет, всё равно хотим видеть и слышать собеседника
    for (const kind of ['audio', 'video'] as const) {
      const track = localStream?.getTracks().find((item) => item.kind === kind)
      if (track && localStream) connection.addTrack(track, localStream)
      else connection.addTransceiver(kind, { direction: 'recvonly' })
    }

    const remoteStream = new MediaStream()
    connection.ontrack = ({ track }) => {
      remoteStream.addTrack(track)
      handlers.onRemoteStream(remoteStream)
    }
    connection.onicecandidate = ({ candidate }) => {
      if (candidate) send({ type: 'candidate', from: myId, candidate: candidate.toJSON() })
    }
    connection.onconnectionstatechange = () => {
      if (connection !== peer) return
      if (connection.connectionState === 'connected') handlers.onState('talking')
      if (connection.connectionState === 'failed') {
        dropPeer()
        handlers.onState('waiting')
        send({ type: 'join', from: myId }) // просим второго участника начать заново
      }
    }
    return connection
  }

  const sendDescription = async (connection: RTCPeerConnection) => {
    await connection.setLocalDescription() // сам создаёт offer или answer
    const description = connection.localDescription
    if (description) send({ type: 'description', from: myId, description: description.toJSON() })
  }

  const handle = async (signal: Signal) => {
    switch (signal.type) {
      case 'join':
        // Пришёл второй участник: тот, кто уже ждал, отправляет offer
        handlers.onState('connecting')
        await sendDescription(createPeer())
        break
      case 'description': {
        const { description, from } = signal
        if (description.type === 'answer') {
          await peer?.setRemoteDescription(description)
          break
        }
        // Если оба отправили offer одновременно, уступает участник с меньшим id
        const bothOffered = peer?.signalingState === 'have-local-offer'
        if (bothOffered && myId > from) break
        handlers.onState('connecting')
        const connection = createPeer() // своё предложение отбрасываем вместе со старым соединением
        await connection.setRemoteDescription(description)
        await sendDescription(connection)
        break
      }
      case 'candidate':
        // Кандидат от прошлого соединения может не подойти, это не страшно
        await peer?.addIceCandidate(signal.candidate).catch(() => undefined)
        break
      case 'peer-left':
        dropPeer()
        handlers.onState('waiting')
    }
  }

  handlers.onState('connecting')
  socket.onopen = () => {
    handlers.onState('waiting')
    send({ type: 'join', from: myId })
  }

  // Сообщения обрабатываем строго по очереди
  let queue = Promise.resolve()
  socket.onmessage = ({ data }) => {
    queue = queue
      .then(() => (ended ? undefined : handle(JSON.parse(String(data)) as Signal)))
      .catch((error: unknown) => console.error('Ошибка сигналинга', error))
  }
  socket.onclose = () => {
    if (ended) return
    // Уже начатый разговор идёт напрямую, но без сервера его нельзя восстановить
    dropPeer()
    handlers.onState('closed')
  }

  return () => {
    ended = true
    socket.close()
    dropPeer()
  }
}
