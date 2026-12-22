import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { MatchModel } from '../src/models/Match.js';
import { UserModel } from '../src/models/User.js';

const TEST_JWT_SECRET = 'test-only-wicketpulse-jwt-secret-key-for-vitest-123456';

const testEnv = loadEnv({
  NODE_ENV: 'test',
  PORT: '5000',
  CLIENT_URL: 'http://localhost:5173',
  MONGODB_URI: 'your_mongodb_connection_string',
  JWT_SECRET: TEST_JWT_SECRET,
  JWT_EXPIRES_IN: '1h',
  JSON_BODY_LIMIT: '100kb'
});

const app = createApp(testEnv);

let mongod: MongoMemoryServer;

async function createTrustedAdmin(email = 'admin@wicketpulse.test', password = 'AdminStrongPassword!1') {
  const bcrypt = await import('bcryptjs');
  const passwordHash = await bcrypt.default.hash(password, 10);
  await UserModel.create({
    name: 'Trusted Admin',
    email,
    passwordHash,
    role: 'admin'
  });
  const loginRes = await request(app).post('/api/auth/login').send({ email, password });
  return loginRes.body.token as string;
}

const sampleMatchPayload = {
  id: 'demo',
  title: 'WicketPulse Demo Clash',
  format: 'T5',
  oversLimit: 5,
  status: 'LIVE',
  venue: 'WicketPulse Arena',
  teams: [
    {
      code: 'IND',
      name: 'India',
      color: '#3b82f6',
      players: [{ id: 'p1', name: 'R. Sharma', role: 'BATTER' }]
    },
    {
      code: 'AUS',
      name: 'Australia',
      color: '#eab308',
      players: [{ id: 'p2', name: 'M. Starc', role: 'BOWLER' }]
    }
  ],
  toss: { winnerCode: 'IND', decision: 'BAT' }
};

describe('Phase 2: Authentication & Match Management', () => {
  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await Promise.all([UserModel.init(), MatchModel.init()]);
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    await mongod.stop();
  });

  beforeEach(async () => {
    await Promise.all([UserModel.deleteMany({}), MatchModel.deleteMany({})]);
  });

  describe('Authentication', () => {
    it('signs up a new fan, hashes password, and never returns passwordHash', async () => {
      const res = await request(app).post('/api/auth/signup').send({
        name: 'Aarav Fan',
        email: 'AARAV@Example.com',
        password: 'StrongPassword123!'
      });

      expect(res.status).toBe(201);
      expect(typeof res.body.token).toBe('string');
      expect(res.body.token.length).toBeGreaterThan(20);
      expect(res.body.user).toMatchObject({
        name: 'Aarav Fan',
        email: 'aarav@example.com',
        role: 'fan'
      });
      expect(res.body.user.passwordHash).toBeUndefined();
      expect(res.body.user.password).toBeUndefined();

      const stored = await UserModel.findOne({ email: 'aarav@example.com' }).select('+passwordHash');
      expect(stored).not.toBeNull();
      expect(stored?.passwordHash).not.toBe('StrongPassword123!');
      expect(stored?.passwordHash.startsWith('$2')).toBe(true);
    });

    it('prevents public signup from self-assigning admin role', async () => {
      const res = await request(app).post('/api/auth/signup').send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'StrongPassword123!',
        role: 'admin'
      });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('fan');

      const stored = await UserModel.findOne({ email: 'sneaky@example.com' });
      expect(stored?.role).toBe('fan');
    });

    it('rejects duplicate email signup with HTTP 409', async () => {
      await request(app).post('/api/auth/signup').send({
        name: 'First User',
        email: 'dup@example.com',
        password: 'StrongPassword123!'
      });

      const res = await request(app).post('/api/auth/signup').send({
        name: 'Second User',
        email: 'DUP@example.com',
        password: 'OtherPassword123!'
      });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe('EMAIL_ALREADY_EXISTS');
    });

    it('logs in with valid credentials and returns { token, user } without passwordHash', async () => {
      await request(app).post('/api/auth/signup').send({
        name: 'Priya Fan',
        email: 'priya@example.com',
        password: 'StrongPassword123!'
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'PRIYA@example.com',
        password: 'StrongPassword123!'
      });

      expect(res.status).toBe(200);
      expect(typeof res.body.token).toBe('string');
      expect(res.body.user).toMatchObject({
        name: 'Priya Fan',
        email: 'priya@example.com',
        role: 'fan'
      });
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('rejects invalid login credentials with HTTP 401', async () => {
      await request(app).post('/api/auth/signup').send({
        name: 'Priya Fan',
        email: 'priya@example.com',
        password: 'StrongPassword123!'
      });

      const wrongPwd = await request(app).post('/api/auth/login').send({
        email: 'priya@example.com',
        password: 'WrongPassword!'
      });
      expect(wrongPwd.status).toBe(401);
      expect(wrongPwd.body.code).toBe('INVALID_CREDENTIALS');

      const unknownEmail = await request(app).post('/api/auth/login').send({
        email: 'missing@example.com',
        password: 'StrongPassword123!'
      });
      expect(unknownEmail.status).toBe(401);
      expect(unknownEmail.body.code).toBe('INVALID_CREDENTIALS');
    });

    it('validates signup and login input payloads', async () => {
      const badSignup = await request(app).post('/api/auth/signup').send({
        name: 'A',
        email: 'not-an-email',
        password: 'short'
      });
      expect(badSignup.status).toBe(400);
      expect(badSignup.body.code).toBe('VALIDATION_ERROR');

      const badLogin = await request(app).post('/api/auth/login').send({
        email: 'not-an-email',
        password: ''
      });
      expect(badLogin.status).toBe(400);
      expect(badLogin.body.code).toBe('VALIDATION_ERROR');
    });

    it('protects GET /api/auth/me against missing, malformed, and invalid JWT tokens', async () => {
      const noToken = await request(app).get('/api/auth/me');
      expect(noToken.status).toBe(401);
      expect(noToken.body.code).toBe('AUTH_REQUIRED');

      const badFormat = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Token abc');
      expect(badFormat.status).toBe(401);
      expect(badFormat.body.code).toBe('AUTH_REQUIRED');

      const invalidJwt = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer not.a.real.jwt');
      expect(invalidJwt.status).toBe(401);
      expect(invalidJwt.body.code).toBe('INVALID_TOKEN');

      const signupRes = await request(app).post('/api/auth/signup').send({
        name: 'Me Tester',
        email: 'me@example.com',
        password: 'StrongPassword123!'
      });
      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${signupRes.body.token as string}`);
      expect(meRes.status).toBe(200);
      expect(meRes.body.user).toMatchObject({
        email: 'me@example.com',
        role: 'fan'
      });
    });

    it('returns 503 when JWT_SECRET is not configured', async () => {
      const unconfiguredApp = createApp(
        loadEnv({
          NODE_ENV: 'test',
          JWT_SECRET: 'replace_with_secure_random_secret'
        })
      );

      const res = await request(unconfiguredApp).post('/api/auth/signup').send({
        name: 'No Secret',
        email: 'nosecret@example.com',
        password: 'StrongPassword123!'
      });

      expect(res.status).toBe(503);
      expect(res.body.code).toBe('JWT_NOT_CONFIGURED');
    });
  });

  describe('Match Management & RBAC', () => {
    it('allows public match listing, filtering, and retrieval', async () => {
      const adminToken = await createTrustedAdmin();
      const created = await request(app)
        .post('/api/matches')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleMatchPayload);

      expect(created.status).toBe(201);
      expect(created.body.match.id).toBe('demo');
      expect(created.body.match.venue).toBe('WicketPulse Arena');

      const listRes = await request(app).get('/api/matches');
      expect(listRes.status).toBe(200);
      expect(listRes.body.matches).toHaveLength(1);
      expect(listRes.body.matches[0].id).toBe('demo');

      const filteredEmpty = await request(app).get('/api/matches?status=COMPLETED');
      expect(filteredEmpty.status).toBe(200);
      expect(filteredEmpty.body.matches).toHaveLength(0);

      const singleRes = await request(app).get('/api/matches/demo');
      expect(singleRes.status).toBe(200);
      expect(singleRes.body.match.title).toBe('WicketPulse Demo Clash');
    });

    it('forbids fans and unauthenticated users from creating, updating, or deleting matches', async () => {
      const adminToken = await createTrustedAdmin();
      await request(app)
        .post('/api/matches')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleMatchPayload);

      const fanRes = await request(app).post('/api/auth/signup').send({
        name: 'Regular Fan',
        email: 'fan@example.com',
        password: 'StrongPassword123!'
      });
      const fanToken = fanRes.body.token as string;

      expect((await request(app).post('/api/matches').send(sampleMatchPayload)).status).toBe(401);
      expect(
        (
          await request(app)
            .post('/api/matches')
            .set('Authorization', `Bearer ${fanToken}`)
            .send({ ...sampleMatchPayload, id: 'fan-match' })
        ).status
      ).toBe(403);
      expect(
        (
          await request(app)
            .patch('/api/matches/demo')
            .set('Authorization', `Bearer ${fanToken}`)
            .send({ venue: 'Hacked Stadium' })
        ).status
      ).toBe(403);
      expect(
        (
          await request(app)
            .delete('/api/matches/demo')
            .set('Authorization', `Bearer ${fanToken}`)
        ).status
      ).toBe(403);
    });

    it('allows admins to update and delete matches, and handles duplicate/not-found/invalid IDs', async () => {
      const adminToken = await createTrustedAdmin();

      const createRes = await request(app)
        .post('/api/matches')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleMatchPayload);
      expect(createRes.status).toBe(201);

      const dupRes = await request(app)
        .post('/api/matches')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(sampleMatchPayload);
      expect(dupRes.status).toBe(409);
      expect(dupRes.body.code).toBe('MATCH_ALREADY_EXISTS');

      const updateRes = await request(app)
        .patch('/api/matches/demo')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ venue: 'Updated Stadium', status: 'COMPLETED', resultText: 'IND won by 5 runs' });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.match.venue).toBe('Updated Stadium');
      expect(updateRes.body.match.status).toBe('COMPLETED');
      expect(updateRes.body.match.version).toBe(1);

      const badIdRes = await request(app).get('/api/matches/bad$id!');
      expect(badIdRes.status).toBe(400);
      expect(badIdRes.body.code).toBe('INVALID_PARAMS');

      const invalidTeamsRes = await request(app)
        .post('/api/matches')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...sampleMatchPayload,
          id: 'same-teams',
          teams: [sampleMatchPayload.teams[0], sampleMatchPayload.teams[0]]
        });
      expect(invalidTeamsRes.status).toBe(400);
      expect(invalidTeamsRes.body.code).toBe('VALIDATION_ERROR');

      const deleteRes = await request(app)
        .delete('/api/matches/demo')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body).toStrictEqual({ deleted: true, id: 'demo' });

      const missingRes = await request(app).get('/api/matches/demo');
      expect(missingRes.status).toBe(404);
      expect(missingRes.body.code).toBe('MATCH_NOT_FOUND');
    });

    it('keeps GET /api/health strictly equal to { status: "ok" }', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body).toStrictEqual({ status: 'ok' });
    });
  });
});
