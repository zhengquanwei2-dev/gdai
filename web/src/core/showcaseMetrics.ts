import '../../../public/showcase-metrics.js';

type QuickEvent = 'quick_start' | 'quick_result' | 'quick_save' | 'quick_import' | 'quick_download' | 'quick_adopt' | 'quick_unadopt';
type CaseEvent = 'view' | 'edit' | 'start' | 'download' | 'continue';

declare global {
  interface Window {
    gdaiShowcaseMetrics?: {
      enter(page: string, userId?: string): void;
      track(event: QuickEvent | CaseEvent, templateId?: string, trialId?: string): void;
    };
  }
}

export function observeShowcase(page: string, userId?: string) {
  window.gdaiShowcaseMetrics?.enter(page, userId);
}

export function trackQuick(event: QuickEvent, trialId?: string) {
  window.gdaiShowcaseMetrics?.track(event, undefined, trialId);
}
