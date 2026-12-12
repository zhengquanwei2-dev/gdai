import { Code2, Files, Image, LayoutDashboard, MessageSquare, Mic, Workflow } from 'lucide-react';
import type { StudioKind } from '../core/types';
import { studioLabels } from './projectRoute';

const studioIcons = {
  chat: MessageSquare,
  image: Image,
  speech: Mic,
  code: Code2,
  workflow: Workflow,
  canvas: LayoutDashboard,
  files: Files,
};

export const studioOptions = (Object.keys(studioLabels) as StudioKind[]).map((studio) => ({
  studio,
  label: studioLabels[studio],
  icon: studioIcons[studio],
}));
