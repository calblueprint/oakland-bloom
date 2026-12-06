// Test doubles for the existing auth and request-client helpers, never app code.
export const authState = {
  user: null,
  client: null,
  clientCalls: 0,
  error: null,
  // for getAllReservations: the signed-in account and the service-role client
  account: null,
  adminClient: null,
  adminClientCalls: 0,
};

export async function getCurrentUser() {
  if (authState.error) throw authState.error;
  return authState.user;
}

export async function getSupabaseServerClient() {
  authState.clientCalls += 1;
  if (!authState.client) throw new Error("Missing simulated request client");
  return authState.client;
}

export async function getAccount() {
  return authState.account;
}

export function getSupabaseAdminClient() {
  authState.adminClientCalls += 1;
  if (!authState.adminClient) throw new Error("Missing simulated admin client");
  return authState.adminClient;
}
