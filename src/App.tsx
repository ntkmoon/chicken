import { useCallback, useEffect, useRef, useState } from 'react';
import { Infinity as InfinityIcon, Users } from 'lucide-react';
import { ArmoryScreen } from './components/ArmoryScreen';
import { BattleArena } from './components/BattleArena';
import { CoopLobby } from './components/CoopLobby';
import { HubScreen } from './components/HubScreen';
import { ResultModal } from './components/ResultModal';
import { GoldBadge, SpriteNumber } from './components/SpriteDigits';
import { StageSelect } from './components/StageSelect';
import { clearRoomCodeFromUrl, coopClient, readRoomCodeFromUrl } from './game/coopClient';
import { COOP_SLOT_COLORS, CoopMatchEndedPayload, CoopRoomSnapshot } from './game/coopTypes';
import {
  DEFAULT_SAVE,
  GAME_ASSETS,
  hydrateSaveFromDevice,
  loadSaveData,
  MAX_STAGE,
  persistSaveData,
} from './game/constants';
import { preloadCoreAssets } from './game/assetCache';
import { pollGamepad, resetGamepadState } from './game/gamepad';
import { sound } from './game/sound';
import { isTouchLikeDevice, requestAppFullscreen } from './hooks/usePlayViewport';
import {
  GameScreen,
  MatchSummary,
  PlayerSaveData,
  PlayMode,
  UpgradeKey,
} from './game/types';

export default function App() {
  const [saveData, setSaveData] = useState<PlayerSaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [playMode, setPlayMode] = useState<PlayMode>('TOURNAMENT');
  const [activeStage, setActiveStage] = useState<number>(() => loadSaveData().highestUnlockedStage);
  const [matchKey, setMatchKey] = useState(0);
  const [lastSummary, setLastSummary] = useState<MatchSummary | null>(null);
  const [showOptions, setShowOptions] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [coopRoom, setCoopRoom] = useState<CoopRoomSnapshot | null>(null);
  const [coopSelfId, setCoopSelfId] = useState<string | null>(null);
  const [coopResult, setCoopResult] = useState<CoopMatchEndedPayload | null>(null);
  const [inviteRoomCode, setInviteRoomCode] = useState<string | null>(() => readRoomCodeFromUrl());
  const storageHydratedRef = useRef(false);

  const appVersion = (import.meta.env.VITE_APP_VERSION as string | undefined)?.trim() || '1.0.1';

  useEffect(() => {
    if (inviteRoomCode) {
      setScreen('COOP_LOBBY');
    }
  }, [inviteRoomCode]);

  // Restore save from native Android SharedPreferences if newer than WebView localStorage
  useEffect(() => {
    let active = true;
    hydrateSaveFromDevice(loadSaveData()).then((hydrated) => {
      if (!active) return;
      storageHydratedRef.current = true;
      if (hydrated) {
        setSaveData(hydrated);
        setActiveStage(hydrated.highestUnlockedStage);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    sound.setMuted(saveData.muted);
    if (!storageHydratedRef.current) return;
    persistSaveData(saveData);
  }, [saveData]);

  // Warm up global sprite cache immediately so battle starts with 100% loaded equipment
  useEffect(() => {
    preloadCoreAssets(saveData.equippedWeaponId, saveData.equippedHelmetId);
  }, [saveData.equippedWeaponId, saveData.equippedHelmetId]);

  // Allow starting from the Title Screen or closing Options using a gamepad
  useEffect(() => {
    if (screen !== 'TITLE') return;
    resetGamepadState();
    let rafId = 0;
    const loop = () => {
      const gp = pollGamepad();
      if (gp.connected) {
        if (showOptions) {
          if (gp.cancelPressed || gp.pausePressed) {
            sound.dodge();
            setConfirmReset(false);
            setShowOptions(false);
          }
        } else if (gp.confirmPressed || gp.pausePressed) {
          sound.dodge();
          setScreen('UPGRADES');
          return;
        }
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [screen, showOptions]);

  const toggleMute = useCallback(() => {
    setSaveData((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const startTournamentStage = useCallback((stage: number) => {
    if (isTouchLikeDevice()) requestAppFullscreen();
    setLastSummary(null);
    setPlayMode('TOURNAMENT');
    setActiveStage(stage);
    setMatchKey((k) => k + 1);
    setScreen('PLAYING');
  }, []);

  const startEndlessArena = useCallback(() => {
    if (isTouchLikeDevice()) requestAppFullscreen();
    setLastSummary(null);
    setCoopRoom(null);
    setCoopResult(null);
    setPlayMode('ENDLESS');
    setActiveStage(1);
    setMatchKey((k) => k + 1);
    setScreen('PLAYING');
  }, []);

  const handleCoopMatchStart = useCallback((room: CoopRoomSnapshot, selfId: string) => {
    setLastSummary(null);
    setCoopResult(null);
    setCoopRoom(room);
    setCoopSelfId(selfId);
    setPlayMode(room.mode);
    setActiveStage(room.stage);
    setMatchKey((k) => k + 1);
    setScreen('PLAYING');
  }, []);

  const handleCoopFinish = useCallback(
    (result: CoopMatchEndedPayload) => {
      const me = result.players.find((p) => p.id === coopSelfId);
      const earnedGold = me?.goldShare ?? 0;
      setSaveData((prev) => {
        const nextCleared =
          result.victory &&
          result.mode === 'TOURNAMENT' &&
          !prev.clearedStages.includes(result.stage)
            ? [...prev.clearedStages, result.stage]
            : prev.clearedStages;
        const nextUnlocked =
          result.victory && result.mode === 'TOURNAMENT'
            ? Math.min(MAX_STAGE, Math.max(prev.highestUnlockedStage, result.stage + 1))
            : prev.highestUnlockedStage;
        return {
          ...prev,
          gold: prev.gold + earnedGold,
          clearedStages: nextCleared,
          highestUnlockedStage: nextUnlocked,
          endlessBestKills:
            result.mode === 'ENDLESS'
              ? Math.max(prev.endlessBestKills, result.kills)
              : prev.endlessBestKills,
          endlessBestWave:
            result.mode === 'ENDLESS'
              ? Math.max(prev.endlessBestWave, result.endlessWave)
              : prev.endlessBestWave,
        };
      });
      setCoopResult(result);
    },
    [coopSelfId]
  );

  const handleMatchFinish = useCallback((summary: MatchSummary) => {
    setSaveData((prev) => {
      const nextCleared =
        summary.victory &&
        summary.mode === 'TOURNAMENT' &&
        !prev.clearedStages.includes(summary.stage)
          ? [...prev.clearedStages, summary.stage]
          : prev.clearedStages;

      const nextUnlocked =
        summary.victory && summary.mode === 'TOURNAMENT'
          ? Math.min(MAX_STAGE, Math.max(prev.highestUnlockedStage, summary.stage + 1))
          : prev.highestUnlockedStage;

      return {
        ...prev,
        gold: prev.gold + summary.goldEarned,
        clearedStages: nextCleared,
        highestUnlockedStage: nextUnlocked,
        bestCombo: Math.max(prev.bestCombo, summary.maxCombo),
        endlessBestKills:
          summary.mode === 'ENDLESS'
            ? Math.max(prev.endlessBestKills, summary.kills)
            : prev.endlessBestKills,
        endlessBestWave:
          summary.mode === 'ENDLESS'
            ? Math.max(prev.endlessBestWave, summary.endlessWave)
            : prev.endlessBestWave,
      };
    });
    setLastSummary(summary);
  }, []);

  const handleUpgrade = useCallback((key: UpgradeKey, cost: number) => {
    setSaveData((prev) => {
      if (prev.gold < cost) return prev;
      return {
        ...prev,
        gold: prev.gold - cost,
        upgrades: {
          ...prev.upgrades,
          [key]: prev.upgrades[key] + 1,
        },
      };
    });
  }, []);

  const handleBuyWeapon = useCallback((id: string, cost: number) => {
    setSaveData((prev) => {
      if (prev.gold < cost || prev.unlockedWeapons.includes(id)) return prev;
      return {
        ...prev,
        gold: prev.gold - cost,
        unlockedWeapons: [...prev.unlockedWeapons, id],
        equippedWeaponId: id,
      };
    });
  }, []);

  const handleEquipWeapon = useCallback((id: string) => {
    setSaveData((prev) => {
      if (!prev.unlockedWeapons.includes(id)) return prev;
      return { ...prev, equippedWeaponId: id };
    });
  }, []);

  const handleBuyHelmet = useCallback((id: string, cost: number) => {
    setSaveData((prev) => {
      if (prev.gold < cost || prev.unlockedHelmets.includes(id)) return prev;
      return {
        ...prev,
        gold: prev.gold - cost,
        unlockedHelmets: [...prev.unlockedHelmets, id],
        equippedHelmetId: id,
      };
    });
  }, []);

  const handleEquipHelmet = useCallback((id: string) => {
    setSaveData((prev) => {
      if (!prev.unlockedHelmets.includes(id)) return prev;
      return { ...prev, equippedHelmetId: id };
    });
  }, []);

  const handleClaimGift = useCallback((amount: number) => {
    setSaveData((prev) => ({ ...prev, gold: prev.gold + amount }));
  }, []);

  const handleResetProgress = useCallback(() => {
    const fresh: PlayerSaveData = {
      ...DEFAULT_SAVE,
      upgrades: { ...DEFAULT_SAVE.upgrades },
      unlockedWeapons: [...DEFAULT_SAVE.unlockedWeapons],
      unlockedHelmets: [...DEFAULT_SAVE.unlockedHelmets],
      updatedAt: Date.now(),
    };
    storageHydratedRef.current = true;
    persistSaveData(fresh, false);
    setSaveData(fresh);
    setActiveStage(1);
    setConfirmReset(false);
    setShowOptions(false);
  }, []);

  const handleImportSave = useCallback((imported: PlayerSaveData) => {
    const stamped: PlayerSaveData = { ...imported, updatedAt: Date.now() };
    storageHydratedRef.current = true;
    persistSaveData(stamped, false);
    setSaveData(stamped);
    setActiveStage(stamped.highestUnlockedStage);
  }, []);

  if (screen === 'COOP_LOBBY') {
    return (
      <CoopLobby
        saveData={saveData}
        initialRoomCode={inviteRoomCode}
        onMatchStart={handleCoopMatchStart}
        onBack={() => {
          setInviteRoomCode(null);
          clearRoomCodeFromUrl();
          setCoopRoom(null);
          setCoopResult(null);
          setScreen('UPGRADES');
        }}
      />
    );
  }

  if (screen === 'PLAYING') {
    if (coopResult && coopRoom) {
      const isHost = coopClient.isHost();
      return (
        <div className="min-h-dvh bg-[#0c1017] text-slate-100 flex items-center justify-center p-4 p-safe">
          <div className="w-full max-w-lg bg-[#0f172a] border-2 border-slate-700 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="text-center space-y-1">
              <div className={`font-display text-2xl sm:text-3xl font-black ${coopResult.victory ? 'text-lime-400' : 'text-rose-400'}`}>
                {coopResult.victory ? 'CHIẾN THẮNG CO-OP!' : 'THẤT BẠI TOÀN ĐỘI'}
              </div>
              <div className="text-xs text-slate-400 font-mono-num">
                {coopResult.mode === 'ENDLESS' ? `VÔ TẬN · WAVE ${coopResult.endlessWave}` : `MÀN ${coopResult.stage}`} · Hạ {coopResult.kills} quái · {coopResult.durationSec}s
              </div>
            </div>

            <div className="space-y-2">
              {coopResult.players.map((pl) => {
                const col = COOP_SLOT_COLORS[pl.slot] ?? '#38BDF8';
                const isMe = pl.id === coopSelfId;
                return (
                  <div
                    key={pl.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-900/90 border"
                    style={{ borderColor: isMe ? col : 'rgba(148,163,184,0.25)' }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-black text-slate-950 shrink-0"
                        style={{ backgroundColor: col }}
                      >
                        P{pl.slot + 1}
                      </span>
                      <span className="text-sm font-bold text-white truncate">
                        {pl.name} {isMe ? '(Bạn)' : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-mono-num shrink-0">
                      <span className="text-rose-300">Gục {pl.downs}</span>
                      <span className="text-emerald-300">Cứu {pl.revives}</span>
                      <span className="text-amber-300 font-black">+{pl.goldShare.toLocaleString('en-US')} G</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                onClick={() => {
                  if (isHost) coopClient.send({ type: 'return_lobby' });
                  setCoopResult(null);
                  setScreen('COOP_LOBBY');
                }}
                className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-display text-sm font-black cursor-pointer whitespace-nowrap"
              >
                VỀ PHÒNG CHỜ CO-OP
              </button>
              <button
                onClick={() => {
                  coopClient.leaveRoom();
                  setCoopRoom(null);
                  setCoopResult(null);
                  setScreen('UPGRADES');
                }}
                className="min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold text-sm cursor-pointer whitespace-nowrap"
              >
                Rời phòng
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (lastSummary) {
      return (
        <ResultModal
          summary={lastSummary}
          saveData={saveData}
          onNextStage={() => startTournamentStage(Math.min(MAX_STAGE, lastSummary.stage + 1))}
          onReplay={() =>
            lastSummary.mode === 'ENDLESS'
              ? startEndlessArena()
              : startTournamentStage(lastSummary.stage)
          }
          onGoHub={() => {
            setLastSummary(null);
            setScreen('UPGRADES');
          }}
        />
      );
    }

    return (
      <BattleArena
        key={`${playMode}-${activeStage}-${matchKey}-${coopRoom?.code ?? 'solo'}`}
        saveData={saveData}
        mode={playMode}
        stage={activeStage}
        coopRoom={coopRoom}
        coopSelfId={coopSelfId}
        onCoopFinish={handleCoopFinish}
        onToggleMute={toggleMute}
        onFinish={handleMatchFinish}
        onAbortToMenu={() => {
          if (coopRoom) {
            coopClient.leaveRoom();
            setCoopRoom(null);
            setCoopResult(null);
          }
          setScreen('UPGRADES');
        }}
      />
    );
  }

  if (screen === 'UPGRADES') {
    return (
      <HubScreen
        saveData={saveData}
        onUpgrade={handleUpgrade}
        onOpenShop={() => setScreen('ARMORY')}
        onOpenStageSelect={() => setScreen('STAGE_SELECT')}
        onStartEndless={startEndlessArena}
        onOpenCoop={() => {
          setCoopRoom(null);
          setCoopResult(null);
          setScreen('COOP_LOBBY');
        }}
        onClaimGift={handleClaimGift}
        onImportSave={handleImportSave}
        onCloseToTitle={() => setScreen('TITLE')}
      />
    );
  }

  if (screen === 'STAGE_SELECT') {
    return (
      <StageSelect
        saveData={saveData}
        onStartStage={startTournamentStage}
        onStartEndless={startEndlessArena}
        onBack={() => setScreen('UPGRADES')}
      />
    );
  }

  if (screen === 'ARMORY') {
    return (
      <ArmoryScreen
        saveData={saveData}
        onBuyWeapon={handleBuyWeapon}
        onEquipWeapon={handleEquipWeapon}
        onBuyHelmet={handleBuyHelmet}
        onEquipHelmet={handleEquipHelmet}
        onBack={() => setScreen('UPGRADES')}
      />
    );
  }

  // Authentic Title Screen matching the trailer — full-bleed edge-to-edge with zero black sidebars
  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#0a0d12] text-slate-100 select-none">
      {/* Full-bleed Hero Background filling the entire display */}
      <img
        src={GAME_ASSETS.titleHeroBg}
        alt="Chicken Revolution: Warrior Hero"
        className="absolute inset-0 w-full h-full object-cover object-center"
      />
      {/* Subtle top/bottom legibility gradient so overlaid logo & strip pop cleanly */}
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-black/35 via-transparent to-black/65" />

      {/* Foreground Title Controls inside safe-area margin */}
      <div className="relative z-10 h-full w-full flex flex-col justify-between p-safe">
        {/* Top Row: Centered Logo + Version */}
        <div className="relative w-full pt-2 sm:pt-3 px-4 flex justify-center">
          <img
            src={GAME_ASSETS.titleLogo}
            alt="Chicken Revolutions"
            className="h-[clamp(56px,22dvh,128px)] max-w-[78%] w-auto object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.9)] pointer-events-none"
          />
          <span
            className="absolute top-2.5 right-4 font-mono-num text-[11px] sm:text-sm font-extrabold tracking-wider text-white pointer-events-none"
            style={{ textShadow: '0 2px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000' }}
          >
            V{appVersion}
          </span>
        </div>

        {/* Bottom Action Row + Compact Progress Strip */}
        <div className="w-full flex flex-col items-center gap-1.5 sm:gap-2 pb-1">
          <div className="w-full max-w-[920px] px-4 sm:px-8 flex items-end justify-between gap-4">
            {/* Bottom-left: DEFENSE badge (Endless Arena) */}
            <button
              onClick={() => {
                sound.dodge();
                startEndlessArena();
              }}
              className="group w-[clamp(74px,24dvh,148px)] flex flex-col items-center cursor-pointer transition-transform hover:scale-105 active:scale-95 shrink-0"
              title="Vào Đấu Trường Vô Tận (Endless Arena)"
            >
              <img
                src={GAME_ASSETS.defenseChickenBadge}
                alt="Defense Chicken II Revolutions"
                className="w-full h-auto object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.9)]"
              />
              <span
                className="mt-0.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-600/95 border border-black text-[9px] sm:text-[10px] font-extrabold text-white tracking-wide shadow"
              >
                <InfinityIcon className="w-3 h-3" />
                ARENA
              </span>
            </button>

            {/* Bottom-center: Giant glowing yellow PLAY button */}
            <button
              onClick={() => {
                sound.dodge();
                setScreen('UPGRADES');
              }}
              className="w-[clamp(124px,38dvh,228px)] cursor-pointer transition-transform hover:scale-105 active:scale-95 flex items-center justify-center shrink-0 mb-1"
              aria-label="Play"
            >
              <img
                src={GAME_ASSETS.labelPlay}
                alt="PLAY"
                className="w-full h-auto object-contain drop-shadow-[0_6px_0_rgba(0,0,0,0.85)]"
              />
            </button>

            {/* Bottom-right: Big glossy orange OPTION gear button */}
            <button
              onClick={() => {
                sound.dodge();
                setShowOptions(true);
              }}
              className="w-[clamp(48px,16dvh,88px)] aspect-square cursor-pointer transition-transform hover:scale-110 hover:rotate-12 active:scale-95 flex items-center justify-center shrink-0 mb-1"
              aria-label="Option"
              title="Cài đặt (Option)"
            >
              <img
                src={GAME_ASSETS.iconGearOption}
                alt="OPTION"
                className="w-full h-full object-contain drop-shadow-[0_5px_10px_rgba(0,0,0,0.85)] pointer-events-none"
              />
            </button>
          </div>

          {/* Compact progress summary + Co-op button integrated cleanly at the bottom */}
          <div className="w-full px-3 py-1 bg-[#090c12]/80 border-t border-white/10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] sm:text-xs font-mono-num text-slate-300 backdrop-blur-[2px]">
            <GoldBadge amount={saveData.gold} size="sm" />
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="inline-flex items-center gap-1.5">
              <span>STAGE</span>
              <SpriteNumber value={`${saveData.highestUnlockedStage}/128`} variant="bigWhite" digitHeightClass="h-3" />
            </span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="inline-flex items-center gap-1.5">
              <span>COMBO</span>
              <SpriteNumber value={saveData.bestCombo} variant="cyan" digitHeightClass="h-3" />
            </span>
            <span aria-hidden="true" className="hidden md:inline">·</span>
            <span className="hidden md:inline-flex items-center gap-1.5">
              <span>ARENA</span>
              <SpriteNumber value={saveData.endlessBestKills} variant="bigWhite" digitHeightClass="h-3" />
            </span>
            <button
              onClick={() => {
                sound.dodge();
                setCoopRoom(null);
                setCoopResult(null);
                setScreen('COOP_LOBBY');
              }}
              className="inline-flex items-center gap-1.5 min-h-[30px] px-3 py-0.5 rounded-full bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-400/70 text-emerald-200 font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              CO-OP 2–4 NGƯỜI
            </button>
          </div>
        </div>
      </div>

      {/* Authentic OPTION Modal (bg_19_c4c6d9eb.png) */}
      {showOptions && (
        <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative w-full max-w-[340px] aspect-[280/240] select-none">
            <img
              src={GAME_ASSETS.optionDialogFrame}
              alt="Option Menu"
              className="w-full h-full object-fill block rounded-2xl shadow-2xl"
            />

            <button
              onClick={() => {
                sound.dodge();
                setConfirmReset(false);
                setShowOptions(false);
              }}
              className="absolute -top-2.5 -right-2.5 w-8 h-8 rounded-full bg-slate-900 border border-slate-700 flex items-center justify-center hover:scale-105 transition-transform cursor-pointer z-30"
              aria-label="Đóng Option"
            >
              <img src={GAME_ASSETS.btnCloseGrayX} alt="X" className="w-4 h-4 object-contain pointer-events-none" />
            </button>

            {/* BGM Toggle slot */}
            <button
              onClick={toggleMute}
              className="absolute top-[7%] right-[5%] w-[43%] h-[19%] flex items-center justify-center cursor-pointer hover:bg-white/10 rounded-lg"
              aria-label={saveData.muted ? 'Bật nhạc nền' : 'Tắt nhạc nền'}
            >
              <img
                src={saveData.muted ? GAME_ASSETS.labelOff : GAME_ASSETS.labelOn}
                alt={saveData.muted ? 'OFF' : 'ON'}
                className="h-5 sm:h-6 w-auto object-contain pointer-events-none"
              />
            </button>

            {/* EFFECT Toggle slot */}
            <button
              onClick={toggleMute}
              className="absolute top-[29.5%] right-[5%] w-[43%] h-[19%] flex items-center justify-center cursor-pointer hover:bg-white/10 rounded-lg"
              aria-label={saveData.muted ? 'Bật hiệu ứng âm thanh' : 'Tắt hiệu ứng âm thanh'}
            >
              <img
                src={saveData.muted ? GAME_ASSETS.labelOff : GAME_ASSETS.labelOn}
                alt={saveData.muted ? 'OFF' : 'ON'}
                className="h-5 sm:h-6 w-auto object-contain pointer-events-none"
              />
            </button>

            {/* DATA RESET hotspot */}
            <button
              onClick={() => setConfirmReset(true)}
              className="absolute top-[53%] left-[5%] right-[5%] h-[19%] cursor-pointer hover:bg-rose-500/20 rounded-lg"
              aria-label="Data Reset"
            />

            {/* Inline Reset Confirmation Overlay */}
            {confirmReset && (
              <div className="absolute inset-3 bg-[#0e1726]/95 border-2 border-rose-500 rounded-xl flex flex-col items-center justify-center p-4 text-center space-y-3 z-20">
                <div className="text-sm font-bold text-rose-300">
                  Xóa toàn bộ tiến trình 128 màn, vàng và trang bị?
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleResetProgress}
                    className="px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 flex items-center justify-center cursor-pointer"
                    aria-label="Xác nhận xóa"
                  >
                    <img src={GAME_ASSETS.labelYes} alt="YES" className="h-5 w-auto object-contain" />
                  </button>
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="px-5 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 flex items-center justify-center cursor-pointer"
                    aria-label="Hủy"
                  >
                    <img src={GAME_ASSETS.labelNo} alt="NO" className="h-5 w-auto object-contain" />
                  </button>
                </div>
              </div>
            )}

            {/* OK button hotspot (baked into bg_19_c4c6d9eb.png) */}
            <button
              onClick={() => {
                sound.dodge();
                setConfirmReset(false);
                setShowOptions(false);
              }}
              className="absolute bottom-[5%] left-[28%] w-[44%] h-[19%] cursor-pointer hover:bg-white/10 rounded-xl transition-colors"
              aria-label="OK"
            />
          </div>
        </div>
      )}
    </div>
  );
}
