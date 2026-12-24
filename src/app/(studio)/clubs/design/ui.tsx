/* The small pieces the designer is built from, and its look. */
import { useEffect, useRef, useState } from "react";
import { ChevronDown, ImagePlus } from "lucide-react";
import { drawSwatch, drawThumb, inkOn, type PatternId, type Picture } from "./sock-art";
import { colourName, SWATCHES } from "./styles";

export const GREEN = "#2E8B28";

export function Line({ left, right }: { left: string; right: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 14 }}>
      <span>{left}</span>
      <strong style={{ color: "#fff", textAlign: "right" }}>{right}</strong>
    </div>
  );
}

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (on: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="sd-check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {children}
    </label>
  );
}

/** A row of choices where one is on. */
export function Choices<T extends string | number>({ label, options, value, onChange }: { label: string; options: ReadonlyArray<{ id: T; label: string }>; value: T | ""; onChange: (v: T) => void }) {
  return (
    <div className="sd-choices" role="group" aria-label={label}>
      {options.map((o) => <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>{o.label}</button>)}
    </div>
  );
}

export type OnFiles = (files: File[], at: { x: number; y: number }) => void;

/** Somewhere to drop pictures. It lights up while one is held over it. */
export function DropArea({ className, onFiles, children }: { className?: string; onFiles: OnFiles; children: React.ReactNode }) {
  const [over, setOver] = useState(false);
  return (
    <div
      className={className}
      style={over ? { outline: `3px dashed ${GREEN}`, outlineOffset: -6 } : undefined}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        onFiles([...e.dataTransfer.files], { x: e.clientX, y: e.clientY });
      }}
    >
      {children}
    </div>
  );
}

export function DropButton({ title, note, onClick, onFiles }: { title: string; note: string; onClick: () => void; onFiles: OnFiles }) {
  return (
    <DropArea onFiles={onFiles}>
      <button type="button" className="sd-drop" onClick={onClick}>
        <ImagePlus size={24} style={{ color: "#6fdc6a" }} />
        <strong>{title}</strong>
        <span>{note}</span>
      </button>
    </DropArea>
  );
}

/**
  One colour to choose. It shows what is picked now, and opens the full range underneath.
  An empty value means the parts are different colours. Pass open to control it from outside.
*/
export function Colour({ label, value, onChange, open, onOpen }: { label: string; value: string; onChange: (v: string) => void; open?: boolean; onOpen?: (on: boolean) => void }) {
  const [mine, setMine] = useState(false);
  const shown = open ?? mine;
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) row.current?.scrollIntoView({ block: "nearest" }); }, [open]);
  return (
    <div ref={row} className="sd-colour" data-open={shown}>
      <button type="button" aria-expanded={shown} onClick={() => (onOpen ?? setMine)(!shown)}>
        <i style={{ background: value || "conic-gradient(#dc2626, #facc15, #2e8b28, #2563eb, #dc2626)" }} />
        <strong>{label}</strong>
        <span>{value ? colourName(value) : "Mixed"}</span>
        <ChevronDown size={17} aria-hidden="true" />
      </button>
      {shown && (
        <div className="sd-dots">
          {SWATCHES.map(([c, name]) => (
            <button key={c} type="button" title={name} aria-label={`${label}: ${name}`} aria-pressed={value.toLowerCase() === c} onClick={() => onChange(c)} style={{ background: c }} />
          ))}
          <label className="sd-any">
            <input type="color" aria-label={`${label}: pick any colour`} value={value || "#ffffff"} onChange={(e) => onChange(e.target.value)} />
            Match an exact club colour
          </label>
        </div>
      )}
    </div>
  );
}

export function Swatch({ pattern, sole, grip }: { pattern: PatternId; sole: string; grip: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawSwatch(ref.current, pattern, sole, grip);
  }, [pattern, sole, grip]);
  return <canvas ref={ref} width={210} height={132} aria-hidden="true" className="sd-pic" />;
}

/** The artwork on the colour of the sock, or on grey when it would not show up. */
export function Thumb({ picture, back }: { picture: Picture; back: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { art, ink } = picture;
  const shown = ink && inkOn(ink) === inkOn(back) ? "#8b9a91" : back;
  useEffect(() => {
    if (ref.current) drawThumb(ref.current, { art, ink }, shown);
  }, [art, ink, shown]);
  return <canvas ref={ref} width={180} height={120} aria-hidden="true" className="sd-pic" />;
}

export function Slider({ label, min, max, step, value, show, onChange }: { label: string; min: number; max: number; step: number; value: number; show?: string; onChange: (v: number) => void }) {
  return (
    <label className="sd-slider">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} />
      <output>{show}</output>
    </label>
  );
}

/** Fine tuning most people never need, tucked away. */
export function More({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="sd-more">
      <summary>{title} <ChevronDown size={17} aria-hidden="true" /></summary>
      <div className="sd-stack">{children}</div>
    </details>
  );
}

/** Only for the full screen page, so the page itself never scrolls. */
export const pageCss = "html, body { overflow: hidden; background: #06150c; }";

export const css = `
.sd-app { height: 100vh; height: 100dvh; display: grid; grid-template: 60px minmax(0, 1fr) / minmax(0, 1fr) 88px 440px; grid-template-areas: "top top top" "stage rail panel"; background: #06150c; color: #fff; }
.sd-app button { font-family: inherit; }
.sd-top { grid-area: top; display: flex; align-items: center; gap: 16px; padding: 0 18px; border-bottom: 1px solid rgba(255,255,255,0.09); }
.sd-top a { display: flex; align-items: center; gap: 8px; height: 40px; color: rgba(255,255,255,0.8); font-size: 14px; font-weight: 600; text-decoration: none; }
.sd-top :is(h1, h2) { flex: 1; min-width: 0; font-size: 19px; line-height: 1.2; font-weight: 800; color: #fff; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.sd-stage { grid-area: stage; position: relative; min-width: 0; overflow: hidden; background: radial-gradient(ellipse at 50% 44%, #234a30 0%, #11291a 62%, #0b1d12 100%); }
.sd-host { position: absolute; inset: 0; padding: 30px 0 92px; }
.sd-bar { position: absolute; display: flex; gap: 4px; padding: 4px; border-radius: 12px; background: rgba(6,21,12,0.78); border: 1px solid rgba(255,255,255,0.12); }
.sd-bar button { display: flex; align-items: center; justify-content: center; gap: 7px; min-width: 40px; height: 38px; padding: 0 10px; border: none; border-radius: 8px; cursor: pointer; background: transparent; color: #fff; font-size: 13px; font-weight: 600; }
.sd-bar button:hover:not(:disabled) { background: rgba(255,255,255,0.1); }
.sd-bar button:disabled { opacity: 0.35; cursor: default; }
.sd-bar button[aria-pressed=true] { background: ${GREEN}; }
.sd-edit { top: 14px; left: 14px; }
.sd-zoom { top: 14px; right: 14px; }
.sd-views { bottom: 14px; left: 50%; transform: translateX(-50%); }
.sd-views button { min-width: 58px; }
.sd-hint { position: absolute; left: 0; right: 0; bottom: 70px; text-align: center; color: rgba(255,255,255,0.72); font-size: 13px; pointer-events: none; }
.sd-back { position: absolute; left: 50%; top: 66px; transform: translateX(-50%); display: flex; align-items: center; gap: 12px; padding: 8px 8px 8px 14px; border-radius: 10px; background: #fff; color: #14201a; font-size: 14px; font-weight: 600; white-space: nowrap; }
.sd-back button { height: 32px; padding: 0 12px; border: none; border-radius: 7px; background: #e6ece8; color: #14201a; font-size: 13px; font-weight: 700; cursor: pointer; }

.sd-rail { grid-area: rail; display: flex; flex-direction: column; gap: 4px; padding: 12px 8px; background: #081a0f; border-left: 1px solid rgba(255,255,255,0.09); }
.sd-rail button { display: grid; justify-items: center; align-content: center; gap: 6px; height: 72px; border: none; border-radius: 12px; cursor: pointer; background: transparent; color: rgba(255,255,255,0.72); font-size: 12.5px; font-weight: 600; }
.sd-rail button:hover { background: rgba(255,255,255,0.06); }
.sd-rail button[aria-current=step] { background: ${GREEN}; color: #fff; }

.sd-panel { grid-area: panel; min-height: 0; display: flex; flex-direction: column; background: #0a1f12; border-left: 1px solid rgba(255,255,255,0.09); }
.sd-scroll { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 20px 20px 28px; }
.sd-scroll h2 { font-size: 21px; line-height: 1.2; font-weight: 800; color: #fff; }
.sd-scroll h3 { font-size: 15px; font-weight: 700; color: #fff; margin: 24px 0 10px; }
.sd-lead { margin: 5px 0 16px; color: rgba(255,255,255,0.7); font-size: 14px; line-height: 1.5; }
.sd-foot { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 10px; padding: 11px 14px; border-top: 1px solid rgba(255,255,255,0.09); background: #081a0f; }
.sd-foot p { text-align: center; font-size: 13px; line-height: 1.3; font-weight: 600; color: #fff; }

.sd-stack { display: grid; gap: 14px; }
.sd-note { color: rgba(255,255,255,0.7); font-size: 13.5px; line-height: 1.5; }
.sd-error { color: #fca5a5; font-size: 14px; line-height: 1.45; margin-top: 10px; }
.sd-total { color: #86e781; font-weight: 700; font-size: 15px; margin-top: 12px; }
.sd-choices { display: flex; flex-wrap: wrap; gap: 6px; }
.sd-choices button { flex: 1 1 auto; min-width: 40px; height: 42px; padding: 0 11px; border-radius: 9px; cursor: pointer; font-weight: 600; font-size: 13.5px; color: #fff; background: rgba(255,255,255,0.05); border: 2px solid transparent; }
.sd-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.sd-cards button { text-align: left; padding: 11px 12px; border-radius: 10px; cursor: pointer; color: #fff; background: rgba(255,255,255,0.05); border: 2px solid transparent; }
.sd-cards strong { display: block; font-size: 14px; margin-bottom: 3px; }
.sd-cards span { display: block; font-size: 12.5px; line-height: 1.45; color: rgba(255,255,255,0.7); }

.sd-tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.sd-tile { min-width: 0; width: 100%; cursor: pointer; border-radius: 10px; padding: 6px 5px 8px; border: 2px solid transparent; background: rgba(255,255,255,0.05); color: #fff; font-size: 12.5px; font-weight: 600; line-height: 1.25; }
.sd-tile:hover, .sd-choices button:hover, .sd-cards button:hover { background: rgba(255,255,255,0.1); }
.sd-tile > span { display: block; margin-top: 6px; overflow: hidden; text-overflow: ellipsis; }
.sd-tile[aria-pressed=true], .sd-choices button[aria-pressed=true], .sd-cards button[aria-pressed=true] { border-color: #55c24e; background: rgba(46,139,40,0.28); }
.sd-tile img { display: block; width: 100%; height: auto; border-radius: 7px; background: radial-gradient(ellipse at 50% 42%, #2f5b3c 0%, #1a3825 75%); }
.sd-tile[aria-busy=true] img { opacity: 0.5; }
.sd-flat { display: grid; place-items: center; min-height: 84px; padding: 4px 6px; }
.sd-pic { display: block; width: 100%; height: auto; border-radius: 7px; }
.sd-names .sd-tile > span { white-space: nowrap; }

.sd-colours { display: grid; gap: 6px; }
.sd-colour { border-radius: 10px; background: rgba(255,255,255,0.05); }
.sd-colour > button { display: flex; align-items: center; gap: 12px; width: 100%; height: 52px; padding: 0 12px; border: none; border-radius: 10px; background: transparent; color: #fff; cursor: pointer; text-align: left; font-size: 14.5px; }
.sd-colour > button:hover { background: rgba(255,255,255,0.06); }
.sd-colour i { width: 30px; height: 30px; flex-shrink: 0; border-radius: 50%; border: 1px solid rgba(255,255,255,0.45); }
.sd-colour strong { flex: 1; font-weight: 600; white-space: nowrap; }
.sd-colour span { white-space: nowrap; color: rgba(255,255,255,0.7); font-size: 13.5px; }
.sd-colour svg { transition: transform 0.18s; }
.sd-colour[data-open=true] svg { transform: rotate(180deg); }
.sd-club { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; align-items: start; }
.sd-club .sd-colour[data-open=true] { grid-column: 1 / -1; }
.sd-club .sd-colour > button { padding: 0 10px; gap: 10px; }
.sd-dots { display: grid; grid-template-columns: repeat(auto-fill, minmax(38px, 1fr)); gap: 9px; padding: 6px 12px 14px; }
.sd-dots button { width: 38px; height: 38px; border-radius: 50%; border: 1px solid rgba(255,255,255,0.4); cursor: pointer; }
.sd-dots button[aria-pressed=true] { box-shadow: 0 0 0 3px #11271a, 0 0 0 5px #fff; }
.sd-any { grid-column: 1 / -1; display: flex; align-items: center; gap: 10px; margin-top: 3px; color: #fff; font-size: 13.5px; font-weight: 600; cursor: pointer; }
.sd-any input { width: 44px; height: 32px; border: none; background: transparent; cursor: pointer; }

.sd-slider { display: grid; grid-template-columns: 104px minmax(0, 1fr) 52px; align-items: center; gap: 10px; color: #fff; font-size: 13.5px; font-weight: 600; }
.sd-slider input { width: 100%; height: 30px; accent-color: #55c24e; }
.sd-slider output { text-align: right; color: rgba(255,255,255,0.7); font-weight: 500; }
.sd-more { border-top: 1px solid rgba(255,255,255,0.1); margin-top: 18px; }
.sd-more summary { display: flex; align-items: center; justify-content: space-between; height: 50px; cursor: pointer; list-style: none; font-size: 14.5px; font-weight: 600; color: #fff; }
.sd-more summary::-webkit-details-marker { display: none; }
.sd-more svg { transition: transform 0.18s; }
.sd-more[open] summary svg { transform: rotate(180deg); }
.sd-check { display: flex; align-items: center; gap: 10px; min-height: 28px; color: #fff; font-weight: 600; font-size: 14px; cursor: pointer; }
.sd-check input { width: 19px; height: 19px; flex-shrink: 0; accent-color: ${GREEN}; }
.sd-drop { width: 100%; display: grid; justify-items: center; gap: 4px; border: 2px dashed rgba(255,255,255,0.28); border-radius: 12px; padding: 16px 14px; text-align: center; cursor: pointer; background: transparent; color: rgba(255,255,255,0.7); font-size: 13px; line-height: 1.4; }
.sd-drop:hover { border-color: #55c24e; }
.sd-drop strong { color: #fff; font-size: 15px; }
.sd-blank { width: 100%; margin-top: 8px; }
.sd-own { margin-top: 22px; padding: 14px; border-radius: 12px; background: rgba(46,139,40,0.16); }
.sd-own h3 { margin: 0; }
.sd-price { flex-shrink: 0; padding: 5px 10px; border-radius: 99px; background: ${GREEN}; color: #fff; font-weight: 700; font-size: 13px; }
.sd-moq { padding: 12px 14px; border-radius: 10px; background: #f4c430; color: #1d1a08; font-size: 14px; line-height: 1.5; margin: 14px 0 6px; }
.sd-qty { display: flex; align-items: center; gap: 10px; padding: 12px 0; border-bottom: 1px solid rgba(255,255,255,0.1); }
.sd-qty > span { flex: 1; font-size: 13px; color: rgba(255,255,255,0.7); }
.sd-qty strong { display: block; color: #fff; font-size: 16px; }
.sd-step { display: flex; border-radius: 9px; border: 1px solid rgba(255,255,255,0.24); overflow: hidden; background: #06150c; }
.sd-step button { width: 44px; height: 46px; display: grid; place-items: center; border: none; background: transparent; color: #fff; cursor: pointer; }
.sd-step button:hover { background: rgba(255,255,255,0.1); }
.sd-step input { width: 66px; height: 46px; border: none; border-inline: 1px solid rgba(255,255,255,0.16); background: transparent; color: #fff; text-align: center; font-size: 16px; font-weight: 600; }
.sd-order { display: grid; gap: 9px; padding: 14px; border-radius: 10px; background: #06150c; font-size: 14px; line-height: 1.45; color: rgba(255,255,255,0.72); }
.sd-input { width: 100%; min-width: 0; height: 46px; border-radius: 9px; border: 1px solid rgba(255,255,255,0.24); background: #06150c; color: #fff; padding: 0 12px; font-size: 16px; }
.sd-app input::placeholder { color: rgba(255,255,255,0.55); }
.sd-btn { height: 42px; padding: 0 15px; border-radius: 9px; cursor: pointer; background: rgba(255,255,255,0.08); color: #fff; border: none; font-weight: 600; font-size: 14px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; white-space: nowrap; }
.sd-btn:hover:not(:disabled) { background: rgba(255,255,255,0.16); }
.sd-btn:disabled { opacity: 0.45; cursor: default; }
.sd-main, .sd-main:hover:not(:disabled) { background: ${GREEN}; font-weight: 700; }
.sd-main:hover:not(:disabled) { filter: brightness(1.12); }
.sd-app :is(button, input, a, summary):focus-visible { outline: 2px solid #86e781; outline-offset: 2px; }

@media (max-width: 1180px) and (min-width: 861px), (max-width: 860px) and (min-width: 601px) and (orientation: landscape) {
  .sd-app { grid-template-columns: minmax(0, 1fr) 76px 372px; }
  .sd-edit span, .sd-club .sd-colour span { display: none; }
  .sd-views button { min-width: 0; }
  .sd-host { padding-top: 58px; }
  .sd-foot { gap: 6px; }
  .sd-foot p { font-size: 12px; }
}
@media (min-width: 601px) and (max-height: 560px) {
  .sd-app { grid-template-rows: 46px minmax(0, 1fr); grid-template-columns: minmax(0, 1fr) 64px minmax(300px, 40%); }
  .sd-hint { display: none !important; }
  .sd-host { padding: 8px 0 52px; }
  .sd-edit, .sd-zoom { top: 6px; padding: 2px; }
  .sd-zoom .sd-pinch { display: none; }
  .sd-views { bottom: 6px; padding: 2px; }
  .sd-bar button { height: 34px; min-width: 34px; padding: 0 8px; }
  .sd-top .sd-btn, .sd-foot .sd-btn { height: 34px; }
  .sd-rail { gap: 2px; padding: 4px; }
  .sd-rail button { flex: 1; min-height: 0; height: auto; gap: 2px; font-size: 11px; border-radius: 8px; }
  .sd-rail svg { width: 17px; height: 17px; }
  .sd-scroll { padding: 12px 14px 18px; }
  .sd-foot { padding: 5px 10px; }
}
@media (max-width: 600px), (max-width: 860px) and (orientation: portrait) {
  .sd-app { grid-template: 50px minmax(190px, 40%) 58px minmax(0, 1fr) / minmax(0, 1fr); grid-template-areas: "top" "stage" "rail" "panel"; }
  .sd-app[data-step=order] { grid-template-rows: 50px minmax(120px, 23%) 58px minmax(0, 1fr); }
  .sd-top { gap: 8px; padding: 0 10px; }
  .sd-top a span { display: none; }
  .sd-top a { width: 34px; justify-content: center; }
  .sd-top :is(h1, h2) { font-size: 16px; line-height: 1.12; text-align: left; white-space: normal; }
  .sd-top .sd-btn { height: 36px; padding: 0 12px; }
  .sd-host { padding: 6px 0 46px; }
  .sd-bar { padding: 3px; border-radius: 10px; }
  .sd-bar button { min-width: 36px; height: 34px; padding: 0 8px; font-size: 12.5px; }
  .sd-edit, .sd-zoom { top: 6px; gap: 0; }
  .sd-edit { left: 6px; }
  .sd-zoom { right: 6px; }
  .sd-zoom .sd-pinch { display: none; }
  .sd-edit span, .sd-hint { display: none; }
  .sd-views { bottom: 6px; }
  .sd-views button { min-width: 0; padding: 0 10px; }
  .sd-app[data-step=order] :is(.sd-edit, .sd-zoom, .sd-views) { display: none; }
  .sd-app[data-step=order] .sd-host { padding: 0; }
  .sd-back { top: auto; bottom: 48px; }
  .sd-rail { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 2px; padding: 4px; border: none; border-block: 1px solid rgba(255,255,255,0.09); }
  .sd-rail button { height: 49px; gap: 3px; border-radius: 9px; font-size: 11.5px; }
  .sd-rail svg { width: 18px; height: 18px; }
  .sd-panel { border: none; }
  .sd-scroll { padding: 14px 14px 22px; }
  .sd-scroll h2 { font-size: 18px; }
  .sd-foot { padding: 8px 10px calc(8px + env(safe-area-inset-bottom)); }
}
@media (max-width: 420px) { .sd-club .sd-colour span { display: none; } }
@media (max-width: 350px) { .sd-views button { padding: 0 6px; } .sd-foot p { font-size: 12px; } .sd-top :is(h1, h2) { font-size: 14px; } }
/* inside the club page, on wider screens */
.sd-in { height: min(840px, calc(100vh - 92px)); min-height: 580px; border-radius: 20px; overflow: hidden; border: 1px solid rgba(255,255,255,0.14); }
.sd-in .sd-scroll { overscroll-behavior: auto; }
@media (prefers-reduced-motion: reduce) { .sd-app * { transition: none !important; } }
`;
