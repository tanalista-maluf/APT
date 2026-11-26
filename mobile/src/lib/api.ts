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

  processPhoto: (photoBase64: string) =>
    request<{ success: true; normalized_photo: string; exif: Exif }>("/api/process-photo", {
      method: "POST",
      body: JSON.stringify({ photo: photoBase64 }),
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

  createPost: (input: {
    photo?: string;
    photos?: string[];
    video?: string;
    caption: string;
    hashtags: string[];
    location: string;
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
};
