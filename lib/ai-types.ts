import type { BaziReading } from "./bazi";
import type { PreviewCatalog } from "./catalog";

export type { BaziReading };

export type ModelConfig = {
  enabled: boolean;
  baseUrl: string;
  model: string;
  temperature: number;
  maxTokens: number;
  timeoutSeconds: number;
  thinking: boolean;
  systemPrompt: string;
};

export type ModelConfigView = ModelConfig & { hasApiKey: boolean };

export const DEFAULT_MODEL_CONFIG: ModelConfig = {
  enabled: false,
  baseUrl: "https://api.deepseek.com",
  model: "deepseek-flash",
  temperature: 0.7,
  maxTokens: 2048,
  timeoutSeconds: 60,
  thinking: false,
  systemPrompt: "根据用户的风格、颜色、手围和象征性偏好，设计协调、适合日常佩戴的水晶手串。说明具体搭配理由，语气温暖简洁。",
};

export type QuizAnswers = { energies: string[]; style: string; color: string; wristSize: number; birthDate?: string; birthHour?: number; cultureEnabled?: boolean };

export type CultureReading = {
  disclaimer: string;
  calendar: { calendar: "gregorian"; timezone: "Asia/Shanghai"; yearPillar: string; monthPillar: string; dayPillar: string; hourPillar?: string; timeKnown: boolean; convention: string };
  bazi?: BaziReading;
  summary: string;
  themes: Array<{ month: string; theme: string; suggestion: string }>;
};

export type GeneratedPlan = {
  title: string;
  explanation: string;
  tags: string[];
  beads: number[];
  parts: number[];
  partPositions: number[];
  cord: number;
  wristSize: number;
  total: number;
  catalogVersion: string;
  catalog: PreviewCatalog;
  beadDetails: Array<{ beadId:number; title:string; size:string; image:string; count:number; appearance:string; transparency:string; texture:string; symbolism:string; reason:string }>;
  cultureReading?: CultureReading;
};
