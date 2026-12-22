import { useEffect, useRef } from 'react';
import { useSocket } from '../context/SocketContext';

/**
 * Keeps a page or component synchronized in real time across portals:
 * - Listens for Socket.IO events (with proper cleanup)
 * - Runs a reliable polling fallback (default 4s) for serverless deployments or dropped sockets
 * - Refreshes immediately when the window regains focus or becomes visible
 */
export const useRealtimeSync = (events, onRefresh, { intervalMs = 4000, enabled = true } = {}) => {
  const socket = useSocket();
  const callbackRef = useRef(onRefresh);

  useEffect(() => {
    callbackRef.current = onRefresh;
  }, [onRefresh]);

  const eventsKey = Array.isArray(events) ? events.join('|') : '';

  useEffect(() => {
    if (!enabled) return;

    const trigger = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      callbackRef.current?.();
    };

    const eventList = eventsKey ? eventsKey.split('|').filter(Boolean) : [];
    const handlers = [];

    if (socket && eventList.length > 0) {
      eventList.forEach((evt) => {
        const handler = () => trigger();
        socket.on(evt, handler);
        handlers.push([evt, handler]);
      });
    }

    const timer = intervalMs > 0 ? setInterval(trigger, intervalMs) : null;

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        callbackRef.current?.();
      }
    };
    const handleFocus = () => callbackRef.current?.();

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (socket) {
        handlers.forEach(([evt, handler]) => socket.off(evt, handler));
      }
      if (timer) clearInterval(timer);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [socket, eventsKey, intervalMs, enabled]);
};
