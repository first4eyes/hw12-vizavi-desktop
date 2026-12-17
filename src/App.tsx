import { useEffect, useRef, useState } from 'react'
import { startCall, type CallState } from './call'
import Notes from './Notes'
import VideoTile from './VideoTile'

const STATE_TEXT: Record<CallState, string> = {
  connecting: 'Соединяемся…',
  waiting: 'Ждём второго участника',
  talking: 'Идёт разговор',
  closed: 'Нет связи с сервером. Возможно, ваше место занял другой участник.',
}

/** Просит камеру и микрофон. Если камеры нет, пробует только микрофон. */
async function getMedia(): Promise<MediaStream | null> {
  for (const constraints of [{ video: true, audio: true }, { video: false, audio: true }]) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints)
    } catch {
      // пробуем следующий вариант
    }
  }
  return null
}

export default function App() {
  const [media, setMedia] = useState<MediaStream | null>(null)
  const [mediaReady, setMediaReady] = useState(false)
  const [remote, setRemote] = useState<MediaStream | null>(null)
  const [state, setState] = useState<CallState | null>(null) // null — мы ещё не в звонке
  const [micOn, setMicOn] = useState(true)
  const [cameraOn, setCameraOn] = useState(true)
  const [seconds, setSeconds] = useState(0)
  const [finished, setFinished] = useState(false)
  const endCallRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    let active = true
    let stream: MediaStream | null = null
    void getMedia().then((result) => {
      stream = result
      if (!active) return stream?.getTracks().forEach((track) => track.stop())
      setMedia(result)
      setMediaReady(true)
    })
    return () => {
      active = false
      endCallRef.current?.()
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  // Таймер считает только время разговора
  useEffect(() => {
    if (state !== 'talking') return
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [state])

  const call = () => {
    setSeconds(0)
    setFinished(false)
    endCallRef.current?.()
    endCallRef.current = startCall(media, { onState: setState, onRemoteStream: setRemote })
  }

  const hangUp = () => {
    endCallRef.current?.()
    endCallRef.current = null
    setRemote(null)
    setState(null)
    setFinished(true)
  }

  const toggle = (kind: 'audio' | 'video') => {
    const enabled = kind === 'audio' ? !micOn : !cameraOn
    media?.getTracks().filter((track) => track.kind === kind).forEach((track) => (track.enabled = enabled))
    if (kind === 'audio') setMicOn(enabled)
    else setCameraOn(enabled)
  }

  const hasVideo = Boolean(media?.getVideoTracks().length)
  const warning = !mediaReady ? ''
    : !media ? 'Камера и микрофон недоступны. Вы увидите и услышите собеседника, но он вас нет.'
    : !hasVideo ? 'Камера недоступна. Собеседник будет только слышать вас.'
    : ''
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

  return (
    <div className="layout">
      <main>
        <header>
          <h1>Визави</h1>
          <p role="status">
            {state ? STATE_TEXT[state] : finished ? 'Собеседование завершено' : mediaReady ? 'Проверьте камеру и начинайте' : 'Разрешите доступ к камере и микрофону'}
          </p>
          <time>{clock}</time>
        </header>
        {warning && <p className="warning" role="alert">{warning}</p>}
        <div className={state ? 'videos in-call' : 'videos'}>
          {state && <VideoTile stream={remote} label="Собеседник" placeholder="Собеседника пока нет" />}
          <VideoTile
            own label="Вы" stream={hasVideo && cameraOn ? media : null}
            placeholder={!mediaReady ? 'Включаем камеру…' : hasVideo ? 'Камера выключена' : 'Камера не найдена'}
          />
        </div>
        <footer>
          <button type="button" aria-pressed={micOn} disabled={!media} onClick={() => toggle('audio')}>
            {micOn ? 'Выключить микрофон' : 'Включить микрофон'}
          </button>
          <button type="button" aria-pressed={cameraOn} disabled={!hasVideo} onClick={() => toggle('video')}>
            {cameraOn ? 'Выключить камеру' : 'Включить камеру'}
          </button>
          {state && state !== 'closed'
            ? <button type="button" className="end" onClick={hangUp}>Завершить</button>
            : <button type="button" className="start" disabled={!mediaReady} onClick={call}>
                {state === 'closed' ? 'Подключиться снова' : finished ? 'Позвонить ещё раз' : 'Начать собеседование'}
              </button>}
        </footer>
      </main>
      <Notes />
    </div>
  )
}
