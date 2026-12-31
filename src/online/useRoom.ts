/** Browser side of a room: connects, reconnects, and reports what the server says. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ModeId } from '../engine/gameTypes';
import type { ClientMessage, RoomView, ServerMessage } from './protocol';

const read = (store: 'local' | 'session', key: string) => {
  try {
    return (store === 'local' ? localStorage : sessionStorage).getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
    sessionStorage.setItem(key, value);
  } catch {
    // Without storage a reload cannot reclaim the seat.
  }
};

export function useRoom(code: string) {
  const [view, setView] = useState<RoomView | null>(null);
  const [connected, setConnected] = useState(false);
  const [notice, setNotice] = useState('');
  const [fatal, setFatal] = useState('');
  const socket = useRef<WebSocket | null>(null);

  useEffect(() => {
    let closed = false;
    let dead = false;
    let retry = 0;
    let timer = 0;
    const key = `rookvanta.seat.${code}`;

    const open = () => {
      const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/rooms/${code}/ws`);
      socket.current = ws;
      ws.onopen = () => {
        retry = 0;
        setConnected(true);
        ws.send(JSON.stringify({ t: 'hello', token: read('session', key), spare: read('local', key) } satisfies ClientMessage));
      };
      ws.onmessage = (event) => {
        if (event.data === 'pong') return;
        const message = JSON.parse(event.data) as ServerMessage;
        if (message.t === 'welcome') write(key, message.token);
        else if (message.t === 'view') setView(message.view);
        else if (message.fatal) {
          dead = true;
          setFatal(message.message);
        } else setNotice(message.message);
      };
      ws.onclose = () => {
        setConnected(false);
        if (closed || dead) return;
        // A code that was never issued would otherwise retry for ever.
        fetch(`/api/rooms/${code}`)
          .then((r) => {
            if (r.status === 404) {
              dead = true;
              setFatal('No room has that code. It may have expired.');
            }
          })
          .catch(() => {});
        timer = window.setTimeout(open, Math.min(8000, 500 * 2 ** retry++));
      };
    };
    open();
    const heartbeat = window.setInterval(() => {
      if (socket.current?.readyState === WebSocket.OPEN) socket.current.send('ping');
    }, 25000);
    return () => {
      closed = true;
      window.clearTimeout(timer);
      window.clearInterval(heartbeat);
      socket.current?.close();
    };
  }, [code]);

  const send = useCallback((message: ClientMessage) => {
    setNotice('');
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(message));
    else setNotice('Not connected. Wait a moment and try again.');
  }, []);

  return { view, connected, notice, fatal, send };
}

/** Whether this copy of the site is being served with its game server. */
export async function serverAvailable(): Promise<boolean> {
  if (!location.protocol.startsWith('http')) return false;
  try {
    const response = await fetch('/api/health');
    return response.ok && ((await response.json()) as { ok?: boolean }).ok === true;
  } catch {
    return false;
  }
}

export async function openRoom(mode: ModeId, color: 'w' | 'b' | 'random'): Promise<string> {
  const response = await fetch('/api/rooms', { method: 'POST', body: JSON.stringify({ mode, color }) });
  const body = (await response.json()) as { code?: string; error?: string };
  if (!body.code) throw new Error(body.error ?? 'Could not open a room.');
  return body.code;
}

export async function findRoom(code: string): Promise<{ mode: ModeId; full: boolean } | null> {
  const response = await fetch(`/api/rooms/${code}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('The server could not be reached.');
  return response.json();
}
