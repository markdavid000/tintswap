type ConnectionStatus = "connected" | "connecting" | "disconnected" | "reconnecting";

interface ConnectionSource {
  subscribe(
    select: (state: { status: ConnectionStatus }) => ConnectionStatus,
    listener: (status: ConnectionStatus) => void
  ): () => void;
}

interface Session {
  settled: boolean;
  listeners: Set<() => void>;
}

const sessions = new WeakMap<object, Session>();

export function trackWalletSession(source: ConnectionSource) {
  const session: Session = { settled: false, listeners: new Set() };
  sessions.set(source, session);
  const stop = source.subscribe(
    (state) => state.status,
    (status) => {
      if (status !== "connected" && status !== "disconnected") return;
      session.settled = true;
      stop();
      session.listeners.forEach((listener) => listener());
    }
  );
}

export function isWalletSessionSettled(source: object): boolean {
  return sessions.get(source)?.settled ?? true;
}

export function subscribeWalletSession(source: object, listener: () => void): () => void {
  const session = sessions.get(source);
  if (!session) return () => {};
  session.listeners.add(listener);
  return () => {
    session.listeners.delete(listener);
  };
}
