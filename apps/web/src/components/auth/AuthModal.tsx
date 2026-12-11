import { useState } from "react";
import { useAuth } from "../../context/authContext";

type Mode = "login" | "signup";

// The login / signup page. Pure UI — all the auth logic lives in the context;
// this just collects fields and calls login()/signup().
export function AuthModal({
  mode,
  setMode,
  onClose,
}: {
  mode: Mode;
  setMode: (m: Mode) => void;
  onClose: () => void;
}) {
  const { login, signup } = useAuth();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      if (mode === "login") await login(email.trim(), password);
      else await signup(email.trim(), username.trim(), password);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-[#1f242b] bg-[#13171c] p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-1 flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded bg-[#2172e5] text-sm font-black text-white">
            P
          </span>
          <span className="text-lg font-bold text-white">
            poly<span className="text-[#2172e5]">Prediction</span>
          </span>
        </div>
        <h2 className="mb-5 text-xl font-bold text-white">
          {mode === "login" ? "Welcome back" : "Create your account"}
        </h2>

        <div className="space-y-3">
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            type="email"
            className="w-full rounded-lg border border-[#1f242b] bg-[#0d1014] px-3 py-2.5 text-sm text-gray-200 outline-none focus:border-[#2172e5]"
          />
          {mode === "signup" && (
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              className="w-full rounded-lg border border-[#1f242b] bg-[#0d1014] px-3 py-2.5 text-sm text-gray-200 outline-none focus:border-[#2172e5]"
            />
          )}
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="Password"
            type="password"
            className="w-full rounded-lg border border-[#1f242b] bg-[#0d1014] px-3 py-2.5 text-sm text-gray-200 outline-none focus:border-[#2172e5]"
          />
        </div>

        {error && <div className="mt-3 text-xs text-[#ff6b54]">{error}</div>}

        <button
          onClick={submit}
          disabled={busy || !email || !password || (mode === "signup" && !username)}
          className="mt-5 w-full rounded-lg bg-[#2172e5] py-2.5 text-sm font-bold text-white transition hover:bg-[#1a63cc] disabled:opacity-50"
        >
          {busy ? "Please wait…" : mode === "login" ? "Log In" : "Sign Up"}
        </button>

        <div className="mt-4 text-center text-xs text-gray-500">
          {mode === "login" ? (
            <>
              New here?{" "}
              <button
                onClick={() => {
                  setError(null);
                  setMode("signup");
                }}
                className="font-semibold text-[#2172e5] hover:underline"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                onClick={() => {
                  setError(null);
                  setMode("login");
                }}
                className="font-semibold text-[#2172e5] hover:underline"
              >
                Log in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
