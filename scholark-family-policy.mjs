// Family Plan domain policies for the isolated feature draft.
// NOT a source of authentication or a persistence layer. Not mounted in production.
// The caller must supply a fresh, server-verified subscription and transactionally
// locked membership state; do not accept either from the browser.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export const FAMILY_MAX_ACCOUNTS = 5; // includes the paying owner
export const FAMILY_INVITE_TTL_MS = 24 * 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const DIGEST = /^[0-9a-f]{64}$/;
const isId = value => typeof value === 'string' && UUID.test(value);
const sameId = (left, right) => isId(left) && isId(right) && left.toLowerCase() === right.toLowerCase();
const millis = value => typeof value === 'string' ? Date.parse(value) : NaN;
const canonicalEmail = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const isEmail = value => value.length <= 254 && /^[^\s@]+@[^\s@]+$/.test(value);
const hash = value => createHash('sha256').update(value, 'utf8').digest('hex');

// Owner must be counted exactly once. Corrupt membership fails closed.
export function familySeatCount(group) {
  if (!isId(group?.id) || !isId(group?.ownerId) || !Array.isArray(group?.memberIds)) return null;
  const ids = [group.ownerId, ...group.memberIds];
  if (!ids.every(isId)) return null;
  if (new Set(ids.map(id => id.toLowerCase())).size !== ids.length || ids.length > FAMILY_MAX_ACCOUNTS) return null;
  return ids.length;
}

export function familySubscriptionActive(group, verifiedSubscription, now = Date.now()) {
  return familySeatCount(group) !== null && Number.isFinite(now) &&
    sameId(verifiedSubscription?.userId, group.ownerId) &&
    ['family', 'family_plus'].includes(verifiedSubscription?.plan) && verifiedSubscription?.provider === 'paddle' &&
    verifiedSubscription?.status === 'active' && millis(verifiedSubscription?.periodEnd) > now;
}

export function familyRole(group, userId) {
  if (!isId(userId) || familySeatCount(group) === null) return null;
  if (sameId(group.ownerId, userId)) return 'owner';
  return group.memberIds.some(id => sameId(id, userId)) ? 'member' : null;
}

export function hasFamilyAccess(group, verifiedSubscription, userId, now = Date.now()) {
  return familyRole(group, userId) !== null && familySubscriptionActive(group, verifiedSubscription, now);
}

// Owner role by itself never grants paid benefits; subscription must also be active.
export function canInviteFamilyMember(group, verifiedSubscription, actorId, now = Date.now()) {
  const count = familySeatCount(group);
  return count !== null && count < FAMILY_MAX_ACCOUNTS && familyRole(group, actorId) === 'owner' &&
    familySubscriptionActive(group, verifiedSubscription, now);
}

// Store only the digest, never the raw credential. Hand the raw token to the invitee
// once through a private channel. Bind to a verified email on acceptance.
export function createFamilyInvite({ recipientEmail, now = Date.now() } = {}) {
  const email = canonicalEmail(recipientEmail);
  if (!isEmail(email) || !Number.isFinite(now)) throw new TypeError('invalid_family_invite');
  const token = randomBytes(32).toString('base64url');
  return { token, record: { recipientEmail: email, digest: hash(token), expiresAt: new Date(now + FAMILY_INVITE_TTL_MS).toISOString() } };
}

// Called inside the transaction that rechecks and consumes the invite, confirms
// no other group claims the account, and inserts membership under a unique DB
// constraint. This check alone does not consume or reserve a seat.
export function canAcceptFamilyInvite({ group, verifiedSubscription, invite, token, verifiedUser, now = Date.now() } = {}) {
  const count = familySeatCount(group);
  if (count === null || count >= FAMILY_MAX_ACCOUNTS || !familySubscriptionActive(group, verifiedSubscription, now)) return false;
  if (!isId(verifiedUser?.id) || verifiedUser.emailVerified !== true || familyRole(group, verifiedUser.id) !== null) return false;
  if (!invite || invite.consumedAt || invite.revokedAt || !(millis(invite.expiresAt) > now)) return false;
  if (!sameId(invite.groupId, group.id) || !sameId(invite.ownerId, group.ownerId) || canonicalEmail(verifiedUser.email) !== invite.recipientEmail || !isEmail(invite.recipientEmail)) return false;
  if (typeof token !== 'string' || !TOKEN.test(token) || typeof invite.digest !== 'string' || !DIGEST.test(invite.digest)) return false;
  return timingSafeEqual(Buffer.from(hash(token), 'hex'), Buffer.from(invite.digest, 'hex'));
}
