import React, { useEffect, useState } from 'react';
import { RulesView } from './components/RulesEncyclopedia/RulesView';
import { StrategyAcademyView } from './components/StrategyAcademy/StrategyAcademyView';
import { TutorialView } from './components/Tutorial/TutorialView';
import {
  createGameState,
  DEFAULT_CLASSIC_RULES,
  DEFAULT_PLAYER_COLORS,
} from './engine/gameState';
import { usePwa } from './hooks/usePwa';
import { GamePage } from './pages/GamePage';
import { LobbyPage } from './pages/LobbyPage';
import { SettingsSavesPage } from './pages/SettingsSavesPage';
import { SetupPage } from './pages/SetupPage';
import {
  type GlobalAppSettings,
  loadAppSettings,
  loadAutoGame,
  saveAppSettings,
} from './storage/saveManager';
import { loadLifetimeStatistics } from './storage/statistics';
import type { GameRulesConfig, GameState, PlayerSetupConfig } from './types/game';
import { setSoundEnabled } from './utils/sound';

type AppRoute = 'lobby' | 'setup' | 'game' | 'tutorial' | 'rules' | 'academy' | 'settings';

export const App: React.FC = () => {
  const [route, setRoute] = useState<AppRoute>('lobby');
  const [setupPreset, setSetupPreset] = useState<'single' | 'hotseat' | 'custom'>('single');
  const [activeGame, setActiveGame] = useState<GameState | null>(null);
  const [lastSetup, setLastSetup] = useState<{
    players: PlayerSetupConfig[];
    rules: GameRulesConfig;
  } | null>(null);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [settings, setSettings] = useState<GlobalAppSettings>(() => loadAppSettings());

  const pwa = usePwa();

  useEffect(() => {
    setSoundEnabled(settings.enableSound);
    document.documentElement.classList.toggle('reduce-motion', !settings.enableAnimations);
    saveAppSettings(settings);
  }, [settings]);

  const startQuickGame = () => {
    const players: PlayerSetupConfig[] = [
      { name: '大亨（你）', isAI: false, aiDifficulty: 3, token: 'crown', color: DEFAULT_PLAYER_COLORS[0] },
      { name: '阿尔法资本', isAI: true, aiDifficulty: 2, token: 'car', color: DEFAULT_PLAYER_COLORS[1] },
      { name: '翡翠大亨', isAI: true, aiDifficulty: 3, token: 'sailboat', color: DEFAULT_PLAYER_COLORS[2] },
      { name: '维港巨子', isAI: true, aiDifficulty: 4, token: 'castle', color: DEFAULT_PLAYER_COLORS[3] },
    ];
    const rules: GameRulesConfig = {
      ...DEFAULT_CLASSIC_RULES,
      showBeginnerHints: settings.showBeginnerHints,
      enableSound: settings.enableSound,
      enableAnimations: settings.enableAnimations,
    };
    setLastSetup({ players, rules });
    setActiveGame(createGameState(players, rules));
    setRoute('game');
  };

  const startCustomGame = (players: PlayerSetupConfig[], rules: GameRulesConfig) => {
    setLastSetup({ players, rules });
    setActiveGame(createGameState(players, rules));
    setRoute('game');
  };

  const handlePlayAgain = () => {
    if (lastSetup) {
      setActiveGame(createGameState(lastSetup.players, lastSetup.rules));
    } else {
      startQuickGame();
    }
  };

  const handleContinueAutoSave = () => {
    const slot = loadAutoGame();
    if (slot) {
      setActiveGame(slot.state);
      setRoute('game');
    }
  };

  return (
    <>
      {pwa.updateReady && (
        <div
          style={{
            position: 'fixed',
            top: 'calc(10px + var(--safe-top))',
            right: 12,
            zIndex: 120,
            background: '#0e6b4e',
            border: '1px solid #f2ce6e',
            color: '#fcfaf4',
            padding: '8px 12px',
            borderRadius: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 12.5,
            boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
          }}
        >
          <span>发现新版本可用</span>
          <button type="button" className="btn btn-gold btn-sm" onClick={pwa.applyUpdate}>
            立即更新
          </button>
        </div>
      )}

      {route === 'lobby' && (
        <LobbyPage
          autoSave={loadAutoGame()}
          stats={loadLifetimeStatistics()}
          canInstallPwa={pwa.canInstall}
          isOffline={pwa.isOffline}
          onQuickStart={startQuickGame}
          onContinueGame={handleContinueAutoSave}
          onOpenSetup={(preset) => {
            setSetupPreset(preset);
            setRoute('setup');
          }}
          onOpenTutorial={() => setRoute('tutorial')}
          onOpenRules={() => setRoute('rules')}
          onOpenAcademy={() => setRoute('academy')}
          onOpenSettings={() => setRoute('settings')}
          onInstallPwa={pwa.promptInstall}
        />
      )}

      {route === 'setup' && (
        <SetupPage
          initialPreset={setupPreset}
          defaultHints={settings.showBeginnerHints}
          defaultSound={settings.enableSound}
          defaultAnimations={settings.enableAnimations}
          onStartGame={startCustomGame}
          onBack={() => setRoute('lobby')}
        />
      )}

      {route === 'game' && activeGame && (
        <GamePage
          key={activeGame.id}
          initialState={activeGame}
          settings={settings}
          onExitToLobby={() => setRoute('lobby')}
          onPlayAgain={handlePlayAgain}
          onOpenRulesOverlay={() => setShowRulesModal(true)}
        />
      )}

      {route === 'tutorial' && (
        <TutorialView
          onExit={() => setRoute('lobby')}
          onStartRealGame={startQuickGame}
        />
      )}

      {route === 'rules' && <RulesView onExit={() => setRoute('lobby')} />}

      {route === 'academy' && (
        <StrategyAcademyView
          onLaunchScenario={(scenarioState) => {
            setActiveGame(scenarioState);
            setRoute('game');
          }}
          onExit={() => setRoute('lobby')}
        />
      )}

      {route === 'settings' && (
        <SettingsSavesPage
          settings={settings}
          onUpdateSettings={setSettings}
          onLoadGameState={(loadedState) => {
            setActiveGame(loadedState);
            setRoute('game');
          }}
          onBack={() => setRoute('lobby')}
        />
      )}

      {showRulesModal && (
        <div className="modal-backdrop" onClick={() => setShowRulesModal(false)}>
          <div
            className="modal-sheet"
            style={{ maxWidth: 920 }}
            onClick={(e) => e.stopPropagation()}
          >
            <RulesView onExit={() => setShowRulesModal(false)} />
          </div>
        </div>
      )}
    </>
  );
};
