import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Mic,
  MicOff,
  PhoneOff,
  ShieldCheck,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type {
  GlossaryEntry,
  LiveTranscriptTurn,
  TranslationDocumentRecord,
  VoiceOption,
} from "../types";
import { JURISDICTIONS, LANGUAGES } from "../data/legalPresets";
import {
  computeRmsLevel,
  decodePcm24kToAudioBuffer,
  float32ToPcm16Base64,
} from "../utils/pcmAudio";

interface LiveInterpreterViewProps {
  glossary: GlossaryEntry[];
  onOpenAuditedTranscript: (record: TranslationDocumentRecord) => void;
}

type ConnectionState = "idle" | "connecting" | "live" | "error";

export const LiveInterpreterView: React.FC<LiveInterpreterViewProps> = ({
  glossary,
  onOpenAuditedTranscript,
}) => {
  const [targetLangCode, setTargetLangCode] = useState("es");
  const [selectedVoice, setSelectedVoice] = useState("mirror");
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [jurisdiction, setJurisdiction] = useState(JURISDICTIONS[0]);
  const [useGlossary, setUseGlossary] = useState(true);
  const [echoTarget, setEchoTarget] = useState(false);

  const [connectionState, setConnectionState] = useState<ConnectionState>("idle");
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isSpeakerMuted, setIsSpeakerMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [turns, setTurns] = useState<LiveTranscriptTurn[]>([]);
  const [currentInputBuffer, setCurrentInputBuffer] = useState("");
  const [currentOutputBuffer, setCurrentOutputBuffer] = useState("");
  const [isAuditingTranscript, setIsAuditingTranscript] = useState(false);

  // Refs to prevent stale closures in audio processor & WebSocket callbacks
  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const isMicMutedRef = useRef(false);
  const isSpeakerMutedRef = useRef(false);
  const isReadyRef = useRef(false);
  const pendingInputRef = useRef("");
  const pendingOutputRef = useRef("");

  const selectedLanguage =
    LANGUAGES.find((l) => l.code === targetLangCode) ?? LANGUAGES[1];

  // Fetch available preset voices from server (/api/voices -> liveAi.voices.list)
  useEffect(() => {
    let active = true;
    fetch("/api/voices")
      .then((res) => res.json())
      .then((data) => {
        if (active && Array.isArray(data.voices)) {
          setVoices(data.voices);
        }
      })
      .catch(() => {
        // Fallback options already handled server-side; keep mirror mode usable
      });
    return () => {
      active = false;
    };
  }, []);

  const stopPlaybackQueue = () => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped source
      }
    }
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
  };

  const cleanupSession = () => {
    isReadyRef.current = false;

    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorRef.current = null;
    }

    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore
      }
      sourceNodeRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    stopPlaybackQueue();

    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }

    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // Ignore
      }
      wsRef.current = null;
    }

    setMicLevel(0);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupSession();
    };
  }, []);

  const flushBuffersToTurn = () => {
    const inText = pendingInputRef.current.trim();
    const outText = pendingOutputRef.current.trim();
    if (!inText && !outText) return;

    const newTurn: LiveTranscriptTurn = {
      id: `turn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
      inputText: inText,
      outputText: outText,
    };
    setTurns((prev) => [...prev, newTurn]);
    pendingInputRef.current = "";
    pendingOutputRef.current = "";
    setCurrentInputBuffer("");
    setCurrentOutputBuffer("");
  };

  const scheduleAudioChunk = (base64Pcm: string) => {
    if (isSpeakerMutedRef.current) return;
    const ctx = outputCtxRef.current;
    if (!ctx) return;

    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    try {
      const audioBuffer = decodePcm24kToAudioBuffer(ctx, base64Pcm);
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);

      const now = ctx.currentTime;
      const startTime = Math.max(now + 0.02, nextStartTimeRef.current);
      source.start(startTime);
      nextStartTimeRef.current = startTime + audioBuffer.duration;

      activeSourcesRef.current.add(source);
      source.onended = () => {
        activeSourcesRef.current.delete(source);
      };
    } catch {
      // Skip malformed chunk
    }
  };

  const handleStartLive = async () => {
    setErrorMsg(null);
    setConnectionState("connecting");
    cleanupSession();

    try {
      // Request microphone stream first inside user gesture
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      mediaStreamRef.current = stream;

      // Dedicated 16kHz input AudioContext and 24kHz output AudioContext per Gemini Live API spec
      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const wsProtocol = window.location.protocol === "https:" ? "wss" : "ws";
      const params = new URLSearchParams({
        targetLang: targetLangCode,
        voice: selectedVoice,
        echoTarget: String(echoTarget),
      });

      if (useGlossary && glossary.length > 0) {
        const compactGlossary = glossary
          .slice(0, 12)
          .map((g) => `${g.sourceTerm}=${g.targetTerm}`)
          .join("; ");
        params.set("glossary", compactGlossary);
      }

      const ws = new WebSocket(
        `${wsProtocol}://${window.location.host}/ws/live-translate?${params.toString()}`
      );
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === "ready") {
            isReadyRef.current = true;
            setConnectionState("live");
            return;
          }
          if (msg.type === "inputTranscript" && msg.text) {
            pendingInputRef.current = `${pendingInputRef.current}${msg.text}`;
            setCurrentInputBuffer(pendingInputRef.current);
            return;
          }
          if (msg.type === "outputTranscript" && msg.text) {
            pendingOutputRef.current = `${pendingOutputRef.current}${msg.text}`;
            setCurrentOutputBuffer(pendingOutputRef.current);
            return;
          }
          if (msg.type === "audio" && msg.audio) {
            scheduleAudioChunk(msg.audio);
            return;
          }
          if (msg.type === "interrupted") {
            stopPlaybackQueue();
            return;
          }
          if (msg.type === "turnComplete") {
            flushBuffersToTurn();
            return;
          }
          if (msg.type === "error") {
            setErrorMsg(msg.message || "Live translation error.");
            setConnectionState("error");
            cleanupSession();
            return;
          }
          if (msg.type === "closed") {
            flushBuffersToTurn();
            setConnectionState("idle");
            cleanupSession();
          }
        } catch {
          // Ignore invalid JSON message
        }
      };

      ws.onerror = () => {
        setErrorMsg("WebSocket connection failed. Please try starting the session again.");
        setConnectionState("error");
        cleanupSession();
      };

      ws.onclose = () => {
        flushBuffersToTurn();
        setConnectionState((curr) => (curr === "error" ? "error" : "idle"));
        cleanupSession();
      };

      // Wire 16kHz PCM microphone capture
      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      sourceNodeRef.current = source;
      processorRef.current = processor;

      // Route through zero-gain node so local mic doesn't echo into speakers
      const silentGain = inputCtx.createGain();
      silentGain.gain.value = 0;
      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(inputCtx.destination);

      processor.onaudioprocess = (audioEvent) => {
        if (!isReadyRef.current || isMicMutedRef.current) {
          setMicLevel(0);
          return;
        }
        const socket = wsRef.current;
        if (!socket || socket.readyState !== WebSocket.OPEN) return;

        const floatSamples = audioEvent.inputBuffer.getChannelData(0);
        setMicLevel(computeRmsLevel(floatSamples));
        const base64Pcm = float32ToPcm16Base64(floatSamples);
        socket.send(JSON.stringify({ audio: base64Pcm }));
      };
    } catch (err) {
      cleanupSession();
      setConnectionState("error");
      const message =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow microphone access to use Live Translation."
          : err instanceof Error
            ? err.message
            : "Could not initialize live speech translation.";
      setErrorMsg(message);
    }
  };

  const handleStopLive = () => {
    flushBuffersToTurn();
    cleanupSession();
    setConnectionState("idle");
  };

  const toggleMicMute = () => {
    const next = !isMicMuted;
    isMicMutedRef.current = next;
    setIsMicMuted(next);
    if (next) setMicLevel(0);
  };

  const toggleSpeakerMute = () => {
    const next = !isSpeakerMuted;
    isSpeakerMutedRef.current = next;
    setIsSpeakerMuted(next);
    if (next) stopPlaybackQueue();
  };

  const handleAuditSessionAccuracy = async () => {
    const allTurns = [...turns];
    if (pendingInputRef.current.trim() || pendingOutputRef.current.trim()) {
      allTurns.push({
        id: "turn-current",
        timestamp: new Date().toLocaleTimeString(),
        inputText: pendingInputRef.current.trim(),
        outputText: pendingOutputRef.current.trim(),
      });
    }

    const combinedSource = allTurns
      .map((t) => t.inputText)
      .filter(Boolean)
      .join("\n\n");
    const combinedTranslated = allTurns
      .map((t) => t.outputText)
      .filter(Boolean)
      .join("\n\n");

    if (!combinedSource || !combinedTranslated) {
      setErrorMsg("Speak at least one translated statement before running an accuracy audit.");
      return;
    }

    setErrorMsg(null);
    setIsAuditingTranscript(true);

    try {
      const clauses = allTurns
        .filter((t) => t.inputText || t.outputText)
        .map((t, i) => ({
          id: `clause-${i + 1}`,
          heading: `Spoken Turn ${i + 1} (${t.timestamp})`,
          sourceText: t.inputText || "[Audio segment]",
          translatedText: t.outputText || "[Audio translation]",
        }));

      const res = await fetch("/api/audit-existing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceText: combinedSource,
          translatedText: combinedTranslated,
          sourceLanguage: "Spoken Source Language",
          targetLanguage: selectedLanguage.name,
          jurisdiction,
          clauses,
          glossary: useGlossary ? glossary : [],
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not audit live session transcript.");
      }

      const record: TranslationDocumentRecord = {
        id: `live-${Date.now()}`,
        title: `Live Legal Interpretation (${selectedLanguage.name})`,
        documentType: "Live Oral Interpretation Transcript",
        sourceLanguage: "Spoken Source",
        targetLanguage: selectedLanguage.name,
        targetLanguageCode: selectedLanguage.code,
        jurisdiction,
        sourceText: combinedSource,
        translatedText: combinedTranslated,
        clauses,
        audit: data.audit,
        createdAt: new Date().toISOString(),
        isLiveTranscript: true,
      };

      onOpenAuditedTranscript(record);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to audit live transcript."
      );
    } finally {
      setIsAuditingTranscript(false);
    }
  };

  const isLive = connectionState === "live";
  const isConnecting = connectionState === "connecting";
  const hasTranscript =
    turns.length > 0 || Boolean(currentInputBuffer.trim() || currentOutputBuffer.trim());

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Live Speech-to-Speech Legal Interpreter
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Real-time spoken legal interpretation for depositions, client consultations, and hearings — with instant forensic accuracy auditing of the captured transcript.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasTranscript && (
            <button
              type="button"
              onClick={handleAuditSessionAccuracy}
              disabled={isAuditingTranscript}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0B2149] bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4" />
              {isAuditingTranscript ? "Auditing Transcript..." : "Audit Session Accuracy"}
            </button>
          )}

          {isLive || isConnecting ? (
            <button
              type="button"
              onClick={handleStopLive}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#B91C1C] rounded-md hover:bg-[#991B1B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" />
              End Live Session
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStartLive}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0B2149] rounded-md hover:bg-[#133266] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              Start Live Translation
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-md text-xs text-[#B91C1C] flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-700 hover:text-red-900 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Session Controls & Voice Configuration */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="live-target-lang"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Interpret Into Language
            </label>
            <select
              id="live-target-lang"
              value={targetLangCode}
              onChange={(e) => setTargetLangCode(e.target.value)}
              disabled={isLive || isConnecting}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-[#0B2149] disabled:bg-slate-50 disabled:text-slate-500"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.nativeName})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="live-voice-select"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Interpreter Output Voice
            </label>
            <select
              id="live-voice-select"
              value={selectedVoice}
              onChange={(e) => setSelectedVoice(e.target.value)}
              disabled={isLive || isConnecting}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-[#0B2149] disabled:bg-slate-50 disabled:text-slate-500"
            >
              <option value="mirror">Mirror Speaker&apos;s Own Voice (Default)</option>
              {voices.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.displayName}
                  {v.gender ? ` · ${v.gender}` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="live-jurisdiction"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Jurisdiction Context (For Post-Session Audit)
            </label>
            <select
              id="live-jurisdiction"
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-[#0B2149]"
            >
              {JURISDICTIONS.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Live Telemetry & Audio Controls Row */}
        <div className="mt-5 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={useGlossary}
                onChange={(e) => setUseGlossary(e.target.checked)}
                disabled={isLive || isConnecting}
                className="rounded border-slate-300 text-[#0B2149] focus:ring-[#0B2149]"
              />
              <span>Enforce Legal Glossary ({glossary.length} terms)</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={echoTarget}
                onChange={(e) => setEchoTarget(e.target.checked)}
                disabled={isLive || isConnecting}
                className="rounded border-slate-300 text-[#0B2149] focus:ring-[#0B2149]"
              />
              <span>Echo if spoken in target language</span>
            </label>
          </div>

          <div className="flex items-center gap-3">
            {/* Real Live WebSocket Connection Status */}
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700 mr-2">
              {isLive && (
                <span
                  className="w-2 h-2 rounded-full bg-[#15803D]"
                  aria-hidden="true"
                />
              )}
              <span>
                {isLive
                  ? `Live Audio Stream (${selectedLanguage.name})`
                  : isConnecting
                    ? "Connecting live interpreter..."
                    : "Standby"}
              </span>
            </div>

            <button
              type="button"
              onClick={toggleMicMute}
              disabled={!isLive}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                isMicMuted
                  ? "bg-amber-50 border-amber-300 text-[#B45309]"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {isMicMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              {isMicMuted ? "Mic Muted" : "Mute Mic"}
            </button>

            <button
              type="button"
              onClick={toggleSpeakerMute}
              disabled={!isLive}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                isSpeakerMuted
                  ? "bg-amber-50 border-amber-300 text-[#B45309]"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {isSpeakerMuted ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
              {isSpeakerMuted ? "Audio Muted" : "Speaker On"}
            </button>
          </div>
        </div>

        {/* Live 16kHz Microphone Level Bar */}
        {isLive && (
          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-3">
            <span className="text-[11px] font-mono text-slate-500 shrink-0 tabular-nums">
              MIC 16kHz
            </span>
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0B2149] transition-transform duration-75 origin-left"
                style={{ transform: `scaleX(${Math.max(0.02, micLevel)})` }}
              />
            </div>
            <span className="text-[11px] font-mono text-slate-500 shrink-0 tabular-nums">
              OUT 24kHz PCM
            </span>
          </div>
        )}
      </div>

      {/* Live Bilingual Transcript Ledger */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-semibold text-slate-900">
              Live Interpretation Record
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{turns.length} completed turns</span>
          </div>

          {hasTranscript && (
            <button
              type="button"
              onClick={() => {
                setTurns([]);
                pendingInputRef.current = "";
                pendingOutputRef.current = "";
                setCurrentInputBuffer("");
                setCurrentOutputBuffer("");
              }}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Transcript
            </button>
          )}
        </div>

        {!hasTranscript ? (
          <div className="py-16 px-6 text-center max-w-md mx-auto">
            <p className="text-sm font-medium text-slate-900">
              {isLive
                ? "Listening for spoken legal statements..."
                : "No live interpretation recorded yet"}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              {isLive
                ? `Speak clearly into your microphone. Real-time spoken ${selectedLanguage.name} audio and synchronized bilingual transcripts will stream here.`
                : "Click Start Live Translation above to open a low-latency speech-to-speech channel. Afterward, run an Accuracy Audit on the captured transcript."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {/* Column Header */}
            <div className="grid grid-cols-1 md:grid-cols-2 bg-slate-50/50 text-[11px] font-medium text-slate-500">
              <div className="px-5 py-2.5 md:border-r border-slate-200">
                Spoken Source Transcript
              </div>
              <div className="px-5 py-2.5">
                Live Translated Output ({selectedLanguage.name})
              </div>
            </div>

            {turns.map((turn, idx) => (
              <div key={turn.id} className="grid grid-cols-1 md:grid-cols-2">
                <div className="p-5 md:border-r border-slate-200">
                  <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400 tabular-nums mb-1.5">
                    <span>Turn {String(idx + 1).padStart(2, "0")}</span>
                    <span aria-hidden="true">·</span>
                    <span>{turn.timestamp}</span>
                  </div>
                  <p className="text-sm font-serif leading-relaxed text-slate-800">
                    {turn.inputText || "—"}
                  </p>
                </div>
                <div className="p-5 bg-slate-50/30">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#15803D] mb-1.5">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Translated</span>
                  </div>
                  <p className="text-sm font-serif leading-relaxed text-slate-900">
                    {turn.outputText || "—"}
                  </p>
                </div>
              </div>
            ))}

            {(currentInputBuffer || currentOutputBuffer) && (
              <div className="grid grid-cols-1 md:grid-cols-2 bg-[#0B2149]/[0.02]">
                <div className="p-5 md:border-r border-slate-200">
                  <div className="text-[11px] font-mono text-[#0B2149] mb-1.5">
                    Streaming Input...
                  </div>
                  <p className="text-sm font-serif leading-relaxed text-slate-800">
                    {currentInputBuffer || "..."}
                  </p>
                </div>
                <div className="p-5">
                  <div className="text-[11px] font-mono text-[#0B2149] mb-1.5">
                    Streaming Translation...
                  </div>
                  <p className="text-sm font-serif leading-relaxed text-slate-900">
                    {currentOutputBuffer || "..."}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
