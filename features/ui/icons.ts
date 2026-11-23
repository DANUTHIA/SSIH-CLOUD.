"use client";

/**
 * Unified Icon Library for SSIH Platform
 * Single source of truth for all icons - using Lucide React
 * 
 * Re-export all Lucide icons we use in the app
 * Components can import directly: import { Search, Download } from '@/features/ui/icons'
 */

// Navigation
export { Menu, X, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, ArrowLeft, ArrowRight, ArrowUp, ArrowDown } from 'lucide-react';

// Actions
export { Search, Filter, Download, Upload, Edit, Delete, Save, Copy, Share, ExternalLink, Link, Unlink, Plus, Minus, MoreHorizontal, MoreVertical, Settings, RefreshCw, RotateCcw } from 'lucide-react';

// Data
export { Database, Table, Map, Globe, Grid, List } from 'lucide-react';

// File types
export { File, FileText, FileImage, FileSpreadsheet, FileCode, FileJson, FileCsv, FilePdf, Folder, FolderOpen, Archive } from 'lucide-react';

// Status
export { Check, CheckCircle, AlertCircle, AlertTriangle, Info, HelpCircle, XCircle, Loader2, Activity } from 'lucide-react';

// User/Auth
export { User, Users, UserPlus, UserMinus, UserCheck, UserX, Lock, Unlock, Key, Shield, Eye, EyeOff } from 'lucide-react';

// Communication
export { Mail, MessageSquare, Send, Bell, BellOff, Inbox } from 'lucide-react';

// Geography
export { MapPin, Navigation, Compass, Layers } from 'lucide-react';

// Time
export { Calendar, Clock, Timer, History } from 'lucide-react';

// Media
export { Image, Video, Music, Mic, MicOff } from 'lucide-react';

// Shapes
export { Circle, Triangle, Hexagon } from 'lucide-react';

// Data
export { BarChart, LineChart, PieChart, TrendingUp, TrendingDown } from 'lucide-react';

// UI
export { Sun, Moon, Star, Heart, Flag, Tag, Bookmark } from 'lucide-react';

// Actions
export { Play, Pause, Stop, SkipBack, SkipForward, FastForward, Rewind } from 'lucide-react';

// Form
export { CheckSquare, Radio, Dropdown, Type } from 'lucide-react';

// Layout
export { Layout, LayoutGrid, LayoutList, LayoutDashboard, Columns, Rows, Split } from 'lucide-react';

// Code
export { Terminal, Code, Code2, Braces, Brackets, GitBranch, GitCommit, GitMerge, GitPullRequest } from 'lucide-react';

// Other
export { Zap, Sparkles, Target, Crosshair, Move, Resize, Maximize, Minimize, Fullscreen, Minimize2, Expand, Contract } from 'lucide-react';

// Re-export types
export type { LucideIcon } from 'lucide-react';

// Icon size constants
export const ICON_SIZES = {
  xs: 12,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 28,
  '2xl': 32,
} as const;

// Semantic icon groups for common use cases
export const iconGroups = {
  navigation: ['Menu', 'X', 'ChevronLeft', 'ChevronRight', 'ChevronUp', 'ChevronDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'],
  actions: ['Search', 'Filter', 'Download', 'Upload', 'Edit', 'Delete', 'Save', 'Copy', 'Share', 'ExternalLink', 'Link', 'Unlink', 'Plus', 'Minus', 'MoreHorizontal', 'MoreVertical', 'Settings', 'RefreshCw'],
  data: ['Database', 'Table', 'Layers', 'Map', 'MapPin', 'Globe', 'Grid', 'List'],
  files: ['File', 'FileText', 'FileImage', 'FileSpreadsheet', 'FileCode', 'FileJson', 'FileCsv', 'FilePdf', 'Folder', 'FolderOpen', 'Archive'],
  status: ['Check', 'CheckCircle', 'AlertCircle', 'AlertTriangle', 'Info', 'HelpCircle', 'XCircle', 'Loader2', 'Activity'],
  user: ['User', 'Users', 'UserPlus', 'UserMinus', 'UserCheck', 'UserX', 'Lock', 'Unlock', 'Key', 'Shield', 'Eye', 'EyeOff'],
  communication: ['Mail', 'MessageSquare', 'Send', 'Bell', 'BellOff', 'Inbox'],
  geography: ['MapPin', 'Navigation', 'Compass', 'Layers'],
  time: ['Calendar', 'Clock', 'Timer', 'History'],
  media: ['Image', 'Video', 'Music', 'Mic', 'MicOff'],
  charts: ['BarChart', 'LineChart', 'PieChart', 'TrendingUp', 'TrendingDown'],
  ui: ['Sun', 'Moon', 'Star', 'Heart', 'Flag', 'Tag', 'Bookmark', 'Archive'],
  playback: ['Play', 'Pause', 'Stop', 'SkipBack', 'SkipForward', 'FastForward', 'Rewind'],
  form: ['CheckSquare', 'Square', 'Radio', 'Dropdown', 'Type'],
  layout: ['Layout', 'LayoutGrid', 'LayoutList', 'LayoutDashboard', 'Columns', 'Rows', 'Split'],
  code: ['Terminal', 'Code', 'Code2', 'Braces', 'Brackets', 'GitBranch', 'GitCommit', 'GitMerge', 'GitPullRequest'],
  other: ['Zap', 'Sparkles', 'Target', 'Crosshair', 'Move', 'Resize', 'Maximize', 'Minimize', 'Fullscreen', 'Minimize2', 'Expand', 'Contract'],
};

export default {};