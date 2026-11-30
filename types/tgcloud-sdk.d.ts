// Loose ambient types for the tgcloud runtime SDK, used only by `npm run check:tgcloud`
// (tsc --checkJs) to catch undefined identifiers / typos in tgcloud/ modules.
declare module 'sdk' {
  export const db: any;
  export const api: any;
  export const fetch: any;
  export const InputFile: any;
  export const FormData: any;
  export class BotApiError extends Error {
    code: number;
    description: string;
    parameters: any;
  }
  export class EndpointError extends Error {
    constructor(description: string, parameters?: Record<string, unknown>);
  }
}
declare module 'sdk/db' {
  const db: any;
  export default db;
  export const table: any, integer: any, text: any, real: any, numeric: any, blob: any, boolean: any, json: any;
  export const index: any, uniqueIndex: any, unique: any, check: any, primaryKey: any, sql: any;
  export const eq: any, ne: any, gt: any, gte: any, lt: any, lte: any, like: any, notLike: any;
  export const isNull: any, isNotNull: any, and: any, or: any, not: any, between: any, notBetween: any;
  export const inArray: any, notInArray: any, count: any, sum: any, avg: any, min: any, max: any, asc: any, desc: any;
}
