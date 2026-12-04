/**
 * Kant Core — Crypto & P2P primitives (Phase 0)
 */

import { getSodium } from './sodium.js';
import { createLibp2p, type Libp2p } from 'libp2p';
import { webSockets } from '@libp2p/websockets';
import { noise } from '@libp2p/noise';
import { yamux } from '@libp2p/yamux';
import { circuitRelayTransport } from '@libp2p/circuit-relay-v2';
import { identify } from '@libp2p/identify';
import { multiaddr } from '@multiformats/multiaddr';
import { FaultTolerance } from '@libp2p/interface';
import { generateKeyPairFromSeed } from '@libp2p/crypto/keys';

export { hasIdentity, createIdentity, unlockIdentity, unlockIdentityChecked, unlockIdentityWithKey, setDuressPassword, isDuressPasswordSet, wipeIdentity, deriveKey } from './identity.js';
export type { StoredKeypair, UnlockedIdentity, UnlockResult } from './identity.js';
export {
  generateX25519Keypair, ed25519ToX25519, ed25519PubToX25519,
  x3dhSend, x3dhReceive,
  initSenderRatchet, initReceiverRatchet,
  ratchetEncrypt, ratchetDecrypt, x3dhInitMatchesIdentity
} from './ratchet.js';
export type { X25519Keypair, X3DHPublicBundle, X3DHPrivateBundle, RatchetState, EncryptedMessage } from './ratchet.js';
export { saveRatchet, loadRatchets, deleteRatchet } from './ratchetStore.js';
export { configureFederation, ensureRelayConnection, routeDialAddr, federatedRelays, parseCircuit, isTunnelMultiaddr } from './federation.js';
export type { RelayFederationInfo } from './federation.js';
export { DB_NAME } from './db.js';
export { fetchPreKeyBundle, verifyPreKeyBundle, buildPrivateBundle, buildPublicBundle, getOrCreateSPK, findSPKByPublicKey, replenishOPKPool, reserveOPK, getOPK, burnOPK, PREKEY_PROTOCOL } from './prekey.js';

export { addContact, getContacts, getContact, deleteContact, generateQR, parseQR, updateContactAddr, setContactRelay, dropForeignContactAddr, setContactTrust, normalizeContact, addContactCaps } from './contacts.js';
export { peerIdForIdentity, identityForPeerId, addrReaches, contactRelayUrl } from './reach.js';
export type { Contact } from './contacts.js';

export { saveMessage, placeReceived, hasMessage, setMessageStatus, editStoredMessage, setStoredReaction, deleteStoredMessage, removeStoredMessage, markOpSynced, getConversation, getAllConversationHeaders, getAllConversations, deleteConversation, incrementUnread, clearUnread, getAllUnread } from './messages.js';
export type { StoredMessage, ConversationHeader, Conversation, MessageStatus, MessageAttachment, SyncKind } from './messages.js';

export { startDiscovery, getKnownPeers } from './discovery.js';
export type { DiscoveredPeer, PeerDiscoveryHandler } from './discovery.js';

export { enqueue, dequeue, getPendingForContact, startQueueRetry, stripLegacyWireFields, scrubQueuedLegacyWireFields } from './queue.js';

export { encodeContent, decodeContent, sanitizeReplyRef, sanitizeEditRef, sanitizeReaction, sanitizeSentAt, sanitizeCaps, CAP_CONTENT_ENVELOPE, CAP_MESSAGE_EDIT, CAP_MESSAGE_REACT, CAP_MESSAGE_DELETE, SUPPORTED_CAPS, REPLY_LIMITS, EDIT_LIMITS, REACTION_MAX_LENGTH } from './envelope.js';
export type { ReplyRef, EditRef, ReactRef, DeleteRef, DecodedContent, ContentOptions } from './envelope.js';
export { sanitizeVoiceMeta, sanitizeGroupRef, VOICE_LIMITS } from './voice.js';
export type { VoiceMeta } from './voice.js';
export type { QueuedMessage, SendFn } from './queue.js';

export {
  GROUP_PROTOCOL,
  createGroup, getGroups, getGroup, saveGroup, deleteGroup,
  sendGroupMessage, sendGroupPresence, handleIncomingGroupMsg,
  sendGroupLeave, groupLeaveWire, groupMember, queueGroupKeyForMembers,
  distributeGroupKey, rotateGroupKey,
  sendGroupKeyToMember, registerGroupHandler,
  processDeliveryQueue, getDeliveryQueueStatus,
  encryptGroupMessage, decryptGroupMessage,
  saveGroupMessage, getGroupMessages, purgeGroupMessage,
  handleIncomingGroupKey,
  encodeGroupText, decodeGroupText, saveGroupFileRecord,
  retireCurrentKey, OLD_KEY_GRACE_MS, MAX_PREVIOUS_GROUP_KEYS,
} from './groups.js';
export type { Group, GroupMember, GroupMessage, RetiredGroupKey, GroupDecryptOptions, GroupEvent, GroupEventHandler, StoredGroupConversation, GroupReplyRef } from './groups.js';

export { sendOnion, registerOnionHandler, pickHops, unpadPayload, COVER_TYPE } from './onion.js';
export type { OnionHop } from './onion.js';

export { testTorProxy, torWebSocketFactory, applyTorTransport } from './tor.js';
export type { TorConfig } from './tor.js';
export { DEFAULT_TOR_CONFIG } from './tor.js';

export {
  FILE_PROTOCOL,
  DEFAULT_CHUNK_SIZE,
  DEFAULT_CHUNK_WINDOW,
  DEFAULT_MAX_CONCURRENT_PER_PEER,
  DEFAULT_MAX_CONCURRENT_TOTAL,
  COMMUNITY_MAX_FILE_SIZE,
  ENTERPRISE_MAX_FILE_SIZE,
  generateFileKey,
  encryptChunk,
  decryptChunk,
  sendFile,
  registerFileHandler,
  saveFileBlob,
  getFileBlob,
  deleteFileBlob,
} from './files.js';
export type {
  FileMeta,
  FileAccept,
  FileReject,
  FileChunk,
  FileChunkAck,
  FileAck,
  FileMessage,
  StoredFile,
  StoredFileBlob,
  FileProgressCallback,
  SendFileOptions,
  ReceiveFileCallbacks,
  ReceiveFileOptions,
} from './files.js';

export {
  verifyLicense,
  deactivateLicense,
  isLicenseActive,
  isFeatureAvailable,
  getLicenseTier,
  getActiveLicense,
  getActiveFeatures,
  encodeLicenseKey,
  signLicense,
  COMMUNITY_FEATURES,
  PROFESSIONAL_FEATURES,
  ENTERPRISE_FEATURES,
} from './license.js';
export type { License, LicenseTier, LicenseFeatures } from './license.js';

export const RECEIPT_PROTOCOL = '/kant/receipt/1.0.0';

export const PING_PROTOCOL = '/kant/ping/1.0.0';

/**
 * Connection-manager limits for a client node. libp2p rate-limits inbound
 * connections per remote IP, and a relayed connection's remote IP is the
 * relay's — so these bound how many contacts can open a conversation with us
 * at once, not how many hosts can.
 */
export const CLIENT_CONNECTION_LIMITS = {
  inboundConnectionThreshold: 200,
  maxIncomingPendingConnections: 100,
};

/**
 * Relayed connections a client may hold open at once, in each direction.
 * Each one keeps a circuit-relay stream open on our connection to the relay
 * (HOP when we dialled, STOP when they did) for as long as it lives, and
 * libp2p caps streams per protocol per connection — 64 outbound HOP here, 32
 * inbound HOP at the relay (raised there by RELAY_MAX_CIRCUITS_PER_PEER). At
 * the defaults a group owner could not reach their 33rd member at all.
 */
export const CLIENT_MAX_RELAYED_CONNECTIONS = 1024;

/**
 * circuitRelayTransport, with its HOP streams allowed past libp2p's default
 * of 64. The limit has to arrive in the options of the transport's own dial:
 * libp2p's dial queue rebuilds the options it passes down from a fixed set of
 * fields, so it can't be set on node.dial().
 */
function relayTransport(init: Parameters<typeof circuitRelayTransport>[0]) {
  const factory = circuitRelayTransport(init);
  return (components: any) => {
    const transport: any = factory(components);
    const dial = transport.dial.bind(transport);
    transport.dial = (ma: any, options: any = {}) =>
      dial(ma, { ...options, maxOutboundStreams: CLIENT_MAX_RELAYED_CONNECTIONS });
    return transport;
  };
}

// ── Core log sink ───────────────────────────────────────────────────────────
// Transport-level events (dial attempts, retries, onion forwarding, inbound
// frames) happen inside core, below the React layer, so they normally only
// reach the browser devtools console. The app registers a sink via
// setCoreLogger so this detail also lands in the in-app DebugLog — essential
// for diagnosing flaky-circuit / lost-message issues on machines where you
// only have the in-app log to look at.
export type CoreLogFn = (msg: string) => void;
let __coreLog: CoreLogFn | null = null;
export function setCoreLogger(fn: CoreLogFn | null): void { __coreLog = fn; }
export function clog(msg: string): void {
  try { __coreLog?.(msg); } catch { /* sink must never throw into core */ }
  dlog('[kant]', msg);
}

/**
 * Whether routine core events are also printed to the console. Off in release
 * builds: they name peers and addresses, and on Android the WebView console
 * ends up in the device log. On in dev builds, or when asked for with
 * `localStorage.kant_debug = '1'`, `globalThis.KANT_DEBUG = true`, or
 * `KANT_DEBUG=1` in the environment (CLI, tests). Warnings and errors always print.
 */
function consoleDebugEnabled(): boolean {
  try {
    if ((globalThis as any).KANT_DEBUG) return true;
    if ((import.meta as any).env?.DEV) return true;
    if (typeof process !== 'undefined' && process.env?.KANT_DEBUG === '1') return true;
    if (typeof localStorage !== 'undefined' && localStorage.getItem('kant_debug') === '1') return true;
  } catch { /* no storage / no process */ }
  return false;
}

/** console.log for routine events; silent unless debugging is on (see above). */
export function dlog(...args: unknown[]): void {
  if (!consoleDebugEnabled()) return;
  try { console.log(...args); } catch { /* no console */ }
}

export interface Keypair {
  publicKey: Uint8Array;
  privateKey: Uint8Array;
  publicKeyHex: string;
}

export async function generateKeypair(_password: string): Promise<Keypair> {
  const sodium = await getSodium();
  const kp = sodium.crypto_sign_keypair();
  return {
    publicKey: kp.publicKey,
    privateKey: kp.privateKey,
    publicKeyHex: sodium.to_hex(kp.publicKey)
  };
}

export type PingHandler = (fromPeerId: string, message: string) => void;
/**
 * Receives group frames (`group-msg`, `group-presence`, `group-read`,
 * `group-leave`). `fromPeerId` is the PeerID the Noise handshake proved for the
 * connection the frame arrived on. The frame's own `fromPubKeyHex` is only a
 * claim until the handler has checked it against that PeerID (see reach.ts).
 */
export type GroupMsgHandler = (payload: any, fromPeerId: string) => void;

/** Frame types the ping protocol hands to the group handler. */
const GROUP_FRAME_TYPES = new Set(['group-msg', 'group-presence', 'group-read', 'group-leave']);

/** Assemble chunks into a single Uint8Array */
function assembleChunks(chunks: Uint8Array[]): Uint8Array {
  const total = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let offset = 0;
  for (const c of chunks) { total.set(c, offset); offset += c.length; }
  return total;
}

/** Hard cap on a single length-prefixed frame (16 MiB). A 4-byte length header
 *  can claim up to 4 GiB; without this cap a peer could force us to buffer that
 *  much memory. Rejected frames close the stream. */
const MAX_FRAME_BYTES = 16 * 1024 * 1024;

/**
 * Read a length-prefixed message from a stream.
 * Wire format: [4-byte big-endian length] [payload bytes]
 * Resolves when the full payload has been received.
 * Rejects if the stream closes before the expected number of bytes arrive.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function readAll(stream: any): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Uint8Array[] = [];
    let expectedLen: number | null = null;
    let received = 0;

    function tryResolve() {
      // Need at least 4 bytes for the length header
      if (expectedLen === null) {
        if (received < 4) return;
        const header = assembleChunks(chunks);
        const view = new DataView(header.buffer, header.byteOffset, 4);
        expectedLen = view.getUint32(0, false); // big-endian
        if (expectedLen > MAX_FRAME_BYTES) {
          reject(new Error(`Frame too large: ${expectedLen} > ${MAX_FRAME_BYTES}`));
          return true;
        }
        // Remove header bytes from tracking
        // Split the first chunk: header (4 bytes) + remaining payload
        const firstPayload = header.subarray(4);
        chunks.length = 0;
        received = firstPayload.length;
        if (received > 0) chunks.push(firstPayload);
      }

      // Check if we have the full payload
      if (received >= expectedLen) {
        const payload = assembleChunks(chunks).subarray(0, expectedLen);
        resolve(new TextDecoder().decode(payload));
        return true;
      }
      return false;
    }

    stream.addEventListener('message', (evt: any) => {
      const data = evt.data instanceof Uint8Array ? evt.data : evt.data.subarray();
      chunks.push(data);
      received += data.length;
      tryResolve();
    });

    stream.addEventListener('remoteCloseWrite', () => {
      if (!tryResolve()) {
        reject(new Error(`Stream closed early: got ${received} bytes, expected ${expectedLen ?? 'at least 4'}`));
      }
    });

    stream.addEventListener('close', (evt: any) => {
      if (evt.error) reject(evt.error);
      else if (!tryResolve()) {
        reject(new Error(`Stream closed early: got ${received} bytes, expected ${expectedLen ?? 'at least 4'}`));
      }
    });
  });
}

import type { StoredKeypair } from './identity.js';
import { registerPrekeyHandler } from './prekey.js';
import { registerOnionHandler } from './onion.js';
import { applyTorTransport } from './tor.js';
import type { TorConfig } from './tor.js';
import { withSendLock, getOrDialPeer } from './send-lock.js';
import { relayTunnelTransport, rememberNodeKey, denyDirectFederatedDial, ensureRelayConnection } from './federation.js';
import { addrReaches, contactRelayUrl } from './reach.js';

export type ReceiptHandler = (fromPeerId: string, receipt: {msgId: string, status: 'sending' | 'sent' | 'delivered' | 'read', fromPubKeyHex: string}) => void;

export async function createNode(onPing?: PingHandler, onReceipt?: ReceiptHandler, relayAddr?: string, identity?: StoredKeypair, onGroupMsg?: GroupMsgHandler, torConfig?: TorConfig): Promise<Libp2p> {
  dlog('[createNode] Starting, relay:', relayAddr, 'tor:', torConfig?.enabled ? `socks5://${torConfig.socksHost}:${torConfig.socksPort}` : 'off');

  // Derive a deterministic libp2p PrivateKey from the identity keypair so the
  // circuit address is stable across restarts — same identity = same PeerID.
  // libp2p v3 takes `privateKey` (a PrivateKey object), not a PeerId.
  let privateKey: any = undefined;
  if (identity) {
    // libsodium Ed25519 private key = 64 bytes: first 32 are the seed.
    // libp2p v3 expects a PrivateKey object (not raw/protobuf bytes) so it can
    // read .publicKey/.type when deriving the PeerId. Deterministic from the
    // seed → stable PeerID/circuit address across restarts.
    const seed = identity.privateKey.slice(0, 32);
    privateKey = await generateKeyPairFromSeed('Ed25519', seed);
  }

  // Apply Tor SOCKS5 proxy to WebSocket transport if enabled
  const wsOpts = torConfig?.enabled
    ? applyTorTransport(torConfig, {})
    : {};

  // Set once the node exists; the gater consults the node's federation state.
  let selfNode: Libp2p | undefined;
  const node = await createLibp2p({
    ...(privateKey ? { privateKey } : {}),
    addresses: {
      // This is a known, configured relay.  Use its full path when requesting
      // a reservation rather than bare `/p2p-circuit`, which relies on ambient
      // relay discovery and can leave browser clients connected but never
      // reserved.  The resulting advertised address is
      // <relay>/p2p-circuit/p2p/<our-peer-id>.
      listen: relayAddr ? [`${relayAddr}/p2p-circuit`] : []
    },
    // The circuit-relay reservation is registered as a listen address. In this
    // environment the reservation handshake is intermittently flaky (the relay's
    // reservation response occasionally fails to decode). Under the default
    // FATAL_ALL, a single failed reservation aborts node startup entirely, so the
    // whole connect drops to "Offline". NO_FATAL lets the node start anyway; the
    // circuit-relay-v2 reservation store then keeps retrying in the background
    // until a reservation succeeds, instead of failing hard on the first attempt.
    transportManager: { faultTolerance: FaultTolerance.NO_FATAL },
    transports: [
      webSockets(wsOpts),
      // Dial-only: WebSockets to our home relay's /fed/<peer relay> endpoint
      // (relay federation — see federation.ts).
      relayTunnelTransport(wsOpts),
      // We already listen on one configured relay. Suppress topology discovery:
      // if it reserves this relay first, the explicit listener sees an existing
      // reservation but never publishes its /p2p-circuit address.
      relayTransport({
        discoveryFilter: { has: () => true, add: () => {}, remove: () => {} },
        maxInboundStopStreams: CLIENT_MAX_RELAYED_CONNECTIONS,
      })
    ],
    connectionEncrypters: [noise()],
    streamMuxers: [yamux()],
    services: { identify: identify() },
    // Direct dials to a federated relay are refused while federation is on:
    // those must go through the home relay's tunnel.
    connectionGater: { denyDialMultiaddr: (ma) => denyDirectFederatedDial(selfNode, ma) },
    // The relay does not speak /ipfs/ping/1.0.0. The default connection monitor
    // pings every peer with that protocol and kills the connection when it gets
    // no response — causing the Android client to drop its relay reservation
    // every 10-30 seconds. Disable it; Kant uses its own PING_PROTOCOL.
    connectionMonitor: { enabled: false },
    // Every inbound circuit arrives with the relay's IP as its remote host, so
    // libp2p's per-IP limits (5 new connections/s, 10 mid-handshake) applied to
    // all contacts at once: when 10+ peers messaged us in the same moment —
    // an active group — most of their dials were refused.
    connectionManager: CLIENT_CONNECTION_LIMITS,
  });

  selfNode = node;
  if (privateKey) rememberNodeKey(node, privateKey);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await node.handle(PING_PROTOCOL, async (stream: any, connection: any) => {
    const message = await readAll(stream);
    const fromPeer = connection.remotePeer.toString();
    let kind = 'raw';
    try { kind = JSON.parse(message)?.type ?? (JSON.parse(message)?.ciphertext ? 'ciphertext' : 'raw'); } catch { /* non-JSON */ }
    clog(`PING in ← ${fromPeer.slice(0, 12)}… ${message.length}B [${kind}]`);
    // Route group-msg payloads to the group handler, everything else to onPing
    try {
      const parsed = JSON.parse(message);
      if (parsed && GROUP_FRAME_TYPES.has(parsed.type) && onGroupMsg) {
        onGroupMsg(parsed, fromPeer);
        // Kant sends unidirectional frames.  The caller closes its write side
        // immediately and never consumes a reply; sending a pong here races
        // that close on circuit-relay/yamux and was corrupting later streams.
        await stream.close();
        return;
      }
    } catch { /* not JSON or not group-msg — fall through */ }
    onPing?.(connection.remotePeer.toString(), message);
    // Deliberately no response. Delivery is confirmed by a separate receipt
    // only after the encrypted payload is processed by the recipient.
    await stream.close();
  }, { runOnLimitedConnection: true });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await node.handle(RECEIPT_PROTOCOL, async (stream: any, connection: any) => {
    const receiptJson = await readAll(stream);
    try {
      const receipt = JSON.parse(receiptJson) as {msgId: string, status: 'sending' | 'sent' | 'delivered' | 'read', fromPubKeyHex: string};
      onReceipt?.(connection.remotePeer.toString(), receipt);
    } catch {}
    await stream.close();
  }, { runOnLimitedConnection: true });

  await node.start();
  dlog('[createNode] Started, peerId:', node.peerId.toString());

  if (relayAddr) {
    let dialError: unknown;
    for (let attempt = 1; attempt <= 4; attempt++) {
      try {
        await node.dial(multiaddr(relayAddr));
        dlog('[createNode] Relay dialled:', relayAddr.slice(0, 60));
        dialError = undefined;
        break;
      } catch (e: any) {
        dialError = e;
        const detail = e?.message || e?.error?.message || e?.type || String(e);
        console.warn(`[createNode] Relay dial failed ${attempt}/4:`, detail);
        if (attempt < 4) await new Promise(resolve => setTimeout(resolve, attempt * 750));
      }
    }
    if (dialError) {
      console.warn('[createNode] Relay unavailable after retries; reservation store will continue retrying');
    }
  }

  if (identity) {
    await registerPrekeyHandler(node, identity);
    // Onion forwarding needs our X25519 secret (derived from identity) to peel
    // the layer addressed to us. Without an identity we can't participate.
    await registerOnionHandler(node, identity);
  }
  return node;
}

function relayBaseUrl(httpPort?: number, explicitUrl?: string): string {
  if (explicitUrl) return explicitUrl.replace(/\/$/, '');
  const envUrl = (import.meta as any).env?.VITE_RELAY_URL;
  if (envUrl) return (envUrl as string).replace(/\/$/, '');
  const envPort = (import.meta as any).env?.VITE_RELAY_HTTP_PORT;
  const port = httpPort ?? (envPort ? parseInt(envPort) : 3001);
  return `http://127.0.0.1:${port}`;
}

export async function getRelayInfo(httpPort?: number, explicitUrl?: string): Promise<{ peerId: string; multiaddr: string } | null> {
  const base = explicitUrl ?? (import.meta as any).env?.VITE_RELAY_URL;
  const urls: string[] = base
    ? [`${(base as string).replace(/\/$/, '')}/relay-info`]
    : (httpPort
        ? [`http://127.0.0.1:${httpPort}/relay-info`]
        : [3001, 3003, 3005].map(p => `http://127.0.0.1:${p}/relay-info`));
  
  const errors: string[] = [];
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (!res.ok) {
        errors.push(`${url}: HTTP ${res.status} ${res.statusText}`);
        continue;
      }
      const data = await res.json();
      const safeAddr = String(data.multiaddr ?? '').replace(/[\r\n]/g, '').slice(0, 200);
      dlog('[getRelayInfo] relay:', safeAddr);
      return data;
    } catch (e: any) {
      errors.push(`${url}: ${e?.message || e}`);
    }
  }
  
  if (errors.length > 0) {
    // Sanitize before logging to prevent log injection from relay error messages
    console.error('[getRelayInfo] All attempts failed:', errors.map(e => e.replace(/[\r\n]/g, ' ').slice(0, 200)));
  }
  return null;
}

export type RelayProbe =
  | { ok: true; info: { peerId: string; multiaddr: string } }
  | { ok: false; reason: 'no-answer' | 'timeout' | 'http' | 'not-a-relay'; status?: number };

/**
 * Ask a relay for its identity and say why it failed when it can't be used.
 *
 * Any relay address works: there is no list of approved hosts. Browsers
 * report DNS, TLS and connection failures all the same way ("Failed to
 * fetch"), so those arrive here as 'no-answer'. A request that hangs is cut
 * off, and one network blip gets a second try, so a momentary drop doesn't
 * look like a bad address.
 */
export async function probeRelay(baseUrl: string, opts: { timeoutMs?: number; attempts?: number } = {}): Promise<RelayProbe> {
  const timeoutMs = opts.timeoutMs ?? 8000;
  const attempts = Math.max(1, opts.attempts ?? 2);
  let end = baseUrl.length;
  while (end > 0 && baseUrl.charCodeAt(end - 1) === 47 /* '/' */) end--;
  const url = `${baseUrl.slice(0, end)}/relay-info`;
  let last: RelayProbe = { ok: false, reason: 'no-answer' };
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: ctl.signal });
      if (!res.ok) {
        // The host answered, so it is not a network blip; only a gateway
        // error (relay restarting behind a proxy) is worth another go.
        last = { ok: false, reason: 'http', status: res.status };
        if (res.status >= 502 && res.status <= 504 && attempt < attempts) {
          await new Promise(r => setTimeout(r, 800));
          continue;
        }
        return last;
      }
      const data = await res.json().catch(() => null);
      if (!data || typeof data.peerId !== 'string' || !data.peerId || typeof data.multiaddr !== 'string' || !data.multiaddr) {
        return { ok: false, reason: 'not-a-relay' };
      }
      return { ok: true, info: { peerId: data.peerId, multiaddr: data.multiaddr } };
    } catch (e: any) {
      last = { ok: false, reason: e?.name === 'AbortError' ? 'timeout' : 'no-answer' };
      if (attempt < attempts) await new Promise(r => setTimeout(r, 800));
    } finally {
      clearTimeout(timer);
    }
  }
  return last;
}

export async function connectToRelay(node: Libp2p, relayAddr: string): Promise<void> {
  dlog('Connecting to relay:', relayAddr);
  await ensureRelayConnection(node, relayAddr);
  await new Promise(r => setTimeout(r, 1500)); // Wait for identify
}

export async function sendReceipt(node: Libp2p, peerMultiaddr: string, receipt: {msgId: string, status: 'sending' | 'sent' | 'delivered' | 'read', fromPubKeyHex?: string}): Promise<void> {
  // A receipt often races a presence heartbeat or the next encrypted payload.
  // libp2p circuit stream negotiation is not safe under those concurrent
  // dials, so share the per-destination lock used by ping/prekey/onion sends.
  await withSendLock(node, peerMultiaddr, async () => {
    const receiptJson = JSON.stringify(receipt);
    const conn = await getOrDialPeer(node, peerMultiaddr);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const stream: any = await conn.newStream(RECEIPT_PROTOCOL, { runOnLimitedConnection: true });
    const payloadBytes = new TextEncoder().encode(receiptJson);
    const header = new Uint8Array(4);
    new DataView(header.buffer).setUint32(0, payloadBytes.length, false);
    const framed = new Uint8Array(4 + payloadBytes.length);
    framed.set(header); framed.set(payloadBytes, 4);
    stream.send(framed);
    await stream.close();
  });
}

export async function sendPing(node: Libp2p, peerMultiaddr: string, message: string): Promise<string> {
  let kind = 'raw';
  try { kind = JSON.parse(message)?.type ?? 'raw'; } catch { /* non-JSON */ }
  const dst = (peerMultiaddr.split('/p2p/').pop() ?? peerMultiaddr).slice(0, 12);
  try {
    return await withSendLock(node, peerMultiaddr, async () => {
      const conn = await getOrDialPeer(node, peerMultiaddr);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const stream: any = await conn.newStream(PING_PROTOCOL, { runOnLimitedConnection: true });
      const payloadBytes = new TextEncoder().encode(message);
      const header = new Uint8Array(4);
      new DataView(header.buffer).setUint32(0, payloadBytes.length, false);
      const framed = new Uint8Array(4 + payloadBytes.length);
      framed.set(header); framed.set(payloadBytes, 4);
      stream.send(framed);
      await stream.close();
      clog(`PING out → ${dst}… ${message.length}B [${kind}] ok`);
      return '';
    });
  } catch (e: any) {
    clog(`PING out → ${dst}… [${kind}] FAIL: ${String(e?.message ?? e).replace(/[\r\n]/g, ' ').slice(0, 120)}`);
    throw e;
  }
}

/**
 * Body for the relay's /push/subscribe (with `push`) or /push/unsubscribe:
 * only the identity itself may change which device its wake-ups go to, so the
 * request is signed with the identity key. The signed strings must match
 * packages/relay/src/pushAuth.ts.
 */
export async function signPushRequest(
  identity: { publicKeyHex: string; privateKey: Uint8Array },
  push?: { type: 'fcm' | 'webpush'; token: string },
): Promise<Record<string, unknown>> {
  const sodium = await getSodium();
  const timestamp = Date.now();
  const nonce = sodium.to_hex(sodium.randombytes_buf(16));
  const message = push
    ? `kant-push-subscribe|${timestamp}|${nonce}|${push.type}|${push.token}`
    : `kant-push-unsubscribe|${timestamp}|${nonce}`;
  const sig = sodium.to_hex(sodium.crypto_sign_detached(new TextEncoder().encode(message), identity.privateKey));
  return { identityKeyHex: identity.publicKeyHex, timestamp, nonce, sig, ...push };
}

/**
 * Ask the relay to wake `targetHex` because we hold a message it has not got.
 *
 * Called when a message to an offline contact is queued, not from lookups: the
 * relay deliberately wakes nobody for a lookup (every online client looks all
 * its contacts up every 20 s), so a sleeping phone is only told "something is
 * waiting" when something really is. The relay decides whether to pass it on
 * (one wake per offline episode, see packages/relay/src/wakeGate.ts), so asking
 * again is harmless. Resolves to the relay's answer, or null if it could not be
 * reached — a lost wake request must never break sending.
 */
export async function requestWake(
  httpPort: number,
  targetHex: string,
  explicitUrl: string | undefined,
  identity: { publicKeyHex: string; privateKey: Uint8Array },
): Promise<{ woke: boolean; reason?: string } | null> {
  try {
    const sodium = await getSodium();
    const timestamp = Date.now();
    const nonce = sodium.to_hex(sodium.randombytes_buf(16));
    const message = `kant-push-wake|${timestamp}|${nonce}|${targetHex}`;
    const sig = sodium.to_hex(sodium.crypto_sign_detached(new TextEncoder().encode(message), identity.privateKey));
    const res = await fetch(`${relayBaseUrl(httpPort, explicitUrl)}/push/wake`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identityKeyHex: identity.publicKeyHex, target: targetHex, timestamp, nonce, sig }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const answer = await res.json() as { woke?: boolean; reason?: string };
    return { woke: answer.woke === true, reason: answer.reason };
  } catch {
    return null;
  }
}

export async function registerWithRelay(httpPort: number, publicKeyHex: string, circuitAddr: string, clientPeerId: string, privateKey: Uint8Array, explicitUrl?: string, identityOverride?: { publicKeyHex: string; privateKey: Uint8Array }): Promise<void> {
  const sodium = await getSodium();
  const timestamp = Date.now();
  const nonce = sodium.to_hex(sodium.randombytes_buf(16));
  const signedMsg = `${timestamp}|${nonce}|${circuitAddr}`;
  // When registering an ephemeral key, sign with the Ed25519 identity key.
  const signingKey = identityOverride?.privateKey ?? privateKey;
  const sig = sodium.crypto_sign_detached(new TextEncoder().encode(signedMsg), signingKey);
  const body: Record<string, unknown> = { publicKeyHex, circuitAddr, peerId: clientPeerId, timestamp, nonce, sig: Array.from(sig) };
  if (identityOverride) body.identityKeyHex = identityOverride.publicKeyHex;
  const res = await fetch(`${relayBaseUrl(httpPort, explicitUrl)}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const detail = (await res.text()).replace(/[\r\n]/g, ' ').slice(0, 200);
    throw new Error(`relay registration rejected (${res.status})${detail ? `: ${detail}` : ''}`);
  }
}

const LOOKUP_TIMEOUT_MS = 10_000;

export async function lookupPeers(httpPort: number, publicKeyHexes: string[], explicitUrl?: string, identity?: { publicKeyHex: string; privateKey: Uint8Array }): Promise<Record<string, string>> {
  if (publicKeyHexes.length === 0) return {};
  try {
    const base = relayBaseUrl(httpPort, explicitUrl);
    // Authenticated POST lookup
    if (identity) {
      const sodium = await getSodium();
      const timestamp = Date.now();
      const nonce = sodium.to_hex(sodium.randombytes_buf(16));
      const signedMsg = `${timestamp}|${nonce}|${publicKeyHexes.join(',')}`;
      const sig = sodium.crypto_sign_detached(new TextEncoder().encode(signedMsg), identity.privateKey);
      const res = await fetch(`${base}/lookup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // A relay that accepts the connection but never answers must not
        // stall the send or reconnect path that is waiting on this lookup.
        signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
        body: JSON.stringify({
          keys: publicKeyHexes,
          publicKeyHex: identity.publicKeyHex,
          timestamp,
          nonce,
          sig: Array.from(sig),
        }),
      });
      if (!res.ok) return {};
      return await res.json();
    }
    // Unauthenticated fallback (returns empty — relay rejects GET lookups)
    const res = await fetch(`${base}/lookup?keys=${publicKeyHexes.join(',')}`);
    if (!res.ok) return {};
    return await res.json();
  } catch {
    return {};
  }
}

/**
 * Look contacts up at *their* relay — the one they told us about — for when
 * our relay (and the relays it federates with) doesn't know them.
 *
 * The request is signed with a throwaway key: their relay must see a valid
 * signature, but has no reason to learn who is asking. Its answer is untrusted
 * and only addresses that name each contact's own PeerID are returned (see
 * reach.ts), so a hostile relay can make a dial fail but never redirect it.
 */
export async function lookupAtRelay(relayUrl: string, publicKeyHexes: string[]): Promise<Record<string, string>> {
  const base = contactRelayUrl(relayUrl);
  const keys = publicKeyHexes.filter((k) => /^[0-9a-f]{64}$/.test(k)).slice(0, 100);
  if (!base || !keys.length) return {};
  const sodium = await getSodium();
  const throwaway = sodium.crypto_sign_keypair();
  const found = await lookupPeers(0, keys, base, { publicKeyHex: sodium.to_hex(throwaway.publicKey), privateKey: throwaway.privateKey });
  const out: Record<string, string> = {};
  for (const key of keys) {
    const addr = found?.[key];
    if (addrReaches(addr, key)) out[key] = addr;
  }
  return out;
}

export function ping(): string {
  return 'Kant Phase 0: P2P crypto foundation ready';
}

// Identity backup file and device-to-device move.
export { createBackupFile, restoreBackupFile, isBackupFile, BundleRestorer, sealedBundle, BUNDLE_VERSION } from './bundle.js';
export type { BundleOptions, BundleSummary } from './bundle.js';
export { TRANSFER_PROTOCOL, encodeMoveCode, parseMoveCode, startOutgoingMove, startIncomingMove } from './transfer.js';
export type { MoveCode, OutgoingMove, IncomingMove, IncomingMoveHandlers } from './transfer.js';
