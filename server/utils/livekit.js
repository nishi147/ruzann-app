import { AccessToken, RoomServiceClient, WebhookReceiver } from 'livekit-server-sdk';

export const getLiveKitConfig = () => {
  const url = (process.env.LIVEKIT_URL || '').trim();
  const apiKey = (process.env.LIVEKIT_API_KEY || '').trim();
  const apiSecret = (process.env.LIVEKIT_API_SECRET || '').trim();
  return {
    url,
    apiKey,
    apiSecret,
    configured: Boolean(url && apiKey && apiSecret),
  };
};

export const isLiveKitConfigured = () => getLiveKitConfig().configured;

/**
 * Converts wss:// or ws:// URL to https:// or http:// for LiveKit REST RoomServiceClient.
 */
const getHttpUrl = (livekitUrl) => {
  if (livekitUrl.startsWith('wss://')) return livekitUrl.replace('wss://', 'https://');
  if (livekitUrl.startsWith('ws://')) return livekitUrl.replace('ws://', 'http://');
  return livekitUrl;
};

export const createClassroomToken = async ({
  roomName,
  identity,
  name,
  role,
  metadata = {},
}) => {
  const { apiKey, apiSecret, configured } = getLiveKitConfig();
  if (!configured) {
    throw new Error('LiveKit classroom integration is not configured.');
  }

  const isHost = role === 'teacher' || role === 'admin';
  const at = new AccessToken(apiKey, apiSecret, {
    identity,
    name,
    metadata: JSON.stringify({ role, ...metadata }),
    ttl: '4h',
  });

  at.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: true,
    canPublishData: true,
    canSubscribe: true,
    roomAdmin: isHost,
    roomCreate: isHost,
  });

  return await at.toJwt();
};

export const ensureLiveKitRoom = async (roomName, emptyTimeoutSeconds = 900, maxParticipants = 200) => {
  const { url, apiKey, apiSecret, configured } = getLiveKitConfig();
  if (!configured) return null;

  const client = new RoomServiceClient(getHttpUrl(url), apiKey, apiSecret);
  try {
    return await client.createRoom({
      name: roomName,
      emptyTimeout: emptyTimeoutSeconds,
      maxParticipants,
    });
  } catch (err) {
    // Room may already exist or LiveKit server may auto-create on join
    console.warn('LiveKit createRoom warning:', err.message);
    return null;
  }
};

export const closeLiveKitRoom = async (roomName) => {
  const { url, apiKey, apiSecret, configured } = getLiveKitConfig();
  if (!configured || !roomName) return;

  const client = new RoomServiceClient(getHttpUrl(url), apiKey, apiSecret);
  try {
    await client.deleteRoom(roomName);
  } catch (err) {
    console.warn('LiveKit deleteRoom warning:', err.message);
  }
};

export const verifyLiveKitWebhook = async (rawBody, authorizationHeader) => {
  const { apiKey, apiSecret, configured } = getLiveKitConfig();
  if (!configured) {
    throw new Error('LiveKit webhook receiver cannot verify because credentials are not configured.');
  }
  const receiver = new WebhookReceiver(apiKey, apiSecret);
  return await receiver.receive(rawBody, authorizationHeader);
};
