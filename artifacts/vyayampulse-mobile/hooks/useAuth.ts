import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";
import { setAuthTokenGetter } from "@workspace/api-client-react";

const SESSION_KEY = "vyayampulse_session";
const MOBILE_REDIRECT = "vyayampulse-mobile://auth";

WebBrowser.maybeCompleteAuthSession();

let _token: string | null = null;

function storeGetter(): string | null {
  return _token;
}

async function loadToken(): Promise<string | null> {
  if (Platform.OS === "web") return null;
  try {
    const t = await SecureStore.getItemAsync(SESSION_KEY);
    _token = t;
    return t;
  } catch {
    return null;
  }
}

async function saveToken(token: string): Promise<void> {
  _token = token;
  if (Platform.OS !== "web") {
    await SecureStore.setItemAsync(SESSION_KEY, token);
  }
}

async function clearToken(): Promise<void> {
  _token = null;
  if (Platform.OS !== "web") {
    await SecureStore.deleteItemAsync(SESSION_KEY);
  }
}

export function useAuth(domain: string | undefined) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS === "web") {
      setReady(true);
      return;
    }
    loadToken().then((t) => {
      setToken(t);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") return;
    setAuthTokenGetter(storeGetter);
    return () => setAuthTokenGetter(null);
  }, []);

  const login = useCallback(async () => {
    if (!domain) return;
    const loginUrl = `https://${domain}/api/login?returnTo=${encodeURIComponent(MOBILE_REDIRECT)}`;
    const result = await WebBrowser.openAuthSessionAsync(loginUrl, MOBILE_REDIRECT);
    if (result.type === "success") {
      const url = result.url;
      const match = url.match(/[?&]session=([^&]+)/);
      if (match) {
        const newToken = decodeURIComponent(match[1]);
        await saveToken(newToken);
        setToken(newToken);
        _token = newToken;
      }
    }
  }, [domain]);

  const logout = useCallback(async () => {
    await clearToken();
    setToken(null);
    if (Platform.OS === "web") {
      window.location.href = "/api/logout";
    }
  }, []);

  return { ready, token, login, logout };
}
