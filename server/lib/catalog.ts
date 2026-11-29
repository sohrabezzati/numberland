// Re-exports the proven 198 countries & 600+ services catalog without duplicating data
// @ts-expect-error untyped JS catalog reused directly from tgcloud
import * as rawCatalog from '../../tgcloud/lib/catalog.js';

export interface CatalogService {
  code: string;
  name: string;
  emoji: string;
}

export interface CatalogCountry {
  id: string;
  name: string;
  flag: string;
}

export const ALL_SERVICES: CatalogService[] = rawCatalog.ALL_SERVICES;
export const ALL_COUNTRIES: CatalogCountry[] = rawCatalog.ALL_COUNTRIES;
export const POPULAR_SERVICES: CatalogService[] = rawCatalog.POPULAR_SERVICES;
export const POPULAR_COUNTRIES: CatalogCountry[] = rawCatalog.POPULAR_COUNTRIES;
export const POPULAR_COUNTRY_IDS: string[] = rawCatalog.POPULAR_COUNTRY_IDS;
export const POPULAR_SERVICE_CODES: string[] = rawCatalog.POPULAR_SERVICE_CODES;

export const findService: (code: string) => CatalogService | null = rawCatalog.findService;
export const findServiceName: (code: string) => string = rawCatalog.findServiceName;
export const findCountry: (id: string) => CatalogCountry | null = rawCatalog.findCountry;
export const findCountryName: (id: string) => string = rawCatalog.findCountryName;
export const searchServices: (q: string, limit?: number) => CatalogService[] = rawCatalog.searchServices;
export const searchCountries: (q: string, limit?: number) => CatalogCountry[] = rawCatalog.searchCountries;

