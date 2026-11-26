import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type IgAccount } from "@/lib/api";

const SELECTED_ACCOUNT_KEY = "autopost:selectedIgAccountId";

type AccountsState = {
  loading: boolean;
  accounts: IgAccount[];
  selectedAccountId: string | null;
  selectedAccount: IgAccount | null;
  selectAccount: (id: string) => void;
  refresh: () => Promise<void>;
};

const AccountsContext = createContext<AccountsState | null>(null);

export function AccountsProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<IgAccount[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const result = await api.listAccounts();
    setAccounts(result.accounts);

    const stored = await AsyncStorage.getItem(SELECTED_ACCOUNT_KEY);
    const stillExists = result.accounts.some((a) => a.id === stored);
    if (stored && stillExists) {
      setSelectedAccountId(stored);
    } else {
      const fallback = result.accounts.find((a) => a.is_default) ?? result.accounts[0];
      setSelectedAccountId(fallback?.id ?? null);
    }
  }, []);

  useEffect(() => {
    api
      .listAccounts()
      .then(async (result) => {
        setAccounts(result.accounts);
        const stored = await AsyncStorage.getItem(SELECTED_ACCOUNT_KEY);
        const stillExists = result.accounts.some((a) => a.id === stored);
        const fallback = result.accounts.find((a) => a.is_default) ?? result.accounts[0];
        setSelectedAccountId(stored && stillExists ? stored : fallback?.id ?? null);
      })
      .finally(() => setLoading(false));
  }, []);

  function selectAccount(id: string) {
    setSelectedAccountId(id);
    AsyncStorage.setItem(SELECTED_ACCOUNT_KEY, id).catch(() => {});
  }

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId) ?? null;

  return (
    <AccountsContext.Provider
      value={{ loading, accounts, selectedAccountId, selectedAccount, selectAccount, refresh }}
    >
      {children}
    </AccountsContext.Provider>
  );
}

export function useAccounts() {
  const ctx = useContext(AccountsContext);
  if (!ctx) throw new Error("useAccounts precisa estar dentro de <AccountsProvider>");
  return ctx;
}
