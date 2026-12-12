import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type HumanChallengeProof } from './api';

type Purpose = 'login' | 'register' | 'password-reset';

export function useHumanChallenge(purpose: Purpose) {
  const [challengeId, setChallengeId] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const requestSequence = useRef(0);

  const refresh = useCallback(async () => {
    const sequence = ++requestSequence.current;
    setLoading(true);
    setLoadError('');
    setAnswer('');
    try {
      const next = await api.authChallenge(purpose);
      if (requestSequence.current !== sequence) return;
      setChallengeId(next.id);
      setQuestion(next.question);
    } catch (error) {
      if (requestSequence.current !== sequence) return;
      setChallengeId('');
      setQuestion('');
      setLoadError((error as Error)?.message || '安全校验暂时不可用，请重试');
    } finally {
      if (requestSequence.current === sequence) setLoading(false);
    }
  }, [purpose]);

  useEffect(() => {
    void refresh();
    return () => {
      requestSequence.current += 1;
    };
  }, [refresh]);

  const proof: HumanChallengeProof | null = challengeId
    ? { challengeId, challengeAnswer: answer.trim() }
    : null;

  return { question, answer, setAnswer, loading, loadError, refresh, proof };
}
