import React, { createContext, use, useCallback, useEffect, useMemo, useState } from 'react';
import type { LocaleCode } from './types';
import { readBrandStorage, writeBrandStorage } from './storage';

const DICTS: Record<LocaleCode, Record<string, string>> = {
  'zh-CN': {
    'brand.name': '果冻AI',
    'brand.tagline': '东方瓷釉美学 · 全能 AI 创作工作台',
    'nav.home': '开始创作',
    'nav.projects': '项目库',
    'nav.resources': '数字资产',
    'nav.marketplace': '模板市场',
    'nav.capabilities': '技能与 MCP',
    'nav.billing': '积分与方案',
    'nav.support': '工单帮助',
    'nav.settings': '偏好设置',
    'nav.admin': '运营后台',
    'nav.download': '客户端下载',
    'studio.chat': '对话',
    'studio.image': '图像暗房',
    'studio.speech': '配音导演台',
    'studio.code': '编程 IDE',
    'studio.workflow': '工作流',
    'studio.files': '项目资产',
    'action.newProject': '新建项目',
    'action.search': '搜索或跳转…',
    'action.tasks': '任务队列',
    'action.save': '保存更改',
    'action.cancel': '取消',
    'action.delete': '删除',
    'action.confirm': '确认',
    'action.refresh': '刷新',
    'action.share': '分享作品',
    'action.export': '导出',
    'action.logout': '退出登录',
    'theme.light': '瓷釉浅色',
    'theme.dark': '曜石深色',
    'theme.system': '跟随系统',
    'common.loading': '正在加载…',
    'common.empty': '暂无内容',
    'common.credits': '可用积分',
  },
  'en-US': {
    'brand.name': 'Jelly AI',
    'brand.tagline': 'Porcelain Atelier · Unified AI Creative Suite',
    'nav.home': 'Command Hub',
    'nav.projects': 'Projects',
    'nav.resources': 'Asset Library',
    'nav.marketplace': 'Marketplace',
    'nav.capabilities': 'Skills & MCP',
    'nav.billing': 'Credits & Plan',
    'nav.support': 'Support',
    'nav.settings': 'Settings',
    'nav.admin': 'Admin Console',
    'nav.download': 'Apps',
    'studio.chat': 'Chat',
    'studio.image': 'Image Atelier',
    'studio.speech': 'Speech Stage',
    'studio.code': 'Code IDE',
    'studio.workflow': 'Workflow',
    'studio.files': 'Files',
    'action.newProject': 'New Project',
    'action.search': 'Search or jump…',
    'action.tasks': 'Tasks',
    'action.save': 'Save changes',
    'action.cancel': 'Cancel',
    'action.delete': 'Delete',
    'action.confirm': 'Confirm',
    'action.refresh': 'Refresh',
    'action.share': 'Share',
    'action.export': 'Export',
    'action.logout': 'Sign out',
    'theme.light': 'Porcelain Light',
    'theme.dark': 'Obsidian Dark',
    'theme.system': 'System',
    'common.loading': 'Loading…',
    'common.empty': 'Nothing here yet',
    'common.credits': 'Credits',
  },
  'ja-JP': {
    'brand.name': 'Jelly AI',
    'brand.tagline': '磁器アトリエ・統合 AI クリエイティブスタジオ',
    'nav.home': 'ホーム',
    'nav.projects': 'プロジェクト',
    'nav.resources': 'アセット',
    'nav.marketplace': 'テンプレート',
    'nav.capabilities': 'スキル・MCP',
    'nav.billing': 'クレジット',
    'nav.support': 'サポート',
    'nav.settings': '設定',
    'nav.admin': '管理コンソール',
    'nav.download': 'アプリ',
    'studio.chat': 'チャット',
    'studio.image': '画像アトリエ',
    'studio.speech': '音声スタジオ',
    'studio.code': 'コード IDE',
    'studio.workflow': 'ワークフロー',
    'studio.files': 'ファイル',
    'action.newProject': '新規作成',
    'action.search': '検索または移動…',
    'action.tasks': 'タスク',
    'action.save': '変更を保存',
    'action.cancel': 'キャンセル',
    'action.delete': '削除',
    'action.confirm': '確認',
    'action.refresh': '更新',
    'action.share': '共有',
    'action.export': '書き出し',
    'action.logout': 'ログアウト',
    'theme.light': 'ライト',
    'theme.dark': 'ダーク',
    'theme.system': 'システム',
    'common.loading': '読み込み中…',
    'common.empty': '項目はありません',
    'common.credits': 'クレジット',
  },
};

interface I18nContextValue {
  locale: LocaleCode;
  setLocale: (l: LocaleCode) => void;
  t: (key: string, fallback?: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>(() => {
    const saved = readBrandStorage('locale') as LocaleCode | null;
    if (saved && saved in DICTS) return saved;
    return 'zh-CN';
  });

  const setLocale = useCallback((l: LocaleCode) => {
    setLocaleState(l);
    writeBrandStorage('locale', l);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const t = useCallback(
    (key: string, fallback?: string) => DICTS[locale]?.[key] || DICTS['zh-CN']?.[key] || fallback || key,
    [locale],
  );

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);
  return <I18nContext value={value}>{children}</I18nContext>;
}

export function useI18n(): I18nContextValue {
  const ctx = use(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
