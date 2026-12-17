import { useState } from 'react'

const STORAGE_KEY = 'vizavi-notes'

function readNotes(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? ''
  } catch {
    return '' // хранилище может быть запрещено настройками браузера
  }
}

/** Заметки интервьюера. Сохраняются в браузере и собеседнику не отправляются. */
export default function Notes() {
  const [text, setText] = useState(readNotes)

  const change = (value: string) => {
    setText(value)
    try {
      localStorage.setItem(STORAGE_KEY, value)
    } catch {
      // заметки останутся до закрытия страницы
    }
  }

  return (
    <aside>
      <label htmlFor="notes">Заметки</label>
      <p>Видны только вам</p>
      <textarea id="notes" value={text} onChange={(e) => change(e.target.value)} placeholder="Вопросы, ответы, впечатления" />
    </aside>
  )
}
