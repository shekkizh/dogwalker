'use client';

import { useEffect, useRef, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import { residentVoice } from '@/lib/town/resident-voice';

let currentVoice: HTMLAudioElement | null = null;

export function ResidentSpeech({
  resident,
  line,
  sound,
}: {
  resident: string;
  line: string;
  sound: boolean;
}) {
  const source = residentVoice(resident, line);
  if (!sound || !source) return null;
  return <VoiceButton key={source} resident={resident} source={source} />;
}

function VoiceButton({
  resident,
  source,
}: {
  resident: string;
  source: string;
}) {
  const player = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    audio.src = source;
    player.current = audio;
    function stopped() {
      setPlaying(false);
    }
    audio.addEventListener('pause', stopped);
    audio.addEventListener('ended', stopped);
    return () => {
      audio.pause();
      audio.removeEventListener('pause', stopped);
      audio.removeEventListener('ended', stopped);
      if (currentVoice === audio) currentVoice = null;
      player.current = null;
    };
  }, [source]);

  function listen() {
    const audio = player.current;
    if (!audio) return;
    if (currentVoice) currentVoice.pause();
    if (playing) return;
    currentVoice = audio;
    audio.currentTime = 0;
    setFailed(false);
    setPlaying(true);
    void audio.play().catch((error) => {
      if (player.current !== audio || error?.name === 'AbortError') return;
      setPlaying(false);
      setFailed(true);
    });
  }
  return (
    <button
      type="button"
      className="resident-listen"
      aria-label={
        playing
          ? `Stop ${resident}’s voice`
          : `Listen to ${resident} · AI voice`
      }
      aria-pressed={playing}
      onClick={listen}
    >
      {playing ? <Square size={12} /> : <Volume2 size={14} />}
      <span>{failed ? 'Retry voice' : playing ? 'Stop' : 'Listen'}</span>
      <small>AI voice</small>
    </button>
  );
}
