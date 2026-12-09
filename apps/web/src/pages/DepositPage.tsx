import { useCallback, useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { ComponentType } from "react";
import {
  getDepositAddress,
  getDeposits,
  getWalletBalance,
  requestFaucet,
  type DepositAddressResponse,
  type DepositResponse,
  type WalletBalanceResponse,
} from "../api";
import { useAuth } from "../context/authContext";
import { subscribeUser } from "../ws";

const MICRO = 1_000_000n;
// The repository contains both React 18 (web) and React 19 (shared UI) type
// packages. qrcode.react can resolve the other copy even though its runtime
// component is compatible with this app, so keep that monorepo-only mismatch
// at this boundary.
const QRCode = QRCodeSVG as unknown as ComponentType<{ value: string; size?: number }>;

function formatMicro(raw: string) {
  const value = BigInt(raw);
  const fraction = (value % MICRO).toString().padStart(6, "0").replace(/0+$/, "");
  return fraction ? `${value / MICRO}.${fraction}` : String(value / MICRO);
}

export function DepositPage() {
  const { user, openAuth } = useAuth();
  const [address, setAddress] = useState<DepositAddressResponse | null>(null);
  const [balance, setBalance] = useState<WalletBalanceResponse | null>(null);
  const [deposits, setDeposits] = useState<DepositResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [faucetLoading, setFaucetLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  const refresh = useCallback(async () => {
    if (!user) return;
    const [a, b, d] = await Promise.all([
      getDepositAddress(), getWalletBalance(), getDeposits(),
    ]);
    setAddress(a);
    setBalance(b);
    setDeposits(d);
  }, [user]);

  useEffect(() => {
    setLoading(true);
    refresh().catch(() => setMessage("Could not load deposit information"))
      .finally(() => setLoading(false));
  }, [refresh]);

  useEffect(() => {
    if (!user) return;
    return subscribeUser(user.id, () => void refresh());
  }, [user, refresh]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, []);

  const cooldownSeconds = useMemo(() => {
    if (!address?.faucetAvailableAt) return 0;
    return Math.max(0, Math.ceil((new Date(address.faucetAvailableAt).getTime() - now) / 1_000));
  }, [address?.faucetAvailableAt, now]);

  if (!user) return (
    <main className="mx-auto max-w-3xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-white">Sign in to deposit</h1>
      <button onClick={() => openAuth("login")} className="mt-5 rounded-lg bg-[#2172e5] px-5 py-2.5 font-semibold text-white">
        Log in
      </button>
    </main>
  );
  if (loading || !address || !balance) return <main className="mx-auto max-w-4xl px-4 py-10 text-gray-400">Loading deposit information…</main>;

  async function useFaucet() {
    setFaucetLoading(true);
    setMessage(null);
    try {
      const result = await requestFaucet();
      setAddress((current) => current ? {
        ...current,
        faucetAvailableAt: new Date(Date.now() + result.cooldownSeconds * 1_000).toISOString(),
      } : current);
      setMessage(`Mint submitted: ${result.txHash}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Faucet request failed");
    } finally {
      setFaucetLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-8 lg:px-6">
      <section className="rounded-xl border border-[#1f242b] bg-[#13171c] p-6">
        <h1 className="text-xl font-bold text-white">Deposit test tokens</h1>
        <div className="mt-4 rounded-lg border border-amber-800 bg-amber-950/30 p-4 text-sm text-amber-300">
          Send only {address.token.symbol} on {address.network}. Other networks and tokens are not supported.
        </div>
        <div className="mt-6 grid gap-6 md:grid-cols-[180px_1fr]">
          <div className="h-fit w-fit rounded-lg bg-white p-3"><QRCode value={address.address} size={156} /></div>
          <div className="space-y-4 text-sm">
            <div><div className="text-gray-500">Network</div><div className="text-white">{address.network}</div></div>
            <div><div className="text-gray-500">Accepted token</div><div className="text-white">{address.token.symbol}</div></div>
            <div>
              <div className="text-gray-500">Your personal deposit address</div>
              <div className="mt-1 break-all rounded-lg bg-[#0b0e11] p-3 font-mono text-gray-300">{address.address}</div>
            </div>
            <button onClick={() => void navigator.clipboard.writeText(address.address)} className="rounded-lg border border-[#2f3742] px-4 py-2 text-gray-200">Copy address</button>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <BalanceCard label="Available" value={formatMicro(balance.availableMicro)} asset={balance.asset} />
        <BalanceCard label="Locked" value={formatMicro(balance.lockedMicro)} asset={balance.asset} />
      </section>

      <section className="rounded-xl border border-[#1f242b] bg-[#13171c] p-6">
        <h2 className="font-semibold text-white">Testnet faucet</h2>
        <p className="mt-2 text-sm text-gray-400">Receive 1,000 free tUSDC every 24 hours. These tokens have no monetary value.</p>
        <button onClick={useFaucet} disabled={faucetLoading || cooldownSeconds > 0} className="mt-4 rounded-lg bg-[#2172e5] px-4 py-2 font-semibold text-white disabled:opacity-50">
          {faucetLoading ? "Requesting…" : cooldownSeconds > 0 ? `Available in ${Math.ceil(cooldownSeconds / 3600)}h` : "Get free test tokens"}
        </button>
        {message && <p className="mt-3 break-all text-sm text-gray-300">{message}</p>}
      </section>

      <section className="rounded-xl border border-[#1f242b] bg-[#13171c] p-6">
        <h2 className="font-semibold text-white">Deposit history</h2>
        {deposits.length === 0 ? <p className="mt-4 text-sm text-gray-500">No confirmed deposits yet.</p> : (
          <div className="mt-3 divide-y divide-[#1f242b]">
            {deposits.map((deposit) => (
              <div key={deposit.id} className="flex items-center justify-between gap-4 py-4">
                <div><div className="font-medium text-white">+{formatMicro(deposit.amountMicro)} {balance.asset}</div><div className="text-xs text-gray-500">Block {deposit.blockNumber} · {deposit.status}</div></div>
                <a href={deposit.explorerUrl} target="_blank" rel="noreferrer" className="text-sm text-[#4c91f7] hover:underline">Explorer</a>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function BalanceCard({ label, value, asset }: { label: string; value: string; asset: string }) {
  return <div className="rounded-xl border border-[#1f242b] bg-[#13171c] p-5"><div className="text-sm text-gray-500">{label}</div><div className="mt-2 text-2xl font-bold text-white">{value} {asset}</div></div>;
}
