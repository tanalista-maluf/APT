const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "";

export class ApiError extends Error {
  status: number;
  authRequired: boolean;

  constructor(message: string, status: number, authRequired = false) {
    super(message);
    this.status = status;
    this.authRequired = authRequired;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (!API_URL) {
    throw new ApiError("EXPO_PUBLIC_API_URL não configurada", 0);
  }
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const contentType = response.headers.get("content-type") ?? "";
  const body = contentType.includes("application/json") ? await response.json() : null;

  if (!response.ok) {
    throw new ApiError(
      body?.error ?? `Erro ${response.status}`,
      response.status,
      Boolean(body?.auth_required),
    );
  }

  return body as T;
}

export type Exif = {
  camera: string | null;
  dateTaken: string | null;
  latitude: number | null;
  longitude: number | null;
  locationName: string | null;
};

export type Caption = { style: string; text: string };

export type AnalyzeResult = {
  success: true;
  content_type: string;
  captions: Caption[];
  caption: string;
  hashtags: string[];
};

export type Post = {
  id: string;
  photo_path: string;
  caption: string;
  hashtags: string[];
  location: string;
  tagged_people: string[];
  schedule_date: string;
  status: "pending" | "posted" | string;
  created_at: string;
  posted_at: string | null;
  post_type: "feed" | "story" | "carousel";
  carousel_photos: string[];
  publish_error?: string;
  ig_account_id?: string;
  media_kind?: "photo" | "video";
};

export type IgAccount = {
  id: string;
  ig_user_id: string;
  username: string;
  is_default: boolean;
  profile_picture_url: string;
};

export const api = {
  authStatus: () =>
    request<{ auth_required: boolean; authenticated: boolean }>("/api/auth-status"),

  login: (password: string) =>
    request<{ success: true }>("/api/login", {
      method: "POST",
      body: JSON.stringify({ password }),
    }),

  logout: () => request<{ success: true }>("/api/logout", { method: "POST" }),

  processPhoto: (photoBase64: string, gps?: { latitude: number; longitude: number } | null) =>
    request<{ success: true; normalized_photo: string; exif: Exif }>("/api/process-photo", {
      method: "POST",
      body: JSON.stringify({
        photo: photoBase64,
        latitude: gps?.latitude,
        longitude: gps?.longitude,
      }),
    }),

  analyzeImage: (photoBase64: string, location?: string, date?: string) =>
    request<AnalyzeResult>("/api/analyze-image", {
      method: "POST",
      body: JSON.stringify({ photo: photoBase64, location, date }),
    }),

  generateHashtags: (caption: string, location?: string) =>
    request<{ success: true; hashtags: string[] }>("/api/generate-hashtags", {
      method: "POST",
      body: JSON.stringify({ caption, location }),
    }),

  rewriteCaption: (input: { caption?: string; mood: string; location?: string; content_type?: string }) =>
    request<{ success: true; caption: string }>("/api/rewrite-caption", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  createPost: (input: {
    photo?: string;
    photos?: string[];
    video?: string;
    alt_texts?: string[];
    caption: string;
    hashtags: string[];
    location: string;
    tagged_people?: string[];
    schedule_date?: string;
    post_type?: "feed" | "story" | "carousel";
    ig_account_id?: string;
  }) =>
    request<{ success: true; post_id: string; message: string }>("/api/create-post", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  listQueue: () => request<{ posts: Post[] }>("/api/queue"),

  updatePost: (id: string, data: Partial<Post>) =>
    request<{ success: true; post: Post }>(`/api/queue/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  deletePost: (id: string) =>
    request<{ success: true }>(`/api/queue/${id}`, { method: "DELETE" }),

  publishNow: (id: string) =>
    request<{ success: true }>(`/api/queue/${id}/publish-now`, { method: "POST" }),

  photoUrl: (photoPath: string) => {
    const filename = photoPath.split("/").pop();
    return `${API_URL}/data/photos/${filename}`;
  },

  listAccounts: () =>
    request<{
      accounts: IgAccount[];
      public_base_url_set: boolean;
      meta_app_configured: boolean;
    }>("/api/instagram/accounts"),

  connectAccountUrl: () => request<{ url: string }>("/api/instagram/auth-url"),

  connectAccount: (igUserId: string, accessToken: string) =>
    request<{ success: true; username: string; account: IgAccount }>("/api/instagram/connect", {
      method: "POST",
      body: JSON.stringify({ ig_user_id: igUserId, access_token: accessToken }),
    }),

  disconnectAccount: (id: string) =>
    request<{ success: true }>("/api/instagram/disconnect", {
      method: "POST",
      body: JSON.stringify({ account_id: id }),
    }),

  setDefaultAccount: (id: string) =>
    request<{ success: true }>("/api/instagram/set-default", {
      method: "POST",
      body: JSON.stringify({ account_id: id }),
    }),

  checkTokenHealth: () =>
    request<{
      accounts: { id: string; username: string; ok: boolean; error: string | null }[];
      failed_posts_count: number;
      has_permission_errors: boolean;
    }>("/api/instagram/check-token"),

  appInfo: () =>
    request<{
      claude_model: string;
      ai_configured: boolean;
      heic_support: boolean;
      auth_enabled: boolean;
      public_base_url_set: boolean;
      club_url: string;
    }>("/api/app-info"),

  deleteAllData: () => request<{ success: true }>("/api/delete-all-data", { method: "POST" }),

  presetExpeditions: () =>
    request<{ expeditions: { name: string; roteiro_text: string }[] }>(
      "/api/content-batches/preset-expeditions",
    ),

  createContentBatch: (input: {
    name?: string;
    expeditions: { name: string; roteiro_text: string }[];
    themes?: { name: string; photo_count: number }[];
  }) =>
    request<{ success: true; batch_id: string; total_items: number }>("/api/content-batches", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  generateBatchText: (batchId: string) =>
    request<{ success: true; status: string }>(`/api/content-batches/${batchId}/generate-text`, {
      method: "POST",
    }),

  startBatchPhotoDownload: (batchId: string) =>
    request<{ success: true; status: string }>(
      `/api/content-batches/${batchId}/start-photo-download`,
      { method: "POST" },
    ),

  cancelContentBatch: (batchId: string) =>
    request<{ success: true; status: string }>(`/api/content-batches/${batchId}/cancel`, {
      method: "POST",
    }),

  listContentBatches: () =>
    request<{ batches: ContentBatch[] }>("/api/content-batches"),

  getContentBatchProgress: (batchId: string) =>
    request<{
      batch: ContentBatch;
      totals: BatchTotals;
      themes: BatchTheme[];
      estimated_hours_remaining: number;
    }>(`/api/content-batches/${batchId}/progress`),

  deleteContentBatch: (batchId: string) =>
    request<{ success: true }>(`/api/content-batches/${batchId}`, { method: "DELETE" }),

  retryContentItem: (batchId: string, itemId: string) =>
    request<{ success: true; item: ContentItem }>(
      `/api/content-batches/${batchId}/items/${itemId}/retry`,
      { method: "POST" },
    ),

  scheduleContentTheme: (
    batchId: string,
    input: { expedition_id: string; theme_id: string; schedule_date?: string; ig_account_id?: string },
  ) =>
    request<{ success: true; post_id: string }>(`/api/content-batches/${batchId}/schedule-theme`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
};

export type ContentBatch = {
  id: string;
  name: string;
  expeditions: { id: string; name: string; roteiro_text: string }[];
  themes: { id: string; name: string; photo_count: number }[];
  status: string;
  created_at: string;
  updated_at: string;
  totals?: BatchTotals;
};

export type BatchTotals = {
  total: number;
  text_done: number;
  text_pending: number;
  text_error: number;
  photo_done: number;
  photo_pending: number;
  photo_error: number;
};

export type ContentItem = {
  id: string;
  batch_id: string;
  expedition_id: string;
  expedition_name: string;
  theme_id: string;
  theme_name: string;
  item_order: number;
  caption_text: string;
  search_keyword: string;
  theme_summary: string;
  text_status: "pending" | "done" | "error";
  text_error: string;
  photo_status: "pending" | "done" | "error";
  photo_error: string;
  photo_path: string;
  scheduled_post_id: string | null;
};

export type BatchTheme = {
  expedition_id: string;
  expedition_name: string;
  theme_id: string;
  theme_name: string;
  ready: boolean;
  scheduled: boolean;
  items: ContentItem[];
};
