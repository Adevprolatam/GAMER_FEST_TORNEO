import React, { useEffect, useRef } from 'react';
import 'brackets-viewer/dist/brackets-viewer.min.js';
import 'brackets-viewer/dist/brackets-viewer.min.css';

export function TournamentBracket({ data, onMatchSelect }) {
  const rootRef = useRef(null);

  useEffect(() => {
    let disposed = false;
    const render = async () => {
      const viewer = window.bracketsViewer;
      if (!viewer || !rootRef.current) return;
      rootRef.current.replaceChildren();
      await viewer.render(data, {
        clear: true,
        selector: `#${rootRef.current.id}`,
        participantOriginPlacement: 'after',
        showSlotsOrigin: true,
        onMatchClick: (match) => {
          if (!disposed) onMatchSelect?.(match);
        },
        customRoundName: (info) => {
          if (info.groupType === 'final-group') return 'Gran final';
          if (info.groupType === 'loser-bracket') return `Cuadro de perdedores · ronda ${info.roundNumber}`;
          switch (info.fractionOfFinal) {
            case 1: return 'Gran final';
            case 1 / 2: return 'Semifinales';
            case 1 / 4: return 'Cuartos de final';
            case 1 / 8: return 'Octavos de final';
            case 1 / 16: return 'Dieciseisavos de final';
            default: return info.roundNumber === 1 ? 'Primera ronda' : `Ronda ${info.roundNumber}`;
          }
        },
      });
      rootRef.current?.parentElement?.scrollTo({ left: 0, top: 0, behavior: 'auto' });
    };
    render();
    return () => { disposed = true; rootRef.current?.replaceChildren(); };
  }, [data, onMatchSelect]);

  return <div className="gf-bracket-frame" aria-label="Bracket del torneo"><div className="brackets-viewer gf-bracket-viewer" id="gamerfest-bracket" ref={rootRef} /></div>;
}
