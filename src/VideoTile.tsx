import { useEffect, useRef } from 'react'

interface Props {
  stream: MediaStream | null
  label: string
  placeholder: string
  own?: boolean
}

export default function VideoTile({ stream, label, placeholder, own = false }: Props) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream
  }, [stream])

  return (
    <figure className={own ? 'tile own' : 'tile'}>
      {/* Своё видео без звука, чтобы не слышать себя */}
      <video ref={ref} autoPlay playsInline muted={own} hidden={!stream} />
      {!stream && <p>{placeholder}</p>}
      <figcaption>{label}</figcaption>
    </figure>
  )
}
