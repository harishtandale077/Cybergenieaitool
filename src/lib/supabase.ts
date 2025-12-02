// Supabase client stub
// This app uses backend API and WebSocket instead of Supabase

interface SupabaseChannel {
  on: (event: string, callback: (payload: any) => void) => SupabaseChannel;
  subscribe: () => SupabaseChannel;
  unsubscribe: () => Promise<'ok'>;
}

interface SupabaseQueryBuilder {
  select: (columns?: string) => SupabaseQueryBuilder;
  insert: (data: any) => SupabaseQueryBuilder;
  update: (data: any) => SupabaseQueryBuilder;
  delete: () => SupabaseQueryBuilder;
  eq: (column: string, value: any) => SupabaseQueryBuilder;
  neq: (column: string, value: any) => SupabaseQueryBuilder;
  gt: (column: string, value: any) => SupabaseQueryBuilder;
  gte: (column: string, value: any) => SupabaseQueryBuilder;
  lt: (column: string, value: any) => SupabaseQueryBuilder;
  lte: (column: string, value: any) => SupabaseQueryBuilder;
  order: (column: string, options?: any) => SupabaseQueryBuilder;
  limit: (count: number) => SupabaseQueryBuilder;
  single: () => Promise<{ data: any; error: any }>;
  maybeSingle: () => Promise<{ data: any; error: any }>;
  then: (resolve: (value: { data: any; error: any; count?: number }) => void) => Promise<any>;
}

interface SupabaseClient {
  channel: (name: string) => SupabaseChannel;
  from: (table: string) => SupabaseQueryBuilder;
  removeChannel: (channel: SupabaseChannel) => Promise<'ok'>;
}

// Mock Supabase client that does nothing
// The actual real-time features use the backend WebSocket API
const createMockSupabase = (): SupabaseClient => {
  const mockChannel: SupabaseChannel = {
    on: () => mockChannel,
    subscribe: () => mockChannel,
    unsubscribe: async () => 'ok' as const,
  };

  const mockQueryBuilder: any = {
    select: () => mockQueryBuilder,
    insert: () => mockQueryBuilder,
    update: () => mockQueryBuilder,
    delete: () => mockQueryBuilder,
    eq: () => mockQueryBuilder,
    neq: () => mockQueryBuilder,
    gt: () => mockQueryBuilder,
    gte: () => mockQueryBuilder,
    lt: () => mockQueryBuilder,
    lte: () => mockQueryBuilder,
    order: () => mockQueryBuilder,
    limit: () => mockQueryBuilder,
    single: async () => ({ data: null, error: null }),
    maybeSingle: async () => ({ data: null, error: null }),
    then: async (resolve: any) => resolve({ data: [], error: null, count: 0 }),
  };

  return {
    channel: () => mockChannel,
    from: () => mockQueryBuilder,
    removeChannel: async () => 'ok' as const,
  };
};

export const supabase = createMockSupabase();
