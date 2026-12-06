import { useEffect, useState } from 'react';
import { ScanTab } from './ScanTab';
import { PhotoTab } from './PhotoTab';
import { SearchTab } from './SearchTab';
import { ManualTab } from './ManualTab';
import { Portal } from './Portal';
import { useDragDismiss } from '../hooks/useDragDismiss';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { usePresence } from '../hooks/usePresence';
import { useScrollLock } from '../hooks/useScrollLock';
import type { CustomFood, FoodDraft } from '../types';

type SheetTab = 'scan' | 'photo' | 'search' | 'manual';

const TAB_LABELS: Record<SheetTab, string> = {
  scan: 'Scan',
  photo: 'Photo',
  search: 'Search',
  manual: 'Manual',
};

interface AddFoodSheetProps {
  open: boolean;
  onClose: () => void;
  /** Usually one draft; several when multiple photos were picked. */
  onResults: (drafts: FoodDraft[], notice?: string) => void;
  customFoods: CustomFood[];
  customFoodsLoading: boolean;
  customFoodsAvailable: boolean;
  onRemoveCustomFood: (id: string) => void;
}

export function AddFoodSheet({
  open,
  onClose,
  onResults,
  customFoods,
  customFoodsLoading,
  customFoodsAvailable,
  onRemoveCustomFood,
}: AddFoodSheetProps) {
  const [tab, setTab] = useState<SheetTab>('scan');
  // Stays mounted through the exit animation after the parent flips `open`.
  const { mounted, closing } = usePresence(open);
  // Drag the handle to dismiss: past 35% height or a downward flick closes;
  // the exit animation continues from the dragged position.
  const { targetRef, handleProps } = useDragDismiss({ onDismiss: onClose });
  useScrollLock(mounted);
  useEscapeKey(onClose, open);

  useEffect(() => {
    if (open) setTab('scan');
  }, [open]);

  if (!mounted) return null;

  const onResult = (draft: FoodDraft) => onResults([draft]);

  return (
    <Portal>
      <div className={`sheet-overlay${closing ? ' closing' : ''}`} onClick={onClose}>
        <div
          className="sheet"
          ref={targetRef}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-label="Add food"
        >
          <div className="sheet-grab" {...handleProps}>
            <div className="sheet-handle" />
          </div>
          <div className="sheet-tabs">
            {(Object.keys(TAB_LABELS) as SheetTab[]).map((t) => (
              <button
                key={t}
                className={`sheet-tab${tab === t ? ' active' : ''}`}
                onClick={() => setTab(t)}
                type="button"
              >
                {TAB_LABELS[t]}
              </button>
            ))}
          </div>
          <div className="sheet-content">
            {tab === 'scan' && <ScanTab onResult={onResult} onSwitchToPhoto={() => setTab('photo')} />}
            {tab === 'photo' && <PhotoTab onResults={onResults} />}
            {tab === 'search' && <SearchTab onResult={onResult} />}
            {tab === 'manual' && (
              <ManualTab
                foods={customFoods}
                loading={customFoodsLoading}
                available={customFoodsAvailable}
                onResult={onResult}
                onRemove={onRemoveCustomFood}
              />
            )}
          </div>
        </div>
      </div>
    </Portal>
  );
}
