import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'

export type LabTerminal = { run: (command: string) => boolean }

export default function LocalLabTerminal({ url, token, visible, terminalRef }: {
  url: string
  token: string
  visible: boolean
  terminalRef: Ref<LabTerminal>
}) {
  const host = useRef<HTMLDivElement>(null)
  const connection = useRef<{ terminal: Terminal; fit: FitAddon; sendCommand: LabTerminal['run'] } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [disconnected, setDisconnected] = useState(false)
  useImperativeHandle(terminalRef, () => ({
    run: command => connection.current?.sendCommand(command) ?? false,
  }), [])

  useEffect(() => {
    const element = host.current!
    const terminal = new Terminal({
      fontSize: 13,
      cursorBlink: true,
      theme: { background: '#10131a', foreground: '#f1f5f9' },
      screenReaderMode: true,
    })
    const fit = new FitAddon()
    terminal.loadAddon(fit)
    terminal.open(element)
    terminal.textarea?.setAttribute('aria-label', 'Bash terminal')
    let socket: WebSocket | undefined
    let atPrompt = false
    function send(message: object) {
      if (socket?.readyState !== WebSocket.OPEN) return false
      socket.send(JSON.stringify(message))
      return true
    }

    terminal.parser.registerOscHandler(133, marker => {
      if (marker !== 'A') return false
      atPrompt = true
      return true
    })
    terminal.onData(input => {
      atPrompt = false
      send({ input })
    })
    terminal.onResize(({ cols, rows }) => send({ cols, rows }))
    connection.current = {
      terminal, fit,
      sendCommand(command) {
        if (!atPrompt || !send({ input: `${command}\r` })) return false
        atPrompt = false
        return true
      },
    }
    // A discarded StrictMode mount must not claim the lab's terminal connection.
    const connect = window.setTimeout(() => {
      socket = new WebSocket(url, ['sda-terminal', token])
      socket.onopen = () => send({ cols: terminal.cols, rows: terminal.rows })
      socket.onmessage = event => terminal.write(event.data)
      socket.onclose = () => setDisconnected(true)
    }, 0)
    const observer = new ResizeObserver(() => {
      if (element.clientWidth && element.clientHeight) fit.fit()
    })
    observer.observe(element)
    return () => {
      connection.current = null
      observer.disconnect()
      window.clearTimeout(connect)
      if (socket) {
        socket.onopen = socket.onmessage = socket.onclose = null
        socket.close()
      }
      terminal.dispose()
    }
  }, [url, token, attempt])

  useEffect(() => {
    if (!visible) return
    connection.current?.fit.fit()
    connection.current?.terminal.focus()
  }, [visible, attempt])

  return <div hidden={!visible}>
    <div ref={host} className="h-[65dvh] min-h-64 rounded-lg bg-[#10131a] p-3" />
    {disconnected && <button type="button" className="btn btn-ghost mt-2" onClick={() => {
      setDisconnected(false)
      setAttempt(value => value + 1)
    }}>Reconnect terminal</button>}
  </div>
}
