import React, { useState } from 'react';
import { ALL_TOKENS } from '../engine/gameState';
import {
  clearAutoGame,
  deleteManualSave,
  exportSaveToJson,
  type GlobalAppSettings,
  importSaveFromJson,
  listManualSaves,
  loadAutoGame,
} from '../storage/saveManager';
import { getFavoriteToken, loadLifetimeStatistics } from '../storage/statistics';
import type { AIDifficulty, GameState, SaveSlot } from '../types/game';

interface SettingsSavesPageProps {
  settings: GlobalAppSettings;
  onUpdateSettings: (next: GlobalAppSettings) => void;
  onLoadGameState: (state: GameState) => void;
  onBack: () => void;
}

export const SettingsSavesPage: React.FC<SettingsSavesPageProps> = ({
  settings,
  onUpdateSettings,
  onLoadGameState,
  onBack,
}) => {
  const [autoSave, setAutoSave] = useState<SaveSlot | null>(() => loadAutoGame());
  const [manualSaves, setManualSaves] = useState<SaveSlot[]>(() => listManualSaves());
  const [importText, setImportText] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const stats = loadLifetimeStatistics();
  const favToken = ALL_TOKENS.find((t) => t.id === getFavoriteToken(stats))?.label ?? '黄金王冠';

  const avgMin =
    stats.totalGames > 0
      ? Math.round(stats.totalDurationMs / stats.totalGames / 60000)
      : 0;

  const handleDownloadJson = (slot: SaveSlot) => {
    const json = exportSaveToJson(slot.state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fortune-empire-${slot.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    const res = importSaveFromJson(importText);
    if (!res.ok) {
      setMessage(`导入失败：${res.error}`);
      return;
    }
    setMessage('存档校验通过，正在加载对局...');
    onLoadGameState(res.state);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      const res = importSaveFromJson(content);
      if (!res.ok) {
        setMessage(`文件校验失败：${res.error}`);
      } else {
        onLoadGameState(res.state);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', padding: '18px 14px 48px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
        }}
      >
        <div>
          <span style={{ fontSize: 12, color: '#f2ce6e', fontWeight: 700, letterSpacing: 2 }}>
            本地数据中心 · 设置、存档与长期战绩
          </span>
          <h1 style={{ margin: '4px 0 0', fontFamily: 'var(--font-serif)', fontSize: 26 }}>
            游戏设置与存档管理
          </h1>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
          返回大厅
        </button>
      </div>

      {/* Preferences */}
      <div className="card-surface" style={{ padding: 18, marginBottom: 16 }}>
        <h2 style={{ margin: '0 0 12px', fontSize: 17, color: '#f2ce6e' }}>体验与视听设置</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, fontSize: 13.5 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              type="checkbox"
              checked={settings.enableSound}
              onChange={(e) => onUpdateSettings({ ...settings, enableSound: e.target.checked })}
            />
            开启本地合成桌游音效
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              type="checkbox"
              checked={settings.enableAnimations}
              onChange={(e) => onUpdateSettings({ ...settings, enableAnimations: e.target.checked })}
            />
            开启骰子与界面动画
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              type="checkbox"
              checked={settings.showBeginnerHints}
              onChange={(e) => onUpdateSettings({ ...settings, showBeginnerHints: e.target.checked })}
            />
            显示新手实时策略提示
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>AI 行动节奏：</span>
            <select
              value={settings.aiSpeedMs}
              onChange={(e) => onUpdateSettings({ ...settings, aiSpeedMs: Number(e.target.value) })}
              style={{
                padding: '6px 10px',
                borderRadius: 8,
                background: '#07111e',
                color: '#fcfaf4',
                border: '1px solid rgba(212,175,55,0.3)',
              }}
            >
              <option value={350}>极速 (0.35s)</option>
              <option value={700}>标准 (0.7s)</option>
              <option value={1200}>舒缓观摩 (1.2s)</option>
            </select>
          </label>
        </div>
      </div>

      {/* Lifetime Stats */}
      <div className="card-surface" style={{ padding: 18, marginBottom: 16 }}>
        <h2 style={{ margin: '0 0 12px', fontSize: 17, color: '#f2ce6e' }}>个人长期战绩统计</h2>
        <div
          className="tabular-nums"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
            gap: 10,
            marginBottom: 14,
          }}
        >
          {[
            ['总对局场次', String(stats.totalGames)],
            ['获胜次数', String(stats.wins)],
            [
              '综合胜率',
              `${stats.totalGames > 0 ? Math.round((stats.wins / stats.totalGames) * 100) : 0}%`,
            ],
            ['平均时长', `${avgMin} 分钟`],
            ['最常用棋子', favToken],
            ['最高净资产', `$${stats.highestNetWorth}`],
          ].map(([k, v]) => (
            <div
              key={k}
              style={{
                padding: 12,
                borderRadius: 10,
                background: 'rgba(7,17,30,0.68)',
                border: '1px solid rgba(255,255,255,0.08)',
              }}
            >
              <div style={{ fontSize: 11.5, color: '#94a3b8' }}>{k}</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: '#f2ce6e', marginTop: 4 }}>{v}</div>
            </div>
          ))}
        </div>

        <div style={{ fontSize: 12.5, color: '#94a3b8', marginBottom: 6 }}>各 AI 难度胜率</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {([1, 2, 3, 4, 5] as AIDifficulty[]).map((lv) => {
            const d = stats.difficultyStats[lv];
            const pct = d.played > 0 ? Math.round((d.won / d.played) * 100) : 0;
            return (
              <span
                key={lv}
                className="tabular-nums"
                style={{
                  padding: '5px 10px',
                  borderRadius: 8,
                  background: 'rgba(14,107,78,0.18)',
                  border: '1px solid rgba(52,211,153,0.25)',
                  fontSize: 12,
                }}
              >
                Lv.{lv}：{d.won}/{d.played} ({pct}%)
              </span>
            );
          })}
        </div>
      </div>

      {/* Save Slots */}
      <div className="card-surface" style={{ padding: 18, marginBottom: 16 }}>
        <h2 style={{ margin: '0 0 12px', fontSize: 17, color: '#f2ce6e' }}>本地存档列表</h2>

        {autoSave ? (
          <div
            style={{
              padding: 12,
              borderRadius: 10,
              background: 'rgba(14,107,78,0.2)',
              border: '1px solid rgba(52,211,153,0.4)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              marginBottom: 12,
            }}
          >
            <div>
              <strong>自动存档 · 第 {autoSave.roundNumber} 轮</strong>
              <div style={{ fontSize: 12, color: '#cbd5e1' }}>
                玩家：{autoSave.playerNames.join('、')} · 保存于{' '}
                {new Date(autoSave.savedAt).toLocaleString()}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-gold btn-sm"
                onClick={() => onLoadGameState(autoSave.state)}
              >
                继续游玩
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => handleDownloadJson(autoSave)}
              >
                导出 JSON
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  clearAutoGame();
                  setAutoSave(null);
                }}
              >
                删除
              </button>
            </div>
          </div>
        ) : (
          <div style={{ fontSize: 13, color: '#94a3b8', marginBottom: 12 }}>当前暂无自动存档。</div>
        )}

        {manualSaves.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {manualSaves.map((slot) => (
              <div
                key={slot.id}
                style={{
                  padding: 12,
                  borderRadius: 10,
                  background: 'rgba(7,17,30,0.65)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <div>
                  <strong>{slot.name}</strong>
                  <div style={{ fontSize: 12, color: '#94a3b8' }}>
                    {slot.playerNames.join('、')} · {new Date(slot.savedAt).toLocaleString()}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-emerald btn-sm"
                    onClick={() => onLoadGameState(slot.state)}
                  >
                    读取
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleDownloadJson(slot)}
                  >
                    导出 JSON
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => {
                      deleteManualSave(slot.id);
                      setManualSaves(listManualSaves());
                    }}
                  >
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Import JSON */}
      <div className="card-surface" style={{ padding: 18 }}>
        <h2 style={{ margin: '0 0 8px', fontSize: 17, color: '#f2ce6e' }}>导入 JSON 存档</h2>
        <p style={{ margin: '0 0 10px', fontSize: 12.5, color: '#94a3b8' }}>
          导入时会自动校验版本号、玩家现金与棋盘完整性，避免损坏存档导致崩溃。
        </p>
        <input type="file" accept=".json,application/json" onChange={handleFileUpload} style={{ marginBottom: 10 }} />
        <textarea
          rows={4}
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          placeholder="或直接粘贴导出的 JSON 存档文本..."
          style={{
            width: '100%',
            padding: 10,
            borderRadius: 10,
            background: '#07111e',
            color: '#fcfaf4',
            border: '1px solid rgba(212,175,55,0.35)',
            fontSize: 12,
            marginBottom: 10,
          }}
        />
        {message && <div style={{ fontSize: 13, color: '#fca5a5', marginBottom: 10 }}>{message}</div>}
        <button
          type="button"
          className="btn btn-gold btn-sm"
          disabled={!importText.trim()}
          onClick={handleImport}
        >
          验证并导入存档
        </button>
      </div>
    </div>
  );
};
