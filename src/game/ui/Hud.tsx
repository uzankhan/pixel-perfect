import { ArrowDown, ArrowRight, ArrowUpRight, Crosshair, Flag, MapPin, Pause, Play, Radio, RotateCcw, Settings2, Shield, Sun, Volume2, VolumeX, X, Zap, Gamepad2, Sparkles, Hand } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Game, Mission } from '../sim/game';
import type { Input } from '../sim/game';

export type Snapshot = ReturnType<Game['snapshot']>;
export function SpiderMark() {
  return <svg viewBox="0 0 48 64" fill="currentColor" aria-hidden="true"><ellipse cx="24" cy="36" rx="6" ry="14" /><ellipse cx="24" cy="17" rx="4" ry="6" /><g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M21 24 10 14 6 2M27 24 38 14 42 2M20 30 6 23 2 10M28 30 42 23 46 10M20 37 7 42 2 56M28 37 41 42 46 56M21 44 14 51 10 63M27 44 34 51 38 63" /></g></svg>;
}
export const missions = [
  { id: 'race' as const, name: 'Clifton Rush', detail: '6 hawa mein checkpoints', icon: Flag },
  { id: 'bomb' as const, name: 'Rooftop Emergency', detail: 'Chhat par device defuse karein', icon: Radio },
  { id: 'getaway' as const, name: 'Street Crackdown', detail: '3 suspects ko rokein', icon: Shield },
  { id: 'roam' as const, name: 'Free Roam', detail: 'Khuli duniya mein patrol', icon: MapPin },
];
function MiniMap({ state, game, practice }: { state: Snapshot; game: Game; practice: boolean }) {
  const playerY = 82; const ring = game.rings[state.ring];
  const rx = ring ? 82 + (ring.x - state.position.x) * .2 : 82;
  const ry = ring ? 82 + (ring.z - state.position.z) * .2 : 50;
  return <div className="minimap-wrap"><div className="minimap">
    <svg viewBox="0 0 164 164" aria-label="Patrol radar">
      {game.level.roads.map((path, i) => <polyline key={i} points={path.map(p => `${82 + (p[0] - state.position.x) * .2},${82 - (p[1] - state.position.z) * .2}`).join(' ')} fill="none" className="map-road" strokeWidth="3" />)}
      <path d="M82 82 54 34 110 34Z" className="map-cone" />
      <circle cx={Math.max(15, Math.min(148, rx))} cy={Math.max(18, Math.min(148, ry))} r="4" className="map-ring" />
      <circle cx="82" cy={playerY} r="9" fill="none" className="map-road" strokeWidth=".7" />
      <path d="M82 75 87 87 82 84 77 87Z" className="map-player" />
    </svg><span className="map-north">N</span>
  </div><div className="map-label">{practice ? 'TRAINING CITY' : 'CLIFTON · KARACHI'}</div></div>;
}
type HudProps = {
  state: Snapshot; input: React.RefObject<Input>; selected: Mission;
  onStart: () => void; onPause: () => void; onSettings: () => void; onMissions: () => void;
  onMute: () => void; muted: boolean;
  game: Game; practice: boolean; onControls: () => void;
};
export function Hud({ state, input, selected, game, practice, onControls, onStart, onPause, onSettings, onMissions, onMute, muted }: HudProps) {
  const missionId = state.running ? state.mission : selected;
  const mission = missions.find(m => m.id === missionId) ?? missions[0];
  const ring = game.rings[state.ring];
  const distance = ring ? Math.round(Math.hypot(ring.x - state.position.x, ring.y - state.position.y, ring.z - state.position.z)) : 0;
  const hold = (property: 'swing' | 'zip' | 'dive' | 'stun' | 'trick', value: boolean) => { input.current[property] = value; };
  const onHold = (property: 'swing' | 'zip' | 'dive' | 'stun' | 'trick') => ({
    onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); hold(property, true); },
    onPointerUp: () => hold(property, false), onPointerCancel: () => hold(property, false),
  });
  return <div className="hud">
    <div className="hud-top">
      <div>
        <div className="brand"><div className="brand-icon"><SpiderMark /></div><div className="brand-title">SPIDER-MAN<span>KARACHI PATROL</span></div></div>
        <div className="mission-panel">
          <div className="mission-heading"><Flag size={12} />{state.complete ? 'MISSION COMPLETE' : 'NEIGHBORHOOD ACTIVITY'}</div>
          <div className="mission-title">{mission?.name}</div>
          <div className="mission-detail">{missionId === 'race' ? `${state.ring} / 6 aerial checkpoints` : missionId === 'bomb' ? 'Reach the red rooftop beacon' : missionId === 'getaway' ? 'Secure the avenue' : 'The city is yours'}</div>
          {missionId === 'race' && <div className="mission-progress">{Array.from({ length: 6 }, (_, i) => <span key={i} className={i < state.ring ? 'filled' : ''} />)}</div>}
          <div className="mission-distance"><MapPin />{state.complete ? `${state.score.toLocaleString()} XP` : missionId === 'race' ? `${distance} m` : 'CLIFTON'}<Button variant="ghost" size="sm" title="Choose activity" aria-label="Choose activity" onClick={onMissions}><ArrowUpRight /></Button></div>
        </div>
      </div>
      <div className="district"><div className="eyebrow">{practice ? 'PRACTICE WORLD' : 'KARACHI · PAKISTAN'}</div><div className="district-name">{practice ? 'TRAINING CITY' : 'CLIFTON'}</div><div className="coordinates"><span className="live-dot" />{practice ? 'FICTIONAL CITY' : '24.8116° N · 67.0286° E'}</div></div>
      <div className="hud-tools">
        <div className="hud-label"><Sun size={13} />GOLDEN HOUR</div>
        <Button variant="ghost" size="icon" className="hud-button" title="Controls" aria-label="Controls" onClick={onControls}><Gamepad2 /></Button>
        <Button variant="ghost" size="icon" className="hud-button" title={muted ? 'Unmute audio' : 'Mute audio'} aria-label={muted ? 'Unmute audio' : 'Mute audio'} onClick={onMute}>{muted ? <VolumeX /> : <Volume2 />}</Button>
        <Button variant="ghost" size="icon" className="hud-button" title="Settings" aria-label="Settings" onClick={onSettings}><Settings2 /></Button>
        <Button variant="ghost" size="icon" className="hud-button" title="Pause" aria-label="Pause" onClick={onPause}><Pause /></Button>
      </div>
    </div>
    {state.running && <div className={`reticle ${state.mode === 'SWING' ? 'ready' : ''}`} />}
    {state.combo > 0 && <div className="combo"><strong>{state.combo}<small> ×</small></strong><span>COMBO</span></div>}
    {state.complete && <div className="toast-message">{missionId === 'bomb' ? 'BOMB DEFUSED' : 'CHALLENGE COMPLETE'}</div>}
    {state.running && <div className="mobile-steer">
      {[-1, 1].map(sign => <Button key={sign} variant="ghost" className="hud-button" aria-label={sign === -1 ? 'Steer left' : 'Steer right'}
        onPointerDown={event => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); input.current.strafe = sign; input.current.forward = 1; }}
        onPointerUp={() => { input.current.strafe = 0; input.current.forward = 0; }} onPointerCancel={() => { input.current.strafe = 0; input.current.forward = 0; }}>
        {sign === -1 ? <ArrowUpRight className="rotate-[-90deg]" /> : <ArrowUpRight />}
      </Button>)}
    </div>}
    <div className="hud-bottom">
      <div className="telemetry">
        <div className="status-label"><span className="live-dot" />{state.mode === 'PERCHED' ? 'READY FOR PATROL' : state.mode}</div>
        <div className="speed-value"><strong>{String(state.speed).padStart(3, '0')}</strong><span>KM/H</span></div>
        <div className="speed-line"><div className="speed-line-fill" ref={element => { if (element) element.style.width = `${Math.min(100, state.speed / 3.2)}%`; }} /></div>
        <div className="telemetry-details"><div><span>ALTITUDE</span>{state.altitude} M</div><div><span>{state.running ? 'TIME' : 'SUIT'}</span>{state.running ? `${Math.floor(state.elapsed / 60).toString().padStart(2, '0')}:${Math.floor(state.elapsed % 60).toString().padStart(2, '0')}` : 'ADVANCED'}</div></div>
        {missionId === 'getaway' && <div className="health-line" aria-label={`Health ${Math.round(state.health)}`}><span ref={element => { if (element) element.style.width = `${state.health}%`; }} /></div>}
      </div>
      <div className="launch-area">
        {!state.running ? <><span className="launch-caption">YOUR CITY. YOUR PLAYGROUND.</span><Button onClick={onStart} className="launch-button">START SWINGING<ArrowRight /></Button></> :
          <div className="activity-strip">
            <Button variant="ghost" {...onHold('swing')} title="Hold to swing" aria-label="Swing"><Crosshair />SWING<kbd>SPACE</kbd></Button>
            <Button variant="ghost" {...onHold('zip')} title="Point launch" aria-label="Web zip"><Zap />ZIP<kbd>E</kbd></Button>
            <Button variant="ghost" {...onHold('dive')} title="Dive / dodge" aria-label="Dive"><ArrowDown />DIVE<kbd>SHIFT</kbd></Button>
            <Button variant="ghost" {...onHold('trick')} title="Air trick" aria-label="Air trick"><Sparkles /><kbd>Q</kbd></Button>
            <Button variant="ghost" {...onHold('stun')} title="Web stun" aria-label="Web stun"><Hand /><kbd>F</kbd></Button>
          </div>}
      </div>
      <MiniMap state={state} game={game} practice={practice} />
    </div>
  </div>;
}
export function GameModal({ mode, state, muted, volume, onClose, onMission, onRestart, onMute, onVolume, quality, onQuality, sensitivity, onSensitivity, practice }: {
  mode: 'pause' | 'settings' | 'missions' | 'controls'; state: Snapshot; muted: boolean; volume: number;
  quality: 'balanced' | 'high'; onQuality: (q: 'balanced' | 'high') => void; sensitivity: number; onSensitivity: (v: number) => void; practice: boolean;
  onClose: () => void; onMission: (mission: Mission) => void; onRestart: () => void;
  onMute: () => void; onVolume: (volume: number) => void;
}) {
  return <div className="modal-backdrop" onClick={onClose}>
    <section className="game-modal" role="dialog" aria-modal="true" aria-label={mode === 'missions' ? 'City activities' : mode === 'pause' ? 'Patrol paused' : 'Settings'} onClick={event => event.stopPropagation()}>
      <div className="modal-header"><h2>{mode === 'missions' ? 'City Activities' : mode === 'pause' ? 'Patrol Paused' : mode === 'controls' ? 'Controls' : 'Settings'}</h2><Button variant="ghost" size="icon" aria-label="Close" onClick={onClose}><X /></Button></div>
      {mode === 'controls' ? <div className="control-list">{[
        ['W A S D / arrows', 'Chalein / hawa mein steering'], ['Mouse', 'Camera ghumayein'], ['Space / hold click', 'Jump / web swing'], ['E / right click', 'Web zip aur point launch'], ['Shift', 'Air dive / ground dodge'], ['Q', 'Hawa mein flip'], ['F', 'Dushman ko web se bandhein'], ['Left click (ground)', 'Punch combo'], ['R', 'Rooftop par wapas'], ['Esc / P', 'Pause'],
      ].map(([key, text]) => <div key={key}><kbd>{key}</kbd><span>{text}</span></div>)}</div> : mode === 'missions' ? missions.map(mission => <Button key={mission.id} variant="ghost" className="mission-choice" onClick={() => onMission(mission.id)}>
        <span className="choice-title"><mission.icon />{mission.name}<ArrowUpRight /></span><small>{mission.detail}</small>
      </Button>) : mode === 'settings' ? <>
        <div className="setting-row"><span>Audio</span><Button variant="secondary" onClick={onMute}>{muted ? <VolumeX /> : <Volume2 />}{muted ? 'Off' : 'On'}</Button></div>
        <label className="setting-row"><span>Master volume</span><input type="range" min="0" max="100" value={Math.round(volume * 100)} aria-label="Master volume" onChange={event => onVolume(Number(event.target.value) / 100)} /></label>
        <div className="setting-row"><span>Graphics</span><div className="quality-controls"><Button size="sm" variant={quality === 'balanced' ? 'default' : 'secondary'} onClick={() => onQuality('balanced')}>Balanced</Button><Button size="sm" variant={quality === 'high' ? 'default' : 'secondary'} onClick={() => onQuality('high')}>High</Button></div></div>
        <label className="setting-row"><span>Camera sensitivity</span><input type="range" min="0.001" max="0.006" step="0.0002" value={sensitivity} onChange={e => onSensitivity(Number(e.target.value))} /></label>
        <div className="setting-row"><span>City</span><span className="text-muted-foreground">{practice ? 'Training city' : 'Clifton, Karachi'}</span></div>
        <div className="modal-actions"><Button onClick={onClose}>BACK TO CITY<ArrowRight /></Button></div>
      </> : <>
        <div className="setting-row"><span>Patrol time</span><span>{Math.floor(state.elapsed / 60)}m {Math.floor(state.elapsed % 60)}s</span></div>
        <div className="setting-row"><span>Experience</span><span>{state.score.toLocaleString()} XP</span></div>
        <div className="modal-actions"><Button variant="secondary" onClick={onRestart}><RotateCcw />Restart</Button><Button onClick={onClose}><Play />Resume</Button></div>
      </>}
    </section>
  </div>;
}