import { QueryClient } from '@tanstack/react-query';

// Query key constants - centralized for consistency
export const QUERY_KEYS = {
  // Auth
  me: ['auth', 'me'] as const,
  
  // Users
  users: ['users'] as const,
  user: (id: string) => ['users', id] as const,
  
  // Clubs
  clubs: {
    all: ['clubs'] as const,
    list: (search?: string, cityId?: string) => {
      const key = ['clubs', 'list', search, cityId];
      return key.filter(Boolean) as readonly string[];
    },
    detail: (id: string) => ['clubs', id] as const,
    slots: (clubId: string, date?: string) => {
      const key = ['clubs', clubId, 'slots', date];
      return key.filter(Boolean) as readonly string[];
    },
    stats: ['clubs', 'stats'] as const,
    myClubs: ['clubs', 'me'] as const,
    myRegistrationRequests: ['clubs', 'registration-requests', 'me'] as const,
  },
  
  // Cities
  cities: {
    all: ['cities'] as const,
    list: () => ['cities', 'list'] as const,
  },
  
  // Bookings
  bookings: {
    all: ['bookings'] as const,
    list: (filters?: Record<string, unknown>) => {
      const key = ['bookings', 'list', filters];
      return key.filter(Boolean) as readonly (string | Record<string, unknown>)[];
    },
    detail: (id: string) => ['bookings', id] as const,
    myBookings: ['bookings', 'me'] as const,
  },
  
  // Teams
  teams: {
    all: ['teams'] as const,
    list: () => ['teams', 'list'] as const,
    detail: (id: string) => ['teams', id] as const,
    myTeams: ['teams', 'me'] as const,
    members: (teamId: string) => ['teams', teamId, 'members'] as const,
    available: (excludeTeamId?: string | null) => {
      const key = ['teams', 'available', excludeTeamId];
      return key.filter(Boolean) as readonly string[];
    },
  },
  
  // Matchmaking
  matchmaking: {
    all: ['match-requests'] as const,
    requests: () => ['match-requests', 'me'] as const,
    detail: (id: string) => ['match-requests', id] as const,
  },
  
  // Chat
  chatMessages: (matchRequestId: string) => 
    ['chat', matchRequestId, 'messages'] as const,
  
  // Notifications
  notifications: ['notifications'] as const,
  unreadCount: ['notifications', 'unread-count'] as const,
  
  // Subscriptions
  mySubscription: ['subscriptions', 'me'] as const,
  subscriptionHistory: ['subscriptions', 'me', 'history'] as const,
  
  // Platform Config (admin)
  platformConfig: ['platform-config'] as const,
} as const;

// Invalidation helpers - call these after mutations
export const invalidateQueries = {
  // Auth
  me: (queryClient: QueryClient) => 
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.me }),
  
  // Clubs
  clubs: (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.clubs.all }),
  
  club: (queryClient: QueryClient, clubId: string) =>
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.clubs.detail(clubId) }),
  
  clubSlots: (queryClient: QueryClient, clubId: string) =>
    queryClient.invalidateQueries({
      queryKey: ['clubs', clubId, 'slots'],
      exact: false
    }),
  
  myClubs: (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.clubs.myClubs }),
  
  myRegistrationRequests: (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.clubs.myRegistrationRequests }),
  
  // Bookings
  bookings: (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.bookings.all }),
  
  myBookings: (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.bookings.myBookings }),
  
  // After booking, invalidate both bookings and the club's slots
  afterBooking: (queryClient: QueryClient, clubId: string) => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.bookings.myBookings });
    queryClient.invalidateQueries({
      queryKey: ['clubs', clubId, 'slots'],
      exact: false
    });
  },
  
  // Teams
  teams: (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.teams.all }),
  
  myTeams: (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.teams.myTeams }),
  
  team: (queryClient: QueryClient, teamId: string) =>
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.teams.detail(teamId) }),
  
  teamMembers: (queryClient: QueryClient, teamId: string) =>
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.teams.members(teamId) }),
  
  availableTeams: (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.teams.available() }),
  
  // Matchmaking
  matchRequests: (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.matchmaking.all }),
  
  myMatchRequests: (queryClient: QueryClient) =>
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.matchmaking.requests() }),
  
  // Notifications
  notifications: (queryClient: QueryClient) => 
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications }),
  
  unreadCount: (queryClient: QueryClient) => 
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.unreadCount }),
  
  // Subscriptions
  mySubscription: (queryClient: QueryClient) => 
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.mySubscription }),
} as const;

// Prefetch helpers - call these for optimistic navigation
export const prefetchQueries = {
  club: async (queryClient: QueryClient, clubId: string, fetcher: () => Promise<unknown>) => {
    await queryClient.prefetchQuery({
      queryKey: QUERY_KEYS.clubs.detail(clubId),
      queryFn: fetcher,
      staleTime: 5 * 60 * 1000, // 5 minutes
    });
  },
  
  clubSlots: async (
    queryClient: QueryClient,
    clubId: string,
    date: string,
    fetcher: () => Promise<unknown>
  ) => {
    await queryClient.prefetchQuery({
      queryKey: QUERY_KEYS.clubs.slots(clubId, date),
      queryFn: fetcher,
      staleTime: 2 * 60 * 1000, // 2 minutes (slots change frequently)
    });
  },
} as const;

// Made with Bob
