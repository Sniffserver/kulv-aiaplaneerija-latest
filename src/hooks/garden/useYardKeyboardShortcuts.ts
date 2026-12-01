import React, { useEffect } from 'react';
import { GardenEntity } from '../../types';
import {
  buildDuplicateEntity,
  computeNudgedPosition
} from '../../logic/planner/geometryValidation';

export interface UseYardKeyboardShortcutsParams {
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  selectedEntity: GardenEntity | null;
  yardWidth: number;
  yardLength: number;
  addEntity: (entity: GardenEntity) => void;
  deleteEntity: (id: string, soft?: boolean) => void;
  rotateEntity: (id: string, deltaDeg: number) => void;
  moveEntity: (id: string, x: number, y: number) => void;
  setSelectedEntityId: (id: string | null) => void;
  setShowShortcutsModal: React.Dispatch<React.SetStateAction<boolean>>;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
  setToolMode: React.Dispatch<React.SetStateAction<'select' | 'polygon' | 'polyline'>>;
  setDrawPoints: React.Dispatch<React.SetStateAction<Array<{ x: number; y: number }>>>;
  setDrawError: React.Dispatch<React.SetStateAction<string | null>>;
}

export function useYardKeyboardShortcuts({
  canUndo,
  canRedo,
  undo,
  redo,
  selectedEntity,
  yardWidth,
  yardLength,
  addEntity,
  deleteEntity,
  rotateEntity,
  moveEntity,
  setSelectedEntityId,
  setShowShortcutsModal,
  onZoomIn,
  onZoomOut,
  onFitView,
  setToolMode,
  setDrawPoints,
  setDrawError
}: UseYardKeyboardShortcutsParams): void {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable)
      ) {
        return;
      }

      // Undo: Ctrl+Z / Cmd+Z (and Shift for Redo)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          if (canRedo) redo();
        } else if (canUndo) {
          undo();
        }
        return;
      }

      // Redo: Ctrl+Y / Cmd+Y
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        if (canRedo) redo();
        return;
      }

      // Duplicate: Ctrl+D / Cmd+D or Ctrl+Shift+D
      if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') ||
        (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'd')
      ) {
        e.preventDefault();
        if (selectedEntity) {
          const clone = buildDuplicateEntity(selectedEntity, yardWidth, yardLength);
          addEntity(clone);
          setSelectedEntityId(clone.id);
        }
        return;
      }

      // Keyboard shortcuts cheat sheet (? or Shift+/)
      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setShowShortcutsModal((prev) => !prev);
        return;
      }

      // Zoom In: + or =
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        onZoomIn();
        return;
      }

      // Zoom Out: - or _
      if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        onZoomOut();
        return;
      }

      // Reset View to fit: 0
      if (e.key === '0') {
        e.preventDefault();
        onFitView();
        return;
      }

      // Tool Switch: L for polyline / path tool
      if (e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setToolMode('polyline');
        return;
      }

      // Delete: Delete / Backspace
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedEntity && !selectedEntity.locked) {
          e.preventDefault();
          deleteEntity(selectedEntity.id, true);
          setSelectedEntityId(null);
        }
        return;
      }

      // Rotate: R
      if (e.key.toLowerCase() === 'r') {
        if (selectedEntity && !selectedEntity.locked) {
          e.preventDefault();
          rotateEntity(selectedEntity.id, 45);
        }
        return;
      }

      // Mode shortcuts: V (select), P (polygon)
      if (e.key.toLowerCase() === 'v') {
        setToolMode('select');
        setDrawPoints([]);
        setDrawError(null);
        return;
      }
      if (e.key.toLowerCase() === 'p') {
        setToolMode('polygon');
        setDrawPoints([]);
        setDrawError(null);
        return;
      }

      // Escape: deselect / cancel drawing
      if (e.key === 'Escape') {
        setSelectedEntityId(null);
        setToolMode('select');
        setDrawPoints([]);
        setDrawError(null);
        return;
      }

      // Arrow keys: Nudge selected object (0.1m, Shift+arrow 1.0m) with rotated yard clamping
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        if (selectedEntity && !selectedEntity.locked) {
          e.preventDefault();
          const step = e.shiftKey ? 1.0 : 0.1;
          let dx = 0;
          let dy = 0;
          if (e.key === 'ArrowLeft') dx = -step;
          if (e.key === 'ArrowRight') dx = step;
          if (e.key === 'ArrowUp') dy = -step;
          if (e.key === 'ArrowDown') dy = step;
          const next = computeNudgedPosition(selectedEntity, dx, dy, yardWidth, yardLength);
          moveEntity(selectedEntity.id, next.x, next.y);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    undo,
    redo,
    canUndo,
    canRedo,
    selectedEntity,
    yardWidth,
    yardLength,
    addEntity,
    deleteEntity,
    rotateEntity,
    moveEntity,
    setSelectedEntityId,
    setShowShortcutsModal,
    onZoomIn,
    onZoomOut,
    onFitView,
    setToolMode,
    setDrawPoints,
    setDrawError
  ]);
}
