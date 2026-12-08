export const APP_NAME = "ERP";
export const APP_DESCRIPTION = "LMS ERP – enterprise resource planning";

/**
 * Base URL of the NestJS backend, from the NEXT_PUBLIC_API_URL environment variable
 * (see .env.example). It is the only place the backend address is read.
 */
export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
