import type { GameState } from '../types/game';
import type { GameAction } from './gameEngine';

/**
 * Network Synchronization Architecture Layer (Reserved for Online Multiplayer Extension)
 *
 * Pure static GitHub Pages hosts local single-player & hot-seat games.
 * Future online multiplayer can implement `GameSyncTransport` using WebSocket,
 * WebRTC DataChannel, or Supabase Realtime without modifying the game engine.
 */
export interface SyncEnvelope {
  roomId: string;
  sequence: number;
  senderId: string;
  action: GameAction;
  checksum?: string;
  timestamp: number;
}

export interface GameSyncTransport {
  readonly mode: 'local' | 'remote';
  connect(roomId: string, playerId: string): Promise<void>;
  disconnect(): Promise<void>;
  sendAction(action: GameAction): Promise<void>;
  onAction(listener: (envelope: SyncEnvelope) => void): () => void;
  onStateSnapshot(listener: (state: GameState) => void): () => void;
}

export class LocalSyncAdapter implements GameSyncTransport {
  readonly mode = 'local' as const;
  private listeners: Array<(envelope: SyncEnvelope) => void> = [];
  private sequence = 0;

  async connect(): Promise<void> {
    // Local mode requires no network handshake
  }

  async disconnect(): Promise<void> {
    this.listeners = [];
  }

  async sendAction(action: GameAction): Promise<void> {
    this.sequence += 1;
    const envelope: SyncEnvelope = {
      roomId: 'local-table',
      sequence: this.sequence,
      senderId: 'local',
      action,
      timestamp: Date.now(),
    };
    for (const listener of this.listeners) {
      listener(envelope);
    }
  }

  onAction(listener: (envelope: SyncEnvelope) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  onStateSnapshot(): () => void {
    return () => {};
  }
}
