import { useCallback, useEffect, useRef } from 'react';
import { api } from '../core/api';
import { useRouter } from '../core/router';
import {
  useActiveTasks,
  useAuth,
  useCapabilities,
  useProjects,
  useTheme,
} from '../core/store';
import {
  hasInlineOrb,
  loadOrbAvatarSdk,
  registerOrbInstance,
  unregisterOrbInstance,
} from './orbBridge';
import { getOrbPrefs, subscribeOrbPrefs } from './orbPrefs';
import type { OrbAgentBridge, OrbAvatarInstance, OrbChatReply } from './orbTypes';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

/**
 * Mounts the zero-dependency Shadow DOM OrbAvatar 3D Obsidian sphere widget.
 * - Idempotent across React 19 StrictMode and Vite HMR (always 1 widget max, cleaned up on unmount)
 * - Connects built-in frosted-glass quick chat directly to Moshu Studio's real AI chat task API
 * - Syncs theme (Porcelain Light / Obsidian Dark) and global task lifecycle via bot.connectAgent()
 */
export function OrbAvatarHost() {
  const { user } = useAuth();
  const { resolvedTheme } = useTheme();
  const { route } = useRouter();
  const { projects, refreshProjects } = useProjects();
  const { capabilitiesHealth } = useCapabilities();
  const { refreshTasks } = useActiveTasks();

  const botRef = useRef<OrbAvatarInstance | null>(null);
  const agentRef = useRef<OrbAgentBridge | null>(null);
  const routeRef = useRef(route);
  routeRef.current = route;
  const projectsRef = useRef(projects);
  projectsRef.current = projects;
  const capRef = useRef(capabilitiesHealth);
  capRef.current = capabilitiesHealth;
  const themeRef = useRef(resolvedTheme);
  themeRef.current = resolvedTheme;

  // Quick-chat adapter connected to Moshu Studio's real AI message & streaming task backend
  const handleQuickChat = useCallback(
    async (rawText: string): Promise<OrbChatReply> => {
      const bot = botRef.current;
      const agent = agentRef.current;
      const safeSet = (state: string) => {
        try {
          agent?.set(state);
        } catch {}
      };
      const safeFeed = (chunk: string) => {
        if (!chunk) return;
        try {
          agent?.feed(chunk);
        } catch {}
      };

      try {
        const text = String(rawText || '').trim();
        if (!text) {
          return { text: '请输入你想聊的内容或创作需求。', action: 'think', speak: false };
        }

        if (capRef.current !== null && !capRef.current.chatReady) {
          safeSet('error');
          return {
            text: '当前尚未配置 AI 对话模型密钥。请前往「偏好设置 → 个人 API Key（BYOK）」或联系管理员在「运营后台 → 模型中心」完成配置后再试。',
            action: 'refuse',
            speak: false,
          };
        }

        // 1. Resolve target project: active studio project, existing quick-chat project, or create one
        let targetProjectId =
          routeRef.current.page === 'studio' ? routeRef.current.projectId : '';

        if (!targetProjectId) {
          const list = projectsRef.current;
          const dedicated = list.find((p) => p.title === '快捷对话助手' && !p.archived);
          const fallback = list.find((p) => !p.archived) || list[0];
          if (dedicated) {
            targetProjectId = dedicated.id;
          } else if (fallback) {
            targetProjectId = fallback.id;
          } else {
            const created = await api.createProject({
              title: '快捷对话助手',
              category: '默认分类',
              description: '由悬浮 AI 助手快捷对话自动创建',
            });
            targetProjectId = created.id;
            refreshProjects().catch(() => {});
          }
        }

        // 2. Enter waiting/thinking state
        if (agent) {
          safeSet('thinking');
        } else {
          try {
            bot?.startWaiting('bloom');
          } catch {}
        }

        // 3. Dispatch real AI chat task
        const task = await api.sendMessage(targetProjectId, {
          content: text,
          mode: 'chat',
          options: { sourceStudio: 'orb-quick-chat' },
        });
        refreshTasks().catch(() => {});

        // 4. Stream incremental task.partial chunks into agent.feed() until terminal state
        let fedLength = 0;
        let lastToolNotified = false;
        const deadline = Date.now() + 75_000;

        while (Date.now() < deadline) {
          await sleep(650);
          const detail = await api.getProject(targetProjectId, { messageLimit: 24 });
          const curTask = (detail.tasks || []).find((t) => t.id === task.id);

          if (curTask?.partial && curTask.partial.length > fedLength) {
            const delta = curTask.partial.slice(fedLength);
            fedLength = curTask.partial.length;
            safeFeed(delta);
          }

          if (
            curTask &&
            !lastToolNotified &&
            (curTask.steps || []).some((s) => /工具|检索|代码|生图|tool/i.test(s.label || ''))
          ) {
            lastToolNotified = true;
            safeSet('tool');
          }

          if (!curTask) continue;

          if (curTask.state === 'done') {
            const replyMsg = (detail.messages || []).find(
              (m) => m.taskId === task.id && m.role === 'assistant',
            );
            const finalText = (replyMsg?.content || curTask.partial || '已完成处理。').trim();
            if (finalText.length > fedLength) {
              safeFeed(finalText.slice(fedLength));
            }
            safeSet('done');
            refreshTasks().catch(() => {});
            return {
              text: finalText,
              action: 'success',
              speak: false,
            };
          }

          if (['failed', 'stopped', 'uncertain', 'interrupted'].includes(curTask.state)) {
            safeSet('error');
            refreshTasks().catch(() => {});
            return {
              text: curTask.message || '本次回复未能完成（预占积分已自动退回），请检查模型配置后重试。',
              action: 'refuse',
              speak: false,
            };
          }
        }

        safeSet('done');
        return {
          text: '任务仍在后台持续生成中，你可以打开右上角「任务」抽屉或进入项目对话页查看完整进度。',
          action: 'observe',
          speak: false,
        };
      } catch (err) {
        safeSet('error');
        const msg = err instanceof Error ? err.message : '请求失败，请稍后重试';
        return {
          text: `对话暂不可用：${msg}`,
          action: 'refuse',
          speak: false,
        };
      }
    },
    [refreshProjects, refreshTasks],
  );

  // Mount OrbAvatar idempotently when authenticated; destroy cleanly on unmount/HMR/StrictMode
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    let localBot: OrbAvatarInstance | null = null;
    let localAgent: OrbAgentBridge | null = null;
    let collapseTimer: number | null = null;
    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;

    loadOrbAvatarSdk()
      .then((sdk) => {
        if (cancelled) return;
        const bot = sdk.mount({
          avatar: 'clover',
          preset: 'clover-ink',
          view: '3d',
          roundness: 100,
          rimEdge: true,
          antenna: false,
          size: 92,
          position: 'bottom-right',
          offsetX: isMobile ? 16 : 24,
          offsetY: isMobile ? 76 : 24,
          rememberPosition: !isMobile,
          theme: themeRef.current,
          draggable: true,
          collapsible: true,
          chat: true,
          chatTitle: '小果冻 · AI 助手',
          greeting: '嗨！需要我帮你做些什么吗？',
          onSendMessage: handleQuickChat,
        });
        const agent = bot.connectAgent();
        localBot = bot;
        localAgent = agent;
        botRef.current = bot;
        agentRef.current = agent;
        registerOrbInstance(bot, agent);

        // Hide corner floating widget whenever the page already presents a prominent inline AI avatar
        if (isMobile || hasInlineOrb()) {
          const doHide = () => {
            if (!cancelled) {
              try {
                bot.hide();
              } catch {}
            }
          };
          doHide();
          window.requestAnimationFrame(doHide);
          collapseTimer = window.setTimeout(doHide, 220);
        } else {
          try {
            bot.play('wink');
          } catch {}
        }
      })
      .catch(() => {
        // Silent graceful degradation if external CDN is temporarily unreachable
      });

    return () => {
      cancelled = true;
      if (collapseTimer !== null) window.clearTimeout(collapseTimer);
      if (localAgent) {
        try {
          localAgent.disconnect?.();
        } catch {}
      }
      if (localBot) {
        unregisterOrbInstance(localBot);
        try {
          localBot.destroy();
        } catch {}
      }
      if (botRef.current === localBot) {
        botRef.current = null;
        agentRef.current = null;
      }
    };
  }, [user?.id, handleQuickChat]);

  // Live theme parity (Porcelain Light / Obsidian Dark)
  useEffect(() => {
    try {
      botRef.current?.setTheme(resolvedTheme);
    } catch {}
  }, [resolvedTheme]);

  // Live mouth style parity with Settings -> Appearance
  useEffect(() => {
    return subscribeOrbPrefs((next) => {
      try {
        botRef.current?.setMouth(next.mouth);
      } catch {}
    });
  }, []);

  return null;
}
