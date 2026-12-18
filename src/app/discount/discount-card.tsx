"use client";

import { useState } from "react";

const SITE = "https://nine2five.nz";

export default function DiscountCard({ code }: { code: string }) {
  const [msg, setMsg] = useState("");
  const say = (t: string) => {
    setMsg(t);
    setTimeout(() => setMsg(""), 2500);
  };
  const text = `Nine2Five player parents discount code: ${code}. Show it at the Nine2Five stall at the Global Youth Sevens, Dilworth School, Epsom.`;

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Nine2Five discount code", text, url: SITE });
      } catch {
        /* user closed the share sheet */
      }
    } else {
      window.location.href = `sms:?&body=${encodeURIComponent(text)}`;
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      say("Code copied");
    } catch {
      say("Press and hold the code to copy it");
    }
  }

  function download() {
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1080;
    const x = c.getContext("2d");
    if (!x) return;
    x.fillStyle = "#06150C";
    x.fillRect(0, 0, 1080, 1080);
    x.textAlign = "center";
    x.fillStyle = "#4fd04f";
    x.font = "800 64px Arial";
    x.fillText("PLAYER PARENTS DISCOUNT", 540, 230);
    x.fillStyle = "#fff";
    x.beginPath();
    x.roundRect(120, 330, 840, 320, 40);
    x.fill();
    x.fillStyle = "#0a5c1d";
    x.font = "700 38px Arial";
    x.fillText("YOUR CODE", 540, 410);
    x.fillStyle = "#06150C";
    x.font = "900 150px Arial";
    x.fillText(code, 540, 560);
    x.fillStyle = "#fff";
    x.font = "700 46px Arial";
    x.fillText("Show this at the Nine2Five stall", 540, 790);
    x.fillStyle = "#9fd29f";
    x.font = "600 36px Arial";
    x.fillText("NINE2FIVE", 540, 960);
    const a = document.createElement("a");
    a.download = "nine2five-discount-code.png";
    a.href = c.toDataURL("image/png");
    a.click();
    say("Saved to your downloads");
  }

  return (
    <div>
      <div className="bg-white rounded-3xl text-[#06150C]" style={{ padding: "24px 16px" }}>
        <p className="font-display font-bold text-xs tracking-[0.25em] text-[#0a5c1d]">YOUR CODE</p>
        <p className="font-display font-black text-5xl tracking-[0.08em] select-all" style={{ marginTop: 4 }}>{code}</p>
      </div>
      <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
        <button onClick={share} className="font-display font-extrabold text-lg rounded-2xl bg-[#2f9b2f] text-[#06150C]" style={{ padding: "16px 0" }}>
          Share code
        </button>
        <button onClick={download} className="font-display font-extrabold text-lg rounded-2xl border-2 border-[#2f9b2f] text-white" style={{ padding: "16px 0" }}>
          Download code
        </button>
        <button onClick={copy} className="font-display font-extrabold text-lg rounded-2xl border-2 border-[#2f9b2f] text-white" style={{ padding: "16px 0" }}>
          Copy code
        </button>
      </div>
      <p className="text-sm text-[#4fd04f]" style={{ height: 20, marginTop: 12 }}>{msg}</p>
    </div>
  );
}
