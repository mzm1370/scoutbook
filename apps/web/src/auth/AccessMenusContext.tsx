import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  defaultAccessAbilityMatrix,
  type AccessAbilityFlags,
  type AnyNavMenuKey,
  type UserRole,
} from '@scoutbook/types';
import { useAuth } from '@web/auth/AuthContext';
import { accessApi } from '@web/lib/api';
import { startEffectAsync } from '@web/lib/effect-async';

interface AccessMenusContextValue {
  menus: Set<AnyNavMenuKey>;
  abilities: AccessAbilityFlags;
  loading: boolean;
  refresh: () => void;
}

const AccessMenusContext = createContext<AccessMenusContextValue | null>(null);

const EMPTY_ABILITIES: AccessAbilityFlags =
  defaultAccessAbilityMatrix().DEVELOPER;

export function AccessMenusProvider({ children }: { children: ReactNode }) {
  const { token, user } = useAuth();
  const [menus, setMenus] = useState<Set<AnyNavMenuKey>>(() => new Set());
  const [abilities, setAbilities] =
    useState<AccessAbilityFlags>(EMPTY_ABILITIES);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const refresh = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (!token || !user) {
      setMenus(new Set());
      setAbilities(EMPTY_ABILITIES);
      setLoading(false);
      return;
    }
    return startEffectAsync(async (signal) => {
      setLoading(true);
      try {
        const result = await accessApi.menus(token);
        if (!signal.aborted) {
          setMenus(new Set(result.menus));
          setAbilities(result.abilities);
        }
      } catch {
        if (!signal.aborted) {
          setMenus(new Set());
          setAbilities(fallbackAbilities(user.role));
        }
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    });
  }, [token, user, reloadKey]);

  return (
    <AccessMenusContext.Provider
      value={{ menus, abilities, loading, refresh }}
    >
      {children}
    </AccessMenusContext.Provider>
  );
}

function fallbackAbilities(role: UserRole): AccessAbilityFlags {
  if (role === 'ADMIN') return EMPTY_ABILITIES;
  return defaultAccessAbilityMatrix()[role];
}

export function useAccessMenus() {
  const ctx = useContext(AccessMenusContext);
  if (!ctx) {
    throw new Error('useAccessMenus must be used within AccessMenusProvider');
  }
  return ctx;
}
