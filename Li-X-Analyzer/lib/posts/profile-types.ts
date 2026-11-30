export type ProfilePlatform = "linkedin" | "x";
export type ProfilePost = {
  externalId: string;
  urn?: string;
  url: string;
  text: string;
  publishedAt: string;
  impressions?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  engagements?: number;
};
export type ProfileAccount = { id: string; name: string; handle?: string; followers?: number; following?: number };
export type ProfileSync = { synced: number; next: boolean; account: ProfileAccount; warnings: string[] };

export class ProfileApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function metric(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 2_147_483_647 ? value : undefined;
}

export function timestamp(value: string | number | undefined): string | undefined {
  const date = value === undefined ? null : new Date(value);
  return date && Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}
