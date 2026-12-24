"use client";

import { useState } from "react";
import { clubPrice } from "@/lib/club-pricing";

const dollars = (n: number) => `$${n.toLocaleString("en-NZ")}`;

export default function FundraisingCalculator() {
  const [pairs, setPairs] = useState(100);
  const [sell, setSell] = useState(30);
  const cost = clubPrice(pairs);

  return (
    <div className="calc">
      <h3>What your club could make</h3>
      <label>
        <span>Pairs you order <strong>{pairs}</strong></span>
        <input type="range" min={50} max={300} step={10} value={pairs} onChange={(e) => setPairs(Number(e.target.value))} />
      </label>
      <label>
        <span>Price you sell at <strong>{dollars(sell)}</strong></span>
        <input type="range" min={20} max={45} step={1} value={sell} onChange={(e) => setSell(Number(e.target.value))} />
      </label>
      <dl>
        <div><dt>You pay us ({dollars(cost)} a pair)</dt><dd>{dollars(cost * pairs)}</dd></div>
        <div><dt>You sell them for</dt><dd>{dollars(sell * pairs)}</dd></div>
        <div className="calc-total" aria-live="polite"><dt>Your club makes</dt><dd>{dollars((sell - cost) * pairs)}</dd></div>
      </dl>
      <p>Before delivery and any extras.</p>
    </div>
  );
}
