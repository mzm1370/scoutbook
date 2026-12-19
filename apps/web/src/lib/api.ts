import type {
  AdvanceFeatureStageRequest,
  AuthUser,
  CreateFeatureBugTriageRequest,
  CreateFeatureRequest,
  UpdateFeatureRequest,
  CreateScoutingEntryRequest,
  SeedScoutingChecklistResult,
  CreateFeatureRelationRequest,
  AmbiguityTrackingItem,
  DecisionNeededItem,
  ScoutingStatus,
  SeedTestInventoryResult,
  TestInventoryItem,
  TestInventoryItemInput,
  TestInventoryTier,
  UpdateTestInventoryItemRequest,
  AiApplyScoutingRequest,
  AiApplyScoutingResult,
  AiConnection,
  AiSuggestFieldsRequest,
  AiSuggestFieldsResult,
  AiSuggestScoutingResult,
  AnalyzeProjectImportRequest,
  ApplyProjectImportRequest,
  ApplyProjectImportResult,
  CreateProjectRequest,
  DocsSyncConnection,
  DocsSyncResult,
  Feature,
  ImportPreview,
  Project,
  UpdateProjectRequest,
  UpsertAiConnectionRequest,
  FeatureBugTriage,
  FeatureImplementationLog,
  FeatureRelation,
  FeatureReleaseLog,
  FeatureRfcCheck,
  FeatureRfcDocument,
  FeatureReviewChecklist,
  FeatureStageHistory,
  FeatureTestingChecklist,
  FeatureTestHealth,
  FeatureTestPlan,
  FeatureUxDesign,
  LoginRequest,
  LoginResponse,
  AccessMatrixResponse,
  AccessMenusResponse,
  AccessProjectMatrixResponse,
  UpdateAccessProjectRequest,
  BulkDeleteUsersRequest,
  BulkDeleteUsersResult,
  ChangeUserPasswordRequest,
  ListUsersQuery,
  ManagedUser,
  PaginatedUsers,
  UpdateAccessMatrixRequest,
  RaciAssignment,
  RegisterRequest,
  UpdateManagedUserRequest,
  UpdateUserStatusRequest,
  ReplaceFeatureRaciRequest,
  ScoutingEntry,
  UpdateFeatureBugTriageRequest,
  UpdateScoutingEntryRequest,
  UpsertFeatureImplementationLogRequest,
  UpsertFeatureReleaseLogRequest,
  UpsertFeatureRfcCheckRequest,
  UpsertFeatureRfcDocumentRequest,
  UpsertFeatureReviewChecklistRequest,
  UpsertFeatureTestingChecklistRequest,
  UpsertFeatureTestHealthRequest,
  UpsertFeatureTestPlanRequest,
  UpsertFeatureUxDesignRequest,
} from '@scoutbook/types';
import { httpClient } from '@web/lib/http-client';

export { ApiError } from '@web/lib/api-error';
export { HttpClient, httpClient } from '@web/lib/http-client';
export { notifyError, notifySuccess } from '@web/lib/http-interceptor';

export const authApi = {
  register(payload: RegisterRequest) {
    return httpClient.post<AuthUser>('/auth/register', payload);
  },

  login(payload: LoginRequest) {
    return httpClient.post<LoginResponse>('/auth/login', payload);
  },

  me(token: string) {
    return httpClient.get<AuthUser>('/auth/me', token, { silent: true });
  },
};

export const accessApi = {
  menus(token: string) {
    return httpClient.get<AccessMenusResponse>('/access/menus', token);
  },

  getMatrix(token: string) {
    return httpClient.get<AccessMatrixResponse>('/access/matrix', token);
  },

  updateMatrix(token: string, payload: UpdateAccessMatrixRequest) {
    return httpClient.put<AccessMatrixResponse>(
      '/access/matrix',
      payload,
      token,
    );
  },

  getProjectMatrix(token: string) {
    return httpClient.get<AccessProjectMatrixResponse>(
      '/access/projects',
      token,
    );
  },

  updateUserProjects(token: string, payload: UpdateAccessProjectRequest) {
    return httpClient.put<AccessProjectMatrixResponse>(
      '/access/projects',
      payload,
      token,
    );
  },
};

export const usersApi = {
  list(token: string, query: ListUsersQuery = {}) {
    const params = new URLSearchParams();
    if (query.page != null) params.set('page', String(query.page));
    if (query.pageSize != null) params.set('pageSize', String(query.pageSize));
    const qs = params.toString();
    return httpClient.get<PaginatedUsers>(
      `/users${qs ? `?${qs}` : ''}`,
      token,
    );
  },

  updateStatus(token: string, id: number, payload: UpdateUserStatusRequest) {
    return httpClient.patch<ManagedUser>(
      `/users/${id}/status`,
      payload,
      token,
    );
  },

  update(token: string, id: number, payload: UpdateManagedUserRequest) {
    return httpClient.patch<ManagedUser>(`/users/${id}`, payload, token);
  },

  changePassword(
    token: string,
    id: number,
    payload: ChangeUserPasswordRequest,
  ) {
    return httpClient.patch<ManagedUser>(
      `/users/${id}/password`,
      payload,
      token,
    );
  },

  remove(token: string, id: number) {
    return httpClient.delete<void>(`/users/${id}`, token);
  },

  bulkDelete(token: string, payload: BulkDeleteUsersRequest) {
    return httpClient.post<BulkDeleteUsersResult>(
      '/users/bulk-delete',
      payload,
      token,
    );
  },
};

export const featuresApi = {
  list(token: string, projectId?: number) {
    const query =
      projectId != null ? `?projectId=${encodeURIComponent(projectId)}` : '';
    return httpClient.get<Feature[]>(`/features${query}`, token);
  },

  get(token: string, id: number) {
    return httpClient.get<Feature>(`/features/${id}`, token);
  },

  create(token: string, payload: CreateFeatureRequest) {
    return httpClient.post<Feature>('/features', payload, token);
  },

  update(token: string, id: number, payload: UpdateFeatureRequest) {
    return httpClient.patch<Feature>(`/features/${id}`, payload, token);
  },

  advanceStage(
    token: string,
    id: number,
    payload: AdvanceFeatureStageRequest,
  ) {
    return httpClient.patch<Feature>(`/features/${id}/stage`, payload, token);
  },

  listStageHistory(token: string, id: number) {
    return httpClient.get<FeatureStageHistory[]>(
      `/features/${id}/stage-history`,
      token,
    );
  },
};

export const scoutingApi = {
  list(token: string, featureId: number) {
    return httpClient.get<ScoutingEntry[]>(
      `/features/${featureId}/scouting`,
      token,
    );
  },

  create(token: string, featureId: number, payload: CreateScoutingEntryRequest) {
    return httpClient.post<ScoutingEntry>(
      `/features/${featureId}/scouting`,
      payload,
      token,
    );
  },

  seedChecklist(token: string, featureId: number) {
    return httpClient.post<SeedScoutingChecklistResult>(
      `/features/${featureId}/scouting/seed`,
      {},
      token,
    );
  },

  update(
    token: string,
    featureId: number,
    entryId: number,
    payload: UpdateScoutingEntryRequest,
  ) {
    return httpClient.patch<ScoutingEntry>(
      `/features/${featureId}/scouting/${entryId}`,
      payload,
      token,
    );
  },
};

export const rfcCheckApi = {
  get(token: string, featureId: number) {
    return httpClient.get<FeatureRfcCheck>(
      `/features/${featureId}/rfc-check`,
      token,
      { silent: true },
    );
  },

  upsert(
    token: string,
    featureId: number,
    payload: UpsertFeatureRfcCheckRequest,
  ) {
    return httpClient.request<FeatureRfcCheck>(
      `/features/${featureId}/rfc-check`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token,
    );
  },
};

export const rfcDocumentApi = {
  get(token: string, featureId: number) {
    return httpClient.get<FeatureRfcDocument>(
      `/features/${featureId}/rfc`,
      token,
      { silent: true },
    );
  },

  upsert(
    token: string,
    featureId: number,
    payload: UpsertFeatureRfcDocumentRequest,
  ) {
    return httpClient.request<FeatureRfcDocument>(
      `/features/${featureId}/rfc`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token,
    );
  },
};

export const uxDesignApi = {
  get(token: string, featureId: number) {
    return httpClient.get<FeatureUxDesign>(
      `/features/${featureId}/ux-design`,
      token,
      { silent: true },
    );
  },

  upsert(
    token: string,
    featureId: number,
    payload: UpsertFeatureUxDesignRequest,
  ) {
    return httpClient.request<FeatureUxDesign>(
      `/features/${featureId}/ux-design`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token,
    );
  },
};

export const testPlanApi = {
  get(token: string, featureId: number) {
    return httpClient.get<FeatureTestPlan>(
      `/features/${featureId}/test-plan`,
      token,
      { silent: true },
    );
  },

  upsert(
    token: string,
    featureId: number,
    payload: UpsertFeatureTestPlanRequest,
  ) {
    return httpClient.request<FeatureTestPlan>(
      `/features/${featureId}/test-plan`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token,
    );
  },
};

export const testHealthApi = {
  get(token: string, featureId: number) {
    return httpClient.get<FeatureTestHealth>(
      `/features/${featureId}/test-health`,
      token,
      { silent: true },
    );
  },

  upsert(
    token: string,
    featureId: number,
    payload: UpsertFeatureTestHealthRequest,
  ) {
    return httpClient.request<FeatureTestHealth>(
      `/features/${featureId}/test-health`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token,
    );
  },
};

export const raciApi = {
  list(token: string, featureId: number) {
    return httpClient.get<RaciAssignment[]>(
      `/features/${featureId}/raci`,
      token,
    );
  },

  seed(token: string, featureId: number) {
    return httpClient.post<RaciAssignment[]>(
      `/features/${featureId}/raci/seed`,
      {},
      token,
    );
  },

  replace(
    token: string,
    featureId: number,
    payload: ReplaceFeatureRaciRequest,
  ) {
    return httpClient.request<RaciAssignment[]>(
      `/features/${featureId}/raci`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token,
    );
  },
};

export const implementationLogApi = {
  get(token: string, featureId: number) {
    return httpClient.get<FeatureImplementationLog>(
      `/features/${featureId}/implementation-log`,
      token,
      { silent: true },
    );
  },

  upsert(
    token: string,
    featureId: number,
    payload: UpsertFeatureImplementationLogRequest,
  ) {
    return httpClient.request<FeatureImplementationLog>(
      `/features/${featureId}/implementation-log`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token,
    );
  },
};

export const testingChecklistApi = {
  get(token: string, featureId: number) {
    return httpClient.get<FeatureTestingChecklist>(
      `/features/${featureId}/testing-checklist`,
      token,
      { silent: true },
    );
  },

  upsert(
    token: string,
    featureId: number,
    payload: UpsertFeatureTestingChecklistRequest,
  ) {
    return httpClient.request<FeatureTestingChecklist>(
      `/features/${featureId}/testing-checklist`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token,
    );
  },
};

export const reviewChecklistApi = {
  get(token: string, featureId: number) {
    return httpClient.get<FeatureReviewChecklist>(
      `/features/${featureId}/review-checklist`,
      token,
      { silent: true },
    );
  },

  upsert(
    token: string,
    featureId: number,
    payload: UpsertFeatureReviewChecklistRequest,
  ) {
    return httpClient.request<FeatureReviewChecklist>(
      `/features/${featureId}/review-checklist`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token,
    );
  },
};

export const releaseLogApi = {
  get(token: string, featureId: number) {
    return httpClient.get<FeatureReleaseLog>(
      `/features/${featureId}/release-log`,
      token,
      { silent: true },
    );
  },

  upsert(
    token: string,
    featureId: number,
    payload: UpsertFeatureReleaseLogRequest,
  ) {
    return httpClient.request<FeatureReleaseLog>(
      `/features/${featureId}/release-log`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token,
    );
  },
};

export const bugTriageApi = {
  list(token: string, featureId: number) {
    return httpClient.get<FeatureBugTriage[]>(
      `/features/${featureId}/bugs`,
      token,
    );
  },

  create(
    token: string,
    featureId: number,
    payload: CreateFeatureBugTriageRequest,
  ) {
    return httpClient.request<FeatureBugTriage>(
      `/features/${featureId}/bugs`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  update(
    token: string,
    featureId: number,
    bugId: number,
    payload: UpdateFeatureBugTriageRequest,
  ) {
    return httpClient.request<FeatureBugTriage>(
      `/features/${featureId}/bugs/${bugId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      token,
    );
  },
};

export const decisionsNeededApi = {
  list(token: string) {
    return httpClient.get<DecisionNeededItem[]>('/decisions-needed', token);
  },
};

export const ambiguityTrackingApi = {
  list(token: string, statuses?: ScoutingStatus[]) {
    const query =
      statuses && statuses.length > 0
        ? `?${statuses.map((s) => `status=${encodeURIComponent(s)}`).join('&')}`
        : '';
    return httpClient.get<AmbiguityTrackingItem[]>(
      `/ambiguity-tracking${query}`,
      token,
    );
  },
};

export const testInventoryApi = {
  list(token: string, tier?: TestInventoryTier) {
    const query = tier ? `?tier=${encodeURIComponent(tier)}` : '';
    return httpClient.get<TestInventoryItem[]>(
      `/test-inventory${query}`,
      token,
    );
  },

  seed(token: string) {
    return httpClient.post<SeedTestInventoryResult>(
      '/test-inventory/seed',
      {},
      token,
    );
  },

  create(token: string, payload: TestInventoryItemInput) {
    return httpClient.post<TestInventoryItem>(
      '/test-inventory',
      payload,
      token,
    );
  },

  update(token: string, id: number, payload: UpdateTestInventoryItemRequest) {
    return httpClient.patch<TestInventoryItem>(
      `/test-inventory/${id}`,
      payload,
      token,
    );
  },

  remove(token: string, id: number) {
    return httpClient.delete<void>(`/test-inventory/${id}`, token);
  },
};

export const featureRelationsApi = {
  list(token: string) {
    return httpClient.get<FeatureRelation[]>('/feature-relations', token);
  },

  create(token: string, payload: CreateFeatureRelationRequest) {
    return httpClient.post<FeatureRelation>(
      '/feature-relations',
      payload,
      token,
    );
  },

  remove(token: string, id: number) {
    return httpClient.delete<FeatureRelation>(
      `/feature-relations/${id}`,
      token,
    );
  },
};

/** @deprecated Prefer projectsApi (RFC 0043). */
export const docsSyncApi = {
  getConnection(token: string) {
    return httpClient.get<DocsSyncConnection>(
      '/docs-sync/connection',
      token,
    );
  },

  sync(token: string) {
    return httpClient.post<DocsSyncResult>('/docs-sync/sync', {}, token);
  },
};

export const projectsApi = {
  list(token: string) {
    return httpClient.get<Project[]>('/projects', token);
  },

  get(token: string, id: number) {
    return httpClient.get<Project>(`/projects/${id}`, token);
  },

  create(token: string, payload: CreateProjectRequest) {
    return httpClient.post<Project>('/projects', payload, token);
  },

  update(token: string, id: number, payload: UpdateProjectRequest) {
    return httpClient.patch<Project>(`/projects/${id}`, payload, token);
  },

  remove(token: string, id: number) {
    return httpClient.delete<Project[]>(`/projects/${id}`, token);
  },

  sync(token: string, id: number) {
    return httpClient.post<DocsSyncResult>(
      `/projects/${id}/sync`,
      {},
      token,
    );
  },
};

export const aiApi = {
  getConnection(token: string) {
    return httpClient.get<AiConnection>('/ai/connection', token);
  },

  upsertConnection(token: string, payload: UpsertAiConnectionRequest) {
    return httpClient.request<AiConnection>(
      '/ai/connection',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  deleteConnection(token: string) {
    return httpClient.delete<AiConnection>('/ai/connection', token);
  },

  suggestScouting(token: string, featureId: number) {
    return httpClient.post<AiSuggestScoutingResult>(
      `/features/${featureId}/ai/suggest-scouting`,
      {},
      token,
    );
  },

  applyScouting(
    token: string,
    featureId: number,
    payload: AiApplyScoutingRequest,
  ) {
    return httpClient.post<AiApplyScoutingResult>(
      `/features/${featureId}/ai/apply-scouting`,
      payload,
      token,
    );
  },

  suggestFields(token: string, payload: AiSuggestFieldsRequest) {
    return httpClient.post<AiSuggestFieldsResult>(
      '/ai/suggest-fields',
      payload,
      token,
    );
  },
};

export const projectImportApi = {
  analyze(token: string, payload: AnalyzeProjectImportRequest) {
    return httpClient.post<ImportPreview>(
      '/project-import/analyze',
      payload,
      token,
    );
  },

  apply(token: string, payload: ApplyProjectImportRequest) {
    return httpClient.post<ApplyProjectImportResult>(
      '/project-import/apply',
      payload,
      token,
    );
  },
};
