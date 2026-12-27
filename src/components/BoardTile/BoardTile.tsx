import React from 'react';
import { COLOR_GROUP_META } from '../../data/board';
import type { BoardTile as BoardTileData, Player, PropertyState } from '../../types/game';
import { TokenIcon } from '../Token/TokenIcon';
import styles from '../Board/GameBoard.module.css';

export type TileSide = 'bottom' | 'left' | 'top' | 'right' | 'corner';

interface BoardTileProps {
  tile: BoardTileData;
  side: TileSide;
  propertyState?: PropertyState;
  owner?: Player;
  playersHere: Player[];
  isHighlighted?: boolean;
  isCurrentTarget?: boolean;
  onSelect: (position: number) => void;
}

const TileGlyph: React.FC<{ type: BoardTileData['type'] }> = ({ type }) => {
  switch (type) {
    case 'railroad':
      return (
        <svg className={styles.tileIcon} viewBox="0 0 24 24" fill="currentColor">
          <path d="M5 15.5V7a3 3 0 013-3h8a3 3 0 013 3v8.5a2.5 2.5 0 01-2.5 2.5l1.5 2h-2.3l-1.2-2h-5l-1.2 2H6l1.5-2A2.5 2.5 0 015 15.5zM8 7v4h8V7H8zm1.2 8.5a1.2 1.2 0 100-2.4 1.2 1.2 0 000 2.4zm5.6 0a1.2 1.2 0 100-2.4 1.2 1.2 0 000 2.4z" />
        </svg>
      );
    case 'utility':
      return (
        <svg className={styles.tileIcon} viewBox="0 0 24 24" fill="currentColor">
          <path d="M13 2L4.5 13.5H11L10 22l9.5-11.5H13L13 2z" />
        </svg>
      );
    case 'chance':
      return <span className={styles.chanceMark}>?</span>;
    case 'community':
      return (
        <svg className={styles.tileIcon} viewBox="0 0 24 24" fill="#0e6b4e">
          <path d="M4 8a3 3 0 013-3h10a3 3 0 013 3v2H4V8zm0 4h16v6a2 2 0 01-2 2H6a2 2 0 01-2-2v-6zm6 1v2.5h4V13h-4z" />
        </svg>
      );
    case 'tax':
      return (
        <svg className={styles.tileIcon} viewBox="0 0 24 24" fill="#991b1b">
          <path d="M12 2l8 4v6c0 5-3.4 9.3-8 10-4.6-.7-8-5-8-10V6l8-4zm-1 5v2H9v2h2v2H9v2h2v2h2v-2h2v-2h-2v-2h2V9h-2V7h-2z" />
        </svg>
      );
    case 'go':
      return <span className={styles.cornerEmoji}>GO</span>;
    case 'jail':
      return <span className={styles.cornerEmoji}>狱</span>;
    case 'free_parking':
      return <span className={styles.cornerEmoji}>P</span>;
    case 'go_to_jail':
      return <span className={styles.cornerEmoji}>警</span>;
    default:
      return null;
  }
};

export const BoardTile: React.FC<BoardTileProps> = ({
  tile,
  side,
  propertyState,
  owner,
  playersHere,
  isHighlighted,
  isCurrentTarget,
  onSelect,
}) => {
  const colorMeta = tile.colorGroup ? COLOR_GROUP_META[tile.colorGroup] : null;
  const buildings = propertyState?.buildings ?? 0;
  const isMortgaged = propertyState?.isMortgaged ?? false;

  const sideClass =
    side === 'corner'
      ? styles.tileCorner
      : side === 'top'
        ? styles.tileTop
        : side === 'bottom'
          ? styles.tileBottom
          : side === 'left'
            ? styles.tileLeft
            : styles.tileRight;

  return (
    <button
      type="button"
      className={`${styles.tile} ${sideClass} ${isHighlighted ? styles.tileHighlight : ''} ${
        isCurrentTarget ? styles.tileActive : ''
      } ${isMortgaged ? styles.tileMortgaged : ''}`}
      onClick={() => onSelect(tile.position)}
      title={`${tile.name}${tile.purchasePrice ? ` ($${tile.purchasePrice})` : ''}`}
      aria-label={`${tile.name}${owner ? `，归属${owner.name}` : ''}`}
    >
      {colorMeta && (
        <div
          className={styles.colorBand}
          style={{ backgroundColor: colorMeta.hex }}
        >
          {buildings === 5 ? (
            <span className={styles.hotelPip} title="1 座酒店" />
          ) : (
            buildings > 0 && (
              <span className={styles.houseRow} title={`${buildings} 栋房屋`}>
                {Array.from({ length: buildings }).map((_, i) => (
                  <span key={i} className={styles.housePip} />
                ))}
              </span>
            )
          )}
        </div>
      )}

      <div className={styles.tileBody}>
        <span className={styles.tileName}>{tile.shortName}</span>
        {tile.type !== 'property' && <TileGlyph type={tile.type} />}
        {tile.purchasePrice !== undefined && (
          <span className={`${styles.tilePrice} tabular-nums`}>${tile.purchasePrice}</span>
        )}
        {tile.taxAmount !== undefined && (
          <span className={`${styles.tilePrice} tabular-nums`}>-${tile.taxAmount}</span>
        )}
      </div>

      {owner && (
        <span
          className={styles.ownerBar}
          style={{ backgroundColor: owner.color }}
          title={`地主：${owner.name}`}
        />
      )}

      {isMortgaged && <span className={styles.mortgageStamp}>押</span>}

      {playersHere.length > 0 && (
        <div className={styles.tokenCluster}>
          {playersHere.map((p) => (
            <span
              key={p.id}
              className={`${styles.tokenBadge} ${p.inJail ? styles.tokenInJail : ''}`}
              style={{
                backgroundColor: p.color,
                boxShadow: `0 2px 6px rgba(7,17,30,0.45), 0 0 0 1.5px #fcfaf4`,
              }}
              title={`${p.name}${p.inJail ? '（狱中）' : ''}`}
            >
              <TokenIcon token={p.token} color="#fcfaf4" size={14} />
            </span>
          ))}
        </div>
      )}
    </button>
  );
};
