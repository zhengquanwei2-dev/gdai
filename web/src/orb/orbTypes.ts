export type OrbAvatarKind = 'clover' | 'orb';
export type OrbMouthStyle = 'minimal' | 'cute' | 'wave' | 'none';
export type OrbThemeMode = 'auto' | 'dark' | 'light';
export type OrbWaitingStyle = 'bloom' | 'cross' | 'spin' | 'wave' | 'wrap';
export type OrbAgentState = 'idle' | 'listening' | 'thinking' | 'tool' | 'speaking' | 'done' | 'error';

export type OrbActionId =
  | 'idle'
  | 'listening'
  | 'speaking'
  | 'waiting-bloom'
  | 'waiting-cross'
  | 'waiting-spin'
  | 'waiting-wave'
  | 'sleep'
  | 'paint'
  | 'code'
  | 'mail'
  | 'notify'
  | 'search'
  | 'upload'
  | 'magic'
  | 'music'
  | 'sparkle'
  | 'cool'
  | 'celebrate'
  | 'love'
  | 'wink'
  | 'laugh'
  | 'curious'
  | 'shy'
  | 'sneeze'
  | 'angry'
  | 'bounce'
  | 'smug'
  | 'smug-bounce'
  | 'dizzy'
  | 'shape-wait'
  | 'bored'
  | 'success'
  | 'affirm'
  | 'bow'
  | 'surprise'
  | 'think'
  | 'ponder'
  | 'observe'
  | 'inspect'
  | 'refuse';

export interface OrbChatReply {
  text: string;
  action?: OrbActionId;
  speak?: boolean;
  audioUrl?: string;
}

export interface OrbMountOptions {
  avatar?: OrbAvatarKind;
  preset?: string;
  mouth?: OrbMouthStyle;
  view?: '3d' | '2d';
  roundness?: number;
  rimEdge?: boolean;
  antenna?: boolean;
  size?: number;
  position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  offsetX?: number;
  offsetY?: number;
  rememberPosition?: boolean;
  theme?: OrbThemeMode;
  draggable?: boolean;
  collapsible?: boolean;
  chat?: boolean;
  chatTitle?: string;
  greeting?: string;
  onSendMessage?: (text: string) => Promise<OrbChatReply | string> | OrbChatReply | string;
}

export interface OrbAgentBridge {
  set: (state: OrbAgentState | string) => void;
  feed: (chunk: unknown) => void;
  reset?: () => void;
  disconnect?: () => void;
}

export interface OrbAvatarInstance {
  play: (action: OrbActionId) => void;
  startWaiting: (style?: OrbWaitingStyle) => void;
  startListening: () => void;
  say: (text: string, opts?: { durationMs?: number; action?: OrbActionId; speak?: boolean }) => void;
  speak: (opts: { text?: string; audioUrl?: string; onEnd?: () => void }) => void;
  stopSpeaking: () => void;
  setPreset: (preset: string) => void;
  setMouth: (mouth: OrbMouthStyle) => void;
  setTheme: (theme: OrbThemeMode) => void;
  collapse: () => void;
  expand: () => void;
  openChat: () => void;
  closeChat: () => void;
  hide: () => void;
  show: () => void;
  reset: () => void;
  destroy: () => void;
  connectAgent: () => OrbAgentBridge;
}

export interface OrbAvatarGlobal {
  mount: (options?: OrbMountOptions) => OrbAvatarInstance;
}

declare global {
  interface Window {
    OrbAvatar?: OrbAvatarGlobal;
  }
}
