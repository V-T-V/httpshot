// ============================================================
// Environment Switcher Component
// ============================================================

import { useAppStore } from '../store/useAppStore';

export function EnvironmentSwitcher() {
  const environments = useAppStore((state) => state.environments);
  const activeEnvironmentId = useAppStore((state) => state.activeEnvironmentId);
  const setActiveEnvironment = useAppStore((state) => state.setActiveEnvironment);

  const handleEnvironmentChange = async (envId: string) => {
    const newEnvId = envId === 'none' ? null : envId;
    await setActiveEnvironment(newEnvId);
  };

  return (
    <select
      value={activeEnvironmentId || 'none'}
      onChange={(e) => handleEnvironmentChange(e.target.value)}
      className="bg-[var(--vscode-dropdown-background)] text-sm px-2 py-1 rounded border border-[var(--vscode-dropdown-border)] focus:outline-none focus:border-[var(--vscode-focusBorder)] min-w-[150px]"
    >
      <option value="none">No Environment</option>
      {environments.map((env) => (
        <option key={env.id} value={env.id}>
          {env.name}
        </option>
      ))}
    </select>
  );
}
