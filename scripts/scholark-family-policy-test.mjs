import test from 'node:test';
import assert from 'node:assert/strict';
import { FAMILY_MAX_ACCOUNTS, FAMILY_INVITE_TTL_MS, familySeatCount, familyRole, familySubscriptionActive, hasFamilyAccess, canInviteFamilyMember, createFamilyInvite, canAcceptFamilyInvite } from '../scholark-family-policy.mjs';

const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const now = Date.parse('2026-12-17T00:00:00Z');
const group = { id: id(10), ownerId: id(1), memberIds: [id(2), id(3)] };
const subscription = { userId: id(1), plan: 'family', provider: 'paddle', status: 'active', periodEnd: new Date(now + 10000).toISOString() };
const user = { id: id(4), email: 'Member@example.test', emailVerified: true };
function fixture() {
  const { token, record } = createFamilyInvite({ recipientEmail: user.email, now });
  return { group, verifiedSubscription: subscription, invite: { ...record, ownerId: group.ownerId, groupId: group.id }, token, verifiedUser: user, now };
}
test('five accounts includes paying owner; malformed groups fail closed', () => {
  assert.equal(FAMILY_MAX_ACCOUNTS, 5);
  assert.equal(familySeatCount(group), 3);
  assert.equal(familySeatCount({ ...group, memberIds: [id(1)] }), null);
  assert.equal(familySeatCount({ ...group, memberIds: [id(2), id(2)] }), null);
  assert.equal(familySeatCount({ ...group, memberIds: [id(2), id(3), id(4), id(5), id(6)] }), null);
  assert.equal(familySeatCount({ ...group, memberIds: ['invalid'] }), null);
});
test('role and access are scoped to this group and verified payer', () => {
  assert.equal(familyRole(group, id(1)), 'owner');
  assert.equal(familyRole(group, id(2)), 'member');
  assert.equal(familyRole(group, id(4)), null);
  assert.equal(hasFamilyAccess(group, subscription, id(2), now), true);
  assert.equal(hasFamilyAccess(group, {...subscription,plan:'family_plus'}, id(2), now), true);
  assert.equal(hasFamilyAccess(group, subscription, id(4), now), false);
  for (const change of [{ userId: id(2) }, { plan: 'pro' }, { provider: 'other' }, { status: 'past_due' }, { status: 'canceled' }, { status: 'paused' }, { status: 'trialing' }, { periodEnd: new Date(now).toISOString() }, { periodEnd: '' }]) {
    assert.equal(familySubscriptionActive(group, { ...subscription, ...change }, now), false);
  }
});
test('only active owner may invite, and full groups cannot invite', () => {
  assert.equal(canInviteFamilyMember(group, subscription, id(1), now), true);
  assert.equal(canInviteFamilyMember(group, subscription, id(2), now), false);
  assert.equal(canInviteFamilyMember({ ...group, memberIds: [id(2), id(3), id(4), id(5)] }, subscription, id(1), now), false);
  assert.equal(canInviteFamilyMember(group, { ...subscription, status: 'canceled' }, id(1), now), false);
});
test('invites are random, hashed, email-bound and expire in 24 hours', () => {
  const a = fixture(), b = fixture();
  assert.notEqual(a.token, b.token);
  assert.notEqual(a.invite.digest, a.token);
  assert.equal(a.invite.recipientEmail, 'member@example.test');
  assert.equal(Date.parse(a.invite.expiresAt) - now, FAMILY_INVITE_TTL_MS);
  assert.equal(canAcceptFamilyInvite(a), true);
  assert.throws(() => createFamilyInvite({ recipientEmail: 'not-email', now }));
  assert.equal(canAcceptFamilyInvite({ ...a, token: b.token }), false);
  assert.equal(canAcceptFamilyInvite({ ...a, token: 'x' }), false);
});
test('acceptance rejects wrong recipient, unverified email, wrong group/owner, replay, revoked, expired, and exhausted group', () => {
  const a = fixture();
  for (const change of [{ recipientEmail: 'other@example.test' }, { ownerId: id(6) }, { groupId: id(11) }, { consumedAt: new Date(now).toISOString() }, { revokedAt: new Date(now).toISOString() }, { expiresAt: new Date(now).toISOString() }]) {
    assert.equal(canAcceptFamilyInvite({ ...a, invite: { ...a.invite, ...change } }), false);
  }
  assert.equal(canAcceptFamilyInvite({ ...a, verifiedUser: { ...user, emailVerified: false } }), false);
  assert.equal(canAcceptFamilyInvite({ ...a, verifiedUser: { ...user, id: id(2) } }), false);
  assert.equal(canAcceptFamilyInvite({ ...a, group: { ...group, memberIds: [id(2), id(3), id(5), id(6)] } }), false);
  assert.equal(canAcceptFamilyInvite({ ...a, verifiedSubscription: { ...subscription, status: 'paused' } }), false);
});
