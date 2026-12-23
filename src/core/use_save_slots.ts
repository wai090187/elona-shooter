import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { GameEngineInstance, MapClearUiState } from './engine_types';
import { loadGameFromSlot, quickSaveGame, saveGameToSlot } from './save_manager';
import { deleteSaveSlot, listSaveSlots } from './save_storage';
import type { SaveSlotEntry } from '../shared/save_types';

export function useSaveSlots(params: {
  engineRef: RefObject<GameEngineInstance | null>;
  clearOverlaysOnLoad: () => void;
  setMapClearState: (next: MapClearUiState | null) => void;
  onAfterLoadResume: () => void;
}) {
  const { engineRef, clearOverlaysOnLoad, setMapClearState, onAfterLoadResume } = params;
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [slots, setSlots] = useState<Array<SaveSlotEntry | null>>(() => listSaveSlots());
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const flashStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setStatusMessage(null);
      timerRef.current = null;
    }, 2200);
  }, []);

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  const refreshSlots = useCallback(() => setSlots(listSaveSlots()), []);

  const openSaveModal = useCallback(() => {
    refreshSlots();
    setSaveModalOpen(true);
  }, [refreshSlots]);

  const handleQuickSave = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const saved = quickSaveGame(engine);
    refreshSlots();
    flashStatus(saved ? `Đã lưu nhanh (#${saved.slotId})` : 'Lưu thất bại');
  }, [engineRef, flashStatus, refreshSlots]);

  const handleSaveSlot = useCallback((slotId: number, label?: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    const saved = saveGameToSlot(engine, slotId, label, false);
    refreshSlots();
    flashStatus(saved ? `Đã lưu Slot ${slotId}` : 'Lưu thất bại');
  }, [engineRef, flashStatus, refreshSlots]);

  const handleLoadSlot = useCallback((slotId: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    const loaded = loadGameFromSlot(engine, slotId);
    if (!loaded) {
      flashStatus('Không tải được bản lưu');
      return;
    }
    setMapClearState(null);
    clearOverlaysOnLoad();
    onAfterLoadResume();
    setSaveModalOpen(false);
    flashStatus(`Đã tải Slot ${slotId}`);
  }, [clearOverlaysOnLoad, engineRef, flashStatus, onAfterLoadResume, setMapClearState]);

  const handleDeleteSlot = useCallback((slotId: number) => {
    if (deleteSaveSlot(slotId)) {
      refreshSlots();
      flashStatus(`Đã xóa Slot ${slotId}`);
    }
  }, [flashStatus, refreshSlots]);

  return {
    saveModalOpen,
    setSaveModalOpen,
    openSaveModal,
    slots,
    statusMessage,
    handleQuickSave,
    handleSaveSlot,
    handleLoadSlot,
    handleDeleteSlot,
  };
}
