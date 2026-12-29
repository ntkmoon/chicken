import { Home } from 'lucide-react';
import { GAME_ASSETS, MAX_STAGE } from '../game/constants';
import { sound } from '../game/sound';
import { MatchSummary, PlayerSaveData } from '../game/types';
import { SpriteNumber } from './SpriteDigits';

interface ResultModalProps {
  summary: MatchSummary;
  saveData: PlayerSaveData;
  onNextStage: () => void;
  onReplay: () => void;
  onGoHub: () => void;
}

export function ResultModal({
  summary,
  saveData,
  onNextStage,
  onReplay,
  onGoHub,
}: ResultModalProps) {
  const canNext = summary.victory && summary.mode === 'TOURNAMENT' && summary.stage < MAX_STAGE;

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleGoHub = () => {
    sound.dodge();
    onGoHub();
  };

  const handleOkAction = () => {
    sound.dodge();
    if (summary.mode === 'TOURNAMENT' && summary.victory) {
      if (canNext) {
        onNextStage();
      } else {
        onGoHub();
      }
      return;
    }
    // Defeat or Endless Arena: OK replays directly; Home button in top-left returns to Hub
    onReplay();
  };

  return (
    <div className="h-dvh w-screen bg-[#0c1017] flex items-center justify-center p-safe relative overflow-hidden select-none">
      <img
        src={GAME_ASSETS.groundForest}
        alt=""
        className="absolute inset-0 w-full h-full object-cover opacity-20 blur-[2px] pointer-events-none"
      />

      {/* Home button pinned to top-left corner inside safe area */}
      <button
        onClick={handleGoHub}
        className="fixed z-30 w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#13223b]/95 hover:bg-[#1d345a] active:scale-95 border-2 border-sky-400/70 text-amber-300 shadow-[0_4px_12px_rgba(0,0,0,0.65)] flex items-center justify-center transition-transform cursor-pointer"
        style={{
          top: 'max(12px, env(safe-area-inset-top, 0px))',
          left: 'max(14px, env(safe-area-inset-left, 0px))',
        }}
        aria-label="Về màn hình chính"
        title="Về màn hình chính"
      >
        <Home className="w-6 h-6 stroke-[2.4]" />
      </button>

      <div className="relative z-10 w-full h-full flex items-center justify-center px-3 py-2">
        {/* Case 1: Tournament Stage Clear using bg_16_c78446cb.png */}
        {summary.mode === 'TOURNAMENT' && summary.victory && (
          <div className="relative h-[min(86dvh,336px)] aspect-[320/268] max-w-[92vw] select-none">
            <img
              src={GAME_ASSETS.stageClearFrame}
              alt="Stage Clear"
              className="w-full h-full object-fill block drop-shadow-2xl"
            />
            {/* Stage & Combo badge in empty top-left slot (leaving baked-in TOTAL clean) */}
            <div className="absolute top-[22%] left-[3.5%] w-[41.5%] h-[12%] flex items-center justify-center gap-1 pointer-events-none">
              <span
                className="font-mono-num text-[11px] font-extrabold text-amber-200 whitespace-nowrap"
                style={{ textShadow: '0 1.5px 0 #000, 0 0 3px #000' }}
              >
                Màn
              </span>
              <SpriteNumber value={summary.stage} variant="outlined" digitHeightClass="h-3.5" />
              <span
                className="font-mono-num text-[10px] font-extrabold text-white/90"
                style={{ textShadow: '0 1px 0 #000' }}
              >
                ·
              </span>
              <span
                className="font-mono-num text-[11px] font-extrabold text-cyan-100 whitespace-nowrap"
                style={{ textShadow: '0 1.5px 0 #000, 0 0 3px #000' }}
              >
                Combo
              </span>
              <SpriteNumber value={summary.maxCombo} variant="cyan" digitHeightClass="h-3.5" />
            </div>
            {/* KILL row */}
            <div className="absolute top-[36%] left-[46%] w-[49%] h-[12%] flex items-center justify-center pointer-events-none">
              <SpriteNumber value={summary.kills} variant="bigWhite" digitHeightClass="h-4" />
            </div>
            {/* GOLD row */}
            <div className="absolute top-[50%] left-[46%] w-[49%] h-[12%] flex items-center justify-center gap-1 pointer-events-none">
              <span className="font-mono-num text-sm font-extrabold text-amber-300">+</span>
              <SpriteNumber
                value={summary.goldEarned.toLocaleString('en-US')}
                variant="outlined"
                digitHeightClass="h-4"
              />
            </div>
            {/* PLAY TIME row */}
            <div className="absolute top-[63.5%] left-[46%] w-[49%] h-[12%] flex items-center justify-center pointer-events-none">
              <SpriteNumber
                value={formatTime(summary.durationSec)}
                variant="bigWhite"
                digitHeightClass="h-4"
              />
            </div>
            {/* OK button hotspot (baked into bg_16_c78446cb.png) — advances to next stage (or Hub at stage 128) */}
            <button
              onClick={handleOkAction}
              className="absolute bottom-[4%] left-[32%] w-[36%] h-[18%] cursor-pointer hover:bg-white/15 active:scale-95 rounded-xl transition-all"
              aria-label={canNext ? `OK - Sang màn ${summary.stage + 1}` : 'OK - Về màn hình chính'}
            />
          </div>
        )}

        {/* Case 2: Endless Arena Result using bg_25_7faebfc8.png */}
        {summary.mode === 'ENDLESS' && (
          <div className="flex flex-col items-center justify-center gap-2 max-h-[90dvh]">
            <div className="flex items-center justify-center gap-3 shrink-0">
              <img src={GAME_ASSETS.labelArenaOrange} alt="ARENA" className="h-5 sm:h-6 w-auto object-contain" />
              <div className="flex items-center gap-1.5">
                <img src={GAME_ASSETS.labelWaveRed} alt="WAVE" className="h-4 sm:h-5 w-auto object-contain" />
                <SpriteNumber value={summary.endlessWave} variant="glow" digitHeightClass="h-5" />
              </div>
            </div>
            <div className="relative h-[min(70dvh,230px)] aspect-[320/196] max-w-[92vw] select-none">
              <img
                src={GAME_ASSETS.endlessResultFrame}
                alt="Endless Result"
                className="w-full h-full object-fill block drop-shadow-2xl"
              />
              <div className="absolute top-[41%] left-[61%] w-[32%] h-[13%] flex items-center justify-center pointer-events-none">
                <SpriteNumber value={saveData.endlessBestKills} variant="bigWhite" digitHeightClass="h-4" />
              </div>
              <div className="absolute top-[58%] left-[61%] w-[32%] h-[13%] flex items-center justify-center pointer-events-none">
                <SpriteNumber value={summary.kills} variant="bigWhite" digitHeightClass="h-4" />
              </div>
              <div className="absolute top-[75%] left-[61%] w-[32%] h-[13%] flex items-center justify-center gap-0.5 pointer-events-none">
                <span className="font-mono-num text-sm font-extrabold text-amber-300">+</span>
                <SpriteNumber
                  value={summary.goldEarned.toLocaleString('en-US')}
                  variant="outlined"
                  digitHeightClass="h-4"
                />
              </div>
              <button
                onClick={handleOkAction}
                className="absolute bottom-[-8%] left-1/2 -translate-x-1/2 min-w-[112px] h-10 px-6 rounded-xl bg-[#0b2338] hover:bg-[#143757] active:scale-95 border-2 border-black shadow-[0_3px_0_rgba(0,0,0,0.85)] font-display text-xl font-black text-white tracking-wider cursor-pointer transition-transform flex items-center justify-center"
                style={{ textShadow: '0 2px 0 #000' }}
                aria-label="OK - Chơi lại Vô Tận"
              >
                OK
              </button>
            </div>
          </div>
        )}

        {/* Case 3: Tournament Defeat using bg_17_5ee0af49.png + bg_15_2ad47ec1.png */}
        {summary.mode === 'TOURNAMENT' && !summary.victory && (
          <div className="flex flex-col items-center justify-center gap-1.5 sm:gap-2.5 max-h-[92dvh]">
            <img
              src={GAME_ASSETS.gameOverBanner}
              alt="Game Over"
              className="h-[min(18dvh,78px)] w-auto object-contain drop-shadow-2xl shrink-0"
            />
            <div className="relative h-[min(68dvh,252px)] aspect-[320/240] max-w-[92vw] select-none">
              <img
                src={GAME_ASSETS.blueBoxFrame}
                alt=""
                className="w-full h-full object-fill block drop-shadow-2xl"
              />
              <div className="absolute inset-0 px-5 pt-4 pb-3 flex flex-col items-center justify-between text-center">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-center gap-2 text-xs font-bold text-sky-300">
                    <span>Màn</span>
                    <SpriteNumber value={summary.stage} variant="outlined" digitHeightClass="h-3.5" />
                    <span>· Hạ</span>
                    <SpriteNumber value={summary.kills} variant="bigWhite" digitHeightClass="h-3.5" />
                    <span>· Combo</span>
                    <SpriteNumber value={summary.maxCombo} variant="cyan" digitHeightClass="h-3.5" />
                  </div>
                  <div className="flex items-center justify-center gap-1 pt-0.5">
                    <span className="font-mono-num text-sm font-extrabold text-amber-300">+</span>
                    <SpriteNumber
                      value={summary.goldEarned.toLocaleString('en-US')}
                      variant="outlined"
                      digitHeightClass="h-4"
                    />
                    <span className="font-mono-num text-xs font-bold text-amber-200 ml-1">G</span>
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-100/95 leading-snug max-w-[260px]">
                    Ấn OK để đánh lại màn {summary.stage}, hoặc bấm nút Ngôi nhà để nâng cấp!
                  </p>
                </div>
                <button
                  onClick={handleOkAction}
                  className="min-w-[116px] h-10 sm:h-11 px-7 rounded-xl bg-[#0b2338] hover:bg-[#143757] active:scale-95 border-2 border-black shadow-[0_3px_0_rgba(0,0,0,0.85)] font-display text-xl font-black text-white tracking-wider cursor-pointer transition-transform flex items-center justify-center"
                  style={{ textShadow: '0 2px 0 #000' }}
                  aria-label={`OK - Đánh lại màn ${summary.stage}`}
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
