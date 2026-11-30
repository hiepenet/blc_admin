import { lazy } from 'react';
import { isTopWorkloadBoDUser } from '../features/tasks/constants/taskOptions.js';

export const routeImporters = {
  dashboard: () => import('../pages/DashboardPage.jsx'),
  tasks: () => import('../features/tasks/pages/TasksPage.jsx'),
  issues: () => import('../features/issues/pages/IssuesPage.jsx'),
  offRequests: () => import('../features/offRequests/pages/OffRequestsPage.jsx'),
  users: () => import('../features/users/pages/UsersPage.jsx'),
  productivity: () => import('../features/productivity/pages/ProductivityPage.jsx'),
  settings: () => import('../features/settings/pages/SettingsPage.jsx'),
};

export const DashboardPage = lazy(routeImporters.dashboard);
export const TasksPage = lazy(routeImporters.tasks);
export const IssuesPage = lazy(routeImporters.issues);
export const OffRequestsPage = lazy(routeImporters.offRequests);
export const UsersPage = lazy(routeImporters.users);
export const ProductivityPage = lazy(routeImporters.productivity);
export const SettingsPage = lazy(routeImporters.settings);

const PATH_PREFIX_TO_KEY = [
  ['/tasks', 'tasks'],
  ['/issues', 'issues'],
  ['/off-requests', 'offRequests'],
  ['/users', 'users'],
  ['/productivity', 'productivity'],
  ['/settings', 'settings'],
  ['/dashboard', 'dashboard'],
];

const BASE_PERMITTED_ROUTE_KEYS = [
  'dashboard',
  'tasks',
  'issues',
  'offRequests',
  'settings',
];

// Scoped per importer map so production shares one cache while tests can pass isolated maps.
const preloadCaches = new WeakMap();

function getPreloadCache(importers) {
  let cache = preloadCaches.get(importers);
  if (!cache) {
    cache = new Map();
    preloadCaches.set(importers, cache);
  }
  return cache;
}

function getRouteKeyForPath(pathname) {
  if (typeof pathname !== 'string') return null;
  const cleanPath = pathname.split(/[?#]/)[0].trim();
  if (!cleanPath) return null;
  if (cleanPath === '/') return 'dashboard';

  for (const [prefix, key] of PATH_PREFIX_TO_KEY) {
    if (cleanPath === prefix || cleanPath.startsWith(`${prefix}/`)) {
      return key;
    }
  }
  return null;
}

function preloadRouteKey(key, importers = routeImporters) {
  if (!key || !importers || typeof importers[key] !== 'function') {
    return Promise.resolve();
  }

  const cache = getPreloadCache(importers);
  if (cache.has(key)) {
    return cache.get(key);
  }

  let preloadPromise;
  try {
    preloadPromise = Promise.resolve(importers[key]()).catch(() => {
      cache.delete(key);
      return undefined;
    });
  } catch {
    return Promise.resolve();
  }

  cache.set(key, preloadPromise);
  return preloadPromise;
}

/** Preloads the lazy page chunk matching a route pathname at most once per importer map. */
export function preloadRouteByPath(pathname, importers = routeImporters) {
  const key = getRouteKeyForPath(pathname);
  return preloadRouteKey(key, importers);
}

/** Preloads all lazy page chunks the given authenticated user is permitted to access. */
export function preloadPermittedRoutes(user, importers = routeImporters) {
  if (!user) {
    return Promise.resolve([]);
  }

  const keys = [...BASE_PERMITTED_ROUTE_KEYS];
  if (user?.role === 'BoD') {
    keys.push('users');
  }
  if (isTopWorkloadBoDUser(user)) {
    keys.push('productivity');
  }

  return Promise.all(keys.map((key) => preloadRouteKey(key, importers)));
}
