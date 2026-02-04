// ============================================================
// Variable Utilities - Replace {{variable}} placeholders
// ============================================================

import { Environment } from '../shared/types';

/**
 * Replace variables in a string using the format {{variableName}}
 * Variables are resolved from the active environment
 */
export function replaceVariables(
  text: string,
  variables: Record<string, string>
): string {
  if (!text || !variables) {
    return text;
  }

  return text.replace(/\{\{([^}]+)\}\}/g, (match, variableName) => {
    const trimmedName = variableName.trim();
    const value = variables[trimmedName];

    if (value === undefined) {
      // Keep the placeholder if variable not found
      return match;
    }

    return value;
  });
}

/**
 * Get all variables from the active environment as a key-value map
 */
export function getVariablesMap(environments: Environment[], activeEnvironmentId: string | null): Record<string, string> {
  const variablesMap: Record<string, string> = {};

  // Find the active environment
  const activeEnv = environments.find(env => env.id === activeEnvironmentId);

  if (!activeEnv) {
    return variablesMap;
  }

  // Add only enabled variables to the map
  for (const variable of activeEnv.variables) {
    if (variable.enabled) {
      variablesMap[variable.key] = variable.value;
    }
  }

  return variablesMap;
}

/**
 * Replace variables in an object (for headers, query params, etc.)
 */
export function replaceVariablesInObject<T extends Record<string, unknown>>(
  obj: T,
  variablesMap: Record<string, string>
): T {
  const result = { ...obj };

  for (const key in result) {
    const value = result[key];

    if (typeof value === 'string') {
      (result as Record<string, unknown>)[key] = replaceVariables(value, variablesMap);
    }
  }

  return result;
}

/**
 * Replace variables in an array of key-value entries
 */
export function replaceVariablesInEntries<T extends { key: string; value: string; enabled?: boolean }>(
  entries: T[],
  variablesMap: Record<string, string>
): T[] {
  return entries.map(entry => ({
    ...entry,
    value: replaceVariables(entry.value, variablesMap),
  }));
}
