import React, { useEffect, useRef, useState } from "react";
import {
  Anchor,
  ArrowRight,
  Bike,
  Compass,
  Flame,
  Gauge,
  Globe,
  MessageSquarePlus,
  Pause,
  Plane,
  Play,
  Rocket,
  Ship,
  Sparkles,
  TrainFront,
  Waves,
  Wind,
} from "lucide-react";

export interface CountryStation {
  id: string;
  country: string;
  city: string;
  code: string;
  x: number;
  languages: string;
  courtFocus: string;
}

export const GLOBAL_RAIL_STATIONS: CountryStation[] = [
  {
    id: "india",
    country: "India",
    city: "New Delhi",
    code: "IN",
    x: 120,
    languages: "Hindi, Marathi, Tamil, Telugu & English",
    courtFocus: "Supreme Court & High Courts · BSA §63",
  },
  {
    id: "uae",
    country: "United Arab Emirates",
    city: "Dubai",
    code: "AE",
    x: 380,
    languages: "Arabic & English",
    courtFocus: "DIFC Courts & Commercial Arbitration",
  },
  {
    id: "egypt",
    country: "Egypt",
    city: "Cairo",
    code: "EG",
    x: 640,
    languages: "Arabic, French & English",
    courtFocus: "MENA Treaties, Trade & Civil Code",
  },
  {
    id: "uk",
    country: "United Kingdom",
    city: "London",
    code: "UK",
    x: 900,
    languages: "English, Welsh & Common Law",
    courtFocus: "High Court of Justice & LCIA Filings",
  },
  {
    id: "switzerland",
    country: "Switzerland",
    city: "Zurich",
    code: "CH",
    x: 1160,
    languages: "German, French & Italian",
    courtFocus: "Banking Law, WIPO & International Arbitration",
  },
  {
    id: "italy",
    country: "Italy",
    city: "Venice",
    code: "IT",
    x: 1420,
    languages: "Italian, French & EU Law",
    courtFocus: "EU Maritime, Civil & Commercial Deeds",
  },
  {
    id: "singapore",
    country: "Singapore",
    city: "Singapore",
    code: "SG",
    x: 1680,
    languages: "English, Mandarin, Malay & Tamil",
    courtFocus: "SIAC Arbitration & APAC Corporate Law",
  },
  {
    id: "japan",
    country: "Japan",
    city: "Tokyo",
    code: "JP",
    x: 1940,
    languages: "Japanese & English",
    courtFocus: "IP Licensing, Corporate & Treaty Filings",
  },
  {
    id: "australia",
    country: "Australia",
    city: "Sydney",
    code: "AU",
    x: 2200,
    languages: "English & Commonwealth Law",
    courtFocus: "Federal Court, Immigration & Cross-Border Trade",
  },
  {
    id: "usa",
    country: "United States",
    city: "New York",
    code: "US",
    x: 2460,
    languages: "English, Spanish & Federal Law",
    courtFocus: "Federal Courts, M&A & USCIS Certified Filings",
  },
];

type RelayVehicleId =
  | "plane"
  | "carpet"
  | "train"
  | "balloon"
  | "boat"
  | "submarine"
  | "ship"
  | "cycle"
  | "rocket"
  | "broom";

interface RelayLeg {
  id: RelayVehicleId;
  label: string;
  shortLabel: string;
  fromIdx: number;
  toIdx: number;
  terrainNote: string;
  nextTransform: string;
  durationSec: number;
}

const RELAY_LEGS: RelayLeg[] = [
  {
    id: "plane",
    label: "Jet Airliner",
    shortLabel: "Plane",
    fromIdx: 0,
    toIdx: 1,
    terrainNote: "Runway takeoff from New Delhi & smooth landing in Dubai",
    nextTransform: "Touches down in Dubai and unfurls into a Flying Magic Carpet",
    durationSec: 4.3,
  },
  {
    id: "carpet",
    label: "Magic Carpet",
    shortLabel: "Carpet",
    fromIdx: 1,
    toIdx: 2,
    terrainNote: "Hovering over golden dunes from Dubai to the Pyramids of Cairo",
    nextTransform: "Glides into Cairo and shifts into a High-Speed Bullet Train",
    durationSec: 4.0,
  },
  {
    id: "train",
    label: "Bullet Train",
    shortLabel: "Train",
    fromIdx: 2,
    toIdx: 3,
    terrainNote: "Racing across the illuminated rail viaduct from Cairo to London",
    nextTransform: "Arrives in London and rises into an Alpine Hot Air Balloon",
    durationSec: 3.9,
  },
  {
    id: "balloon",
    label: "Hot Air Balloon",
    shortLabel: "Balloon",
    fromIdx: 3,
    toIdx: 4,
    terrainNote: "Drifting gently over snow-capped Swiss Alps into Zurich",
    nextTransform: "Descends in Zurich and transforms into a Venetian Sailboat",
    durationSec: 4.3,
  },
  {
    id: "boat",
    label: "Channel Sailboat",
    shortLabel: "Sailboat",
    fromIdx: 4,
    toIdx: 5,
    terrainNote: "Catching lagoon breezes across shimmering waters to Venice",
    nextTransform: "Enters Venice harbor and dives deep as a Legal Submarine",
    durationSec: 4.0,
  },
  {
    id: "submarine",
    label: "Deep-Sea Submarine",
    shortLabel: "Submarine",
    fromIdx: 5,
    toIdx: 6,
    terrainNote: "Submerging beneath the waves with live sonar to Singapore",
    nextTransform: "Resurfaces in Marina Bay and expands into an Ocean Liner Ship",
    durationSec: 4.4,
  },
  {
    id: "ship",
    label: "Ocean Liner Ship",
    shortLabel: "Ship",
    fromIdx: 6,
    toIdx: 7,
    terrainNote: "Sailing moonlit Pacific lanes from Singapore to Tokyo Bay",
    nextTransform: "Docks in Tokyo and shifts into an Express Courier Cycle",
    durationSec: 4.0,
  },
  {
    id: "cycle",
    label: "Courier Bicycle",
    shortLabel: "Cycle",
    fromIdx: 7,
    toIdx: 8,
    terrainNote: "Pedaling legal briefs across the harbour bridge to Sydney",
    nextTransform: "Ignites at Sydney Opera House as a Supersonic Space Rocket",
    durationSec: 4.1,
  },
  {
    id: "rocket",
    label: "Orbital Space Rocket",
    shortLabel: "Rocket",
    fromIdx: 8,
    toIdx: 9,
    terrainNote: "Stratospheric launch arcing across the stars into New York",
    nextTransform: "Lands in Manhattan and vaults skyward on a Magic Broom",
    durationSec: 4.2,
  },
  {
    id: "broom",
    label: "Enchanted Magic Broom",
    shortLabel: "Magic Broom",
    fromIdx: 9,
    toIdx: 0,
    terrainNote: "Sweeping high over all 10 world capitals back to New Delhi",
    nextTransform: "Returns to New Delhi and lifts off again as a Jet Airliner",
    durationSec: 6.4,
  },
];

const WORLD_WIDTH = 2580;
const FOLLOW_VIEW_WIDTH = 1160;
const TOTAL_LEGS = RELAY_LEGS.length;

interface CrossBorderTrainSceneProps {
  variant?: "hero" | "compact";
  originCountry?: string;
  destinationCountry?: string;
  onSelectStation?: (station: CountryStation) => void;
  onStartTranslation?: () => void;
  onOpenCaseDesk?: () => void;
}

function normalizeCountryMatch(station: CountryStation, countryName?: string): boolean {
  if (!countryName) return false;
  const target = countryName.toLowerCase();
  return (
    station.country.toLowerCase() === target ||
    station.city.toLowerCase() === target ||
    (target === "uae" && station.id === "uae") ||
    (target === "uk" && station.id === "uk") ||
    (target === "usa" && station.id === "usa")
  );
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function clampCameraX(centerX: number): number {
  return Math.max(0, Math.min(WORLD_WIDTH - FOLLOW_VIEW_WIDTH, centerX - FOLLOW_VIEW_WIDTH / 2));
}

function computeVehiclePose(legIdx: number, rawT: number): {
  x: number;
  y: number;
  angle: number;
  scale: number;
} {
  const t = Math.max(0, Math.min(1, rawT));
  const eased = easeInOutSine(t);

  let morphScale = 1;
  if (t < 0.08) {
    morphScale = 0.4 + (t / 0.08) * 0.6;
  } else if (t > 0.92) {
    morphScale = 0.4 + ((1 - t) / 0.08) * 0.6;
  }

  // Leg 0: Jet Airliner (India x=120 -> Dubai x=380) with runway roll, climb, cruise, and touchdown
  if (legIdx === 0) {
    if (t < 0.14) {
      const r = t / 0.14;
      const x = 120 + r * 32;
      const lift = r > 0.6 ? -((r - 0.6) / 0.4) * 18 : 0;
      return { x, y: 204, angle: lift, scale: morphScale };
    }
    if (t > 0.86) {
      const r = (t - 0.86) / 0.14;
      const x = 348 + r * 32;
      const flare = (1 - r) * 12;
      return { x, y: 204, angle: flare, scale: morphScale };
    }
    const airT = (t - 0.14) / 0.72;
    const ae = easeInOutSine(airT);
    const p0x = 152, p0y = 204;
    const p1x = 250, p1y = 54;
    const p2x = 348, p2y = 204;
    const u = 1 - ae;
    const x = u * u * p0x + 2 * u * ae * p1x + ae * ae * p2x;
    const y = u * u * p0y + 2 * u * ae * p1y + ae * ae * p2y;
    const dx = 2 * u * (p1x - p0x) + 2 * ae * (p2x - p1x);
    const dy = 2 * u * (p1y - p0y) + 2 * ae * (p2y - p1y);
    const rawAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
    return { x, y, angle: Math.max(-28, Math.min(24, rawAngle * 0.56)), scale: morphScale };
  }

  // Leg 1: Flying Magic Carpet (Dubai x=380 -> Cairo x=640) hovering over golden desert dunes
  if (legIdx === 1) {
    const x = 380 + eased * 260;
    const liftArc = Math.sin(eased * Math.PI) * 58;
    const hoverWave = Math.sin(t * Math.PI * 8) * 5;
    const y = 200 - liftArc + hoverWave;
    const angle = -Math.cos(eased * Math.PI) * 11 + Math.cos(t * Math.PI * 8) * 3.5;
    return { x, y, angle, scale: morphScale };
  }

  // Leg 2: High-Speed Bullet Train (Cairo x=640 -> London x=900) along steel viaduct
  if (legIdx === 2) {
    const x = 640 + eased * 260;
    return { x, y: 204, angle: 0, scale: morphScale };
  }

  // Leg 3: Alpine Hot Air Balloon (London x=900 -> Zurich x=1160) soaring above snow-capped Alps
  if (legIdx === 3) {
    const x = 900 + eased * 260;
    const climb = Math.sin(eased * Math.PI) * 98;
    const bob = Math.sin(t * Math.PI * 5) * 4;
    const y = 198 - climb + bob;
    const sway = Math.sin(t * Math.PI * 4) * 4.5;
    return { x, y, angle: sway, scale: morphScale };
  }

  // Leg 4: Channel Sailboat (Zurich x=1160 -> Venice x=1420) gliding across cerulean waters
  if (legIdx === 4) {
    const x = 1160 + eased * 260;
    const wave = Math.sin(t * Math.PI * 8);
    const y = 211 + wave * 2.5;
    const angle = Math.cos(t * Math.PI * 8) * 4.2;
    return { x, y, angle, scale: morphScale };
  }

  // Leg 5: Deep-Sea Submarine (Venice x=1420 -> Singapore x=1680) diving UNDERWATER & resurfacing!
  if (legIdx === 5) {
    const x = 1420 + eased * 260;
    const diveDepth = Math.sin(eased * Math.PI) * 38;
    const y = 210 + diveDepth;
    const pitch = Math.cos(eased * Math.PI) * 16;
    return { x, y, angle: pitch, scale: morphScale };
  }

  // Leg 6: Grand Ocean Liner Ship (Singapore x=1680 -> Tokyo x=1940) across deep Pacific swells
  if (legIdx === 6) {
    const x = 1680 + eased * 260;
    const swell = Math.sin(t * Math.PI * 6);
    const y = 210 + swell * 2.2;
    const angle = Math.cos(t * Math.PI * 6) * 2.2;
    return { x, y, angle, scale: morphScale };
  }

  // Leg 7: Courthouse Courier Bicycle (Tokyo x=1940 -> Sydney x=2200) across golden harbour bridge
  if (legIdx === 7) {
    const x = 1940 + eased * 260;
    const arch = Math.sin(eased * Math.PI) * 16;
    const pedalBounce = Math.abs(Math.sin(t * Math.PI * 16)) * 1.4;
    const y = 204 - arch - pedalBounce;
    const slopeAngle = -Math.cos(eased * Math.PI) * 7.5;
    return { x, y, angle: slopeAngle, scale: morphScale };
  }

  // Leg 8: Orbital Space Rocket (Sydney x=2200 -> New York x=2460) launching high through the stars!
  if (legIdx === 8) {
    const p0x = 2200, p0y = 202;
    const p1x = 2330, p1y = -18;
    const p2x = 2460, p2y = 202;
    const u = 1 - eased;
    const x = u * u * p0x + 2 * u * eased * p1x + eased * eased * p2x;
    const y = u * u * p0y + 2 * u * eased * p1y + eased * eased * p2y;
    const dx = 2 * u * (p1x - p0x) + 2 * eased * (p2x - p1x);
    const dy = 2 * u * (p1y - p0y) + 2 * eased * (p2y - p1y);
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    return { x, y, angle, scale: morphScale };
  }

  // Leg 9: Enchanted Magic Broom (New York x=2460 -> New Delhi x=120) sweeping across the whole starry world!
  const p0x = 2460, p0y = 196;
  const c1x = 1960, c1y = 22;
  const c2x = 620, c2y = 22;
  const p3x = 120, p3y = 196;
  const u = 1 - eased;
  const x =
    u * u * u * p0x +
    3 * u * u * eased * c1x +
    3 * u * eased * eased * c2x +
    eased * eased * eased * p3x;
  const baseY =
    u * u * u * p0y +
    3 * u * u * eased * c1y +
    3 * u * eased * eased * c2y +
    eased * eased * eased * p3y;
  const floatWave = Math.sin(t * Math.PI * 12) * 3.8;
  const y = baseY + floatWave;

  const dx =
    3 * u * u * (c1x - p0x) +
    6 * u * eased * (c2x - c1x) +
    3 * eased * eased * (p3x - c2x);
  const dy =
    3 * u * u * (c1y - p0y) +
    6 * u * eased * (c2y - c1y) +
    3 * eased * eased * (p3y - c2y);
  const rawAngle = (Math.atan2(-dy, -dx) * 180) / Math.PI;
  return { x, y, angle: Math.max(-24, Math.min(24, rawAngle * 0.55)), scale: morphScale };
}

function renderVehicleIcon(id: RelayVehicleId, className = "w-3.5 h-3.5") {
  switch (id) {
    case "plane":
      return <Plane className={className} />;
    case "carpet":
      return <Wind className={className} />;
    case "train":
      return <TrainFront className={className} />;
    case "balloon":
      return <Flame className={className} />;
    case "boat":
      return <Anchor className={className} />;
    case "submarine":
      return <Waves className={className} />;
    case "ship":
      return <Ship className={className} />;
    case "cycle":
      return <Bike className={className} />;
    case "rocket":
      return <Rocket className={className} />;
    case "broom":
      return <Sparkles className={className} />;
  }
}

export const CrossBorderTrainScene: React.FC<CrossBorderTrainSceneProps> = ({
  variant = "hero",
  originCountry,
  destinationCountry,
  onSelectStation,
  onStartTranslation,
  onOpenCaseDesk,
}) => {
  const [paused, setPaused] = useState(false);
  const [fastSpeed, setFastSpeed] = useState(false);
  const [worldOverview, setWorldOverview] = useState(false);
  const [selectedOriginIdx, setSelectedOriginIdx] = useState(0);
  const [selectedDestIdx, setSelectedDestIdx] = useState(3);

  const [progress, setProgress] = useState(0.28);
  const [cameraX, setCameraX] = useState(0);

  const progressRef = useRef(0.28);
  const cameraXRef = useRef(0);

  const originStation =
    GLOBAL_RAIL_STATIONS.find((s) => normalizeCountryMatch(s, originCountry)) ??
    GLOBAL_RAIL_STATIONS[selectedOriginIdx];
  const destStation =
    GLOBAL_RAIL_STATIONS.find((s) => normalizeCountryMatch(s, destinationCountry)) ??
    GLOBAL_RAIL_STATIONS[selectedDestIdx];

  const isCompact = variant === "compact";

  useEffect(() => {
    if (paused) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const currentLeg = Math.floor(progressRef.current) % TOTAL_LEGS;
      const baseLegSeconds = RELAY_LEGS[currentLeg].durationSec;
      const speedFactor = fastSpeed ? 2.0 : 1.0;
      const next = (progressRef.current + (dt * speedFactor) / baseLegSeconds) % TOTAL_LEGS;

      progressRef.current = next;
      const nextLeg = Math.floor(next) % TOTAL_LEGS;
      const nextPose = computeVehiclePose(nextLeg, next - Math.floor(next));
      const targetCam = clampCameraX(nextPose.x);
      // Smooth spring-damped cinematic tracking camera
      cameraXRef.current = cameraXRef.current + (targetCam - cameraXRef.current) * Math.min(1, dt * 4.5);

      setProgress(next);
      setCameraX(cameraXRef.current);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [paused, fastSpeed]);

  const activeLegIdx = Math.floor(progress) % TOTAL_LEGS;
  const legT = progress - Math.floor(progress);
  const activeLeg = RELAY_LEGS[activeLegIdx];
  const fromStation = GLOBAL_RAIL_STATIONS[activeLeg.fromIdx];
  const toStation = GLOBAL_RAIL_STATIONS[activeLeg.toIdx];

  const pose = computeVehiclePose(activeLegIdx, legT);

  const departMorphIntensity = legT < 0.14 ? 1 - legT / 0.14 : 0;
  const arriveMorphIntensity = legT > 0.86 ? (legT - 0.86) / 0.14 : 0;
  const wheelRotation = legT * 1260;
  const pulseOsc = (Math.sin(legT * Math.PI * 14) + 1) / 2;

  const handleJumpToLeg = (legIndex: number) => {
    const target = legIndex + 0.06;
    progressRef.current = target;
    const jumpPose = computeVehiclePose(legIndex, 0.06);
    const targetCam = clampCameraX(jumpPose.x);
    cameraXRef.current = targetCam;
    setProgress(target);
    setCameraX(targetCam);
  };

  const handleStationClick = (station: CountryStation, index: number) => {
    handleJumpToLeg(index);

    if (onSelectStation) {
      onSelectStation(station);
      return;
    }
    if (index === selectedDestIdx) return;
    if (index === selectedOriginIdx) {
      setSelectedDestIdx((index + 1) % GLOBAL_RAIL_STATIONS.length);
      return;
    }
    setSelectedOriginIdx(selectedDestIdx);
    setSelectedDestIdx(index);
  };

  const corridorMinX = Math.min(originStation.x, destStation.x);
  const corridorMaxX = Math.max(originStation.x, destStation.x);

  const activeViewBox = worldOverview
    ? isCompact
      ? `0 20 ${WORLD_WIDTH} 300`
      : `0 0 ${WORLD_WIDTH} 320`
    : isCompact
      ? `${cameraX.toFixed(1)} 20 ${FOLLOW_VIEW_WIDTH} 300`
      : `${cameraX.toFixed(1)} 0 ${FOLLOW_VIEW_WIDTH} 320`;

  return (
    <div
      className={`rounded-xl overflow-hidden border border-[#1B3563] bg-gradient-to-b from-[#051026] via-[#0B2149] to-[#06142C] text-white ${
        isCompact ? "" : "shadow-sm"
      }`}
    >
      {/* Top Header Strip */}
      <div className="px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold text-amber-300 tracking-wide">
            {isCompact
              ? "10-Country Cross-Border Legal Odyssey"
              : "10 Countries · 10 Transforming Modes — Air, Desert, Rail, Sky, Sea, Deep Ocean, Bridge, Space & Magic"}
          </p>
          <h3 className={`font-serif font-semibold text-white mt-0.5 ${isCompact ? "text-base" : "text-xl"}`}>
            {isCompact
              ? `${originStation.city}, ${originStation.country}  ⇄  ${destStation.city}, ${destStation.country}`
              : "Follow your legal filings across 10 world capitals as every border transforms the journey"}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-md bg-white/8 border border-white/12 text-xs">
            <span className="text-amber-300">{renderVehicleIcon(activeLeg.id, "w-3.5 h-3.5")}</span>
            <span className="font-semibold text-white">{activeLeg.label}</span>
            <span className="text-slate-400">·</span>
            <span className="font-mono text-[11px] text-slate-200 tabular-nums">
              {fromStation.code} → {toStation.code}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setWorldOverview((w) => !w)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-white/8 hover:bg-white/14 border border-white/15 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {worldOverview ? (
              <Compass className="w-3.5 h-3.5 text-amber-300" />
            ) : (
              <Globe className="w-3.5 h-3.5 text-amber-300" />
            )}
            {worldOverview ? "Follow Cam" : "All 10 Countries"}
          </button>

          <button
            type="button"
            onClick={() => setFastSpeed((f) => !f)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-white/8 hover:bg-white/14 border border-white/15 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Gauge className="w-3.5 h-3.5 text-amber-300" />
            {fastSpeed ? "2x Express" : "1x Cruise"}
          </button>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Resume world journey" : "Pause world journey"}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-white/8 hover:bg-white/14 border border-white/15 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            {paused ? "Resume" : "Pause"}
          </button>
        </div>
      </div>

      {/* Interactive 10-Mode Transport Switcher Strip */}
      <div className="px-4 sm:px-6 py-2.5 bg-[#071734]/95 border-b border-white/8 flex items-center gap-1.5 overflow-x-auto">
        {RELAY_LEGS.map((leg, idx) => {
          const isCurrent = idx === activeLegIdx;
          const originCode = GLOBAL_RAIL_STATIONS[leg.fromIdx].code;
          const destCode = GLOBAL_RAIL_STATIONS[leg.toIdx].code;
          return (
            <button
              key={leg.id}
              type="button"
              onClick={() => handleJumpToLeg(idx)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                isCurrent
                  ? "bg-amber-400 text-[#0B2149] font-semibold shadow-sm"
                  : "text-slate-300 hover:text-white hover:bg-white/10"
              }`}
            >
              {renderVehicleIcon(leg.id, "w-3.5 h-3.5")}
              <span>{leg.shortLabel}</span>
              <span
                className={`font-mono text-[10px] ${
                  isCurrent ? "text-[#0B2149]/80" : "text-slate-400"
                }`}
              >
                {originCode}→{destCode}
              </span>
            </button>
          );
        })}
      </div>

      {/* Panoramic 2580-Unit Living World SVG Stage with Cinematic Tracking Camera */}
      <div className="relative w-full overflow-hidden select-none">
        <svg
          viewBox={activeViewBox}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-auto block"
          role="img"
          aria-label="Animated 10-country cross-border legal journey transforming through Jet Airliner, Magic Carpet, Bullet Train, Hot Air Balloon, Sailboat, Deep-Sea Submarine, Ocean Liner Ship, Courier Bicycle, Orbital Space Rocket, and Enchanted Magic Broom"
        >
          <defs>
            {/* Multi-Timezone Living Sky Gradient across the 2580px Globe */}
            <linearGradient id="worldSkyHorizontal" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#132952" />
              <stop offset="16%" stopColor="#262A56" />
              <stop offset="28%" stopColor="#35254F" />
              <stop offset="44%" stopColor="#0C214A" />
              <stop offset="62%" stopColor="#081C3E" />
              <stop offset="78%" stopColor="#0B224B" />
              <stop offset="92%" stopColor="#07132E" />
              <stop offset="100%" stopColor="#050D22" />
            </linearGradient>
            <linearGradient id="skyVerticalShade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#040C1E" stopOpacity="0.72" />
              <stop offset="65%" stopColor="#0A1E42" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.14" />
            </linearGradient>
            <linearGradient id="goldAccent" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#D97706" />
              <stop offset="50%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
            <linearGradient id="ivoryBody" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#CBD5E1" />
            </linearGradient>
            <linearGradient id="desertDuneGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#92400E" />
              <stop offset="100%" stopColor="#451A03" />
            </linearGradient>
            <linearGradient id="channelWater" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#125184" />
              <stop offset="100%" stopColor="#082442" />
            </linearGradient>
            <linearGradient id="deepTrenchWater" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0E4473" />
              <stop offset="48%" stopColor="#082B52" />
              <stop offset="100%" stopColor="#04152B" />
            </linearGradient>
            <linearGradient id="pacificWater" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0D3B68" />
              <stop offset="100%" stopColor="#05172E" />
            </linearGradient>
            <linearGradient id="headlightGlow" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.68" />
              <stop offset="100%" stopColor="#FBBF24" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="rocketFlame" x1="1" y1="0" x2="0" y2="0">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="35%" stopColor="#FDE047" />
              <stop offset="72%" stopColor="#F97316" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="broomMagicGlow" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="carpetWeave" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#991B1B" />
              <stop offset="50%" stopColor="#B91C1C" />
              <stop offset="100%" stopColor="#7F1D1D" />
            </linearGradient>
            <clipPath id="fullWaterClip">
              <rect x="1160" y="206" width="780" height="62" />
            </clipPath>
          </defs>

          {/* Multi-Timezone World Sky Canvas */}
          <rect x="0" y="0" width={WORLD_WIDTH} height="316" fill="url(#worldSkyHorizontal)" />
          <rect x="0" y="0" width={WORLD_WIDTH} height="220" fill="url(#skyVerticalShade)" />

          {/* Celestial Bodies Across Time Zones */}
          {/* Warm Dawn Sun Halo near India/Dubai */}
          <circle cx="245" cy="172" r="44" fill="#F59E0B" opacity="0.1" />
          <circle cx="245" cy="172" r="22" fill="#FBBF24" opacity="0.16" />
          {/* Golden Crescent Moon above Giza Pyramids */}
          <g transform="translate(692, 48)">
            <circle cx="0" cy="0" r="11" fill="#FDE68A" opacity="0.82" />
            <circle cx="5" cy="-3" r="10" fill="#272049" />
          </g>
          {/* Full Pacific Moon reflecting over Singapore & Tokyo */}
          <circle cx="1810" cy="54" r="16" fill="#FEF3C7" opacity="0.18" />
          <circle cx="1810" cy="54" r="9.5" fill="#FEF3C7" opacity="0.72" />

          {/* Cartography Meridian & Latitude Grid */}
          <g stroke="rgba(255,255,255,0.045)" strokeWidth="1">
            <line x1="0" y1="74" x2={WORLD_WIDTH} y2="74" />
            <line x1="0" y1="140" x2={WORLD_WIDTH} y2="140" />
            {GLOBAL_RAIL_STATIONS.map((s) => (
              <line key={s.id} x1={s.x} y1="0" x2={s.x} y2="215" strokeDasharray="3 6" />
            ))}
          </g>

          {/* Twinkling Starfield across the Entire World */}
          <g className={`animate-legal-stars ${paused ? "relay-paused" : ""}`} fill="#FDE68A">
            {[
              [82, 28, 1.3], [210, 22, 1.5], [350, 38, 1.2], [510, 24, 1.6], [625, 34, 1.3],
              [785, 22, 1.5], [960, 32, 1.4], [1110, 20, 1.7], [1290, 38, 1.3], [1480, 26, 1.6],
              [1620, 34, 1.3], [1745, 20, 1.5], [1905, 36, 1.4], [2080, 24, 1.6], [2240, 34, 1.5],
              [2355, 20, 1.8], [2495, 32, 1.5], [2540, 48, 1.3],
            ].map(([sx, sy, sr], idx) => (
              <circle key={idx} cx={sx} cy={sy} r={sr} />
            ))}
          </g>

          {/* Parallax High-Altitude Drifting Clouds */}
          <g className={`animate-legal-clouds ${paused ? "relay-paused" : ""}`} fill="rgba(255,255,255,0.055)">
            {[80, 450, 860, 1260, 1660, 2060, 2380].map((cx, i) => (
              <g key={cx} transform={`translate(${cx}, ${42 + (i % 3) * 14})`}>
                <rect x="0" y="8" width="135" height="8" rx="4" />
                <rect x="30" y="0" width="76" height="8" rx="4" />
              </g>
            ))}
          </g>

          {/* Dashed Sky & Orbital Flight Corridors */}
          {/* Leg 0: Plane Flight Path */}
          <path
            d="M 152 204 Q 250 54 348 204"
            fill="none"
            stroke={activeLegIdx === 0 ? "#FBBF24" : "rgba(251,191,36,0.22)"}
            strokeWidth={activeLegIdx === 0 ? "2" : "1.2"}
            strokeDasharray="5 6"
          />
          {/* Leg 3: Alpine Balloon Flight Arc */}
          <path
            d="M 900 198 Q 1030 68 1160 198"
            fill="none"
            stroke={activeLegIdx === 3 ? "#FBBF24" : "rgba(251,191,36,0.18)"}
            strokeWidth={activeLegIdx === 3 ? "1.8" : "1.1"}
            strokeDasharray="4 7"
          />
          {/* Leg 8: Sub-Orbital Rocket Trajectory */}
          <path
            d="M 2200 202 Q 2330 -18 2460 202"
            fill="none"
            stroke={activeLegIdx === 8 ? "#FBBF24" : "rgba(251,191,36,0.22)"}
            strokeWidth={activeLegIdx === 8 ? "2" : "1.2"}
            strokeDasharray="5 6"
          />
          {/* Leg 9: Global Celestial Magic Broom Highway (USA -> India) */}
          <path
            d="M 2460 196 C 1960 22, 620 22, 120 196"
            fill="none"
            stroke={activeLegIdx === 9 ? "#FEF08A" : "rgba(253,230,138,0.16)"}
            strokeWidth={activeLegIdx === 9 ? "2.2" : "1.1"}
            strokeDasharray="3 9"
          />

          {/* ============================================================== */}
          {/* 10 ICONIC ARCHITECTURAL WORLD LANDMARKS                        */}
          {/* ============================================================== */}
          <g fill="#163A72" opacity="0.92">
            {/* 1. India — New Delhi (Supreme Court Dome + India Gate) */}
            <g transform="translate(70, 120)">
              <path d="M18 92 L18 52 L28 52 L28 42 L72 42 L72 52 L82 52 L82 92 Z" />
              <path d="M36 92 L36 65 Q50 52 64 65 L64 92 Z" fill="#0B2149" />
              <path d="M33 42 Q50 18 67 42 Z" />
              <rect x="49" y="13" width="2" height="10" />
            </g>

            {/* 2. UAE — Dubai (Burj Khalifa Spire + DIFC Gate) */}
            <g transform="translate(338, 84)">
              <polygon points="40,10 43,54 49,92 54,128 26,128 31,92 37,54" />
              <rect x="60" y="78" width="24" height="50" />
              <rect x="66" y="88" width="12" height="24" fill="#0B2149" />
              <rect x="8" y="96" width="14" height="32" />
            </g>

            {/* 3. Egypt — Cairo (Great Pyramids of Giza) */}
            <g transform="translate(572, 126)">
              <polygon points="68,8 8,86 128,86" fill="#273D6E" />
              <polygon points="68,8 68,86 128,86" fill="#192D58" />
              <polygon points="118,34 80,86 156,86" fill="#1E3566" />
              <polygon points="24,48 -6,86 54,86" fill="#172C57" />
            </g>

            {/* 4. United Kingdom — London (Big Ben Clock Tower & Parliament) */}
            <g transform="translate(855, 98)">
              <rect x="34" y="38" width="18" height="76" />
              <polygon points="43,14 34,38 52,38" />
              <circle cx="43" cy="52" r="4.5" fill="#FBBF24" opacity="0.7" />
              <rect x="12" y="74" width="70" height="40" />
              <rect x="20" y="64" width="8" height="12" />
              <rect x="64" y="64" width="8" height="12" />
            </g>

            {/* 5. Switzerland — Zurich (Snow-Capped Matterhorn & Swiss Alps) */}
            <g transform="translate(1070, 98)">
              <polygon points="90,10 24,114 156,114" fill="#163B74" />
              <polygon points="90,10 72,38 84,34 94,40 108,36" fill="#F8FAFC" opacity="0.48" />
              <polygon points="36,42 -12,114 84,114" fill="#123162" />
              <polygon points="36,42 25,58 34,55 44,58" fill="#F8FAFC" opacity="0.34" />
              <polygon points="145,48 104,114 188,114" fill="#123162" />
            </g>

            {/* 6. Italy — Venice (St. Mark's Campanile & Venetian Dome) */}
            <g transform="translate(1375, 98)">
              <rect x="38" y="36" width="14" height="78" />
              <polygon points="45,14 36,36 54,36" />
              <path d="M12 114 L12 80 Q24 62 36 80 L36 114 Z" />
              <path d="M56 114 L56 84 Q68 68 80 84 L80 114 Z" />
            </g>

            {/* 7. Singapore (Marina Bay Sands Triple Towers + SkyPark Deck) */}
            <g transform="translate(1630, 102)">
              <path d="M16 110 L22 40 L34 40 L38 110 Z" />
              <path d="M44 110 L48 40 L60 40 L64 110 Z" />
              <path d="M72 110 L76 40 L88 40 L92 110 Z" />
              {/* Iconic Curved SkyPark Ship Deck */}
              <path d="M4 38 Q54 28 106 36 L102 44 Q54 38 10 44 Z" fill="#1E4B8A" />
              <line x1="12" y1="40" x2="98" y2="39" stroke="#FBBF24" strokeWidth="1.3" opacity="0.7" />
            </g>

            {/* 8. Japan — Tokyo (Mt. Fuji Peak + Shinto Torii Gate) */}
            <g transform="translate(1885, 114)">
              <polygon points="55,14 8,98 102,98" fill="#133366" />
              <polygon points="55,14 43,36 52,32 59,37 67,35" fill="#F8FAFC" opacity="0.42" />
              <rect x="22" y="58" width="66" height="5" rx="1" fill="#1E4785" />
              <rect x="28" y="67" width="54" height="4" fill="#1E4785" />
              <rect x="34" y="62" width="5" height="36" fill="#1E4785" />
              <rect x="71" y="62" width="5" height="36" fill="#1E4785" />
            </g>

            {/* 9. Australia — Sydney (Iconic Layered Shells of Sydney Opera House) */}
            <g transform="translate(2138, 138)">
              <path d="M8 74 Q26 24 54 74 Z" fill="#E2E8F0" opacity="0.24" />
              <path d="M36 74 Q60 12 92 74 Z" fill="#F8FAFC" opacity="0.32" />
              <path d="M74 74 Q94 28 118 74 Z" fill="#E2E8F0" opacity="0.22" />
              <rect x="4" y="70" width="120" height="6" rx="1.5" fill="#1B427E" />
            </g>

            {/* 10. United States — New York (Empire State Spire & Statue of Liberty Torch) */}
            <g transform="translate(2406, 88)">
              <rect x="44" y="38" width="24" height="86" />
              <rect x="50" y="24" width="12" height="14" />
              <rect x="55" y="6" width="2.2" height="18" />
              <rect x="18" y="60" width="20" height="64" />
              <rect x="74" y="52" width="18" height="72" />
              {/* Statue of Liberty Silhouette + Golden Torch */}
              <path d="M100 124 L103 86 L108 86 L111 124 Z" fill="#1E4B8A" />
              <line x1="107" y1="86" x2="112" y2="72" stroke="#1E4B8A" strokeWidth="2.4" />
              <circle cx="113" cy="69" r="3.2" fill="#FBBF24" opacity="0.9" />
            </g>
          </g>

          {/* ============================================================== */}
          {/* BASE GROUND + 10 BESPOKE TERRAINS MATCHING EACH VEHICLE        */}
          {/* ============================================================== */}
          <rect x="0" y="212" width={WORLD_WIDTH} height="104" fill="#06142C" />

          {/* TERRAIN 0 (x: 60..395): Airport Runways (New Delhi & Dubai) */}
          <rect x="65" y="209" width="110" height="8" rx="2" fill="#1E3A6A" />
          <line x1="75" y1="213" x2="165" y2="213" stroke="#FDE68A" strokeWidth="1.5" strokeDasharray="8 6" opacity="0.75" />
          <rect x="315" y="209" width="90" height="8" rx="2" fill="#1E3A6A" />
          <line x1="323" y1="213" x2="395" y2="213" stroke="#FDE68A" strokeWidth="1.5" strokeDasharray="8 6" opacity="0.75" />
          {/* Blinking Runway Beacons */}
          <circle cx="152" cy="209" r="2.2" fill="#FBBF24" opacity={0.4 + pulseOsc * 0.6} />
          <circle cx="348" cy="209" r="2.2" fill="#FBBF24" opacity={0.4 + (1 - pulseOsc) * 0.6} />

          {/* TERRAIN 1 (x: 380..640): Sculpted Golden Arabian & Sahara Desert Dunes */}
          <path d="M 380 218 Q 445 196 515 212 T 640 212 L 640 236 L 380 236 Z" fill="url(#desertDuneGrad)" opacity="0.7" />
          <path d="M 380 220 Q 455 204 525 216 T 640 214" fill="none" stroke="#F59E0B" strokeWidth="1.5" opacity="0.45" />

          {/* TERRAIN 2 (x: 640..900): Illuminated High-Speed Steel Rail Viaduct */}
          <g stroke="#244B8A" strokeWidth="1.6" fill="none">
            <path d="M 640 240 Q 683 214 726 240" />
            <path d="M 726 240 Q 770 214 813 240" />
            <path d="M 813 240 Q 856 214 900 240" />
          </g>
          <line x1="640" y1="212" x2="900" y2="212" stroke={activeLegIdx === 2 ? "#FBBF24" : "#47699E"} strokeWidth="3.2" />
          <line x1="640" y1="216" x2="900" y2="216" stroke="#1E3A6A" strokeWidth="1.5" />

          {/* TERRAIN 3 (x: 900..1160): Rolling Alpine Foothills & Snow Ridge */}
          <path d="M 900 216 L 965 190 L 1030 212 L 1095 184 L 1160 216 Z" fill="#133366" />
          <path d="M 965 190 L 954 199 L 975 199 Z M 1095 184 L 1082 196 L 1108 196 Z" fill="#F8FAFC" opacity="0.45" />

          {/* TERRAIN 4 (x: 1160..1420): Venetian Lagoon & Channel Waterway (Boat) */}
          <rect x="1160" y="210" width="260" height="32" fill="url(#channelWater)" />

          {/* TERRAIN 5 (x: 1420..1680): CUTAWAY DEEP-SEA SUBMARINE TRENCH! */}
          <rect x="1420" y="210" width="260" height="58" fill="url(#deepTrenchWater)" />
          {/* Underwater Depth Grid Lines & Seabed Reef Silhouettes */}
          <g stroke="#38BDF8" strokeWidth="0.7" opacity="0.16" strokeDasharray="4 6">
            <line x1="1420" y1="230" x2="1680" y2="230" />
            <line x1="1420" y1="248" x2="1680" y2="248" />
          </g>
          <path d="M 1420 268 Q 1465 256 1510 264 T 1605 262 T 1680 268 Z" fill="#031022" />
          {/* Subtle Underwater Coral Spires */}
          <path d="M 1485 265 L 1485 255 M 1485 260 L 1480 256 M 1610 265 L 1610 253 M 1610 259 L 1616 255" stroke="#0EA5E9" strokeWidth="1.8" opacity="0.32" strokeLinecap="round" />

          {/* TERRAIN 6 (x: 1680..1940): Open Pacific Ocean Swell (Ship) */}
          <rect x="1680" y="210" width="260" height="32" fill="url(#pacificWater)" />

          {/* Animated Shimmering Surface Waves across Waterways & Ocean (x: 1160..1940) */}
          <g clipPath="url(#fullWaterClip)">
            <g className={`animate-legal-waves ${paused ? "relay-paused" : ""}`} fill="none">
              <path
                d="M 1140 214 Q 1160 210 1180 214 T 1220 214 T 1260 214 T 1300 214 T 1340 214 T 1380 214 T 1420 214 T 1460 214 T 1500 214 T 1540 214 T 1580 214 T 1620 214 T 1660 214 T 1700 214 T 1740 214 T 1780 214 T 1820 214 T 1860 214 T 1900 214 T 1940 214 T 1980 214"
                stroke={activeLegIdx === 4 || activeLegIdx === 5 || activeLegIdx === 6 ? "#7DD3FC" : "#38BDF8"}
                strokeWidth="1.7"
                opacity="0.7"
              />
              <path
                d="M 1150 223 Q 1170 220 1190 223 T 1230 223 T 1270 223 T 1310 223 T 1350 223 T 1390 223 T 1430 223 T 1470 223 T 1510 223 T 1550 223 T 1590 223 T 1630 223 T 1670 223 T 1710 223 T 1750 223 T 1790 223 T 1830 223 T 1870 223 T 1910 223 T 1950 223"
                stroke="#38BDF8"
                strokeWidth="1.1"
                opacity="0.34"
              />
            </g>
          </g>

          {/* TERRAIN 7 (x: 1940..2200): Golden Cable-Stayed Harbour Bridge (Tokyo -> Sydney Cycle) */}
          <g>
            <line x1="1995" y1="178" x2="1995" y2="226" stroke="#3B5F96" strokeWidth="2.8" />
            <line x1="2145" y1="178" x2="2145" y2="226" stroke="#3B5F96" strokeWidth="2.8" />
            {/* Stay Cables */}
            <path d="M 1940 212 L 1995 178 L 2070 196 L 2145 178 L 2200 212" fill="none" stroke="#FBBF24" strokeWidth="1" opacity="0.38" />
            {/* Arched Bridge Roadway */}
            <path
              d="M 1940 212 Q 2070 182 2200 212"
              fill="none"
              stroke={activeLegIdx === 7 ? "#FBBF24" : "#47699E"}
              strokeWidth="3.6"
              strokeLinecap="round"
            />
            <path
              d="M 1940 212 Q 2070 182 2200 212"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1"
              strokeDasharray="6 6"
              opacity="0.45"
            />
          </g>

          {/* TERRAIN 8 (x: 2200..2460): Spaceport Launchpad & Landing Pad */}
          <rect x="2182" y="209" width="36" height="7" rx="1.5" fill="#334E7B" />
          <rect x="2442" y="209" width="36" height="7" rx="1.5" fill="#334E7B" />
          <line x1="2200" y1="213" x2="2460" y2="213" stroke="#1E3A6A" strokeWidth="1.5" strokeDasharray="4 6" />

          {/* Selected Customer Corridor Golden Underbar */}
          <line
            x1={corridorMinX}
            y1="274"
            x2={corridorMaxX}
            y2="274"
            stroke="url(#goldAccent)"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.72"
          />

          {/* GOLDEN MORPH PORTAL BURSTS AT COUNTRY BORDERS */}
          {departMorphIntensity > 0 && (
            <g transform={`translate(${fromStation.x}, 210)`}>
              <circle
                r={10 + (1 - departMorphIntensity) * 32}
                fill="none"
                stroke="#FBBF24"
                strokeWidth="2.5"
                opacity={departMorphIntensity * 0.92}
              />
              <circle
                r={5 + (1 - departMorphIntensity) * 18}
                fill="#FEF08A"
                opacity={departMorphIntensity * 0.38}
              />
            </g>
          )}
          {arriveMorphIntensity > 0 && (
            <g transform={`translate(${toStation.x}, 210)`}>
              <circle
                r={10 + arriveMorphIntensity * 30}
                fill="none"
                stroke="#FBBF24"
                strokeWidth="2.5"
                opacity={(1 - arriveMorphIntensity * 0.45) * 0.88}
              />
              <circle
                r={4 + arriveMorphIntensity * 16}
                fill="#FEF08A"
                opacity={arriveMorphIntensity * 0.32}
              />
            </g>
          )}

          {/* ============================================================== */}
          {/* LIVE MORPHING VEHICLE LAYER — 10 BESPOKE TRANSPORT MODES       */}
          {/* ============================================================== */}
          <g
            transform={`translate(${pose.x.toFixed(1)}, ${pose.y.toFixed(1)}) rotate(${pose.angle.toFixed(1)}) scale(${pose.scale.toFixed(3)})`}
          >
            {/* MODE 0: JET AIRLINER (India -> Dubai) */}
            {activeLegIdx === 0 && (
              <g>
                <line x1="-70" y1="1" x2="-24" y2="1" stroke="#FDE68A" strokeWidth="2.6" opacity="0.6" strokeLinecap="round" />
                <line x1="-56" y1="6" x2="-18" y2="4" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.38" strokeLinecap="round" />
                <path d="M -24 -2 L -33 -17 L -20 -17 L -12 -2 Z" fill="#FBBF24" />
                <path
                  d="M -28 2 Q -30 -5 -20 -6 L 18 -6 Q 33 -5 39 1 Q 33 6 18 6 L -22 6 Q -28 5 -28 2 Z"
                  fill="url(#ivoryBody)"
                />
                <rect x="-24" y="0" width="53" height="2.4" fill="url(#goldAccent)" />
                <path d="M 22 -4.5 L 32 -2 L 30 0 L 21 -1 Z" fill="#0B2149" />
                <circle cx="12" cy="-2" r="1.4" fill="#0B2149" />
                <circle cx="5" cy="-2" r="1.4" fill="#0B2149" />
                <circle cx="-2" cy="-2" r="1.4" fill="#0B2149" />
                <circle cx="-9" cy="-2" r="1.4" fill="#0B2149" />
                <path d="M 6 2 L -12 14 L -2 14 L 14 2 Z" fill="#E2E8F0" />
                <rect x="-4" y="8" width="11" height="4" rx="2" fill="#0B2149" />
                <circle cx="-10" cy="14" r="2.2" fill="#FBBF24" />
              </g>
            )}

            {/* MODE 1: FLYING MAGIC CARPET (Dubai -> Cairo over Golden Dunes) */}
            {activeLegIdx === 1 && (
              <g>
                {/* Enchanted Desert Wind & Gold Shimmer Trail */}
                <path d="M -66 5 Q -44 -2 -26 4" fill="none" stroke="url(#broomMagicGlow)" strokeWidth="4.5" strokeLinecap="round" />
                <circle cx="-44" cy="-4" r="1.8" fill="#FEF08A" opacity="0.85" />
                <circle cx="-58" cy="4" r="1.5" fill="#FBBF24" opacity="0.65" />
                {/* Fluttering Gold Corner Tassels */}
                <path d="M -29 4 Q -36 7 -40 10 M 29 3 Q 35 6 38 9" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
                {/* Woven Crimson & Gold Undulating Carpet Body */}
                <path
                  d="M -30 4 Q -10 -4 10 2 T 32 1 L 28 7 Q 8 10 -10 4 T -32 9 Z"
                  fill="url(#carpetWeave)"
                  stroke="#FBBF24"
                  strokeWidth="1.6"
                />
                {/* Ornate Gold Diamond Pattern */}
                <polygon points="0,-1 7,3 0,6 -7,3" fill="#FBBF24" opacity="0.9" />
                {/* Sealed Legal Document Folio Riding on the Magic Carpet */}
                <g transform="translate(0, -10)">
                  <rect x="-11" y="-5" width="22" height="10" rx="2" fill="#FFFBEB" stroke="#FBBF24" strokeWidth="1.4" />
                  <line x1="-7" y1="-1.5" x2="7" y2="-1.5" stroke="#0B2149" strokeWidth="1.2" opacity="0.6" />
                  <line x1="-7" y1="2" x2="4" y2="2" stroke="#0B2149" strokeWidth="1.2" opacity="0.45" />
                  <circle cx="7" cy="2" r="2.3" fill="#B91C1C" />
                </g>
              </g>
            )}

            {/* MODE 2: HIGH-SPEED BULLET TRAIN (Cairo -> London Viaduct) */}
            {activeLegIdx === 2 && (
              <g transform="translate(0, -10)">
                <polygon points="48,4 96,-5 96,14 48,10" fill="url(#headlightGlow)" />
                <rect x="-52" y="-8" width="44" height="19" rx="3.5" fill="url(#ivoryBody)" />
                <rect x="-52" y="5" width="44" height="3" fill="url(#goldAccent)" />
                <rect x="-46" y="-4" width="11" height="6" rx="1.5" fill="#0B2149" />
                <rect x="-31" y="-4" width="11" height="6" rx="1.5" fill="#0B2149" />
                <rect x="-44" y="-2.5" width="7" height="3" fill="#FDE68A" opacity="0.85" />
                <rect x="-29" y="-2.5" width="7" height="3" fill="#FDE68A" opacity="0.85" />
                <rect x="-8" y="0" width="5" height="7" fill="#1E3A6A" />
                <path d="M -32 -8 L -27 -14 L -20 -14 L -16 -8" fill="none" stroke="#FBBF24" strokeWidth="1.5" />
                <path d="M -3 -8 L 28 -8 Q 42 -8 50 4 Q 52 8 47 11 L -3 11 Z" fill="url(#ivoryBody)" />
                <path d="M 24 -7 Q 38 -6 46 3 L 35 4 L 24 1 Z" fill="#0B2149" />
                <path d="M -3 5 L 48 5 L 49 8 L -3 8 Z" fill="url(#goldAccent)" />
                <rect x="4" y="-4" width="14" height="6" rx="1.5" fill="#0B2149" />
                <rect x="6" y="-2.5" width="10" height="3" fill="#FDE68A" opacity="0.88" />
                <circle cx="-40" cy="12" r="2.6" fill="#94A3B8" />
                <circle cx="-20" cy="12" r="2.6" fill="#94A3B8" />
                <circle cx="8" cy="12" r="2.6" fill="#94A3B8" />
                <circle cx="32" cy="12" r="2.6" fill="#94A3B8" />
              </g>
            )}

            {/* MODE 3: ALPINE HOT AIR BALLOON (London -> Zurich over Swiss Alps) */}
            {activeLegIdx === 3 && (
              <g transform="translate(0, -18)">
                {/* Balloon Envelope */}
                <path
                  d="M 0 -32 C 20 -32 24 -12 12 4 L -12 4 C -24 -12 -20 -32 0 -32 Z"
                  fill="#0B2149"
                  stroke="#FBBF24"
                  strokeWidth="1.6"
                />
                {/* Burnished Gold & Ivory Goings Stripes */}
                <path d="M 0 -32 C 11 -32 13 -12 6 4 L -6 4 C -13 -12 -11 -32 0 -32 Z" fill="#FBBF24" />
                <path d="M 0 -32 C 5 -32 6 -12 2.5 4 L -2.5 4 C -6 -12 -5 -32 0 -32 Z" fill="#F8FAFC" />
                {/* Flickering Warm Burner Flame */}
                <ellipse cx="0" cy="7" rx={2.4 + pulseOsc * 1.1} ry={3.4 + pulseOsc * 1.4} fill="#FDE047" />
                {/* Suspension Ropes */}
                <line x1="-8" y1="4" x2="-5" y2="15" stroke="#CBD5E1" strokeWidth="1.1" />
                <line x1="8" y1="4" x2="5" y2="15" stroke="#CBD5E1" strokeWidth="1.1" />
                {/* Wicker Legal Dispatch Basket */}
                <rect x="-7" y="15" width="14" height="9" rx="2" fill="#B45309" stroke="#FDE68A" strokeWidth="1.1" />
              </g>
            )}

            {/* MODE 4: VENETIAN CHANNEL SAILBOAT (Zurich -> Venice) */}
            {activeLegIdx === 4 && (
              <g transform="translate(0, -4)">
                <path d="M -46 6 Q -32 3 -20 6" fill="none" stroke="#BAE6FD" strokeWidth="1.8" opacity="0.72" strokeLinecap="round" />
                <line x1="0" y1="0" x2="0" y2="-40" stroke="#E2E8F0" strokeWidth="2.2" strokeLinecap="round" />
                <polygon points="0,-40 12,-37 0,-34" fill="#FBBF24" />
                <path d="M -2 -36 Q -22 -20 -24 -4 L -2 -4 Z" fill="url(#ivoryBody)" />
                <path d="M 2 -33 Q 20 -18 24 -4 L 2 -4 Z" fill="#FBBF24" opacity="0.92" />
                <path d="M -28 0 L 30 0 L 22 9 L -22 9 Z" fill="#F8FAFC" />
                <path d="M -25 5 L 26 5 L 22 9 L -22 9 Z" fill="#0B2149" />
                <line x1="-26" y1="4.5" x2="27" y2="4.5" stroke="#FBBF24" strokeWidth="1.6" />
              </g>
            )}

            {/* MODE 5: DEEP-SEA NAUTILUS SUBMARINE (Venice -> Singapore UNDERWATER!) */}
            {activeLegIdx === 5 && (
              <g>
                {/* Pulsing Sonar Radar Ring */}
                <circle
                  cx="28"
                  cy="0"
                  r={8 + pulseOsc * 16}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="1.4"
                  opacity={(1 - pulseOsc) * 0.75}
                />
                {/* Rising Oxygen Bubbles Stream */}
                <circle cx="-36" cy={-4 - pulseOsc * 12} r="2.2" fill="#BAE6FD" opacity="0.7" />
                <circle cx="-46" cy={-10 - (1 - pulseOsc) * 14} r="1.7" fill="#7DD3FC" opacity="0.55" />
                <circle cx="-54" cy={-2 - pulseOsc * 10} r="1.4" fill="#E0F2FE" opacity="0.45" />
                {/* Conning Tower & Periscope */}
                <path d="M -6 -9 L -4 -20 L 9 -20 L 12 -9 Z" fill="#0B2149" stroke="#FBBF24" strokeWidth="1.3" />
                <path d="M 3 -20 L 3 -28 L 9 -28" fill="none" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
                {/* Rear Spinning Propeller */}
                <rect x="-32" y="-7" width="3.5" height="14" rx="1.5" fill="#FBBF24" />
                {/* Streamlined Navy & Gold Submarine Hull */}
                <ellipse cx="0" cy="0" rx="28" ry="10.5" fill="#0B2149" stroke="#38BDF8" strokeWidth="1.3" />
                <line x1="-24" y1="0" x2="24" y2="0" stroke="#FBBF24" strokeWidth="2" />
                {/* Illuminated Amber Observation Portholes */}
                <circle cx="-12" cy="-1.5" r="3" fill="#FEF08A" stroke="#0B2149" strokeWidth="1" />
                <circle cx="0" cy="-1.5" r="3" fill="#FEF08A" stroke="#0B2149" strokeWidth="1" />
                <circle cx="12" cy="-1.5" r="3" fill="#FEF08A" stroke="#0B2149" strokeWidth="1" />
                {/* Forward Underwater Headlamp */}
                <polygon points="27,-2 54,-11 54,8 27,2" fill="url(#headlightGlow)" opacity="0.55" />
              </g>
            )}

            {/* MODE 6: GRAND OCEAN LINER SHIP (Singapore -> Tokyo) */}
            {activeLegIdx === 6 && (
              <g transform="translate(0, -4)">
                <path d="M -62 8 Q -48 5 -34 8" fill="none" stroke="#BAE6FD" strokeWidth="2" opacity="0.65" strokeLinecap="round" />
                <circle cx="-14" cy="-35" r="4" fill="#E2E8F0" opacity="0.45" />
                <circle cx="-22" cy="-41" r="5.5" fill="#E2E8F0" opacity="0.28" />
                <circle cx="4" cy="-36" r="3.8" fill="#E2E8F0" opacity="0.4" />
                <circle cx="-4" cy="-43" r="5" fill="#E2E8F0" opacity="0.24" />
                <rect x="-16" y="-29" width="8" height="14" rx="1.5" fill="#0B2149" />
                <rect x="-16" y="-26" width="8" height="3.5" fill="#FBBF24" />
                <rect x="2" y="-29" width="8" height="14" rx="1.5" fill="#0B2149" />
                <rect x="2" y="-26" width="8" height="3.5" fill="#FBBF24" />
                <rect x="-24" y="-17" width="46" height="9" rx="2" fill="#E2E8F0" />
                <rect x="-32" y="-10" width="60" height="10" rx="2" fill="url(#ivoryBody)" />
                <rect x="18" y="-15" width="7" height="3.5" rx="1" fill="#0B2149" />
                {[-20, -10, 0, 10, 20].map((px) => (
                  <circle key={px} cx={px} cy="-5" r="1.6" fill="#FBBF24" />
                ))}
                <path d="M -38 0 L 42 0 L 34 11 L -32 11 Z" fill="#0B2149" stroke="#334E7B" strokeWidth="1" />
                <line x1="-35" y1="6.5" x2="38" y2="6.5" stroke="#FBBF24" strokeWidth="2.2" />
              </g>
            )}

            {/* MODE 7: COURTHOUSE COURIER BICYCLE (Tokyo -> Sydney Harbour Bridge) */}
            {activeLegIdx === 7 && (
              <g transform="translate(0, -10)">
                <g transform={`translate(-18, 9) rotate(${wheelRotation.toFixed(0)})`}>
                  <circle cx="0" cy="0" r="10" fill="none" stroke="#F8FAFC" strokeWidth="2.4" />
                  <circle cx="0" cy="0" r="2.2" fill="#FBBF24" />
                  <line x1="-9" y1="0" x2="9" y2="0" stroke="#94A3B8" strokeWidth="1" />
                  <line x1="0" y1="-9" x2="0" y2="9" stroke="#94A3B8" strokeWidth="1" />
                  <line x1="-6.5" y1="-6.5" x2="6.5" y2="6.5" stroke="#94A3B8" strokeWidth="0.9" />
                  <line x1="-6.5" y1="6.5" x2="6.5" y2="-6.5" stroke="#94A3B8" strokeWidth="0.9" />
                </g>
                <g transform={`translate(18, 9) rotate(${wheelRotation.toFixed(0)})`}>
                  <circle cx="0" cy="0" r="10" fill="none" stroke="#F8FAFC" strokeWidth="2.4" />
                  <circle cx="0" cy="0" r="2.2" fill="#FBBF24" />
                  <line x1="-9" y1="0" x2="9" y2="0" stroke="#94A3B8" strokeWidth="1" />
                  <line x1="0" y1="-9" x2="0" y2="9" stroke="#94A3B8" strokeWidth="1" />
                  <line x1="-6.5" y1="-6.5" x2="6.5" y2="6.5" stroke="#94A3B8" strokeWidth="0.9" />
                  <line x1="-6.5" y1="6.5" x2="6.5" y2="-6.5" stroke="#94A3B8" strokeWidth="0.9" />
                </g>
                <path
                  d="M -18 9 L -4 -6 L 13 -6 L 18 9 M -4 -6 L 0 9 L -18 9 M 0 9 L 13 -6"
                  fill="none"
                  stroke="#FBBF24"
                  strokeWidth="2.3"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                <path d="M 11 -11 L 17 -11 Q 20 -11 19 -7" fill="none" stroke="#F8FAFC" strokeWidth="2" strokeLinecap="round" />
                <line x1="13" y1="-6" x2="11" y2="-11" stroke="#F8FAFC" strokeWidth="2" />
                <line x1="-8" y1="-9" x2="-1" y2="-9" stroke="#F8FAFC" strokeWidth="2.5" strokeLinecap="round" />
                <rect x="-25" y="-12" width="13" height="9" rx="1.5" fill="#FBBF24" stroke="#0B2149" strokeWidth="1" />
                <circle cx="4" cy="-23" r="4" fill="#F8FAFC" />
                <path d="M -3 -10 L 3 -18 L 13 -12" fill="none" stroke="#E2E8F0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M 0 -19 Q -10 -22 -16 -17" fill="none" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
              </g>
            )}

            {/* MODE 8: ORBITAL SPACE ROCKET (Sydney -> New York Stratosphere Arc) */}
            {activeLegIdx === 8 && (
              <g>
                {/* Animated Plasma Thruster Exhaust Plume */}
                <path
                  d={`M -22 -5 L ${(-54 - pulseOsc * 18).toFixed(1)} 0 L -22 5 Z`}
                  fill="url(#rocketFlame)"
                />
                <circle cx={-38 - pulseOsc * 10} cy="-4" r="2" fill="#FEF08A" opacity="0.8" />
                <circle cx={-46 - pulseOsc * 12} cy="4" r="1.6" fill="#FDBA74" opacity="0.7" />
                {/* Stabilizer Tail Fins */}
                <path d="M -22 -6 L -30 -14 L -12 -7 Z" fill="#FBBF24" />
                <path d="M -22 6 L -30 14 L -12 7 Z" fill="#FBBF24" />
                {/* Sleek Space Capsule Fuselage */}
                <path
                  d="M -22 -7 L 12 -7 Q 28 -7 38 0 Q 28 7 12 7 L -22 7 Z"
                  fill="url(#ivoryBody)"
                />
                {/* Gold Nose Cone & Engine Nozzle */}
                <path d="M 22 -5.5 Q 32 -4 38 0 Q 32 4 22 5.5 Z" fill="#FBBF24" />
                <rect x="-26" y="-4.5" width="4" height="9" rx="1" fill="#334155" />
                {/* Glowing Cabin Porthole */}
                <circle cx="8" cy="0" r="4" fill="#0B2149" stroke="#FBBF24" strokeWidth="1.5" />
                <circle cx="9" cy="-1" r="1.4" fill="#7DD3FC" />
              </g>
            )}

            {/* MODE 9: ENCHANTED LEGAL MAGIC BROOM (New York -> New Delhi Across All 10 Capitals) */}
            {activeLegIdx === 9 && (
              <g>
                <path d="M 28 2 Q 64 -2 110 4" fill="none" stroke="url(#broomMagicGlow)" strokeWidth="7.5" strokeLinecap="round" />
                <circle cx="44" cy="-6" r="2.4" fill="#FEF08A" opacity="0.95" />
                <circle cx="60" cy="6" r="2" fill="#FBBF24" opacity="0.85" />
                <circle cx="76" cy="-4" r="2.6" fill="#FFFFFF" opacity="0.82" />
                <circle cx="92" cy="5" r="1.8" fill="#FDE68A" opacity="0.65" />
                <path d="M 52 -13 L 53.5 -9.5 L 57 -8 L 53.5 -6.5 L 52 -3 L 50.5 -6.5 L 47 -8 L 50.5 -9.5 Z" fill="#FEF08A" />
                <path d="M 82 6 L 83 8.5 L 85.5 9.5 L 83 10.5 L 82 13 L 81 10.5 L 78.5 9.5 L 81 8.5 Z" fill="#FDE68A" />
                <path d="M -40 -1 Q -8 2 22 0" fill="none" stroke="#D97706" strokeWidth="4.4" strokeLinecap="round" />
                <path d="M -40 -2 Q -8 1 22 -1" fill="none" stroke="#FDE68A" strokeWidth="1.2" strokeLinecap="round" opacity="0.72" />
                <rect x="17" y="-4.5" width="6.5" height="9.5" rx="1.5" fill="#0B2149" stroke="#FBBF24" strokeWidth="1.3" />
                <path d="M 23.5 -3.5 L 46 -11 L 41 -3 L 49 0 L 42 4 L 46 11 L 23.5 4.5 Z" fill="#FBBF24" />
                <path d="M 25 -1 L 44 -6.5 M 25 1 L 47 0 M 25 2.5 L 44 6.5" stroke="#92400E" strokeWidth="1.1" opacity="0.65" />
                {/* Enchanted Floating Wax-Sealed Legal Scroll */}
                <g transform="translate(-10, -15)">
                  <rect x="-13" y="-6.5" width="26" height="12" rx="2.5" fill="#FFFBEB" stroke="#FBBF24" strokeWidth="1.5" />
                  <line x1="-8" y1="-2" x2="8" y2="-2" stroke="#0B2149" strokeWidth="1.2" opacity="0.62" />
                  <line x1="-8" y1="2" x2="5" y2="2" stroke="#0B2149" strokeWidth="1.2" opacity="0.45" />
                  <circle cx="8.5" cy="2" r="2.7" fill="#D97706" />
                </g>
                <circle cx="-43" cy="-1" r="2.6" fill="#FEF08A" />
              </g>
            )}
          </g>

          {/* ============================================================== */}
          {/* 10 INTERACTIVE COUNTRY HUB STATIONS ALONG THE WORLD ATLAS      */}
          {/* ============================================================== */}
          {GLOBAL_RAIL_STATIONS.map((station, idx) => {
            const isOrigin = station.id === originStation.id;
            const isDest = station.id === destStation.id;
            const isCurrentHub = idx === activeLeg.fromIdx || idx === activeLeg.toIdx;
            const isActive = isOrigin || isDest;

            return (
              <g
                key={station.id}
                onClick={() => handleStationClick(station, idx)}
                className="cursor-pointer"
              >
                {(isActive || isCurrentHub) && (
                  <circle
                    cx={station.x}
                    cy="212"
                    r={isCurrentHub ? 12 : 9.5}
                    fill="#FBBF24"
                    opacity={isCurrentHub ? 0.3 : 0.16}
                  />
                )}
                <circle
                  cx={station.x}
                  cy="212"
                  r={isActive || isCurrentHub ? 6 : 4.5}
                  fill={isCurrentHub ? "#FBBF24" : isActive ? "#FDE68A" : "#0B2149"}
                  stroke={isActive || isCurrentHub ? "#FFFFFF" : "#64748B"}
                  strokeWidth="2"
                />

                {/* Country Code & City Typography */}
                <text
                  x={station.x}
                  y="289"
                  textAnchor="middle"
                  fill={isActive || isCurrentHub ? "#FBBF24" : "#E2E8F0"}
                  fontSize="12.5"
                  fontWeight={isActive || isCurrentHub ? "700" : "600"}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {station.code} · {station.city}
                </text>
                <text
                  x={station.x}
                  y="306"
                  textAnchor="middle"
                  fill={isActive ? "#FFFFFF" : "#94A3B8"}
                  fontSize="10.5"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {isOrigin
                    ? `Origin · ${station.country}`
                    : isDest
                      ? `Destination · ${station.country}`
                      : station.country}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Bottom Interactive Story & Action Bar */}
      {!isCompact && (
        <div className="px-6 py-4 bg-[#051026] border-t border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-6 gap-y-1.5 text-xs">
            <div>
              <span className="text-slate-400">Active Stage ({activeLegIdx + 1}/10): </span>
              <span className="font-semibold text-white">
                {activeLeg.label} · {fromStation.city} → {toStation.city}
              </span>
            </div>
            <div className="text-amber-200/90">
              <span className="text-amber-400 font-medium">Next Morph:</span>{" "}
              {activeLeg.nextTransform}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {onOpenCaseDesk && (
              <button
                type="button"
                onClick={onOpenCaseDesk}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-white/10 hover:bg-white/15 border border-white/20 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                Submit Case or Issue
              </button>
            )}
            {onStartTranslation && (
              <button
                type="button"
                onClick={onStartTranslation}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0B2149] bg-amber-400 hover:bg-amber-300 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                Translate for This Route
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
