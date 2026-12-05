import { Component, For, Show, createSignal, onMount } from 'solid-js';
import { A, useNavigate, useParams } from '@solidjs/router';

import { AppHeader } from '@/components/AppHeader';
import { backendRequest, getToken } from '@/functional/utils';
import { formatLastFirst } from '@/functional/names';
import { formatEasternDate, formatEasternTime } from '@/functional/time';
import { MemberHistoryData } from '@/admin/organizations/functional/types';

const formatStamp = (value: string | null | undefined): string => {
    if (!value) return '—';
    return `${formatEasternDate(value)} · ${formatEasternTime(value)}`;
};

const StatusDot: Component<{ inCenter: boolean }> = (props) => (
    <div
        class="w-2.5 h-2.5 rounded-full shrink-0"
        classList={{
            'bg-accent': props.inCenter,
            'bg-text/35': !props.inCenter,
        }}
        title={props.inCenter ? 'Currently in center' : 'Not in center'}
        aria-label={props.inCenter ? 'Currently in center' : 'Not in center'}
    />
);

const EmptyRows: Component<{ label: string }> = (props) => (
    <div class="flex items-center justify-center py-10 border border-dashed border-text/25 bg-surface/40 rounded-sm">
        <span class="font-mono text-xs text-text/70 tracking-widest uppercase">
            {props.label}
        </span>
    </div>
);

const HistoryPage: Component = () => {
    const params = useParams();
    const navigate = useNavigate();
    const tok = getToken();

    const [history, setHistory] = createSignal<MemberHistoryData | null>(null);
    const [loading, setLoading] = createSignal(true);
    const [error, setError] = createSignal('');

    onMount(async () => {
        if (!tok) {
            navigate('/login', { replace: true });
            return;
        }
        const memberId = params.member_id;
        if (!memberId) {
            setError('Missing member id.');
            setLoading(false);
            return;
        }
        try {
            const data = await backendRequest<MemberHistoryData>(
                'GET',
                `/api/admin/members/${memberId}/history`,
                tok,
            );
            setHistory(data);
        } catch (e: any) {
            if (e?.status === 401) {
                navigate('/login', { replace: true });
                return;
            }
            setError(e?.message ?? 'Failed to load history.');
        } finally {
            setLoading(false);
        }
    });

    return (
        <div class="flex flex-col min-h-screen">
            <AppHeader title="HISTORY" />

            <div class="flex-1 flex flex-col gap-6 px-4 sm:px-8 py-8 max-w-4xl w-full mx-auto">
                <div class="flex items-center justify-between gap-4">
                    <A
                        href="/admin/dashboard"
                        class="font-mono text-xs font-semibold tracking-widest uppercase text-text/75 hover:text-text transition-colors"
                    >
                        ← Dashboard
                    </A>
                </div>

                <Show when={loading()}>
                    <div class="flex-1 flex items-center justify-center py-20">
                        <span class="w-5 h-5 border-2 border-text/20 border-t-text rounded-full animate-spin" />
                    </div>
                </Show>

                <Show when={!loading() && error()}>
                    <p class="font-mono text-sm text-red-400 tracking-wide">{error()}</p>
                </Show>

                <Show when={!loading() && history()}>
                    {(data) => (
                        <>
                            <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-text/20 pb-6">
                                <div class="flex flex-col gap-2">
                                    <div class="flex items-center gap-3">
                                        <h1 class="font-mono font-bold text-xl tracking-[0.15em] text-text uppercase">
                                            {formatLastFirst(data().name)}
                                        </h1>
                                        <StatusDot inCenter={data().currentlyInCenter} />
                                    </div>
                                    <span class="font-mono text-xs font-semibold tracking-widest uppercase text-text/75">
                                        {data().currentlyInCenter ? 'In center' : 'Out of center'}
                                    </span>
                                </div>

                                <div class="flex flex-col gap-1 sm:items-end">
                                    <span class="font-mono text-xs tracking-widest uppercase text-text/80">
                                        Last in · {formatStamp(data().lastSignIn)}
                                    </span>
                                    <span class="font-mono text-xs tracking-widest uppercase text-text/80">
                                        Last out · {formatStamp(data().lastSignOut)}
                                    </span>
                                </div>
                            </div>

                            <section class="flex flex-col gap-3">
                                <div class="flex items-center justify-between">
                                    <h2 class="font-mono text-xs font-semibold tracking-widest uppercase text-text/85">
                                        Recent Sign-Ins
                                    </h2>
                                    <span class="font-mono text-xs text-text/75">
                                        Last {Math.min(5, data().attendance.length)}
                                    </span>
                                </div>

                                <Show
                                    when={data().attendance.length > 0}
                                    fallback={<EmptyRows label="No sign-in history" />}
                                >
                                    <div class="flex flex-col gap-1.5">
                                        <For each={data().attendance}>
                                            {(visit) => (
                                                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-4 py-3 bg-surface border border-text/20 rounded-sm">
                                                    <div class="flex items-center gap-3">
                                                        <span class="font-mono text-xs font-semibold tracking-widest uppercase text-blue-300">
                                                            In
                                                        </span>
                                                        <span class="font-mono text-sm text-text tracking-wide">
                                                            {formatStamp(visit.signInTime)}
                                                        </span>
                                                    </div>
                                                    <div class="flex items-center gap-3">
                                                        <span class="font-mono text-xs font-semibold tracking-widest uppercase text-text/75">
                                                            Out
                                                        </span>
                                                        <span class="font-mono text-sm text-text/85 tracking-wide">
                                                            {formatStamp(visit.signOutTime)}
                                                        </span>
                                                    </div>
                                                </div>
                                            )}
                                        </For>
                                    </div>
                                </Show>
                            </section>

                            <section class="flex flex-col gap-3">
                                <div class="flex items-center justify-between">
                                    <h2 class="font-mono text-xs font-semibold tracking-widest uppercase text-text/85">
                                        Recent Checkouts
                                    </h2>
                                    <span class="font-mono text-xs text-text/75">
                                        Last {Math.min(5, data().borrowedAssets.length)}
                                    </span>
                                </div>

                                <Show
                                    when={data().borrowedAssets.length > 0}
                                    fallback={<EmptyRows label="No checkout history" />}
                                >
                                    <div class="flex flex-col gap-1.5">
                                        <For each={data().borrowedAssets}>
                                            {(borrow) => (
                                                <div class="flex flex-col gap-2 px-4 py-3 bg-surface border border-text/20 rounded-sm">
                                                    <div class="flex items-center justify-between gap-3">
                                                        <span class="font-mono text-sm text-text tracking-wide truncate">
                                                            {borrow.assetName}
                                                        </span>
                                                        <span
                                                            class="font-mono text-xs font-semibold tracking-widest uppercase shrink-0"
                                                            classList={{
                                                                'text-blue-300': !borrow.checkInTime,
                                                                'text-text/75': !!borrow.checkInTime,
                                                            }}
                                                        >
                                                            {borrow.checkInTime ? 'Returned' : 'Out'}
                                                        </span>
                                                    </div>
                                                    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                                                        <span class="font-mono text-xs text-text/80 tracking-wide">
                                                            Out · {formatStamp(borrow.checkOutTime)}
                                                        </span>
                                                        <span class="font-mono text-xs text-text/80 tracking-wide">
                                                            In · {formatStamp(borrow.checkInTime)}
                                                        </span>
                                                    </div>
                                                </div>
                                            )}
                                        </For>
                                    </div>
                                </Show>
                            </section>
                        </>
                    )}
                </Show>
            </div>
        </div>
    );
};

export default HistoryPage;
