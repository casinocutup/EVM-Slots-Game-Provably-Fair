import { useMemo, useState } from "react";
import { BrowserProvider, Contract, formatEther, parseEther } from "ethers";
import { keccak256 } from "@core/crypto/keccak";
import { bytesToHex, hexToBytes, randomBytes32 } from "@core/crypto/bytes";
import {
  LINE_PAY,
  LINES,
  PAYLINES,
  SYMBOL_META,
  TARGET_HIT_RATE_PERCENT,
  TARGET_RTP_PERCENT,
  type SymbolId,
} from "@core/game/constants";
import { evaluateSpin, type SpinEvaluation } from "@core/game/slotMath";
import { verifySpin } from "@core/verify/verifySpin";
import { RANDOM_ORACLE_ABI, SLOT_MACHINE_ABI } from "./abi";
import {
  createDemoSession,
  currentCommitment,
  playDemoSpin,
  type DemoSession,
  type DemoSpinRecord,
} from "./demoEngine";

type Mode = "demo" | "chain";

interface HistoryItem {
  id: string;
  mode: Mode;
  payout: bigint;
  stake: bigint;
  stops: number[];
  verified?: boolean;
  detail: string;
}

const DEFAULT_WINDOW: SymbolId[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [1, 2, 3],
  [4, 5, 6],
];

function randomSeed(): string {
  return bytesToHex(randomBytes32());
}

function shortHex(value: string): string {
  return `${value.slice(0, 10)}…${value.slice(-8)}`;
}

export function App() {
  const [mode, setMode] = useState<Mode>("demo");
  const [session, setSession] = useState<DemoSession>(() => createDemoSession());
  const [clientSeed, setClientSeed] = useState(randomSeed);
  const [lines, setLines] = useState(20);
  const [lineBetEth, setLineBetEth] = useState("0.0001");
  const [windowGrid, setWindowGrid] = useState<SymbolId[][]>(DEFAULT_WINDOW);
  const [lastEval, setLastEval] = useState<SpinEvaluation | null>(null);
  const [lastDemo, setLastDemo] = useState<DemoSpinRecord | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [status, setStatus] = useState("Demo mode uses a local hash chain. Outcomes are still fully verifiable.");
  const [busy, setBusy] = useState(false);
  const [account, setAccount] = useState<string>("");
  const [verifyReport, setVerifyReport] = useState<string>("");

  const lineBet = useMemo(() => {
    try {
      return parseEther(lineBetEth || "0");
    } catch {
      return 0n;
    }
  }, [lineBetEth]);
  const stake = lineBet * BigInt(lines);

  async function connectWallet() {
    const ethereum = (window as Window & { ethereum?: unknown }).ethereum;
    if (!ethereum) {
      setStatus("No injected wallet found. Stay in demo mode or install a browser wallet.");
      return;
    }
    const provider = new BrowserProvider(ethereum as never);
    const accounts = await provider.send("eth_requestAccounts", []);
    setAccount(accounts[0]);
    setMode("chain");
    setStatus(`Wallet connected: ${accounts[0]}`);
  }

  async function spin() {
    if (busy) return;
    if (lineBet <= 0n) {
      setStatus("Enter a valid line bet.");
      return;
    }
    setBusy(true);
    setVerifyReport("");
    try {
      if (mode === "demo") {
        const played = playDemoSpin(session, clientSeed, lines, lineBet);
        setSession(played.session);
        setLastDemo(played.record);
        setLastEval(played.record.evaluation);
        setWindowGrid(played.record.evaluation.window);
        setHistory((prev) => [
          {
            id: `demo-${played.record.requestId}`,
            mode: "demo",
            payout: played.record.evaluation.payout,
            stake,
            stops: played.record.evaluation.stops,
            detail: `nonce ${played.record.nonce} · stops ${played.record.evaluation.stops.join(",")}`,
          },
          ...prev,
        ]);
        setStatus(
          played.record.evaluation.payout > 0n
            ? `Win ${formatEther(played.record.evaluation.payout)} ETH`
            : "No win on this spin.",
        );
      } else {
        await spinOnChain();
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  async function spinOnChain() {
    const slotAddress = import.meta.env.VITE_SLOT_MACHINE_ADDRESS;
    const oracleAddress = import.meta.env.VITE_RANDOM_ORACLE_ADDRESS;
    if (!slotAddress || !oracleAddress) {
      throw new Error("Set VITE_SLOT_MACHINE_ADDRESS and VITE_RANDOM_ORACLE_ADDRESS after deployment.");
    }
    const ethereum = (window as Window & { ethereum?: unknown }).ethereum;
    if (!ethereum) throw new Error("Wallet required for on-chain play.");
    const provider = new BrowserProvider(ethereum as never);
    const signer = await provider.getSigner();
    const slots = new Contract(slotAddress, SLOT_MACHINE_ABI, signer);
    const oracle = new Contract(oracleAddress, RANDOM_ORACLE_ABI, provider);

    const tx = await slots.placeBet(clientSeed, lines, lineBet, { value: stake });
    setStatus(`Bet submitted: ${tx.hash}. Waiting for the random oracle…`);
    const receipt = await tx.wait();
    const placed = receipt.logs
      .map((log: { topics: string[]; data: string }) => {
        try {
          return slots.interface.parseLog(log);
        } catch {
          return null;
        }
      })
      .find((event: { name: string } | null) => event?.name === "SpinPlaced");
    if (!placed) throw new Error("SpinPlaced event not found.");

    const spinId = placed.args.spinId as bigint;
    const settled = await waitForSettlement(slots, spinId);
    const evaluation = evaluateSpin(hexToBytes(settled.randomWord), lines, lineBet, keccak256);
    setLastEval(evaluation);
    setWindowGrid(evaluation.window);
    setLastDemo(null);
    setHistory((prev) => [
      {
        id: `chain-${spinId.toString()}`,
        mode: "chain",
        payout: settled.payout,
        stake,
        stops: evaluation.stops,
        detail: `spin ${spinId.toString()} · request ${placed.args.requestId.toString()}`,
      },
      ...prev,
    ]);
    const commitment = await oracle.commitment();
    setStatus(
      `Settled. Payout ${formatEther(settled.payout)} ETH. Current commitment ${shortHex(commitment)}. Claim credits when ready.`,
    );
  }

  async function waitForSettlement(slots: Contract, spinId: bigint) {
    for (let i = 0; i < 60; i++) {
      const spin = await slots.spins(spinId);
      if (Number(spin.status) === 2) {
        return { randomWord: spin.randomWord as string, payout: spin.payout as bigint };
      }
      if (Number(spin.status) === 3) {
        throw new Error("Spin was refunded after the reveal timeout.");
      }
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
    throw new Error("Timed out waiting for oracle fulfillment. You can refund after one hour.");
  }

  async function claim() {
    const slotAddress = import.meta.env.VITE_SLOT_MACHINE_ADDRESS;
    const ethereum = (window as Window & { ethereum?: unknown }).ethereum;
    if (!slotAddress || !ethereum) return;
    const provider = new BrowserProvider(ethereum as never);
    const signer = await provider.getSigner();
    const slots = new Contract(slotAddress, SLOT_MACHINE_ABI, signer);
    const tx = await slots.claim();
    await tx.wait();
    setStatus("Credits claimed.");
  }

  function verifyLast() {
    if (!lastDemo) {
      setVerifyReport("On-chain verification needs the revealed preimage from the oracle fulfillment event.");
      return;
    }
    const result = verifySpin(
      {
        previousCommitment: lastDemo.previousCommitment,
        preimage: lastDemo.preimage,
        clientSeed: lastDemo.clientSeed,
        player: session.player,
        nonce: lastDemo.nonce,
        requestId: lastDemo.requestId,
        lines: lastDemo.lines,
        lineBet: lastDemo.lineBet,
        expectedRandomWord: lastDemo.randomWord,
        expectedPayout: lastDemo.evaluation.payout,
        expectedStops: lastDemo.evaluation.stops,
      },
      keccak256,
    );
    setVerifyReport(
      result.ok
        ? `Verified. Commitment opened, random word ${shortHex(result.randomWord)}, payout ${formatEther(result.evaluation.payout)} ETH.`
        : "Verification failed. The published inputs do not reproduce this spin.",
    );
  }

  return (
    <div className="page">
      <header className="topbar">
        <div>
          <p className="eyebrow">EVM · Keccak-256 random oracle</p>
          <h1>Oracle Reels</h1>
        </div>
        <div className="top-actions">
          <button className={mode === "demo" ? "chip active" : "chip"} onClick={() => setMode("demo")}>
            Demo
          </button>
          <button className={mode === "chain" ? "chip active" : "chip"} onClick={() => setMode("chain")}>
            On-chain
          </button>
          <button className="ghost" onClick={connectWallet}>
            {account ? shortHex(account) : "Connect wallet"}
          </button>
        </div>
      </header>

      <main className="layout">
        <section className="machine card">
          <div className="machine-head">
            <div>
              <h2>5×3 · 20 lines</h2>
              <p>Wild substitutes. Scatter pays anywhere.</p>
            </div>
            <div className="rtp">
              <span>RTP {TARGET_RTP_PERCENT}%</span>
              <span>Hit rate {TARGET_HIT_RATE_PERCENT}%</span>
            </div>
          </div>

          <div className="reels">
            {windowGrid.map((reel, reelIndex) => (
              <div className="reel" key={reelIndex}>
                {reel.map((symbol, row) => (
                  <div className={`cell sym-${SYMBOL_META[symbol].key}`} key={`${reelIndex}-${row}`}>
                    <span>{SYMBOL_META[symbol].short}</span>
                    <small>{SYMBOL_META[symbol].label}</small>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div className="controls">
            <label>
              Lines
              <input
                type="number"
                min={1}
                max={LINES}
                value={lines}
                onChange={(event) => setLines(Math.min(LINES, Math.max(1, Number(event.target.value) || 1)))}
              />
            </label>
            <label>
              Line bet (ETH)
              <input value={lineBetEth} onChange={(event) => setLineBetEth(event.target.value)} />
            </label>
            <label className="grow">
              Client seed
              <div className="seed-row">
                <input value={clientSeed} onChange={(event) => setClientSeed(event.target.value)} />
                <button className="ghost" onClick={() => setClientSeed(randomSeed())}>
                  New
                </button>
              </div>
            </label>
          </div>

          <div className="spin-row">
            <div>
              <small>Stake</small>
              <strong>{formatEther(stake)} ETH</strong>
            </div>
            <button className="spin" disabled={busy} onClick={spin}>
              {busy ? "Spinning…" : "Spin"}
            </button>
            {mode === "chain" && (
              <button className="ghost" onClick={claim}>
                Claim
              </button>
            )}
          </div>
          <p className="status">{status}</p>
        </section>

        <aside className="side">
          <section className="card">
            <h2>Fairness</h2>
            <dl className="kv">
              <div>
                <dt>Mode</dt>
                <dd>{mode === "demo" ? "Local hash chain" : "On-chain oracle"}</dd>
              </div>
              <div>
                <dt>Commitment</dt>
                <dd>{mode === "demo" ? shortHex(currentCommitment(session)) : "Read from RandomOracle"}</dd>
              </div>
              <div>
                <dt>Nonce</dt>
                <dd>{mode === "demo" ? session.nonce : "Per-player on-chain nonce"}</dd>
              </div>
              <div>
                <dt>Last payout</dt>
                <dd>{lastEval ? `${formatEther(lastEval.payout)} ETH` : "—"}</dd>
              </div>
            </dl>
            <button className="ghost full" onClick={verifyLast}>
              Verify last demo spin
            </button>
            {verifyReport && <p className="status">{verifyReport}</p>}
            <ol className="steps">
              <li>House publishes keccak256(next preimage).</li>
              <li>Player supplies a client seed and places the bet.</li>
              <li>Oracle reveals the preimage; anyone recomputes the reels.</li>
            </ol>
          </section>

          <section className="card">
            <h2>Paytable</h2>
            <table>
              <thead>
                <tr>
                  <th>Symbol</th>
                  <th>3</th>
                  <th>4</th>
                  <th>5</th>
                </tr>
              </thead>
              <tbody>
                {Object.values(SYMBOL_META)
                  .filter((symbol) => symbol.id !== 8)
                  .map((symbol) => (
                    <tr key={symbol.id}>
                      <td>{symbol.label}</td>
                      <td>{LINE_PAY[symbol.id][3]}×</td>
                      <td>{LINE_PAY[symbol.id][4]}×</td>
                      <td>{LINE_PAY[symbol.id][5]}×</td>
                    </tr>
                  ))}
                <tr>
                  <td>Cherry ×2</td>
                  <td colSpan={3}>2× line bet</td>
                </tr>
                <tr>
                  <td>Scatter 3 / 4 / 5</td>
                  <td colSpan={3}>2× / 10× / 50× total bet</td>
                </tr>
              </tbody>
            </table>
            <p className="fine">{PAYLINES.length} fixed paylines. Pays left to right.</p>
          </section>
        </aside>
      </main>

      <section className="card history">
        <h2>History</h2>
        {history.length === 0 ? (
          <p className="fine">No spins yet.</p>
        ) : (
          <ul>
            {history.map((item) => (
              <li key={item.id}>
                <span>{item.mode}</span>
                <span>{item.detail}</span>
                <strong>
                  {formatEther(item.payout)} / {formatEther(item.stake)} ETH
                </strong>
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer>
        18+ only. Demo credits have no cash value. Gambling can be addictive — set limits and stop if it stops
        being entertainment. This software is provided for lawful deployments in jurisdictions where skill or
        chance games are permitted.
      </footer>
    </div>
  );
}
