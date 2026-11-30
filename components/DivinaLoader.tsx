"use client";
import { useEffect, useState } from "react";
import { Divina } from "@/components/Divina";

/** Tiny thinking Divina to use in place of a spinner inside buttons. */
export function DivinaMini({ size = 20 }: { size?: number }) {
  return <Divina mood="thinking" size={size} lively={false} className="shrink-0" />;
}

/** Bigger Divina working on something, cycling through what she is doing so it feels alive. */
export function DivinaWorking({ messages, size = 72 }: { messages: string[]; size?: number }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (messages.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % messages.length), 3500);
    return () => clearInterval(t);
  }, [messages.length]);
  return <Divina mood="thinking" size={size} bubble={messages[i % messages.length]} lively={false} />;
}
