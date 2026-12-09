import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createAdminCertificate,
  deleteAdminCertificate,
  fetchAdminCertificates,
  toggleAdminCertificate,
  type GiftCertificate,
} from '../api/catalog';
import {
  AlertCircle,
  Calendar,
  Check,
  Copy,
  Gift,
  KeyRound,
  Power,
  RefreshCw,
  Search,
  Trash2,
  User,
} from 'lucide-react';

const AMOUNT_PRESETS = [1000, 3000, 5000, 10000, 15000, 25000] as const;

type StatusFilter = 'all' | 'active' | 'used';

interface CertificatesManagerProps {
  adminToken?: string;
  onCountChange?: (count: number) => void;
}

async function copyKeyToClipboard(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function formatDateRu(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function getStatusMeta(cert: GiftCertificate): { label: string; className: string } {
  switch (cert.status) {
    case 'active':
      return {
        label: 'Активен',
        className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'used':
      return {
        label: cert.usedOrderNumber
          ? `Использован · заказ #${cert.usedOrderNumber}`
          : 'Использован',
        className: 'bg-zinc-100 text-zinc-700 border-zinc-200',
      };
    case 'expired':
      return {
        label: 'Истёк',
        className: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    case 'revoked':
    default:
      return {
        label: 'Деактивирован',
        className: 'bg-zinc-100 text-zinc-500 border-zinc-200',
      };
  }
}

export const CertificatesManager: React.FC<CertificatesManagerProps> = ({
  adminToken,
  onCountChange,
}) => {
  const [certificates, setCertificates] = useState<GiftCertificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [amountInput, setAmountInput] = useState<string>('5000');
  const [recipientName, setRecipientName] = useState('');
  const [note, setNote] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [lastCreated, setLastCreated] = useState<GiftCertificate | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadCertificates = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetchAdminCertificates(adminToken);
      const list = Array.isArray(res.certificates) ? res.certificates : [];
      setCertificates(list);
      onCountChange?.(list.length);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Не удалось загрузить список сертификатов. Проверьте авторизацию и попробуйте снова.'
      );
    } finally {
      setLoading(false);
    }
  }, [adminToken, onCountChange]);

  useEffect(() => {
    loadCertificates();
  }, [loadCertificates]);

  const handleCopy = async (code: string) => {
    const ok = await copyKeyToClipboard(code);
    if (ok) {
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode(prev => (prev === code ? null : prev));
      }, 2200);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    const parsedAmount = Math.round(Number(amountInput));
    if (!Number.isFinite(parsedAmount) || parsedAmount < 100) {
      setCreateError('Укажите целую сумму скидки не меньше 100 ₽.');
      return;
    }

    setIsCreating(true);
    try {
      const res = await createAdminCertificate(
        {
          amount: parsedAmount,
          recipientName: recipientName.trim() || undefined,
          note: note.trim() || undefined,
          expiresAt: expiresAt ? expiresAt : null,
        },
        adminToken
      );

      if (res.ok && res.certificate) {
        setLastCreated(res.certificate);
        setCertificates(prev => {
          const next = [res.certificate, ...prev.filter(item => item.id !== res.certificate.id)];
          onCountChange?.(next.length);
          return next;
        });
        setRecipientName('');
        setNote('');
        setExpiresAt('');
      } else {
        setCreateError('Сервер не вернул данные выпущенного сертификата. Попробуйте повторить.');
      }
    } catch (err) {
      setCreateError(
        err instanceof Error
          ? err.message
          : 'Не удалось выпустить сертификат. Проверьте сумму и права администратора.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleToggle = async (cert: GiftCertificate) => {
    setActionError(null);
    setActionLoadingId(cert.id);
    try {
      const res = await toggleAdminCertificate(cert.id, !cert.isActive, adminToken);
      if (res.ok && res.certificate) {
        setCertificates(prev => prev.map(item => (item.id === cert.id ? res.certificate : item)));
        setLastCreated(prev => (prev?.id === cert.id ? res.certificate : prev));
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Не удалось изменить статус сертификата.'
      );
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDelete = async (cert: GiftCertificate) => {
    setActionError(null);
    setActionLoadingId(cert.id);
    try {
      const res = await deleteAdminCertificate(cert.id, adminToken);
      if (res.ok) {
        setCertificates(prev => {
          const next = prev.filter(item => item.id !== cert.id);
          onCountChange?.(next.length);
          return next;
        });
        setLastCreated(prev => (prev?.id === cert.id ? null : prev));
        setConfirmDeleteId(null);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Не удалось удалить сертификат.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const counts = useMemo(() => {
    let active = 0;
    let used = 0;
    for (const c of certificates) {
      if (c.status === 'active') active++;
      if (c.status === 'used') used++;
    }
    return { all: certificates.length, active, used };
  }, [certificates]);

  const filteredCertificates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return certificates.filter(cert => {
      if (statusFilter === 'active' && cert.status !== 'active') return false;
      if (statusFilter === 'used' && cert.status !== 'used') return false;
      if (!q) return true;
      return (
        cert.code.toLowerCase().includes(q) ||
        cert.recipientName.toLowerCase().includes(q) ||
        cert.note.toLowerCase().includes(q) ||
        (cert.usedOrderNumber?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [certificates, searchQuery, statusFilter]);

  const numericAmount = Number(amountInput);

  return (
    <div className="space-y-6">
      <div className="p-6 sm:p-8 rounded-[28px] bg-white border border-zinc-200/80 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-zinc-100">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-medium text-zinc-950 flex items-center gap-2 tracking-[-0.02em]">
              <Gift className="w-5 h-5 text-zinc-900 shrink-0" />
              <span>Выпуск подарочного сертификата</span>
            </h2>
            <p className="text-sm text-zinc-600 font-light">
              Сформируйте одноразовый ключ на фиксированную скидку в рублях для корзины и оформления заказа.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreate} className="space-y-6">
          <div className="space-y-3">
            <label htmlFor="cert-amount" className="block text-sm font-medium text-zinc-900">
              Сумма скидки, ₽
            </label>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
              <div className="lg:col-span-4 relative">
                <input
                  id="cert-amount"
                  type="number"
                  required
                  min={100}
                  step={100}
                  inputMode="numeric"
                  placeholder="5000"
                  value={amountInput}
                  onChange={e => setAmountInput(e.target.value)}
                  className="w-full pl-4 pr-10 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl text-base sm:text-sm font-medium text-zinc-950 tabular-nums outline-none focus:border-black focus:bg-white transition-colors"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-zinc-400">
                  ₽
                </span>
              </div>

              <div className="lg:col-span-8 flex flex-wrap gap-2">
                {AMOUNT_PRESETS.map(preset => {
                  const isSelected = numericAmount === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmountInput(String(preset))}
                      className={`px-3.5 py-2 rounded-full text-xs sm:text-sm font-medium tabular-nums border transition-colors active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
                        isSelected
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-zinc-700 border-zinc-200 hover:border-black hover:text-black'
                      }`}
                    >
                      {preset.toLocaleString('ru-RU')} ₽
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="cert-recipient" className="block text-sm font-medium text-zinc-900">
                Для кого (получатель)
              </label>
              <input
                id="cert-recipient"
                type="text"
                placeholder="Например, Анна К."
                value={recipientName}
                onChange={e => setRecipientName(e.target.value)}
                className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-2xl text-base sm:text-sm text-zinc-900 outline-none focus:border-black focus:bg-white transition-colors placeholder:text-zinc-400"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cert-note" className="block text-sm font-medium text-zinc-900">
                Комментарий
              </label>
              <input
                id="cert-note"
                type="text"
                placeholder="Повод или номер оплаты"
                value={note}
                onChange={e => setNote(e.target.value)}
                className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-2xl text-base sm:text-sm text-zinc-900 outline-none focus:border-black focus:bg-white transition-colors placeholder:text-zinc-400"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cert-expires" className="block text-sm font-medium text-zinc-900">
                Действует до (необязательно)
              </label>
              <input
                id="cert-expires"
                type="date"
                value={expiresAt}
                onChange={e => setExpiresAt(e.target.value)}
                className="w-full px-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-2xl text-base sm:text-sm text-zinc-900 outline-none focus:border-black focus:bg-white transition-colors"
              />
            </div>
          </div>

          {createError && (
            <div
              role="alert"
              className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{createError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={isCreating}
              className="pill-btn-black py-3 px-6 text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer active:scale-[0.98] disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4" />
              <span>{isCreating ? 'Генерация ключа...' : 'Сгенерировать ключ'}</span>
            </button>
          </div>
        </form>

        {lastCreated && (
          <div className="p-6 rounded-3xl bg-zinc-950 text-white border border-zinc-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="text-xs text-zinc-400">
                  Выпущенный ключ сертификата
                  {lastCreated.recipientName ? ` · для ${lastCreated.recipientName}` : ''}
                </div>
                <div className="font-mono text-2xl sm:text-3xl font-semibold tracking-wider text-white break-all">
                  {lastCreated.code}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-300 tabular-nums">
                  <span>
                    Номинал: <strong className="text-white">{lastCreated.amount.toLocaleString('ru-RU')} ₽</strong>
                  </span>
                  <span className="text-zinc-400">
                    {lastCreated.expiresAt ? `Действует до ${formatDateRu(lastCreated.expiresAt)}` : 'Без ограничения срока'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleCopy(lastCreated.code)}
                className="px-5 py-3 rounded-full bg-white text-black hover:bg-zinc-200 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 shrink-0 transition-colors active:scale-[0.98] cursor-pointer"
              >
                {copiedCode === lastCreated.code ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-700" />
                    <span>Скопировано</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Скопировать ключ</span>
                  </>
                )}
              </button>
            </div>

            <p className="text-xs sm:text-sm text-zinc-400 pt-3 border-t border-white/10">
              Вставьте этот ключ в поле «Промокод» в корзине или при оформлении заказа.
            </p>
          </div>
        )}
      </div>

      <div className="p-6 sm:p-8 rounded-[28px] bg-white border border-zinc-200/80 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-100">
          <div className="space-y-0.5">
            <h3 className="text-base sm:text-lg font-medium text-zinc-950">
              Выпущенные сертификаты ({certificates.length})
            </h3>
            <p className="text-xs sm:text-sm text-zinc-500 font-light">
              Управление активностью, копирование ключей и контроль погашений.
            </p>
          </div>

          <button
            type="button"
            onClick={loadCertificates}
            disabled={loading}
            className="pill-btn-outline py-2 px-4 text-xs inline-flex items-center gap-2 self-start md:self-auto cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Обновить</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Поиск по ключу, получателю или комментарию..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-full text-base sm:text-sm text-zinc-900 outline-none focus:border-black focus:bg-white transition-colors placeholder:text-zinc-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: `Все (${counts.all})` },
                { id: 'active', label: `Активные (${counts.active})` },
                { id: 'used', label: `Использованные (${counts.used})` },
              ] as const
            ).map(filter => {
              const active = statusFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setStatusFilter(filter.id)}
                  className={`px-3.5 py-2 rounded-full text-xs font-medium border transition-colors cursor-pointer active:scale-[0.98] ${
                    active
                      ? 'bg-black text-white border-black'
                      : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:border-black hover:text-black'
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
        </div>

        {actionError && (
          <div
            role="alert"
            className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{actionError}</span>
          </div>
        )}

        {loadError ? (
          <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-3">
            <p className="text-sm text-rose-800">{loadError}</p>
            <button
              type="button"
              onClick={loadCertificates}
              className="pill-btn-black py-2 px-5 text-xs cursor-pointer"
            >
              Повторить запрос
            </button>
          </div>
        ) : loading && certificates.length === 0 ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="h-24 rounded-2xl bg-zinc-100 animate-pulse" />
            ))}
          </div>
        ) : filteredCertificates.length === 0 ? (
          <div className="py-12 px-4 rounded-2xl bg-zinc-50 border border-zinc-200/70 text-center space-y-2">
            <h4 className="text-base font-medium text-zinc-900">
              {certificates.length === 0 ? 'Сертификатов пока нет' : 'По фильтру ничего не найдено'}
            </h4>
            <p className="text-sm text-zinc-500">
              {certificates.length === 0
                ? 'Укажите сумму выше и нажмите «Сгенерировать ключ», чтобы выпустить первый сертификат.'
                : 'Сбросьте поиск или переключите статус, чтобы увидеть остальные ключи.'}
            </p>
            {certificates.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                }}
                className="pill-btn-outline py-2 px-4 text-xs mt-2 cursor-pointer"
              >
                Сбросить фильтр
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredCertificates.map(cert => {
              const statusMeta = getStatusMeta(cert);
              const isBusy = actionLoadingId === cert.id;
              const canDelete = cert.usedCount === 0 && cert.status !== 'used';
              const canToggle = cert.status !== 'used';

              return (
                <div
                  key={cert.id}
                  className="p-4 sm:p-5 rounded-2xl border border-zinc-200/80 bg-zinc-50/50 hover:border-zinc-300 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm sm:text-base font-semibold text-zinc-950 tracking-wide break-all">
                        {cert.code}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleCopy(cert.code)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-zinc-200 hover:border-black text-xs text-zinc-700 hover:text-black transition-colors cursor-pointer"
                        aria-label={`Скопировать ключ ${cert.code}`}
                      >
                        {copiedCode === cert.code ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Скопировано</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Копировать</span>
                          </>
                        )}
                      </button>

                      <span className="text-sm sm:text-base font-semibold text-zinc-950 tabular-nums">
                        {cert.amount.toLocaleString('ru-RU')} ₽
                      </span>

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${statusMeta.className}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600">
                      {cert.recipientName && (
                        <span className="inline-flex items-center gap-1">
                          <User className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                          <span>{cert.recipientName}</span>
                        </span>
                      )}
                      {cert.note && <span className="text-zinc-500">{cert.note}</span>}
                      <span className="inline-flex items-center gap-1 text-zinc-500">
                        <Calendar className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <span>Создан {formatDateRu(cert.createdAt)}</span>
                      </span>
                      {cert.expiresAt && (
                        <span className="text-zinc-500">
                          Действует до {formatDateRu(cert.expiresAt)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canToggle && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggle(cert)}
                        className={`px-3.5 py-2 rounded-full text-xs font-medium border inline-flex items-center gap-1.5 transition-colors cursor-pointer active:scale-[0.98] disabled:opacity-50 ${
                          cert.isActive
                            ? 'bg-white text-zinc-700 border-zinc-200 hover:border-black hover:text-black'
                            : 'bg-black text-white border-black hover:bg-zinc-800'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        <span>{cert.isActive ? 'Отключить' : 'Включить'}</span>
                      </button>
                    )}

                    {canDelete &&
                      (confirmDeleteId === cert.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(cert)}
                            className="px-3 py-2 rounded-full text-xs font-medium bg-rose-600 text-white hover:bg-rose-700 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            Подтвердить
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-3 py-2 rounded-full text-xs font-medium bg-white border border-zinc-200 text-zinc-700 hover:border-black transition-colors cursor-pointer"
                          >
                            Отмена
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(cert.id)}
                          className="px-3 py-2 rounded-full text-xs font-medium border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1.5 transition-colors cursor-pointer active:scale-[0.98] disabled:opacity-50"
                          aria-label={`Удалить сертификат ${cert.code}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Удалить</span>
                        </button>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
