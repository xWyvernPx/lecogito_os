/**
 * Timeline data hooks — facade that selects mock or real API layer.
 *
 * Uses the real API (LifeEventApi) by default.
 * Falls back to mock data when VITE_USE_MOCK_API=true.
 */
import { USE_MOCK_API } from '@/lib/env';
import * as mock from './use-timeline-mock';
import * as real from './use-timeline-real';

const impl = USE_MOCK_API ? mock : real;

export const useNodes = impl.useNodes;
export const useConnections = impl.useConnections;
export const useCreateNode = impl.useCreateNode;
