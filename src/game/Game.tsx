import { useCallback, useEffect, useRef, useState } from 'react';
import { Game as Simulation, emptyInput, type Mission } from './sim/game';
import { GameAudio } from './audio';
import { GameScene } from './scene/GameScene';
import { GameModal, Hud, type Snapshot } from './ui/Hud';
import { BoxQuery, type WorldQuery } from './sim/world';
import { FALLBACK, KARACHI, fallbackBoxes } from './sim/levels';
import type { CityStatus } from './scene/KarachiTiles';
import { Button } from '@/components/ui/button';
import { ArrowRight, MapPin, LoaderCircle } from 'lucide-react';

export default function Game() {
  const [game] = useState(() => new Simulation(new BoxQuery(fallbackBoxes()), FALLBACK));
  const [audio] = useState(() => new GameAudio());
  const input = useRef(emptyInput());
  const [state, setState] = useState<Snapshot>(() => game.snapshot());
  const [selected, setSelected] = useState<Mission>('race');
  const [modal, setModal] = useState<'pause' | 'settings' | 'missions' | 'controls' | null>(null);
  const [practice, setPractice] = useState(false);
  const [cityStatus, setCityStatus] = useState<CityStatus>('loading');
  const [quality, setQuality] = useState<'balanced' | 'high'>('balanced');
  const [attribution, setAttribution] = useState('');
  const [sensitivity, setSensitivity] = useState(0.0022);
  const onCityReady = useCallback((query: WorldQuery) => { game.setWorld(query, KARACHI); setState(game.snapshot()); }, [game]);
  const enterPractice = useCallback(() => { game.setWorld(new BoxQuery(fallbackBoxes()), FALLBACK); setPractice(true); setCityStatus('practice'); setState(game.snapshot()); }, [game]);
  useEffect(() => { if (new URLSearchParams(window.location.search).get('world') === 'practice') enterPractice(); }, [enterPractice]);
  const [muted, setMuted] = useState(false); const [volume, setVolume] = useState(.4);
  const snapshot = useCallback((next: Snapshot) => setState(next), []);
  const start = useCallback(() => { if (cityStatus !== 'ready' && cityStatus !== 'practice') return; game.start(selected); input.current = emptyInput(); void audio.start(); setState(game.snapshot()); }, [game, audio, selected, cityStatus]);
  const closeModal = useCallback(() => { game.paused = false; setModal(null); setState(game.snapshot()); }, [game]);
  const openModal = useCallback((kind: 'pause' | 'settings' | 'missions' | 'controls') => { game.paused = true; input.current = emptyInput(); setModal(kind); setState(game.snapshot()); }, [game]);
  const toggleMute = () => { audio.setEnabled(muted); setMuted(!muted); };
  useEffect(() => {
    const keys = new Set<string>();
    const update = () => {
      input.current.swing = keys.has('Space'); input.current.zip = keys.has('KeyE');
      input.current.dive = keys.has('ShiftLeft') || keys.has('ShiftRight');
      input.current.stun = keys.has('KeyF');
      input.current.trick = keys.has('KeyQ');
      input.current.forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
      input.current.strafe = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    };
    const down = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      if (event.repeat && ['Escape', 'KeyP', 'KeyR', 'KeyH'].includes(event.code)) return;
      if (event.code === 'KeyH') { openModal('controls'); return; }
      if (event.code === 'KeyR' && game.running) { game.start(game.mission); setState(game.snapshot()); return; }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
      if (event.code === 'Escape' || event.code === 'KeyP') { if (game.paused) closeModal(); else openModal('pause'); return; }
      if (event.code === 'Space' && !game.running) start();
      keys.add(event.code); update();
    };
    const up = (event: KeyboardEvent) => { keys.delete(event.code); update(); };
    const blur = () => { keys.clear(); input.current = emptyInput(); if (game.running) openModal('pause'); };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }, [game, start, closeModal, openModal]);
  useEffect(() => () => audio.dispose(), [audio]);
  return <main className="game-shell" aria-label="Spider-Man City in Motion">
    <div className="game-scene" onContextMenu={event => event.preventDefault()}
      onPointerDown={event => { if (!game.running || game.paused) return; event.currentTarget.setPointerCapture(event.pointerId); if (event.button === 2) input.current.zip = true; else if (game.mode === 'GROUND' || game.mode === 'ROLL') input.current.attack = true; else input.current.swing = true; void audio.start(); }}
      onPointerUp={() => { input.current.swing = false; input.current.zip = false; input.current.attack = false; }} onPointerCancel={() => { input.current.swing = false; input.current.zip = false; input.current.attack = false; }}
      onPointerMove={event => { if (game.running && !game.paused && event.pointerType !== 'touch') { input.current.yaw += event.movementX * sensitivity; input.current.pitch = Math.max(-.25, Math.min(1.05, input.current.pitch + event.movementY * sensitivity)); } }}>
      <GameScene game={game} audio={audio} input={input} onSnapshot={snapshot} practice={practice} quality={quality} onCityReady={onCityReady} onCityStatus={setCityStatus} onAttribution={setAttribution} />
    </div>
    <div className="game-vignette" />
    <div className="wind-lines" ref={element => { if (element) element.style.opacity = String(state.speed > 130 ? Math.min(.3, (state.speed - 130) / 500) : 0); }}><span /><span /><span /><span /></div>
    <Hud state={state} input={input} selected={selected} game={game} practice={practice} onControls={() => openModal('controls')} onStart={start} onPause={() => openModal('pause')} onSettings={() => openModal('settings')} onMissions={() => openModal('missions')} onMute={toggleMute} muted={muted} />
    {!practice && <div className="google-credit"><span>Google</span><small>{attribution || 'Map data © Google'}</small></div>}
    {(cityStatus === 'loading' || cityStatus === 'unavailable') && <div className="city-loading">
      <MapPin size={25} className="text-accent" /><div className="eyebrow">KARACHI · PAKISTAN</div>
      <h1>{cityStatus === 'loading' ? 'Clifton ki duniya load ho rahi hai' : 'Karachi ki 3D duniya abhi dastiyab nahi'}</h1>
      <p>{cityStatus === 'loading' ? 'Google ki asli buildings aur sarakein aa rahi hain.' : 'Google 3D coverage ya access is jagah load nahi hua. Training city asli Karachi nahi hai.'}</p>
      {cityStatus === 'loading' && <LoaderCircle className="loading-spinner" />}
      <Button variant="secondary" onClick={enterPractice}>TRAINING CITY KHELEIN<ArrowRight /></Button>
    </div>}
    {modal && <GameModal mode={modal} state={state} muted={muted} volume={volume} onClose={closeModal}
      quality={quality} onQuality={setQuality} sensitivity={sensitivity} onSensitivity={setSensitivity} practice={practice}
      onMission={mission => { setSelected(mission); if (cityStatus === 'ready' || cityStatus === 'practice') { game.start(mission); void audio.start(); } closeModal(); }}
      onRestart={() => { game.start(game.mission); closeModal(); }} onMute={toggleMute}
      onVolume={value => { setVolume(value); audio.setVolume(value); }} />}
  </main>;
}