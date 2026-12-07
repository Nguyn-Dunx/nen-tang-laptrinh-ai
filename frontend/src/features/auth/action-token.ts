type ActionLocation = Pick<Location, "hash" | "pathname" | "search">;
type TokenSnapshot = {
  loaded: boolean;
  token: string | null;
  generation: number;
  invalid: boolean;
};
type TokenBrowser = {
  location: ActionLocation;
  replaceUrl: (url: string) => void;
  listen: (listener: () => void) => () => void;
};

const INITIAL_TOKEN: TokenSnapshot = {
  loaded: false,
  token: null,
  generation: 0,
  invalid: false,
};
const TOKEN_FORMAT = /^[A-Za-z0-9_-]{43}$/;

/** Keeps credentials in memory while also accepting mail links on this same page. */
export function createActionTokenStore(getBrowser: () => TokenBrowser) {
  let snapshot = INITIAL_TOKEN;
  let stopListening: (() => void) | undefined;
  const listeners = new Set<() => void>();

  function consume() {
    const browser = getBrowser();
    const fragmentToken = takeActionToken(browser.location, browser.replaceUrl);
    if (snapshot.loaded && fragmentToken === null) return;
    const token =
      fragmentToken && TOKEN_FORMAT.test(fragmentToken) ? fragmentToken : null;
    snapshot = {
      loaded: true,
      token,
      invalid: fragmentToken !== null && token === null,
      generation: snapshot.generation + Number(fragmentToken !== null),
    };
    listeners.forEach((listener) => listener());
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      if (!stopListening) stopListening = getBrowser().listen(consume);
      consume();
      return () => {
        listeners.delete(listener);
        if (!listeners.size) {
          stopListening?.();
          stopListening = undefined;
        }
      };
    },
    getSnapshot: () => snapshot,
    getServerSnapshot: () => INITIAL_TOKEN,
    forget(generation: number, invalid = false) {
      // A late response to an older mail link must not consume its replacement.
      if (snapshot.generation !== generation) return false;
      snapshot = { ...snapshot, token: null, invalid };
      listeners.forEach((listener) => listener());
      return true;
    },
  };
}

export function takeActionToken(
  location: ActionLocation,
  replaceUrl: (url: string) => void,
): string | null {
  const token = new URLSearchParams(location.hash.replace(/^#/, "")).get(
    "token",
  );
  if (token !== null) replaceUrl(`${location.pathname}${location.search}`);
  return token;
}

export function passwordError(password: string, confirmation: string): string {
  const length = Array.from(password).length;
  if (length < 15 || length > 128) {
    return "Mật khẩu cần có từ 15 đến 128 ký tự.";
  }
  if (password !== confirmation)
    return "Hai mật khẩu chưa khớp. Hãy kiểm tra lại.";
  return "";
}
