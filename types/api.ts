// ==================== Base API Response Types ====================

export interface ApiResponse<T = any> {
  status: number;
  message: string;
  success: boolean;
  data: T;
}

export interface ApiListResponse<T> {
  pagination: Pagination;
  rows: T[];
  message: string;
  success: boolean;
  status: number;
}

export interface Pagination {
  pageIndex: number;
  pageSize: number;
  sort?: string[] | null;
  totalRows: number;
  keyword?: string;
}

export interface SearchRequest {
  pageIndex?: number;
  pageSize?: number;
  sort?: string[];
  totalRows?: number;
  keyword?: string;
}

// ==================== Domain Models ====================

export interface UserDto {
  id: number;
  email: string;
  fullName: string;
  avatarUrl: string;
  role: 'ADMIN' | 'USER' | 'CONTRIBUTOR';
}

export interface BlogDto {
  id: number;
  title: string;
  content: string;
  description: string;
  contentType: 'RICH_TEXT' | 'MARKDOWN' | 'CODE_BLOCK' | 'BLOCK' | 'EXCALIDRAW' | 'FLIPBOOK';
  status: 'DRAFT' | 'PUBLIC' | 'PRIVATE';
  thumbnailUrl: string;
  published: boolean;
  uuid: string;
  viewCount: number;
  author: UserDto;
  serie?: SerieDto;
  category?: CategoryDto;
  tags: TagDto[];
  createdDate?: string;
  lastModifiedDate?: string;
}

export interface SerieDto {
  id?: number;
  name: string;
  slug?: string;
  coverUrl?: string;
  uuid?: string;
  description?: string;
  postCount?: number;
  createdDate?: string;
  lastModifiedDate?: string;
  enabled?: boolean;
  deleted?: boolean;
}

export interface CategoryDto {
  id: number;
  name: string;
  slug: string;
  path: string;
  createdDate?: string;
  lastModifiedDate?: string;
  enabled?: boolean;
  deleted?: boolean;
}

export interface TagDto {
  id: number;
  name: string;
  enabled?: boolean;
  deleted?: boolean;
}

export interface CommentDto {
  id: number;
  content: string;
  author: string;
  email: string;
  path: string;
  hasReplies: boolean;
  createdDate?: string;
  lastModifiedDate?: string;
  blogPostId: number;
  blogPost?: BlogDto;
  parentId?: number | null;
}

export interface ProjectDto {
  id: number;
  name: string;
  slug: string;
  description: string;
  detail: string;
  thumbnailUrl: string;
  published: boolean;
  sourceUrl: string;
  demoUrl: string;
  type: 'OFFICIAL' | 'SIDE_PROJECT' | 'OPEN_SOURCE' | 'CLOSED_SOURCE' | 'INTERNAL' | 'EXTENSION';
  createdDate?: string | null;
  lastModifiedDate?: string | null;
}

export interface StaticContentDto {
  key: string;
  value: string;
  description: string;
  type: 'PERSONAL';
}

// ==================== Search Criteria ====================

export interface BlogSearchCriteria {
  keyword?: string;
  categoryIds?: number[];
  tagIds?: number[];
  serieIds?: number[];
  authorIds?: number[];
}

// ==================== Auth Types ====================

export interface AuthRequest {
  email: string;
}

export type SocialAuthProvider = 'github' | 'google';

export interface SocialAuthRequest {
  provider: SocialAuthProvider;
  code?: string;
  credential?: string;
  codeVerifier?: string;
  redirectUri?: string;
}

export interface UpdateProfileRequest {
  fullName?: string;
  avatarUrl?: string;
}

export interface AuthVerificationRequest {
  email: string;
  code: string;
}

export interface RefreshTokenRequest {
  accessToken: string;
  refreshToken: string;
}

export interface ManualAuth {
  email: string;
  name: string;
  avatarUrl: string;
}

export interface GoogleFormAuthWebhookRequest {
  Email: string;
  "What's your name (Display on site)": string;
  "Avatar (optional)": string[];
}

// ==================== Auth Response Types ====================
export interface LoginResponseDto {
  accessToken: string;
  refreshToken: string;
  user: UserDto;
}

export interface RefreshResponseDto {
  accessToken: string;
  refreshToken: string;
}

export interface AuthState {
  token: string | null;
  refreshToken: string | null;
  tokenExpires: number | null;
  user: UserDto | null;
  isAuthenticated: boolean;
}

// ==================== Storage Response Types ====================
export interface PresignedFileInformation { 
  name: string;
  extension: string;
  contentType: string;
  size: number;
}

export interface PresignedUrlDto {
  url: string;
  key: string;
  tags: string;
}

// ==================== Kanban Types ====================

export type KanbanStage = 'BACKLOG' | 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'REVIEW' | 'DONE';
export type KanbanPriority = 'HIGH' | 'MEDIUM' | 'LOW';
export type KanbanSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type KanbanHistoryEventType =
  | 'CREATE'
  | 'GENERAL_UPDATE'
  | 'DELETE'
  | 'MOVE_STAGE'
  | 'CHANGE_PRIORITY'
  | 'CHANGE_SEVERITY'
  | 'CHANGE_REMAINING_TIME'
  | 'SYNC_SPENT_TIME';

export interface DefaultCreationTaskDto {
  title: string;
  priority: KanbanPriority;
  severity: KanbanSeverity;
}

export interface TaskSpentTimeSyncRequest {
  spentTime: string; // ISO-8601 duration, e.g. "PT2H30M"
}

export interface TaskRemainingTimeUpdateRequest {
  /** Note: API field has a typo ("remaningTime"), matched intentionally */
  remaningTime: string; // ISO-8601 duration, e.g. "PT1H"
}

export interface TaskEstimateTimeSetRequest {
  estimateTime: string; // ISO-8601 duration, e.g. "PT4H"
}

export interface TaskHistoryQuery {
  pageIndex?: number;
  pageSize?: number;
  sort?: string[];
  totalRows?: number;
  taskId?: number;
  eventType?: KanbanHistoryEventType;
}

/** Query params for GET /api/v1/kanban/tasks */
export interface TaskBoardQuery {
  pageIndex?: number;
  pageSize?: number;
  sort?: string[];
  totalRows?: number;
  stage?: KanbanStage;
  fromTime?: string;
  toTime?: string;
}

/** Java Duration object as returned in TaskDto */
export interface JavaDurationObject {
  seconds: number;
  zero?: boolean;
  negative?: boolean;
  positive?: boolean;
}

/** Task as returned by GET /api/v1/kanban/tasks and GET /api/v1/kanban/task/{id} */
export interface TaskDto {
  id: number;
  title: string;
  priority: KanbanPriority;
  severity: KanbanSeverity;
  stage: KanbanStage;
  description?: string;
  estimatedTime?: JavaDurationObject;
  remainingTime?: JavaDurationObject;
  spentTime?: JavaDurationObject;
  relatedBlogPost?: {
    id: number;
    uuid: string;
    title: string;
    slug?: string;
  };
  deleted?: boolean;
}


// ==================== Life Event Types ====================

export type EventStatus = 'CLASSIFIED' | 'DECLASSIFIED' | 'ONGOING' | 'SOLVED';

export interface LifeEventCreateRequest {
  title: string;
  year: string;
  /** ISO date string: YYYY-MM-DD */
  fullDate: string;
  longitude: number;
  latitude: number;
  color: string;
  note: string;
  description: string;
  location: string;
  status: EventStatus;
  mediaHighlights: MediaHighlightInformation[];
}

export interface MediaHighlightInformation {
  url: string;
  name: string;
  objectKey: string;
  contentType: string;
  size: number;
  extension: string;
  highlight: boolean;
  gps?: GeoCoordinates;
}

interface GeoCoordinates {
  x: number;
  y: number;
}

export interface LifeEventDto {
  id: number;
  title: string;
  year: string;
  fullDate: string;
  longitude: number;
  latitude: number;
  color: string;
  note: string;
  description: string;
  location: string;
  status: EventStatus;
  published: boolean;
  mediaHighlights?: MediaHighlightInformation[];
  createdDate?: string;
  lastModifiedDate?: string;
}

// ==================== AI Review Types ====================

export interface Review {
  id: string;
  postId: number;
  blockId: string;
  issue: string;
  suggestions: string[];
  severity: 'info' | 'warning' | 'error';
  aiGeneratedAt: string;
  resolved?: boolean;
}

export interface ReviewThread {
  reviewId: string;
  replies: ReviewReply[];
}

export interface ReviewReply {
  id: string;
  content: string;
  role: 'user' | 'assistant';
  createdAt: string;
}

export interface ReviewCorrection {
  id: string;
  reviewId: string;
  userFeedback: string;
  context: string;
}

// ==================== API Error response ====================
export interface ApiErrorResponse {
  statusCode: number;
  message: string;
  error?: string;
  timestamp: string;
}
