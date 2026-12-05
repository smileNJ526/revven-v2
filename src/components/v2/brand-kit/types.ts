export interface BrandAsset {
  name: string;
  width: number;
  height: number;
  unit: string;
  pixelWidth: number;
  pixelHeight: number;
  category: string;
}

export type AssetStatus = "pending" | "generating" | "complete" | "error";

export interface GeneratedAsset {
  name: string;
  url: string | null;
  status: AssetStatus;
  category: string;
  pixelWidth: number;
  pixelHeight: number;
}

export interface ContactDetails {
  name: string;
  email: string;
  website: string;
  address: string;
  phone: string;
}
