import { useCallback, useEffect, useRef, useState } from 'react';
import { Game as Simulation, emptyInput, type Mission } from './sim/game';
import { GameAudio } from './audio';
import { GameScene } from './scene/GameScene';
import { GameModal, Hud, type Snapshot } from './ui/Hud';

export default function Game() {
  const [game] = useState(() => new Simulation());
  const [audio] = useState(() => new GameAudio());
  const input = useRef(emptyInput());
  const [state, setState] = useState<Snapshot>(() => game.snapshot());
  const [selected, setSelected] = useState<Mission>('race');
  const [modal, setModal] = useState<'pause' | 'settings' | 'missions' | null>(null);
  const [muted, setMuted] = useState(false); const [volume, setVolume] = useState(.4);
  const snapshot = useCallback((next: Snapshot) => setState(next), []);
  const start = useCallback(() => { game.start(selected); input.current = emptyInput(); void audio.start(); setState(game.snapshot()); }, [game, audio, selected]);
  const closeModal = useCallback(() => { game.paused = false; setModal(null); setState(game.snapshot()); }, [game]);
  const openModal = useCallback((kind: 'pause' | 'settings' | 'missions') => { game.paused = true; input.current = emptyInput(); setModal(kind); setState(game.snapshot()); }, [game]);
  const toggleMute = () => { audio.setEnabled(muted); setMuted(!muted); };
  useEffect(() => {
    const keys = new Set<string>();
    const update = () => {
      input.current.swing = keys.has('Space'); input.current.zip = keys.has('KeyE');
      input.current.dive = keys.has('ShiftLeft') || keys.has('ShiftRight');
      input.current.stun = keys.has('KeyF');
      input.current.forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
      input.current.strafe = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    };
    const down = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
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
      onPointerDown={event => { if (!game.running || game.paused) return; event.currentTarget.setPointerCapture(event.pointerId); if (event.button === 2) input.current.zip = true; else input.current.swing = true; void audio.start(); }}
      onPointerUp={() => { input.current.swing = false; input.current.zip = false; }} onPointerCancel={() => { input.current.swing = false; input.current.zip = false; }}
      onPointerMove={event => { if (game.running && !game.paused && event.pointerType !== 'touch') input.current.yaw += event.movementX * .0022; }}>
      <GameScene game={game} audio={audio} input={input} onSnapshot={snapshot} />
    </div>
    <div className="game-vignette" />
    <div className="wind-lines" ref={element => { if (element) element.style.opacity = String(state.speed > 130 ? Math.min(.3, (state.speed - 130) / 500) : 0); }}><span /><span /><span /><span /></div>
    <Hud state={state} input={input} selected={selected} onStart={start} onPause={() => openModal('pause')} onSettings={() => openModal('settings')} onMissions={() => openModal('missions')} onMute={toggleMute} muted={muted} />
    {modal && <GameModal mode={modal} state={state} muted={muted} volume={volume} onClose={closeModal}
      onMission={mission => { setSelected(mission); game.start(mission); void audio.start(); closeModal(); }}
      onRestart={() => { game.start(game.mission); closeModal(); }} onMute={toggleMute}
      onVolume={value => { setVolume(value); audio.setVolume(value); }} />}
  </main>;
}