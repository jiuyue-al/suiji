import React from 'react';
import {
  Sparkles,
  FilePlus2,
  Files,
  Trees,
  Library,
  GitBranch,
  Feather,
  Star,
  FolderPlus,
  Undo2,
  Network,
  Columns2,
  PenTool,
  Kanban,
  StickyNote,
  Pin,
  Orbit,
  LayoutTemplate,
  Presentation,
  Moon,
  Sun,
  Palette,
  Search,
  Share2,
  Settings,
  User,
  PanelRightOpen,
  Compass,
  Soup,
  Heart,
  KeyRound,
  MountainSnow,
  FerrisWheel,
  Disc3,
  Headphones,
  Crown,
  Lock,
} from 'lucide-react';
import { AchievementIconKey } from '../data/achievements';
import { CloverAIIcon } from './CloverAIIcon';

export const AchievementIcon: React.FC<{
  iconKey: AchievementIconKey;
  locked?: boolean;
  className?: string;
}> = ({ iconKey, locked = false, className = 'size-4' }) => {
  if (locked) return <Lock className={className} />;
  switch (iconKey) {
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'file-plus':
      return <FilePlus2 className={className} />;
    case 'files':
      return <Files className={className} />;
    case 'trees':
      return <Trees className={className} />;
    case 'library':
      return <Library className={className} />;
    case 'git-branch':
      return <GitBranch className={className} />;
    case 'feather':
      return <Feather className={className} />;
    case 'star':
      return <Star className={className} />;
    case 'folder-plus':
      return <FolderPlus className={className} />;
    case 'undo':
      return <Undo2 className={className} />;
    case 'network':
      return <Network className={className} />;
    case 'columns':
      return <Columns2 className={className} />;
    case 'pen-tool':
      return <PenTool className={className} />;
    case 'kanban':
      return <Kanban className={className} />;
    case 'sticky-note':
      return <StickyNote className={className} />;
    case 'pin':
      return <Pin className={className} />;
    case 'orbit':
      return <Orbit className={className} />;
    case 'layout-template':
      return <LayoutTemplate className={className} />;
    case 'presentation':
      return <Presentation className={className} />;
    case 'moon':
      return <Moon className={className} />;
    case 'sun':
      return <Sun className={className} />;
    case 'palette':
      return <Palette className={className} />;
    case 'search':
      return <Search className={className} />;
    case 'clover':
      return <CloverAIIcon className={className} />;
    case 'share':
      return <Share2 className={className} />;
    case 'settings':
      return <Settings className={className} />;
    case 'user':
      return <User className={className} />;
    case 'panel-right':
      return <PanelRightOpen className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'soup':
      return <Soup className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'key':
      return <KeyRound className={className} />;
    case 'mountain':
      return <MountainSnow className={className} />;
    case 'ferris':
      return <FerrisWheel className={className} />;
    case 'disc':
      return <Disc3 className={className} />;
    case 'headphones':
      return <Headphones className={className} />;
    case 'crown':
      return <Crown className={className} />;
    default:
      return <Sparkles className={className} />;
  }
};
