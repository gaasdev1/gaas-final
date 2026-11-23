import manifest from '../../backend/app/config/beta-categories.json';
import type { ContentType } from '@/types/content';

// The backend reads the same manifest; historical content types remain in the model.
export const betaCategories = manifest;
export const activeCategories = manifest.filter(entry => entry.enabled);
export const isActiveCategory = (value: unknown): value is ContentType => activeCategories.some(entry => entry.key === value);
export const canonicalCategory = (value: unknown) => activeCategories.find(entry => entry.key === value || entry.storage_types?.some(type => type === value))?.key;
export const normalizeCategory = (value: unknown): ContentType => (canonicalCategory(value) ?? 'movie') as ContentType;
export const categoryLabel = (value: string) => manifest.find(entry => entry.key === value)?.label ?? value;
export const betaContent = <T extends { content_type: string }>(items: T[]) => items.filter(item => isActiveCategory(item.content_type));
export const onboardingWeights = (selected: string[]) => Object.fromEntries(activeCategories.map(entry => [entry.key, selected.includes(entry.key) ? 1 : 0]));
