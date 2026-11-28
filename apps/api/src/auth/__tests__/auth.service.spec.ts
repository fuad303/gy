import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from '../auth.service.js';
import { AUTH_INSTANCE } from '../auth.tokens.js';
import { SESSIONS_REPO } from '../repo/sessions.repo.js';

// Mock better-auth/node before any imports that use it
jest.mock('better-auth/node', () => ({
  fromNodeHeaders: jest.fn((headers) => headers),
}));

describe('AuthService', () => {
  let service: AuthService;
  let mockAuth: any;
  let mockSessionsRepo: any;

  beforeEach(async () => {
    // Mock auth instance
    mockAuth = {
      api: {
        getSession: jest.fn(),
      },
    };

    // Mock SessionsRepo
    mockSessionsRepo = {
      deleteAllByUserId: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: AUTH_INSTANCE,
          useValue: mockAuth,
        },
        {
          provide: SESSIONS_REPO,
          useValue: mockSessionsRepo,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getSession', () => {
    it('should return session for valid headers', async () => {
      const mockSession = {
        user: {
          id: '123e4567-e89b-12d3-a456-426614174000',
          email: 'test@example.com',
          name: 'Test User',
          role: 'PLAYER',
          status: 'ACTIVE',
        },
        session: {
          id: 'session-id',
          token: 'session-token',
          expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30),
        },
      };

      mockAuth.api.getSession.mockResolvedValue(mockSession);

      const result = await service.getSession({ cookie: 'session=token' } as any);

      expect(result).toEqual(mockSession);
      expect(mockAuth.api.getSession).toHaveBeenCalled();
    });

    it('should return null when no valid session', async () => {
      mockAuth.api.getSession.mockResolvedValue(null);

      const result = await service.getSession({} as any);

      expect(result).toBeNull();
    });

    it('should propagate errors from auth.api.getSession', async () => {
      const error = new Error('Session lookup failed');
      mockAuth.api.getSession.mockRejectedValue(error);

      await expect(service.getSession({} as any)).rejects.toThrow('Session lookup failed');
    });
  });

  describe('revokeAllSessions', () => {
    it('should delete all sessions for a user', async () => {
      mockSessionsRepo.deleteAllByUserId.mockResolvedValue(3);

      const result = await service.revokeAllSessions('user-123');

      expect(mockSessionsRepo.deleteAllByUserId).toHaveBeenCalledWith('user-123');
      expect(result).toEqual({ deletedCount: 3 });
    });

    it('should return zero count when no sessions exist', async () => {
      mockSessionsRepo.deleteAllByUserId.mockResolvedValue(0);

      const result = await service.revokeAllSessions('user-456');

      expect(result).toEqual({ deletedCount: 0 });
    });

    it('should propagate database errors', async () => {
      const error = new Error('Database connection failed');
      mockSessionsRepo.deleteAllByUserId.mockRejectedValue(error);

      await expect(service.revokeAllSessions('user-123')).rejects.toThrow('Database connection failed');
    });
  });
});
