import React, { useMemo, useState } from 'react';
import {
  RULE_CATEGORY_LABELS,
  RULES_ENCYCLOPEDIA,
  type RuleCategory,
} from '../../data/rules';

interface RulesViewProps {
  onExit: () => void;
}

const HOT_KEYWORDS = ['对子', '拍卖', '抵押', '酒店', '监狱', '交易', '破产', '铁路', '奖池'];

export const RulesView: React.FC<RulesViewProps> = ({ onExit }) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | RuleCategory>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return RULES_ENCYCLOPEDIA.filter((r) => {
      if (category !== 'all' && r.category !== category) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.summary.toLowerCase().includes(q) ||
        r.keywords.some((k) => k.toLowerCase().includes(q)) ||
        r.details.some((d) => d.toLowerCase().includes(q))
      );
    });
  }, [query, category]);

  return (
    <div style={{ maxWidth: 980, margin: '0 auto', padding: '18px 14px 44px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          marginBottom: 14,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <span style={{ fontSize: 12, color: '#f2ce6e', fontWeight: 700, letterSpacing: 2 }}>
            规则百科 · 严格区分经典、家庭与扩展规则
          </span>
          <h1 style={{ margin: '4px 0 0', fontFamily: 'var(--font-serif)', fontSize: 26 }}>
            《财富帝国》完整规则手册
          </h1>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onExit}>
          返回大厅
        </button>
      </div>

      <div className="card-surface" style={{ padding: 14, marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="输入关键词即时检索（如：对子、拍卖、抵押、酒店、监狱、交易、破产）..."
            style={{
              flex: 1,
              minWidth: 220,
              padding: '10px 12px',
              borderRadius: 10,
              border: '1px solid rgba(212,175,55,0.4)',
              background: '#07111e',
              color: '#fcfaf4',
              fontSize: 14,
            }}
          />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(['all', 'classic', 'house', 'extended'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                className={`btn btn-sm ${category === cat ? 'btn-gold' : 'btn-ghost'}`}
                onClick={() => setCategory(cat)}
              >
                {cat === 'all' ? '全部规则' : RULE_CATEGORY_LABELS[cat].label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: '#94a3b8' }}>热门搜索：</span>
          {HOT_KEYWORDS.map((kw) => (
            <button
              key={kw}
              type="button"
              onClick={() => setQuery(kw)}
              style={{
                padding: '3px 9px',
                borderRadius: 999,
                border: '1px solid rgba(212,175,55,0.28)',
                background: query === kw ? 'rgba(212,175,55,0.28)' : 'rgba(255,255,255,0.06)',
                color: '#f7e7b4',
                fontSize: 12,
              }}
            >
              {kw}
            </button>
          ))}
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              style={{
                padding: '3px 9px',
                borderRadius: 999,
                border: 'none',
                background: 'rgba(201,56,56,0.35)',
                color: '#fff',
                fontSize: 12,
              }}
            >
              清空
            </button>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {filtered.length === 0 ? (
          <div className="card-surface" style={{ padding: 28, textAlign: 'center', color: '#94a3b8' }}>
            未找到包含「{query}」的规则条目，请尝试更换关键词。
          </div>
        ) : (
          filtered.map((entry) => {
            const catMeta = RULE_CATEGORY_LABELS[entry.category];
            return (
              <article key={entry.id} className="card-surface" style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h2 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 19 }}>
                    {entry.title}
                  </h2>
                  <span
                    style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      padding: '3px 9px',
                      borderRadius: 999,
                      background:
                        entry.category === 'classic'
                          ? 'rgba(14,107,78,0.3)'
                          : entry.category === 'house'
                            ? 'rgba(217,119,6,0.28)'
                            : 'rgba(59,130,246,0.28)',
                      color:
                        entry.category === 'classic'
                          ? '#6ee7b7'
                          : entry.category === 'house'
                            ? '#fcd34d'
                            : '#93c5fd',
                    }}
                  >
                    {catMeta.label} · {catMeta.badge}
                  </span>
                </div>

                <p style={{ margin: '8px 0 10px', fontSize: 14, color: '#f7e7b4' }}>{entry.summary}</p>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, color: '#cbd5e1', lineHeight: 1.7 }}>
                  {entry.details.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>

                {entry.example && (
                  <div
                    style={{
                      marginTop: 10,
                      padding: '8px 12px',
                      borderRadius: 8,
                      background: 'rgba(212,175,55,0.1)',
                      borderLeft: '3px solid #d4af37',
                      fontSize: 12.5,
                      color: '#f7e7b4',
                    }}
                  >
                    示例：{entry.example}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};
