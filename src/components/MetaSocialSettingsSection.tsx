import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Link2, LogIn, RefreshCw, Unlink } from 'lucide-react';
import { apiFetch } from '../lib/api';

interface MetaAccountStatus {
  connected: boolean;
  pageId?: string;
  pageName?: string;
  igUserId?: string;
  userId?: string;
  username?: string;
  connectedAt?: string | null;
}

interface MetaStatusResponse {
  appConfigured: boolean;
  redirectUri?: string;
  facebook: MetaAccountStatus;
  instagram: MetaAccountStatus;
  threads: MetaAccountStatus;
}

export function MetaSocialSettingsSection({
  onNotice,
}: {
  onNotice: (type: 'success' | 'error', text: string) => void;
}) {
  const [status, setStatus] = useState<MetaStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [authorizingMode, setAuthorizingMode] = useState<string | null>(null);

  const loadMetaStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<MetaStatusResponse>('/api/v1/admin/meta/status');
      setStatus(res);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMetaStatus();
  }, [loadMetaStatus]);

  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (ev.data?.type === 'JOGIMIL_META_AUTH_OK') {
        onNotice('success', 'Conta conectada com sucesso!');
        loadMetaStatus();
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [loadMetaStatus, onNotice]);

  const handleStartOAuth = async (mode: 'facebook_unified' | 'instagram_direct' | 'threads') => {
    setAuthorizingMode(mode);
    try {
      const redirectUri = status?.redirectUri || `${window.location.origin}/api/v1/meta/auth/callback`;
      const qs = new URLSearchParams({ mode, redirectUri });
      const res = await apiFetch<{ url: string }>(`/api/v1/admin/meta/auth/url?${qs.toString()}`);
      if (res.url) {
        window.open(res.url, 'jogimil_meta_oauth', 'width=640,height=740,noopener=no');
        onNotice('success', 'Janela de início de sessão aberta. Conclua a autorização no popup.');
      }
    } catch (err) {
      onNotice('error', err instanceof Error ? err.message : 'Não foi possível iniciar sessão. Verifique o .env do serviço Meta.');
    } finally {
      setAuthorizingMode(null);
    }
  };

  const handleDisconnect = async (target: 'facebook' | 'instagram' | 'threads') => {
    try {
      const res = await apiFetch<MetaStatusResponse>('/api/v1/admin/meta/disconnect', {
        method: 'POST',
        body: JSON.stringify({ target }),
      });
      setStatus(res);
      await loadMetaStatus();
      onNotice('success', 'Sessão terminada com sucesso.');
    } catch (err) {
      onNotice('error', err instanceof Error ? err.message : 'Erro ao desconectar.');
    }
  };

  const accounts = [
    {
      key: 'facebook' as const,
      oauthMode: 'facebook_unified' as const,
      title: 'Facebook & Messenger',
      subtitle: 'Página + Messenger (também liga Instagram vinculado)',
      iconSrc: '/icons/facebook.svg',
      connected: Boolean(status?.facebook?.connected),
      detail: status?.facebook?.pageName || status?.facebook?.pageId || 'Não conectado',
      accent: 'text-blue-400',
    },
    {
      key: 'instagram' as const,
      oauthMode: 'instagram_direct' as const,
      title: 'Instagram Business',
      subtitle: 'Publicações e Instagram Direct',
      iconSrc: '/icons/instagram.svg',
      connected: Boolean(status?.instagram?.connected),
      detail: status?.instagram?.username
        ? `@${status.instagram.username}`
        : status?.instagram?.igUserId || 'Não conectado',
      accent: 'text-pink-400',
    },
    {
      key: 'threads' as const,
      oauthMode: 'threads' as const,
      title: 'Threads',
      subtitle: 'Publicações e respostas',
      iconSrc: '/icons/threads.svg',
      connected: Boolean(status?.threads?.connected),
      detail: status?.threads?.username || status?.threads?.userId || 'Não conectado',
      accent: 'text-sky-400',
    },
  ];

  return (
    <div className="ds-card overflow-hidden">
      <div className="ds-card-header flex-wrap">
        <div className="flex items-center gap-2.5">
          <Link2 className="h-4 w-4 text-brand" />
          <div>
            <h2 className="ds-title">Redes Sociais</h2>
            <p className="ds-subtitle">Inicie sessão para conectar as contas oficiais da empresa.</p>
          </div>
        </div>
        <button type="button" onClick={loadMetaStatus} disabled={loading} className="btn btn-secondary btn-sm">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="p-5 space-y-4">
        {!loading && status && !status.appConfigured && (
          <div className="p-3 border border-amber-500/30 bg-amber-500/10 text-amber-300 text-xs">
            Credenciais da Meta pendentes no servidor (<code className="font-mono">services/meta-social-service/.env</code>).
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {accounts.map((acc) => {
            const isBusy = authorizingMode === acc.oauthMode;
            return (
              <div key={acc.key} className="p-4 border ds-divider ds-surface-2 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img src={acc.iconSrc} alt={acc.title} className="h-6 w-6 shrink-0" />
                    <div className="min-w-0">
                      <p className={`text-xs font-semibold ${acc.accent}`}>{acc.title}</p>
                      <p className="text-[11px] ds-muted truncate mt-0.5">{acc.detail}</p>
                    </div>
                  </div>
                  <span
                    className={`badge text-[10px] shrink-0 ${
                      acc.connected
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : 'bg-zinc-500/10 ds-muted ds-divider'
                    }`}
                  >
                    {acc.connected ? <CheckCircle2 className="h-3 w-3" /> : null}
                    {acc.connected ? 'Conectado' : 'Desconectado'}
                  </span>
                </div>

                <p className="text-[11px] ds-muted">{acc.subtitle}</p>

                {acc.connected ? (
                  <button
                    type="button"
                    onClick={() => handleDisconnect(acc.key)}
                    className="btn btn-secondary btn-sm w-full text-rose-400"
                  >
                    <Unlink className="h-3.5 w-3.5" />
                    <span>Terminar sessão</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy || !status?.appConfigured}
                    onClick={() => handleStartOAuth(acc.oauthMode)}
                    className="btn btn-primary btn-sm w-full"
                  >
                    {isBusy ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <LogIn className="h-3.5 w-3.5" />}
                    <span>Iniciar sessão</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
