import type { CvData, CvSection } from '@europass/shared';
import { createContext, use } from 'react';
import { useFormContext } from 'react-hook-form';
import type { SaveQueue } from './save-queue';

export type EditorSection = 'personal' | CvSection;

interface EditorContextValue {
  cvId: string;
  queue: SaveQueue;
  photoVersion: string | null;
  setPhotoVersion: (version: string | null) => void;
  /** A field to open and focus, after a failed download or a click on a problem. */
  revealed: string | null;
}

const EditorContext = createContext<EditorContextValue | null>(null);
export const EditorProvider = EditorContext.Provider;

export function useEditor(): EditorContextValue {
  const value = use(EditorContext);
  if (!value) throw new Error('useEditor must be used inside the CV editor');
  return value;
}

export const useCvForm = () => useFormContext<CvData>();
